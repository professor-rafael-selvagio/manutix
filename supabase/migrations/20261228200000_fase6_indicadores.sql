-- Fase 6: Dashboard de Indicadores Gerenciais (11 KPIs), Recorrência e Relatórios CSV

CREATE OR REPLACE FUNCTION public.obter_resumo_indicadores_unidade(
  p_unidade_id UUID,
  p_data_inicio TIMESTAMPTZ DEFAULT NULL,
  p_data_fim TIMESTAMPTZ DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_result JSONB;
BEGIN
  IF NOT public.tem_perfil_na_unidade(p_unidade_id, ARRAY['GESTOR']::public.perfil_codigo[]) THEN
    RAISE EXCEPTION 'Acesso negado: perfil GESTOR obrigatório na unidade.'
      USING ERRCODE = '42501';
  END IF;

  SELECT jsonb_build_object(
    'total_solicitacoes', COUNT(*)::INTEGER,
    'solicitacoes_abertas', COUNT(*) FILTER (
      WHERE status NOT IN ('CONCLUIDA', 'CANCELADA')
    )::INTEGER,
    'solicitacoes_concluidas', COUNT(*) FILTER (
      WHERE status = 'CONCLUIDA'
    )::INTEGER,
    'solicitacoes_em_execucao', COUNT(*) FILTER (
      WHERE status = 'EM_EXECUCAO'
    )::INTEGER,
    'solicitacoes_canceladas', COUNT(*) FILTER (
      WHERE status = 'CANCELADA'
    )::INTEGER,
    'tempo_medio_atendimento_horas', ROUND(
      AVG(EXTRACT(EPOCH FROM (primeiro_atendimento_em - aberto_em)) / 3600.0)
      FILTER (WHERE primeiro_atendimento_em IS NOT NULL),
      2
    ),
    'tempo_medio_resolucao_horas', ROUND(
      AVG(EXTRACT(EPOCH FROM (concluido_em - aberto_em)) / 3600.0)
      FILTER (WHERE concluido_em IS NOT NULL),
      2
    )
  )
  INTO v_result
  FROM public.solicitacoes
  WHERE unidade_id = p_unidade_id
    AND (p_data_inicio IS NULL OR aberto_em >= p_data_inicio)
    AND (p_data_fim IS NULL OR aberto_em <= p_data_fim);

  RETURN COALESCE(
    v_result,
    jsonb_build_object(
      'total_solicitacoes', 0,
      'solicitacoes_abertas', 0,
      'solicitacoes_concluidas', 0,
      'solicitacoes_em_execucao', 0,
      'solicitacoes_canceladas', 0,
      'tempo_medio_atendimento_horas', NULL,
      'tempo_medio_resolucao_horas', NULL
    )
  );
END;
$$;

REVOKE ALL ON FUNCTION public.obter_resumo_indicadores_unidade(UUID, TIMESTAMPTZ, TIMESTAMPTZ) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.obter_resumo_indicadores_unidade(UUID, TIMESTAMPTZ, TIMESTAMPTZ) TO authenticated;
