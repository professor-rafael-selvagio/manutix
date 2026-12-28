-- ============================================================================
-- Manutix — Fase 2: Solicitações, Histórico Imutável, Anexos e Storage RLS
-- ============================================================================

CREATE TYPE public.status_solicitacao AS ENUM (
  'ABERTA',
  'EM_ANALISE',
  'AGUARDANDO_ATENDIMENTO',
  'EM_EXECUCAO',
  'AGUARDANDO_MATERIAL',
  'CONCLUIDA',
  'CANCELADA',
  'REABERTA'
);

CREATE TYPE public.contexto_anexo AS ENUM (
  'ABERTURA',
  'DIAGNOSTICO',
  'EXECUCAO_EVIDENCIA',
  'COMENTARIO'
);

CREATE TYPE public.tipo_arquivo AS ENUM (
  'IMAGEM',
  'VIDEO',
  'DOCUMENTO'
);

-- Sequência anual segura para geração do protocolo MNX-AAAA-NNNNNN
CREATE TABLE public.protocolo_sequencias (
  ano INT PRIMARY KEY,
  ultimo_numero INT NOT NULL DEFAULT 0
);

ALTER TABLE public.protocolo_sequencias ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.gerar_protocolo_solicitacao()
RETURNS VARCHAR(20)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_ano INT := EXTRACT(YEAR FROM now())::INT;
  v_seq INT;
BEGIN
  INSERT INTO public.protocolo_sequencias (ano, ultimo_numero)
  VALUES (v_ano, 1)
  ON CONFLICT (ano) DO UPDATE
    SET ultimo_numero = public.protocolo_sequencias.ultimo_numero + 1
  RETURNING ultimo_numero INTO v_seq;

  RETURN format('MNX-%s-%s', v_ano, lpad(v_seq::TEXT, 6, '0'));
END;
$$;

REVOKE ALL ON FUNCTION public.gerar_protocolo_solicitacao() FROM PUBLIC, anon, authenticated;

-- Tabela principal de Solicitações
CREATE TABLE public.solicitacoes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  protocolo VARCHAR(20) UNIQUE NOT NULL DEFAULT public.gerar_protocolo_solicitacao(),
  unidade_id UUID NOT NULL REFERENCES public.unidades(id) ON DELETE RESTRICT,
  setor_id UUID NOT NULL REFERENCES public.setores(id) ON DELETE RESTRICT,
  local_id UUID NOT NULL REFERENCES public.locais(id) ON DELETE RESTRICT,
  solicitante_id UUID NOT NULL REFERENCES public.usuarios(id) ON DELETE RESTRICT,
  categoria_id UUID REFERENCES public.categorias(id) ON DELETE RESTRICT,
  prioridade_id UUID REFERENCES public.prioridades(id) ON DELETE RESTRICT,
  responsavel_atual_id UUID REFERENCES public.usuarios(id) ON DELETE RESTRICT,
  titulo VARCHAR(160) NOT NULL,
  descricao TEXT NOT NULL,
  complemento_local VARCHAR(200),
  status public.status_solicitacao NOT NULL DEFAULT 'ABERTA',
  aberto_em TIMESTAMPTZ NOT NULL DEFAULT now(),
  triado_em TIMESTAMPTZ,
  primeiro_atendimento_em TIMESTAMPTZ,
  execucao_iniciada_em TIMESTAMPTZ,
  concluido_em TIMESTAMPTZ,
  cancelado_em TIMESTAMPTZ,
  motivo_cancelamento TEXT,
  reaberta_contagem INT NOT NULL DEFAULT 0,
  criado_em TIMESTAMPTZ NOT NULL DEFAULT now(),
  atualizado_em TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_solicitacoes_unidade_status_prio_aberto
  ON public.solicitacoes(unidade_id, status, prioridade_id, aberto_em DESC);
CREATE INDEX idx_solicitacoes_solicitante_aberto
  ON public.solicitacoes(solicitante_id, aberto_em DESC);
CREATE INDEX idx_solicitacoes_responsavel_status
  ON public.solicitacoes(responsavel_atual_id, status);
CREATE INDEX idx_solicitacoes_local_categoria_aberto
  ON public.solicitacoes(local_id, categoria_id, aberto_em DESC);
CREATE INDEX idx_solicitacoes_titulo_trgm
  ON public.solicitacoes USING gin (titulo gin_trgm_ops);
CREATE INDEX idx_solicitacoes_descricao_trgm
  ON public.solicitacoes USING gin (descricao gin_trgm_ops);

CREATE TRIGGER trg_solicitacoes_atualizado_em
  BEFORE UPDATE ON public.solicitacoes
  FOR EACH ROW EXECUTE FUNCTION public.set_atualizado_em();

-- Tabela Append-Only de Histórico de Status
CREATE TABLE public.historico_status (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  solicitacao_id UUID NOT NULL REFERENCES public.solicitacoes(id) ON DELETE CASCADE,
  status_anterior public.status_solicitacao,
  status_novo public.status_solicitacao NOT NULL,
  alterado_por_id UUID NOT NULL REFERENCES public.usuarios(id) ON DELETE RESTRICT,
  observacao_justificativa TEXT,
  criado_em TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_historico_status_solicitacao
  ON public.historico_status(solicitacao_id, criado_em ASC);

CREATE OR REPLACE FUNCTION public.bloquear_mutacao_historico_status()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  RAISE EXCEPTION 'historico_status é imutável (append-only); UPDATE e DELETE não são permitidos.';
END;
$$;

CREATE TRIGGER trg_historico_status_imutavel
  BEFORE UPDATE OR DELETE ON public.historico_status
  FOR EACH ROW EXECUTE FUNCTION public.bloquear_mutacao_historico_status();

CREATE OR REPLACE FUNCTION public.registrar_historico_inicial_solicitacao()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.historico_status (
    solicitacao_id,
    status_anterior,
    status_novo,
    alterado_por_id,
    observacao_justificativa
  )
  VALUES (
    NEW.id,
    NULL,
    NEW.status,
    NEW.solicitante_id,
    'Solicitação registrada pelo colaborador.'
  );
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_solicitacoes_historico_inicial
  AFTER INSERT ON public.solicitacoes
  FOR EACH ROW EXECUTE FUNCTION public.registrar_historico_inicial_solicitacao();

-- Tabela de Anexos (Mídias)
CREATE TABLE public.anexos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  solicitacao_id UUID NOT NULL REFERENCES public.solicitacoes(id) ON DELETE CASCADE,
  enviado_por_id UUID NOT NULL REFERENCES public.usuarios(id) ON DELETE RESTRICT,
  contexto public.contexto_anexo NOT NULL DEFAULT 'ABERTURA',
  tipo_arquivo public.tipo_arquivo NOT NULL,
  chave_storage TEXT UNIQUE NOT NULL,
  thumbnail_chave TEXT,
  nome_original VARCHAR(255) NOT NULL,
  mime_type VARCHAR(100) NOT NULL,
  tamanho_bytes BIGINT NOT NULL CHECK (tamanho_bytes > 0 AND tamanho_bytes <= 52428800),
  largura_px INT,
  altura_px INT,
  duracao_segundos INT CHECK (duracao_segundos IS NULL OR (duracao_segundos >= 0 AND duracao_segundos <= 30)),
  criado_em TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_anexos_solicitacao_contexto
  ON public.anexos(solicitacao_id, contexto, criado_em ASC);

-- ============================================================================
-- Funções Auxiliares de Acesso e Alerta de Duplicidade (D3)
-- ============================================================================

CREATE OR REPLACE FUNCTION public.pode_acessar_solicitacao(p_solicitacao_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.solicitacoes s
    WHERE s.id = p_solicitacao_id
      AND public.usuario_ativo_atual()
      AND (
        s.solicitante_id = auth.uid()
        OR public.tem_perfil_na_unidade(
          s.unidade_id,
          ARRAY['MANUTENCAO', 'GESTOR']::public.perfil_codigo[]
        )
      )
  );
$$;

REVOKE ALL ON FUNCTION public.pode_acessar_solicitacao(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.pode_acessar_solicitacao(UUID) TO authenticated;

CREATE OR REPLACE FUNCTION public.contar_solicitacoes_abertas_local(p_local_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_unidade_id UUID;
  v_total INT;
  v_categorias TEXT[];
BEGIN
  SELECT l.unidade_id INTO v_unidade_id
  FROM public.locais l
  WHERE l.id = p_local_id;

  IF v_unidade_id IS NULL THEN
    RETURN jsonb_build_object('total_abertas', 0, 'categorias', '[]'::jsonb);
  END IF;

  IF NOT public.tem_perfil_na_unidade(
    v_unidade_id,
    ARRAY['SOLICITANTE', 'MANUTENCAO', 'GESTOR']::public.perfil_codigo[]
  ) THEN
    RAISE EXCEPTION 'Sem permissão para consultar este local.';
  END IF;

  SELECT
    count(*)::INT,
    COALESCE(
      array_agg(DISTINCT c.nome) FILTER (WHERE c.nome IS NOT NULL),
      '{}'::TEXT[]
    )
  INTO v_total, v_categorias
  FROM public.solicitacoes s
  LEFT JOIN public.categorias c ON c.id = s.categoria_id
  WHERE s.local_id = p_local_id
    AND s.status NOT IN ('CONCLUIDA', 'CANCELADA');

  RETURN jsonb_build_object(
    'total_abertas', COALESCE(v_total, 0),
    'categorias', to_jsonb(COALESCE(v_categorias, '{}'::TEXT[]))
  );
END;
$$;

REVOKE ALL ON FUNCTION public.contar_solicitacoes_abertas_local(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.contar_solicitacoes_abertas_local(UUID) TO authenticated;

-- ============================================================================
-- RLS: solicitacoes, historico_status, anexos e storage.objects
-- ============================================================================

ALTER TABLE public.solicitacoes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.historico_status ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.anexos ENABLE ROW LEVEL SECURITY;

CREATE POLICY solicitacoes_select ON public.solicitacoes
  FOR SELECT TO authenticated
  USING (
    public.usuario_ativo_atual()
    AND (
      solicitante_id = auth.uid()
      OR public.tem_perfil_na_unidade(
        unidade_id,
        ARRAY['MANUTENCAO', 'GESTOR']::public.perfil_codigo[]
      )
    )
  );

CREATE POLICY solicitacoes_insert ON public.solicitacoes
  FOR INSERT TO authenticated
  WITH CHECK (
    solicitante_id = auth.uid()
    AND public.tem_perfil_na_unidade(
      unidade_id,
      ARRAY['SOLICITANTE', 'MANUTENCAO', 'GESTOR']::public.perfil_codigo[]
    )
  );

CREATE POLICY solicitacoes_update ON public.solicitacoes
  FOR UPDATE TO authenticated
  USING (
    public.tem_perfil_na_unidade(
      unidade_id,
      ARRAY['MANUTENCAO', 'GESTOR']::public.perfil_codigo[]
    )
  )
  WITH CHECK (
    public.tem_perfil_na_unidade(
      unidade_id,
      ARRAY['MANUTENCAO', 'GESTOR']::public.perfil_codigo[]
    )
  );

CREATE POLICY historico_status_select ON public.historico_status
  FOR SELECT TO authenticated
  USING (public.pode_acessar_solicitacao(solicitacao_id));

CREATE POLICY historico_status_insert ON public.historico_status
  FOR INSERT TO authenticated
  WITH CHECK (
    alterado_por_id = auth.uid()
    AND public.pode_acessar_solicitacao(solicitacao_id)
  );

CREATE POLICY anexos_select ON public.anexos
  FOR SELECT TO authenticated
  USING (public.pode_acessar_solicitacao(solicitacao_id));

CREATE POLICY anexos_insert ON public.anexos
  FOR INSERT TO authenticated
  WITH CHECK (
    enviado_por_id = auth.uid()
    AND public.pode_acessar_solicitacao(solicitacao_id)
  );

-- Storage RLS no bucket privado 'solicitacoes-midia'
-- Padrão obrigatório de chave: unidades/{unidade_id}/solicitacoes/{solicitacao_id}/{arquivo}
CREATE POLICY storage_midia_insert ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'solicitacoes-midia'
    AND (storage.foldername(name))[1] = 'unidades'
    AND (storage.foldername(name))[3] = 'solicitacoes'
    AND (storage.foldername(name))[2] ~ '^[0-9a-fA-F-]{36}$'
    AND public.tem_perfil_na_unidade(
      ((storage.foldername(name))[2])::UUID,
      ARRAY['SOLICITANTE', 'MANUTENCAO', 'GESTOR']::public.perfil_codigo[]
    )
  );

CREATE POLICY storage_midia_select ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'solicitacoes-midia'
    AND (storage.foldername(name))[1] = 'unidades'
    AND (storage.foldername(name))[3] = 'solicitacoes'
    AND (storage.foldername(name))[4] ~ '^[0-9a-fA-F-]{36}$'
    AND public.pode_acessar_solicitacao(((storage.foldername(name))[4])::UUID)
  );
