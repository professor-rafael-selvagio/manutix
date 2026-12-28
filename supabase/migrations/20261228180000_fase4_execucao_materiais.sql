-- ============================================================================
-- Manutix — Fase 4: Execução Técnica, Materiais Utilizados e Auto-Atribuição
-- ============================================================================

CREATE TABLE public.servicos_executados (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  solicitacao_id UUID NOT NULL REFERENCES public.solicitacoes(id) ON DELETE CASCADE,
  tecnico_id UUID NOT NULL REFERENCES public.usuarios(id) ON DELETE RESTRICT,
  diagnostico_tecnico TEXT NOT NULL,
  solucao_aplicada TEXT NOT NULL,
  causa_identificada VARCHAR(120),
  iniciado_em TIMESTAMPTZ NOT NULL DEFAULT now(),
  finalizado_em TIMESTAMPTZ,
  tempo_efetivo_minutos INT CHECK (tempo_efetivo_minutos IS NULL OR tempo_efetivo_minutos >= 0),
  observacoes_finais TEXT,
  criado_em TIMESTAMPTZ NOT NULL DEFAULT now(),
  atualizado_em TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_servicos_executados_solicitacao
  ON public.servicos_executados(solicitacao_id, criado_em DESC);

CREATE TRIGGER trg_servicos_executados_atualizado_em
  BEFORE UPDATE ON public.servicos_executados
  FOR EACH ROW EXECUTE FUNCTION public.set_atualizado_em();

CREATE TABLE public.materiais_utilizados (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  servico_executado_id UUID NOT NULL REFERENCES public.servicos_executados(id) ON DELETE CASCADE,
  solicitacao_id UUID NOT NULL REFERENCES public.solicitacoes(id) ON DELETE CASCADE,
  descricao_material VARCHAR(160) NOT NULL,
  quantidade NUMERIC(10,2) NOT NULL CHECK (quantidade > 0),
  unidade_medida VARCHAR(10) NOT NULL CHECK (unidade_medida IN ('UN', 'M', 'M2', 'KG', 'L', 'CX', 'PAR')),
  codigo_interno VARCHAR(60),
  observacao TEXT,
  criado_em TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_materiais_servico ON public.materiais_utilizados(servico_executado_id);
CREATE INDEX idx_materiais_solicitacao ON public.materiais_utilizados(solicitacao_id);
CREATE INDEX idx_materiais_descricao_trgm ON public.materiais_utilizados USING gin (descricao_material gin_trgm_ops);

ALTER TABLE public.anexos
  ADD COLUMN IF NOT EXISTS servico_executado_id UUID REFERENCES public.servicos_executados(id) ON DELETE SET NULL;

-- ============================================================================
-- RLS: servicos_executados e materiais_utilizados
-- ============================================================================

ALTER TABLE public.servicos_executados ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.materiais_utilizados ENABLE ROW LEVEL SECURITY;

CREATE POLICY servicos_executados_select ON public.servicos_executados
  FOR SELECT TO authenticated
  USING (public.pode_acessar_solicitacao(solicitacao_id));

CREATE POLICY servicos_executados_insert ON public.servicos_executados
  FOR INSERT TO authenticated
  WITH CHECK (
    public.tem_perfil_na_unidade(
      (SELECT s.unidade_id FROM public.solicitacoes s WHERE s.id = solicitacao_id),
      ARRAY['MANUTENCAO', 'GESTOR']::public.perfil_codigo[]
    )
  );

CREATE POLICY servicos_executados_update ON public.servicos_executados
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

CREATE POLICY materiais_utilizados_select ON public.materiais_utilizados
  FOR SELECT TO authenticated
  USING (public.pode_acessar_solicitacao(solicitacao_id));

CREATE POLICY materiais_utilizados_insert ON public.materiais_utilizados
  FOR INSERT TO authenticated
  WITH CHECK (
    public.tem_perfil_na_unidade(
      (SELECT s.unidade_id FROM public.solicitacoes s WHERE s.id = solicitacao_id),
      ARRAY['MANUTENCAO', 'GESTOR']::public.perfil_codigo[]
    )
  );

CREATE POLICY materiais_utilizados_delete ON public.materiais_utilizados
  FOR DELETE TO authenticated
  USING (
    public.tem_perfil_na_unidade(
      (SELECT s.unidade_id FROM public.solicitacoes s WHERE s.id = solicitacao_id),
      ARRAY['MANUTENCAO', 'GESTOR']::public.perfil_codigo[]
    )
  );

-- ============================================================================
-- RPC: Assumir Solicitação (Auto-atribuição D2)
-- ============================================================================

CREATE OR REPLACE FUNCTION public.assumir_solicitacao(
  p_solicitacao_id UUID,
  p_iniciar_execucao BOOLEAN DEFAULT false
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
  v_status_novo public.status_solicitacao;
  v_permite_auto BOOLEAN;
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

  IF NOT public.tem_perfil_na_unidade(
    v_sol.unidade_id,
    ARRAY['MANUTENCAO', 'GESTOR']::public.perfil_codigo[]
  ) THEN
    RAISE EXCEPTION 'FORBIDDEN: Apenas Equipe de Manutenção ou Gestor podem assumir demandas.';
  END IF;

  SELECT COALESCE((u.configuracoes_json ->> 'permitir_auto_atribuicao')::BOOLEAN, true)
  INTO v_permite_auto
  FROM public.unidades u
  WHERE u.id = v_sol.unidade_id;

  IF NOT v_permite_auto AND NOT public.tem_perfil_na_unidade(v_sol.unidade_id, ARRAY['GESTOR']::public.perfil_codigo[]) THEN
    RAISE EXCEPTION 'FORBIDDEN: Auto-atribuição desabilitada nesta unidade.';
  END IF;

  IF v_sol.status NOT IN ('ABERTA', 'EM_ANALISE', 'AGUARDANDO_ATENDIMENTO', 'REABERTA') THEN
    RAISE EXCEPTION 'INVALID_TRANSITION: Não é possível assumir uma solicitação no status %.', v_sol.status;
  END IF;

  IF v_sol.responsavel_atual_id IS NOT NULL AND v_sol.responsavel_atual_id <> v_uid THEN
    RAISE EXCEPTION 'CONFLICT: Esta solicitação já possui um responsável atribuído.';
  END IF;

  v_status_anterior := v_sol.status;

  IF p_iniciar_execucao THEN
    v_status_novo := 'EM_EXECUCAO';
  ELSIF v_sol.status IN ('ABERTA', 'EM_ANALISE', 'REABERTA') THEN
    v_status_novo := 'AGUARDANDO_ATENDIMENTO';
  ELSE
    v_status_novo := v_sol.status;
  END IF;

  UPDATE public.solicitacao_responsaveis
  SET ativo = false, encerrado_em = now(), motivo_troca = 'Assumida pela equipe'
  WHERE solicitacao_id = p_solicitacao_id AND ativo = true;

  INSERT INTO public.solicitacao_responsaveis (
    solicitacao_id, tecnico_id, atribuido_por_id, papel, ativo
  )
  VALUES (
    p_solicitacao_id, v_uid, v_uid, 'RESPONSAVEL_PRINCIPAL', true
  );

  UPDATE public.solicitacoes
  SET
    responsavel_atual_id = v_uid,
    status = v_status_novo,
    primeiro_atendimento_em = CASE
      WHEN v_status_novo = 'EM_EXECUCAO' AND primeiro_atendimento_em IS NULL THEN now()
      ELSE primeiro_atendimento_em
    END,
    execucao_iniciada_em = CASE
      WHEN v_status_novo = 'EM_EXECUCAO' AND execucao_iniciada_em IS NULL THEN now()
      ELSE execucao_iniciada_em
    END
  WHERE id = p_solicitacao_id
  RETURNING * INTO v_sol;

  INSERT INTO public.historico_status (
    solicitacao_id, status_anterior, status_novo, alterado_por_id, observacao_justificativa
  )
  VALUES (
    p_solicitacao_id,
    v_status_anterior,
    v_sol.status,
    v_uid,
    CASE
      WHEN p_iniciar_execucao THEN 'Solicitação assumida e atendimento iniciado.'
      ELSE 'Solicitação assumida pelo técnico.'
    END
  );

  RETURN jsonb_build_object('id', v_sol.id, 'status', v_sol.status, 'responsavel_atual_id', v_sol.responsavel_atual_id);
END;
$$;

REVOKE ALL ON FUNCTION public.assumir_solicitacao(UUID, BOOLEAN) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.assumir_solicitacao(UUID, BOOLEAN) TO authenticated;

-- ============================================================================
-- RPC: Concluir Solicitação com Diagnóstico, Solução e Materiais
-- ============================================================================

CREATE OR REPLACE FUNCTION public.concluir_solicitacao(
  p_solicitacao_id UUID,
  p_diagnostico_tecnico TEXT,
  p_solucao_aplicada TEXT,
  p_causa_identificada TEXT DEFAULT NULL,
  p_tempo_efetivo_minutos INT DEFAULT NULL,
  p_observacoes_finais TEXT DEFAULT NULL,
  p_materiais JSONB DEFAULT '[]'::jsonb,
  p_status_esperado public.status_solicitacao DEFAULT 'EM_EXECUCAO'
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_sol public.solicitacoes%ROWTYPE;
  v_diag TEXT := trim(COALESCE(p_diagnostico_tecnico, ''));
  v_solucao TEXT := trim(COALESCE(p_solucao_aplicada, ''));
  v_servico_id UUID;
  v_item JSONB;
BEGIN
  IF v_uid IS NULL OR NOT public.usuario_ativo_atual() THEN
    RAISE EXCEPTION 'UNAUTHORIZED: Usuário não autenticado ou inativo.';
  END IF;

  IF length(v_diag) < 5 OR length(v_solucao) < 5 THEN
    RAISE EXCEPTION 'DIAGNOSTIC_REQUIRED: Diagnóstico técnico e solução aplicada são obrigatórios (mínimo 5 caracteres).';
  END IF;

  SELECT * INTO v_sol
  FROM public.solicitacoes
  WHERE id = p_solicitacao_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'NOT_FOUND: Solicitação não encontrada.';
  END IF;

  IF NOT public.tem_perfil_na_unidade(
    v_sol.unidade_id,
    ARRAY['MANUTENCAO', 'GESTOR']::public.perfil_codigo[]
  ) THEN
    RAISE EXCEPTION 'FORBIDDEN: Apenas Equipe de Manutenção ou Gestor podem concluir atendimentos.';
  END IF;

  IF p_status_esperado IS NOT NULL AND v_sol.status <> p_status_esperado THEN
    RAISE EXCEPTION 'CONFLICT: O status desta solicitação foi alterado por outro usuário.';
  END IF;

  IF v_sol.status <> 'EM_EXECUCAO' THEN
    RAISE EXCEPTION 'INVALID_TRANSITION: A solicitação precisa estar Em Execução para ser concluída.';
  END IF;

  INSERT INTO public.servicos_executados (
    solicitacao_id,
    tecnico_id,
    diagnostico_tecnico,
    solucao_aplicada,
    causa_identificada,
    iniciado_em,
    finalizado_em,
    tempo_efetivo_minutos,
    observacoes_finais
  )
  VALUES (
    p_solicitacao_id,
    v_uid,
    v_diag,
    v_solucao,
    NULLIF(trim(COALESCE(p_causa_identificada, '')), ''),
    COALESCE(v_sol.execucao_iniciada_em, now()),
    now(),
    p_tempo_efetivo_minutos,
    NULLIF(trim(COALESCE(p_observacoes_finais, '')), '')
  )
  RETURNING id INTO v_servico_id;

  IF p_materiais IS NOT NULL AND jsonb_typeof(p_materiais) = 'array' THEN
    FOR v_item IN SELECT * FROM jsonb_array_elements(p_materiais)
    LOOP
      INSERT INTO public.materiais_utilizados (
        servico_executado_id,
        solicitacao_id,
        descricao_material,
        quantidade,
        unidade_medida,
        codigo_interno,
        observacao
      )
      VALUES (
        v_servico_id,
        p_solicitacao_id,
        trim(v_item ->> 'descricaoMaterial'),
        (v_item ->> 'quantidade')::NUMERIC(10,2),
        COALESCE(NULLIF(trim(v_item ->> 'unidadeMedida'), ''), 'UN'),
        NULLIF(trim(COALESCE(v_item ->> 'codigoInterno', '')), ''),
        NULLIF(trim(COALESCE(v_item ->> 'observacao', '')), '')
      );
    END LOOP;
  END IF;

  PERFORM public.transicionar_solicitacao(
    p_solicitacao_id,
    'CONCLUIDA'::public.status_solicitacao,
    'Serviço finalizado e documentado.',
    v_sol.status
  );

  RETURN jsonb_build_object(
    'solicitacao_id', p_solicitacao_id,
    'servico_executado_id', v_servico_id,
    'status', 'CONCLUIDA'
  );
END;
$$;

REVOKE ALL ON FUNCTION public.concluir_solicitacao(UUID, TEXT, TEXT, TEXT, INT, TEXT, JSONB, public.status_solicitacao) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.concluir_solicitacao(UUID, TEXT, TEXT, TEXT, INT, TEXT, JSONB, public.status_solicitacao) TO authenticated;

-- ============================================================================
-- RPC: Autocomplete de Materiais da Unidade (D6)
-- ============================================================================

CREATE OR REPLACE FUNCTION public.sugerir_materiais_unidade(
  p_unidade_id UUID,
  p_q TEXT DEFAULT ''
)
RETURNS TABLE (
  descricao_material VARCHAR,
  unidade_medida VARCHAR,
  usos BIGINT
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.tem_perfil_na_unidade(
    p_unidade_id,
    ARRAY['MANUTENCAO', 'GESTOR']::public.perfil_codigo[]
  ) THEN
    RAISE EXCEPTION 'FORBIDDEN: Sem permissão nesta unidade.';
  END IF;

  RETURN QUERY
  SELECT
    m.descricao_material,
    m.unidade_medida,
    count(*)::BIGINT AS usos
  FROM public.materiais_utilizados m
  JOIN public.solicitacoes s ON s.id = m.solicitacao_id
  WHERE s.unidade_id = p_unidade_id
    AND (
      NULLIF(trim(COALESCE(p_q, '')), '') IS NULL
      OR m.descricao_material ILIKE '%' || trim(p_q) || '%'
    )
  GROUP BY m.descricao_material, m.unidade_medida
  ORDER BY usos DESC, m.descricao_material ASC
  LIMIT 25;
END;
$$;

REVOKE ALL ON FUNCTION public.sugerir_materiais_unidade(UUID, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.sugerir_materiais_unidade(UUID, TEXT) TO authenticated;
