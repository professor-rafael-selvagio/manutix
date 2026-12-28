-- ============================================================================
-- Manutix — Fase 5: Comentários (Público/Interno) e Notificações In-App
-- ============================================================================

CREATE TYPE public.canal_notificacao AS ENUM ('IN_APP', 'EMAIL', 'PUSH');
CREATE TYPE public.status_entrega_notificacao AS ENUM ('PENDENTE', 'ENVIADA', 'FALHA');

CREATE TABLE public.comentarios (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  solicitacao_id UUID NOT NULL REFERENCES public.solicitacoes(id) ON DELETE CASCADE,
  autor_id UUID NOT NULL REFERENCES public.usuarios(id) ON DELETE RESTRICT,
  mensagem TEXT NOT NULL CHECK (length(trim(mensagem)) >= 1),
  interno BOOLEAN NOT NULL DEFAULT false,
  criado_em TIMESTAMPTZ NOT NULL DEFAULT now(),
  atualizado_em TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_comentarios_solicitacao
  ON public.comentarios(solicitacao_id, criado_em ASC);

CREATE TRIGGER trg_comentarios_atualizado_em
  BEFORE UPDATE ON public.comentarios
  FOR EACH ROW EXECUTE FUNCTION public.set_atualizado_em();

CREATE TABLE public.notificacoes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  usuario_id UUID NOT NULL REFERENCES public.usuarios(id) ON DELETE CASCADE,
  solicitacao_id UUID REFERENCES public.solicitacoes(id) ON DELETE CASCADE,
  tipo_evento VARCHAR(60) NOT NULL,
  titulo VARCHAR(160) NOT NULL,
  resumo TEXT NOT NULL,
  canal public.canal_notificacao NOT NULL DEFAULT 'IN_APP',
  lida BOOLEAN NOT NULL DEFAULT false,
  lida_em TIMESTAMPTZ,
  status_entrega public.status_entrega_notificacao NOT NULL DEFAULT 'ENVIADA',
  erro_detalhe TEXT,
  criado_em TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_notificacoes_usuario_lida_criado
  ON public.notificacoes(usuario_id, lida, criado_em DESC);

-- ============================================================================
-- RLS: comentarios (isolamento de notas internas) e notificacoes
-- ============================================================================

ALTER TABLE public.comentarios ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notificacoes ENABLE ROW LEVEL SECURITY;

CREATE POLICY comentarios_select ON public.comentarios
  FOR SELECT TO authenticated
  USING (
    public.pode_acessar_solicitacao(solicitacao_id)
    AND (
      interno = false
      OR public.tem_perfil_na_unidade(
        (SELECT s.unidade_id FROM public.solicitacoes s WHERE s.id = solicitacao_id),
        ARRAY['MANUTENCAO', 'GESTOR']::public.perfil_codigo[]
      )
    )
  );

CREATE POLICY comentarios_insert ON public.comentarios
  FOR INSERT TO authenticated
  WITH CHECK (
    autor_id = auth.uid()
    AND public.pode_acessar_solicitacao(solicitacao_id)
    AND (
      interno = false
      OR public.tem_perfil_na_unidade(
        (SELECT s.unidade_id FROM public.solicitacoes s WHERE s.id = solicitacao_id),
        ARRAY['MANUTENCAO', 'GESTOR']::public.perfil_codigo[]
      )
    )
  );

CREATE POLICY notificacoes_select ON public.notificacoes
  FOR SELECT TO authenticated
  USING (usuario_id = auth.uid());

CREATE POLICY notificacoes_update ON public.notificacoes
  FOR UPDATE TO authenticated
  USING (usuario_id = auth.uid())
  WITH CHECK (usuario_id = auth.uid());

-- ============================================================================
-- Triggers de Notificações In-App
-- ============================================================================

CREATE OR REPLACE FUNCTION public.notificar_nova_solicitacao()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.notificacoes (usuario_id, solicitacao_id, tipo_evento, titulo, resumo)
  SELECT DISTINCT upu.usuario_id,
    NEW.id,
    'SOLICITACAO_CRIADA',
    format('Nova solicitação %s', NEW.protocolo),
    NEW.titulo
  FROM public.usuario_perfis_unidade upu
  JOIN public.perfis p ON p.id = upu.perfil_id
  JOIN public.usuarios u ON u.id = upu.usuario_id
  WHERE upu.unidade_id = NEW.unidade_id
    AND upu.ativo = true
    AND u.ativo = true
    AND p.codigo = 'GESTOR'
    AND upu.usuario_id <> NEW.solicitante_id;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.notificar_nova_solicitacao() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER trg_notificar_nova_solicitacao
  AFTER INSERT ON public.solicitacoes
  FOR EACH ROW EXECUTE FUNCTION public.notificar_nova_solicitacao();

CREATE OR REPLACE FUNCTION public.notificar_atribuicao_responsavel()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_sol public.solicitacoes%ROWTYPE;
BEGIN
  IF NEW.ativo = false OR NEW.tecnico_id = NEW.atribuido_por_id THEN
    RETURN NEW;
  END IF;

  SELECT * INTO v_sol FROM public.solicitacoes WHERE id = NEW.solicitacao_id;
  IF NOT FOUND THEN
    RETURN NEW;
  END IF;

  INSERT INTO public.notificacoes (usuario_id, solicitacao_id, tipo_evento, titulo, resumo)
  VALUES (
    NEW.tecnico_id,
    NEW.solicitacao_id,
    'ATRIBUIDA',
    format('Demanda atribuída: %s', v_sol.protocolo),
    v_sol.titulo
  );

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.notificar_atribuicao_responsavel() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER trg_notificar_atribuicao
  AFTER INSERT ON public.solicitacao_responsaveis
  FOR EACH ROW EXECUTE FUNCTION public.notificar_atribuicao_responsavel();

CREATE OR REPLACE FUNCTION public.notificar_mudanca_status()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_sol public.solicitacoes%ROWTYPE;
BEGIN
  IF NEW.status_anterior IS NULL THEN
    RETURN NEW;
  END IF;

  SELECT * INTO v_sol FROM public.solicitacoes WHERE id = NEW.solicitacao_id;
  IF NOT FOUND THEN
    RETURN NEW;
  END IF;

  IF v_sol.solicitante_id <> NEW.alterado_por_id THEN
    INSERT INTO public.notificacoes (usuario_id, solicitacao_id, tipo_evento, titulo, resumo)
    VALUES (
      v_sol.solicitante_id,
      NEW.solicitacao_id,
      CASE WHEN NEW.status_novo = 'CONCLUIDA' THEN 'CONCLUIDA' ELSE 'STATUS_ALTERADO' END,
      format('Atualização em %s: %s', v_sol.protocolo, NEW.status_novo),
      COALESCE(NEW.observacao_justificativa, v_sol.titulo)
    );
  END IF;

  IF NEW.status_novo = 'REABERTA' THEN
    INSERT INTO public.notificacoes (usuario_id, solicitacao_id, tipo_evento, titulo, resumo)
    SELECT DISTINCT alvo_id,
      NEW.solicitacao_id,
      'REABERTA',
      format('Solicitação reaberta: %s', v_sol.protocolo),
      COALESCE(NEW.observacao_justificativa, v_sol.titulo)
    FROM (
      SELECT upu.usuario_id AS alvo_id
      FROM public.usuario_perfis_unidade upu
      JOIN public.perfis p ON p.id = upu.perfil_id
      WHERE upu.unidade_id = v_sol.unidade_id AND upu.ativo = true AND p.codigo = 'GESTOR'
      UNION ALL
      SELECT v_sol.responsavel_atual_id AS alvo_id WHERE v_sol.responsavel_atual_id IS NOT NULL
    ) alvos
    WHERE alvo_id <> NEW.alterado_por_id;
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.notificar_mudanca_status() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER trg_notificar_mudanca_status
  AFTER INSERT ON public.historico_status
  FOR EACH ROW EXECUTE FUNCTION public.notificar_mudanca_status();

CREATE OR REPLACE FUNCTION public.notificar_novo_comentario()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_sol public.solicitacoes%ROWTYPE;
BEGIN
  SELECT * INTO v_sol FROM public.solicitacoes WHERE id = NEW.solicitacao_id;
  IF NOT FOUND THEN
    RETURN NEW;
  END IF;

  IF NEW.interno = false THEN
    IF v_sol.solicitante_id <> NEW.autor_id THEN
      INSERT INTO public.notificacoes (usuario_id, solicitacao_id, tipo_evento, titulo, resumo)
      VALUES (
        v_sol.solicitante_id,
        NEW.solicitacao_id,
        'NOVO_COMENTARIO',
        format('Novo comentário em %s', v_sol.protocolo),
        left(NEW.mensagem, 160)
      );
    END IF;
  END IF;

  IF v_sol.responsavel_atual_id IS NOT NULL AND v_sol.responsavel_atual_id <> NEW.autor_id THEN
    INSERT INTO public.notificacoes (usuario_id, solicitacao_id, tipo_evento, titulo, resumo)
    VALUES (
      v_sol.responsavel_atual_id,
      NEW.solicitacao_id,
      'NOVO_COMENTARIO',
      format('Novo comentário em %s', v_sol.protocolo),
      left(NEW.mensagem, 160)
    );
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.notificar_novo_comentario() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER trg_notificar_comentario
  AFTER INSERT ON public.comentarios
  FOR EACH ROW EXECUTE FUNCTION public.notificar_novo_comentario();
