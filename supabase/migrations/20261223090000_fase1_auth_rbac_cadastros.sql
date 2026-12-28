-- ============================================================================
-- Manutix — Fase 1: Autenticação, Auto-Cadastro (SN), RBAC e Cadastros Base
-- ============================================================================

CREATE TYPE public.perfil_codigo AS ENUM ('SOLICITANTE', 'MANUTENCAO', 'GESTOR');
CREATE TYPE public.prioridade_codigo AS ENUM ('BAIXA', 'MEDIA', 'ALTA', 'URGENTE');

CREATE OR REPLACE FUNCTION public.set_atualizado_em()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.atualizado_em = now();
  RETURN NEW;
END;
$$;

-- 1. Unidades
CREATE TABLE public.unidades (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  codigo VARCHAR(30) UNIQUE NOT NULL,
  nome VARCHAR(150) NOT NULL,
  cnpj_identificador VARCHAR(20),
  endereco TEXT,
  cidade VARCHAR(100),
  uf CHAR(2),
  fuso_horario VARCHAR(60) NOT NULL DEFAULT 'America/Sao_Paulo',
  dominios_email_permitidos TEXT[] NOT NULL DEFAULT '{}',
  configuracoes_json JSONB NOT NULL DEFAULT '{"permitir_auto_atribuicao": true, "exigir_foto_conclusao": false}'::jsonb,
  ativo BOOLEAN NOT NULL DEFAULT true,
  criado_em TIMESTAMPTZ NOT NULL DEFAULT now(),
  atualizado_em TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_unidades_atualizado_em
  BEFORE UPDATE ON public.unidades
  FOR EACH ROW EXECUTE FUNCTION public.set_atualizado_em();

-- 2. Perfis e Permissões
CREATE TABLE public.perfis (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  codigo public.perfil_codigo UNIQUE NOT NULL,
  nome VARCHAR(80) NOT NULL,
  descricao TEXT,
  ativo BOOLEAN NOT NULL DEFAULT true
);

CREATE TABLE public.permissoes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  codigo VARCHAR(80) UNIQUE NOT NULL,
  modulo VARCHAR(50) NOT NULL,
  descricao TEXT
);

CREATE TABLE public.perfil_permissoes (
  perfil_id UUID NOT NULL REFERENCES public.perfis(id) ON DELETE CASCADE,
  permissao_id UUID NOT NULL REFERENCES public.permissoes(id) ON DELETE CASCADE,
  PRIMARY KEY (perfil_id, permissao_id)
);

-- 3. Usuários (sincronizado com auth.users do Supabase Auth)
CREATE TABLE public.usuarios (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  sn CHAR(7) UNIQUE NOT NULL CONSTRAINT chk_usuarios_sn_7digitos CHECK (sn ~ '^[0-9]{7}$'),
  nome VARCHAR(150) NOT NULL,
  email VARCHAR(255) UNIQUE NOT NULL,
  telefone VARCHAR(30),
  cargo VARCHAR(100),
  avatar_chave TEXT,
  ativo BOOLEAN NOT NULL DEFAULT true,
  ultimo_login_em TIMESTAMPTZ,
  criado_em TIMESTAMPTZ NOT NULL DEFAULT now(),
  atualizado_em TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_usuarios_sn ON public.usuarios(sn);

CREATE TRIGGER trg_usuarios_atualizado_em
  BEFORE UPDATE ON public.usuarios
  FOR EACH ROW EXECUTE FUNCTION public.set_atualizado_em();

-- 4. Vínculos Usuário x Perfil x Unidade
CREATE TABLE public.usuario_perfis_unidade (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  usuario_id UUID NOT NULL REFERENCES public.usuarios(id) ON DELETE CASCADE,
  perfil_id UUID NOT NULL REFERENCES public.perfis(id) ON DELETE RESTRICT,
  unidade_id UUID NOT NULL REFERENCES public.unidades(id) ON DELETE RESTRICT,
  ativo BOOLEAN NOT NULL DEFAULT true,
  criado_em TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (usuario_id, perfil_id, unidade_id)
);

CREATE INDEX idx_upu_usuario_unidade ON public.usuario_perfis_unidade(usuario_id, unidade_id, ativo);

-- 5. Setores
CREATE TABLE public.setores (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  unidade_id UUID NOT NULL REFERENCES public.unidades(id) ON DELETE RESTRICT,
  nome VARCHAR(120) NOT NULL,
  sigla VARCHAR(20),
  descricao TEXT,
  ativo BOOLEAN NOT NULL DEFAULT true,
  criado_em TIMESTAMPTZ NOT NULL DEFAULT now(),
  atualizado_em TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (unidade_id, nome)
);

CREATE TRIGGER trg_setores_atualizado_em
  BEFORE UPDATE ON public.setores
  FOR EACH ROW EXECUTE FUNCTION public.set_atualizado_em();

-- 6. Locais
CREATE TABLE public.locais (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  unidade_id UUID NOT NULL REFERENCES public.unidades(id) ON DELETE RESTRICT,
  setor_id UUID NOT NULL REFERENCES public.setores(id) ON DELETE RESTRICT,
  nome VARCHAR(150) NOT NULL,
  bloco_predio VARCHAR(80),
  andar VARCHAR(40),
  ponto_referencia VARCHAR(200),
  codigo_etiqueta_qr VARCHAR(80) UNIQUE,
  ativo BOOLEAN NOT NULL DEFAULT true,
  criado_em TIMESTAMPTZ NOT NULL DEFAULT now(),
  atualizado_em TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_locais_unidade_setor_ativo ON public.locais(unidade_id, setor_id, ativo);
CREATE INDEX idx_locais_nome_trgm ON public.locais USING gin (nome gin_trgm_ops);

CREATE TRIGGER trg_locais_atualizado_em
  BEFORE UPDATE ON public.locais
  FOR EACH ROW EXECUTE FUNCTION public.set_atualizado_em();

-- 7. Categorias
CREATE TABLE public.categorias (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  unidade_id UUID REFERENCES public.unidades(id) ON DELETE RESTRICT,
  nome VARCHAR(100) NOT NULL,
  descricao TEXT,
  icone VARCHAR(50),
  cor_hex VARCHAR(9) NOT NULL DEFAULT '#2563EB',
  sla_atendimento_horas INT,
  sla_resolucao_horas INT,
  ativo BOOLEAN NOT NULL DEFAULT true,
  criado_em TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX idx_categorias_global_nome ON public.categorias (lower(nome)) WHERE unidade_id IS NULL;
CREATE UNIQUE INDEX idx_categorias_unidade_nome ON public.categorias (unidade_id, lower(nome)) WHERE unidade_id IS NOT NULL;

-- 8. Prioridades
CREATE TABLE public.prioridades (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  codigo public.prioridade_codigo UNIQUE NOT NULL,
  nome VARCHAR(60) NOT NULL,
  nivel_peso INT NOT NULL CHECK (nivel_peso BETWEEN 1 AND 4),
  cor_hex VARCHAR(9) NOT NULL,
  sla_referencia_horas INT NOT NULL CHECK (sla_referencia_horas > 0),
  padrao_abertura BOOLEAN NOT NULL DEFAULT false,
  ativo BOOLEAN NOT NULL DEFAULT true
);

-- ============================================================================
-- Funções Auxiliares de Segurança (SECURITY DEFINER)
-- ============================================================================

CREATE OR REPLACE FUNCTION public.usuario_ativo_atual()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.usuarios u
    WHERE u.id = auth.uid()
      AND u.ativo = true
  );
$$;

CREATE OR REPLACE FUNCTION public.tem_perfil_na_unidade(
  p_unidade_id UUID,
  p_perfis public.perfil_codigo[]
)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.usuarios u
    JOIN public.usuario_perfis_unidade upu ON upu.usuario_id = u.id
    JOIN public.perfis p ON p.id = upu.perfil_id
    WHERE u.id = auth.uid()
      AND u.ativo = true
      AND upu.ativo = true
      AND upu.unidade_id = p_unidade_id
      AND p.codigo = ANY(p_perfis)
  );
$$;

CREATE OR REPLACE FUNCTION public.eh_gestor_em_alguma_unidade()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.usuarios u
    JOIN public.usuario_perfis_unidade upu ON upu.usuario_id = u.id
    JOIN public.perfis p ON p.id = upu.perfil_id
    WHERE u.id = auth.uid()
      AND u.ativo = true
      AND upu.ativo = true
      AND p.codigo = 'GESTOR'
  );
$$;

CREATE OR REPLACE FUNCTION public.compartilha_unidade_com_gestor(p_alvo_usuario_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    public.eh_gestor_em_alguma_unidade()
    AND (
      EXISTS (
        SELECT 1
        FROM public.usuario_perfis_unidade upu_alvo
        WHERE upu_alvo.usuario_id = p_alvo_usuario_id
          AND public.tem_perfil_na_unidade(upu_alvo.unidade_id, ARRAY['GESTOR']::public.perfil_codigo[])
      )
      OR NOT EXISTS (
        SELECT 1
        FROM public.usuario_perfis_unidade upu_alvo
        WHERE upu_alvo.usuario_id = p_alvo_usuario_id
      )
    );
$$;

-- ============================================================================
-- Funções Públicas de Auto-Cadastro Corporativo (SN 7 dígitos)
-- ============================================================================

CREATE OR REPLACE FUNCTION public.listar_unidades_autocadastro()
RETURNS TABLE (
  id UUID,
  codigo VARCHAR,
  nome VARCHAR,
  dominios_email_permitidos TEXT[]
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT u.id, u.codigo, u.nome, u.dominios_email_permitidos
  FROM public.unidades u
  WHERE u.ativo = true
  ORDER BY u.nome ASC;
$$;

GRANT EXECUTE ON FUNCTION public.listar_unidades_autocadastro() TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.validar_autocadastro(
  p_sn TEXT,
  p_email TEXT,
  p_unidade_id UUID
)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_sn TEXT := trim(COALESCE(p_sn, ''));
  v_email TEXT := lower(trim(COALESCE(p_email, '')));
  v_dominio TEXT;
  v_dominios TEXT[];
  v_unidade_ativa BOOLEAN;
BEGIN
  IF v_sn !~ '^[0-9]{7}$' THEN
    RETURN jsonb_build_object(
      'valido', false,
      'erro', 'O número funcional (SN) deve conter exatamente 7 dígitos numéricos.'
    );
  END IF;

  IF position('@' IN v_email) <= 1 THEN
    RETURN jsonb_build_object(
      'valido', false,
      'erro', 'Informe um e-mail corporativo válido.'
    );
  END IF;

  v_dominio := split_part(v_email, '@', 2);

  SELECT u.ativo, u.dominios_email_permitidos
  INTO v_unidade_ativa, v_dominios
  FROM public.unidades u
  WHERE u.id = p_unidade_id;

  IF v_unidade_ativa IS NOT TRUE THEN
    RETURN jsonb_build_object(
      'valido', false,
      'erro', 'Unidade selecionada inválida ou inativa.'
    );
  END IF;

  IF COALESCE(cardinality(v_dominios), 0) > 0 AND NOT (v_dominio = ANY(v_dominios)) THEN
    RETURN jsonb_build_object(
      'valido', false,
      'erro', format('O domínio @%s não está autorizado para esta unidade.', v_dominio)
    );
  END IF;

  IF EXISTS (SELECT 1 FROM public.usuarios WHERE sn = v_sn) THEN
    RETURN jsonb_build_object(
      'valido', false,
      'erro', 'Já existe um colaborador cadastrado com este número funcional (SN).'
    );
  END IF;

  IF EXISTS (SELECT 1 FROM public.usuarios WHERE lower(email) = v_email) THEN
    RETURN jsonb_build_object(
      'valido', false,
      'erro', 'Já existe um colaborador cadastrado com este e-mail.'
    );
  END IF;

  RETURN jsonb_build_object('valido', true, 'erro', null);
END;
$$;

GRANT EXECUTE ON FUNCTION public.validar_autocadastro(TEXT, TEXT, UUID) TO anon, authenticated;

-- ============================================================================
-- Trigger de Sincronização auth.users -> public.usuarios + Bootstrap 1º Gestor
-- ============================================================================

CREATE OR REPLACE FUNCTION public.handle_new_auth_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_sn TEXT;
  v_nome TEXT;
  v_email TEXT;
  v_unidade_id UUID;
  v_validacao JSONB;
  v_perfil_solicitante_id UUID;
  v_perfil_gestor_id UUID;
  v_existe_gestor BOOLEAN;
BEGIN
  v_sn := trim(COALESCE(NEW.raw_user_meta_data ->> 'sn', ''));
  v_nome := trim(COALESCE(NEW.raw_user_meta_data ->> 'nome', ''));
  v_email := lower(trim(COALESCE(NEW.email, '')));

  IF v_nome = '' THEN
    v_nome := split_part(v_email, '@', 1);
  END IF;

  IF NULLIF(trim(COALESCE(NEW.raw_user_meta_data ->> 'unidade_id', '')), '') IS NOT NULL THEN
    v_unidade_id := (NEW.raw_user_meta_data ->> 'unidade_id')::UUID;
  ELSE
    SELECT id INTO v_unidade_id
    FROM public.unidades
    WHERE codigo = 'MATRIZ' AND ativo = true
    LIMIT 1;
  END IF;

  IF v_unidade_id IS NULL THEN
    RAISE EXCEPTION 'Nenhuma unidade ativa encontrada para vincular o colaborador.';
  END IF;

  v_validacao := public.validar_autocadastro(v_sn, v_email, v_unidade_id);
  IF COALESCE((v_validacao ->> 'valido')::BOOLEAN, false) = false THEN
    RAISE EXCEPTION '%', COALESCE(v_validacao ->> 'erro', 'Dados inválidos no cadastro.');
  END IF;

  SELECT EXISTS (
    SELECT 1
    FROM public.usuario_perfis_unidade upu
    JOIN public.perfis p ON p.id = upu.perfil_id
    WHERE p.codigo = 'GESTOR' AND upu.ativo = true
  ) INTO v_existe_gestor;

  INSERT INTO public.usuarios (id, sn, nome, email)
  VALUES (NEW.id, v_sn, v_nome, v_email);

  SELECT id INTO v_perfil_solicitante_id FROM public.perfis WHERE codigo = 'SOLICITANTE';
  INSERT INTO public.usuario_perfis_unidade (usuario_id, perfil_id, unidade_id)
  VALUES (NEW.id, v_perfil_solicitante_id, v_unidade_id)
  ON CONFLICT DO NOTHING;

  -- Bootstrap automático: primeiro colaborador cadastrado recebe também perfil GESTOR
  IF NOT v_existe_gestor THEN
    SELECT id INTO v_perfil_gestor_id FROM public.perfis WHERE codigo = 'GESTOR';
    INSERT INTO public.usuario_perfis_unidade (usuario_id, perfil_id, unidade_id)
    VALUES (NEW.id, v_perfil_gestor_id, v_unidade_id)
    ON CONFLICT DO NOTHING;
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_auth_user();

-- ============================================================================
-- Row Level Security (RLS) em todas as tabelas
-- ============================================================================

ALTER TABLE public.unidades ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.perfis ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.permissoes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.perfil_permissoes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.usuarios ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.usuario_perfis_unidade ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.setores ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.locais ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categorias ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.prioridades ENABLE ROW LEVEL SECURITY;

-- Catálogos de leitura autenticada
CREATE POLICY perfis_select_auth ON public.perfis
  FOR SELECT TO authenticated USING (public.usuario_ativo_atual());

CREATE POLICY permissoes_select_auth ON public.permissoes
  FOR SELECT TO authenticated USING (public.usuario_ativo_atual());

CREATE POLICY perfil_permissoes_select_auth ON public.perfil_permissoes
  FOR SELECT TO authenticated USING (public.usuario_ativo_atual());

CREATE POLICY prioridades_select_auth ON public.prioridades
  FOR SELECT TO authenticated USING (public.usuario_ativo_atual());

CREATE POLICY prioridades_update_gestor ON public.prioridades
  FOR UPDATE TO authenticated
  USING (public.eh_gestor_em_alguma_unidade())
  WITH CHECK (public.eh_gestor_em_alguma_unidade());

-- Unidades
CREATE POLICY unidades_select ON public.unidades
  FOR SELECT TO authenticated
  USING (
    public.eh_gestor_em_alguma_unidade()
    OR public.tem_perfil_na_unidade(id, ARRAY['SOLICITANTE', 'MANUTENCAO', 'GESTOR']::public.perfil_codigo[])
  );

CREATE POLICY unidades_insert_gestor ON public.unidades
  FOR INSERT TO authenticated
  WITH CHECK (public.eh_gestor_em_alguma_unidade());

CREATE POLICY unidades_update_gestor ON public.unidades
  FOR UPDATE TO authenticated
  USING (public.tem_perfil_na_unidade(id, ARRAY['GESTOR']::public.perfil_codigo[]) OR public.eh_gestor_em_alguma_unidade())
  WITH CHECK (public.eh_gestor_em_alguma_unidade());

-- Setores
CREATE POLICY setores_select ON public.setores
  FOR SELECT TO authenticated
  USING (public.tem_perfil_na_unidade(unidade_id, ARRAY['SOLICITANTE', 'MANUTENCAO', 'GESTOR']::public.perfil_codigo[]));

CREATE POLICY setores_insert_gestor ON public.setores
  FOR INSERT TO authenticated
  WITH CHECK (public.tem_perfil_na_unidade(unidade_id, ARRAY['GESTOR']::public.perfil_codigo[]));

CREATE POLICY setores_update_gestor ON public.setores
  FOR UPDATE TO authenticated
  USING (public.tem_perfil_na_unidade(unidade_id, ARRAY['GESTOR']::public.perfil_codigo[]))
  WITH CHECK (public.tem_perfil_na_unidade(unidade_id, ARRAY['GESTOR']::public.perfil_codigo[]));

-- Locais
CREATE POLICY locais_select ON public.locais
  FOR SELECT TO authenticated
  USING (public.tem_perfil_na_unidade(unidade_id, ARRAY['SOLICITANTE', 'MANUTENCAO', 'GESTOR']::public.perfil_codigo[]));

CREATE POLICY locais_insert_gestor ON public.locais
  FOR INSERT TO authenticated
  WITH CHECK (public.tem_perfil_na_unidade(unidade_id, ARRAY['GESTOR']::public.perfil_codigo[]));

CREATE POLICY locais_update_gestor ON public.locais
  FOR UPDATE TO authenticated
  USING (public.tem_perfil_na_unidade(unidade_id, ARRAY['GESTOR']::public.perfil_codigo[]))
  WITH CHECK (public.tem_perfil_na_unidade(unidade_id, ARRAY['GESTOR']::public.perfil_codigo[]));

-- Categorias
CREATE POLICY categorias_select ON public.categorias
  FOR SELECT TO authenticated
  USING (
    public.usuario_ativo_atual()
    AND (
      unidade_id IS NULL
      OR public.tem_perfil_na_unidade(unidade_id, ARRAY['SOLICITANTE', 'MANUTENCAO', 'GESTOR']::public.perfil_codigo[])
    )
  );

CREATE POLICY categorias_insert_gestor ON public.categorias
  FOR INSERT TO authenticated
  WITH CHECK (
    (unidade_id IS NULL AND public.eh_gestor_em_alguma_unidade())
    OR (unidade_id IS NOT NULL AND public.tem_perfil_na_unidade(unidade_id, ARRAY['GESTOR']::public.perfil_codigo[]))
  );

CREATE POLICY categorias_update_gestor ON public.categorias
  FOR UPDATE TO authenticated
  USING (
    (unidade_id IS NULL AND public.eh_gestor_em_alguma_unidade())
    OR (unidade_id IS NOT NULL AND public.tem_perfil_na_unidade(unidade_id, ARRAY['GESTOR']::public.perfil_codigo[]))
  )
  WITH CHECK (
    (unidade_id IS NULL AND public.eh_gestor_em_alguma_unidade())
    OR (unidade_id IS NOT NULL AND public.tem_perfil_na_unidade(unidade_id, ARRAY['GESTOR']::public.perfil_codigo[]))
  );

-- Usuários
CREATE POLICY usuarios_select ON public.usuarios
  FOR SELECT TO authenticated
  USING (id = auth.uid() OR public.compartilha_unidade_com_gestor(id));

CREATE POLICY usuarios_update ON public.usuarios
  FOR UPDATE TO authenticated
  USING (id = auth.uid() OR public.compartilha_unidade_com_gestor(id))
  WITH CHECK (id = auth.uid() OR public.compartilha_unidade_com_gestor(id));

-- Vínculos Usuário x Perfil x Unidade
CREATE POLICY upu_select ON public.usuario_perfis_unidade
  FOR SELECT TO authenticated
  USING (
    usuario_id = auth.uid()
    OR public.tem_perfil_na_unidade(unidade_id, ARRAY['GESTOR']::public.perfil_codigo[])
  );

CREATE POLICY upu_insert_gestor ON public.usuario_perfis_unidade
  FOR INSERT TO authenticated
  WITH CHECK (public.tem_perfil_na_unidade(unidade_id, ARRAY['GESTOR']::public.perfil_codigo[]));

CREATE POLICY upu_update_gestor ON public.usuario_perfis_unidade
  FOR UPDATE TO authenticated
  USING (public.tem_perfil_na_unidade(unidade_id, ARRAY['GESTOR']::public.perfil_codigo[]))
  WITH CHECK (public.tem_perfil_na_unidade(unidade_id, ARRAY['GESTOR']::public.perfil_codigo[]));

CREATE POLICY upu_delete_gestor ON public.usuario_perfis_unidade
  FOR DELETE TO authenticated
  USING (public.tem_perfil_na_unidade(unidade_id, ARRAY['GESTOR']::public.perfil_codigo[]));
