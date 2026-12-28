-- Fase 7: Hardening de segurança no banco de dados (trigger SECURITY DEFINER e documentação de RLS)

REVOKE ALL ON FUNCTION public.registrar_historico_inicial_solicitacao() FROM PUBLIC, anon, authenticated;

COMMENT ON TABLE public.protocolo_sequencias IS
  'Tabela interna de sequência de protocolos por unidade/ano. RLS habilitado sem políticas diretas por design: somente o trigger SECURITY DEFINER de abertura de solicitação manipula esta tabela.';
