-- ============================================================================
-- Manutix — Fase 3: Máquina de Estados, Responsáveis e Triagem Transacional
-- ============================================================================

CREATE TYPE public.papel_responsavel AS ENUM ('RESPONSAVEL_PRINCIPAL', 'APOIO');

CREATE TABLE public.solicitacao_responsaveis (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  solicitacao_id UUID NOT NULL REFERENCES public.solicitacoes(id) ON DELETE CASCADE,
  tecnico_id UUID NOT NULL REFERENCES public.usuarios(id) ON DELETE RESTRICT,
  atribuido_por_id UUID NOT NULL REFERENCES public.usuarios(id) ON DELETE RESTRICT,
  papel public.papel_responsavel NOT NULL DEFAULT 'RESPONSAVEL_PRINCIPAL',
  ativo BOOLEAN NOT NULL DEFAULT true,
  atribuido_em TIMESTAMPTZ NOT NULL DEFAULT now(),
  encerrado_em TIMESTAMPTZ,
  motivo_troca TEXT
);

CREATE INDEX idx_solicitacao_responsaveis_sol_ativo
  ON public.solicitacao_responsaveis(solicitacao_id, ativo);
CREATE INDEX idx_solicitacao_responsaveis_tec_ativo
  ON public.solicitacao_responsaveis(tecnico_id, ativo);

ALTER TABLE public.solicitacao_responsaveis ENABLE ROW LEVEL SECURITY;

CREATE POLICY solicitacao_responsaveis_select ON public.solicitacao_responsaveis
  FOR SELECT TO authenticated
  USING (public.pode_acessar_solicitacao(solicitacao_id));

CREATE POLICY solicitacao_responsaveis_insert ON public.solicitacao_responsaveis
  FOR INSERT TO authenticated
  WITH CHECK (
    public.tem_perfil_na_unidade(
      (SELECT s.unidade_id FROM public.solicitacoes s WHERE s.id = solicitacao_id),
      ARRAY['MANUTENCAO', 'GESTOR']::public.perfil_codigo[]
    )
  );

CREATE POLICY solicitacao_responsaveis_update ON public.solicitacao_responsaveis
  FOR UPDATE TO authenticated
  USING (
    public.tem_perfil_na_unidade(
      (SELECT s.unidade_id FROM public.solicitacoes s WHERE s.id = solicitacao_id),
      ARRAY['MANUTENCAO', 'GESTOR']::public.perfil_codigo[]
    )
  )
  WITH CHECK (
    public.tem_perfil_na_unidade(
      (SELECT s.unidade_id FROM public.solicitacoes s WHERE s.id = solicitacao_id),
      ARRAY['MANUTENCAO', 'GESTOR']::public.perfil_codigo[]
    )
  );

-- ============================================================================
-- RPC: Transição Segura da Máquina de Estados (Optimistic Locking)
-- ============================================================================

CREATE OR REPLACE FUNCTION public.transicionar_solicitacao(
  p_solicitacao_id UUID,
  p_status_novo public.status_solicitacao,
  p_justificativa TEXT DEFAULT NULL,
  p_status_esperado public.status_solicitacao DEFAULT NULL,
  p_categoria_id UUID DEFAULT NULL,
  p_prioridade_id UUID DEFAULT NULL,
  p_responsavel_id UUID DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_sol public.solicitacoes%ROWTYPE;
  v_is_gestor BOOLEAN;
  v_is_manutencao BOOLEAN;
  v_is_owner BOOLEAN;
  v_justificativa TEXT := NULLIF(trim(COALESCE(p_justificativa, '')), '');
  v_permitido BOOLEAN := false;
  v_novo_responsavel UUID;
BEGIN
  IF v_uid IS NULL OR NOT public.usuario_ativo_atual() THEN
    RAISE EXCEPTION 'UNAUTHORIZED: Usuário não autenticado ou inativo.';
  END IF;

  SELECT * INTO v_sol
  FROM public.solicitacoes
  WHERE id = p_solicitacao_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'NOT_FOUND: Solicitação não encontrada.';
  END IF;

  IF p_status_esperado IS NOT NULL AND v_sol.status <> p_status_esperado THEN
    RAISE EXCEPTION 'CONFLICT: O status desta solicitação foi alterado por outro usuário.';
  END IF;

  v_is_gestor := public.tem_perfil_na_unidade(v_sol.unidade_id, ARRAY['GESTOR']::public.perfil_codigo[]);
  v_is_manutencao := public.tem_perfil_na_unidade(v_sol.unidade_id, ARRAY['MANUTENCAO']::public.perfil_codigo[]);
  v_is_owner := (v_sol.solicitante_id = v_uid);

  IF v_sol.status = p_status_novo THEN
    RAISE EXCEPTION 'INVALID_TRANSITION: A solicitação já se encontra no status %.', p_status_novo;
  END IF;

  -- Matriz de transições da Máquina de Estados
  IF v_sol.status = 'ABERTA' AND p_status_novo = 'EM_ANALISE' THEN
    v_permitido := v_is_gestor;
  ELSIF v_sol.status = 'ABERTA' AND p_status_novo = 'AGUARDANDO_ATENDIMENTO' THEN
    v_permitido := v_is_gestor;
  ELSIF v_sol.status = 'ABERTA' AND p_status_novo = 'EM_EXECUCAO' THEN
    v_permitido := v_is_gestor OR v_is_manutencao;
  ELSIF v_sol.status = 'ABERTA' AND p_status_novo = 'CANCELADA' THEN
    v_permitido := v_is_gestor OR v_is_owner;
  ELSIF v_sol.status = 'EM_ANALISE' AND p_status_novo = 'AGUARDANDO_ATENDIMENTO' THEN
    v_permitido := v_is_gestor;
  ELSIF v_sol.status = 'EM_ANALISE' AND p_status_novo = 'CANCELADA' THEN
    v_permitido := v_is_gestor;
  ELSIF v_sol.status = 'AGUARDANDO_ATENDIMENTO' AND p_status_novo = 'EM_EXECUCAO' THEN
    v_permitido := v_is_gestor OR v_is_manutencao;
  ELSIF v_sol.status = 'AGUARDANDO_ATENDIMENTO' AND p_status_novo = 'CANCELADA' THEN
    v_permitido := v_is_gestor;
  ELSIF v_sol.status = 'EM_EXECUCAO' AND p_status_novo IN ('AGUARDANDO_MATERIAL', 'CONCLUIDA') THEN
    v_permitido := v_is_gestor OR v_is_manutencao;
  ELSIF v_sol.status = 'EM_EXECUCAO' AND p_status_novo = 'CANCELADA' THEN
    v_permitido := v_is_gestor;
  ELSIF v_sol.status = 'AGUARDANDO_MATERIAL' AND p_status_novo = 'EM_EXECUCAO' THEN
    v_permitido := v_is_gestor OR v_is_manutencao;
  ELSIF v_sol.status = 'AGUARDANDO_MATERIAL' AND p_status_novo = 'CANCELADA' THEN
    v_permitido := v_is_gestor;
  ELSIF v_sol.status = 'CONCLUIDA' AND p_status_novo = 'REABERTA' THEN
    v_permitido := v_is_gestor OR v_is_owner;
  ELSIF v_sol.status = 'CANCELADA' AND p_status_novo = 'REABERTA' THEN
    v_permitido := v_is_gestor;
  ELSIF v_sol.status = 'REABERTA' AND p_status_novo = 'AGUARDANDO_ATENDIMENTO' THEN
    v_permitido := v_is_gestor;
  ELSIF v_sol.status = 'REABERTA' AND p_status_novo = 'EM_EXECUCAO' THEN
    v_permitido := v_is_gestor OR v_is_manutencao;
  END IF;

  IF NOT v_permitido THEN
    RAISE EXCEPTION 'FORBIDDEN_TRANSITION: Transição de % para % não permitida para o seu perfil.', v_sol.status, p_status_novo;
  END IF;

  IF p_status_novo IN ('CANCELADA', 'AGUARDANDO_MATERIAL', 'REABERTA') AND v_justificativa IS NULL THEN
    RAISE EXCEPTION 'JUSTIFICATION_REQUIRED: Informe uma justificativa para mudar para %.', p_status_novo;
  END IF;

  v_novo_responsavel := COALESCE(p_responsavel_id, v_sol.responsavel_atual_id);
  IF p_status_novo = 'EM_EXECUCAO' AND v_novo_responsavel IS NULL AND v_is_manutencao THEN
    v_novo_responsavel := v_uid;
  END IF;

  IF v_novo_responsavel IS DISTINCT FROM v_sol.responsavel_atual_id AND v_novo_responsavel IS NOT NULL THEN
    UPDATE public.solicitacao_responsaveis
    SET ativo = false, encerrado_em = now(), motivo_troca = 'Reatribuição durante transição'
    WHERE solicitacao_id = p_solicitacao_id AND ativo = true;

    INSERT INTO public.solicitacao_responsaveis (
      solicitacao_id, tecnico_id, atribuido_por_id, papel, ativo
    )
    VALUES (
      p_solicitacao_id, v_novo_responsavel, v_uid, 'RESPONSAVEL_PRINCIPAL', true
    );
  END IF;

  UPDATE public.solicitacoes
  SET
    status = p_status_novo,
    categoria_id = COALESCE(p_categoria_id, categoria_id),
    prioridade_id = COALESCE(p_prioridade_id, prioridade_id),
    responsavel_atual_id = v_novo_responsavel,
    triado_em = CASE
      WHEN p_status_novo IN ('EM_ANALISE', 'AGUARDANDO_ATENDIMENTO') AND triado_em IS NULL THEN now()
      ELSE triado_em
    END,
    primeiro_atendimento_em = CASE
      WHEN p_status_novo = 'EM_EXECUCAO' AND primeiro_atendimento_em IS NULL THEN now()
      ELSE primeiro_atendimento_em
    END,
    execucao_iniciada_em = CASE
      WHEN p_status_novo = 'EM_EXECUCAO' AND execucao_iniciada_em IS NULL THEN now()
      ELSE execucao_iniciada_em
    END,
    concluido_em = CASE
      WHEN p_status_novo = 'CONCLUIDA' THEN now()
      ELSE concluido_em
    END,
    cancelado_em = CASE
      WHEN p_status_novo = 'CANCELADA' THEN now()
      ELSE cancelado_em
    END,
    motivo_cancelamento = CASE
      WHEN p_status_novo = 'CANCELADA' THEN v_justificativa
      ELSE motivo_cancelamento
    END,
    reaberta_contagem = CASE
      WHEN p_status_novo = 'REABERTA' THEN reaberta_contagem + 1
      ELSE reaberta_contagem
    END
  WHERE id = p_solicitacao_id
  RETURNING * INTO v_sol;

  INSERT INTO public.historico_status (
    solicitacao_id,
    status_anterior,
    status_novo,
    alterado_por_id,
    observacao_justificativa
  )
  VALUES (
    p_solicitacao_id,
    COALESCE(p_status_esperado, v_sol.status),
    p_status_novo,
    v_uid,
    v_justificativa
  );

  RETURN jsonb_build_object(
    'id', v_sol.id,
    'status', v_sol.status,
    'reaberta_contagem', v_sol.reaberta_contagem
  );
END;
$$;

REVOKE ALL ON FUNCTION public.transicionar_solicitacao(UUID, public.status_solicitacao, TEXT, public.status_solicitacao, UUID, UUID, UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.transicionar_solicitacao(UUID, public.status_solicitacao, TEXT, public.status_solicitacao, UUID, UUID, UUID) TO authenticated;

-- ============================================================================
-- RPC: Triagem / Atribuição pelo Gestor
-- ============================================================================

CREATE OR REPLACE FUNCTION public.atualizar_triagem_solicitacao(
  p_solicitacao_id UUID,
  p_categoria_id UUID DEFAULT NULL,
  p_prioridade_id UUID DEFAULT NULL,
  p_responsavel_id UUID DEFAULT NULL,
  p_status_novo public.status_solicitacao DEFAULT NULL,
  p_justificativa TEXT DEFAULT NULL,
  p_status_esperado public.status_solicitacao DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_sol public.solicitacoes%ROWTYPE;
  v_status_anterior public.status_solicitacao;
  v_justificativa TEXT := NULLIF(trim(COALESCE(p_justificativa, '')), '');
  v_res JSONB;
BEGIN
  IF v_uid IS NULL OR NOT public.usuario_ativo_atual() THEN
    RAISE EXCEPTION 'UNAUTHORIZED: Usuário não autenticado ou inativo.';
  END IF;

  SELECT * INTO v_sol
  FROM public.solicitacoes
  WHERE id = p_solicitacao_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'NOT_FOUND: Solicitação não encontrada.';
  END IF;

  IF NOT public.tem_perfil_na_unidade(v_sol.unidade_id, ARRAY['GESTOR']::public.perfil_codigo[]) THEN
    RAISE EXCEPTION 'FORBIDDEN: Apenas o Gestor da unidade pode realizar triagem.';
  END IF;

  IF p_status_esperado IS NOT NULL AND v_sol.status <> p_status_esperado THEN
    RAISE EXCEPTION 'CONFLICT: O status desta solicitação foi alterado por outro usuário.';
  END IF;

  v_status_anterior := v_sol.status;

  IF p_status_novo IS NOT NULL AND p_status_novo <> v_sol.status THEN
    v_res := public.transicionar_solicitacao(
      p_solicitacao_id,
      p_status_novo,
      v_justificativa,
      p_status_esperado,
      p_categoria_id,
      p_prioridade_id,
      p_responsavel_id
    );
    RETURN v_res;
  END IF;

  IF p_responsavel_id IS NOT NULL AND p_responsavel_id IS DISTINCT FROM v_sol.responsavel_atual_id THEN
    UPDATE public.solicitacao_responsaveis
    SET ativo = false, encerrado_em = now(), motivo_troca = COALESCE(v_justificativa, 'Reatribuição na triagem')
    WHERE solicitacao_id = p_solicitacao_id AND ativo = true;

    INSERT INTO public.solicitacao_responsaveis (
      solicitacao_id, tecnico_id, atribuido_por_id, papel, ativo
    )
    VALUES (
      p_solicitacao_id, p_responsavel_id, v_uid, 'RESPONSAVEL_PRINCIPAL', true
    );
  END IF;

  UPDATE public.solicitacoes
  SET
    categoria_id = COALESCE(p_categoria_id, categoria_id),
    prioridade_id = COALESCE(p_prioridade_id, prioridade_id),
    responsavel_atual_id = COALESCE(p_responsavel_id, responsavel_atual_id),
    triado_em = COALESCE(triado_em, now())
  WHERE id = p_solicitacao_id
  RETURNING * INTO v_sol;

  IF p_responsavel_id IS NOT NULL AND p_responsavel_id IS DISTINCT FROM v_sol.responsavel_atual_id THEN
    INSERT INTO public.historico_status (
      solicitacao_id, status_anterior, status_novo, alterado_por_id, observacao_justificativa
    )
    VALUES (
      p_solicitacao_id, v_status_anterior, v_sol.status, v_uid, COALESCE(v_justificativa, 'Responsável técnico atualizado na triagem.')
    );
  END IF;

  RETURN jsonb_build_object(
    'id', v_sol.id,
    'status', v_sol.status,
    'reaberta_contagem', v_sol.reaberta_contagem
  );
END;
$$;

REVOKE ALL ON FUNCTION public.atualizar_triagem_solicitacao(UUID, UUID, UUID, UUID, public.status_solicitacao, TEXT, public.status_solicitacao) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.atualizar_triagem_solicitacao(UUID, UUID, UUID, UUID, public.status_solicitacao, TEXT, public.status_solicitacao) TO authenticated;
