-- ============================================================================
-- Manutix — Fase 1: Hardening de execução de funções SECURITY DEFINER
-- ============================================================================

REVOKE ALL ON FUNCTION public.handle_new_auth_user() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.usuario_ativo_atual() FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.tem_perfil_na_unidade(UUID, public.perfil_codigo[]) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.eh_gestor_em_alguma_unidade() FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.compartilha_unidade_com_gestor(UUID) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.usuario_ativo_atual() TO authenticated;
GRANT EXECUTE ON FUNCTION public.tem_perfil_na_unidade(UUID, public.perfil_codigo[]) TO authenticated;
GRANT EXECUTE ON FUNCTION public.eh_gestor_em_alguma_unidade() TO authenticated;
GRANT EXECUTE ON FUNCTION public.compartilha_unidade_com_gestor(UUID) TO authenticated;
