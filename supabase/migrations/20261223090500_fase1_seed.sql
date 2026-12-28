-- ============================================================================
-- Manutix — Fase 1: Seed Inicial Idempotente
-- ============================================================================

INSERT INTO public.perfis (codigo, nome, descricao)
VALUES
  ('SOLICITANTE', 'Solicitante', 'Colaborador que registra e acompanha solicitações de manutenção.'),
  ('MANUTENCAO', 'Equipe de Manutenção', 'Técnico responsável por assumir, diagnosticar e executar atendimentos.'),
  ('GESTOR', 'Gestor de Manutenção', 'Gestor responsável por triagem, distribuição, cadastros e indicadores.')
ON CONFLICT (codigo) DO NOTHING;

INSERT INTO public.permissoes (codigo, modulo, descricao)
VALUES
  ('solicitacao:criar', 'solicitacoes', 'Registrar novas solicitações com foto/vídeo'),
  ('solicitacao:ler_proprias', 'solicitacoes', 'Consultar solicitações abertas pelo próprio colaborador'),
  ('solicitacao:ler_unidade', 'solicitacoes', 'Consultar solicitações da unidade'),
  ('solicitacao:assumir', 'solicitacoes', 'Assumir solicitação disponível na fila'),
  ('solicitacao:atribuir', 'solicitacoes', 'Atribuir e priorizar solicitações'),
  ('solicitacao:executar', 'solicitacoes', 'Registrar diagnóstico, materiais e concluir'),
  ('solicitacao:reabrir', 'solicitacoes', 'Reabrir solicitação concluída'),
  ('admin:estrutura', 'cadastros', 'Gerenciar unidades, setores e locais'),
  ('admin:catalogos', 'cadastros', 'Gerenciar categorias e prioridades'),
  ('admin:usuarios', 'usuarios', 'Gerenciar usuários e vínculos por unidade')
ON CONFLICT (codigo) DO NOTHING;

INSERT INTO public.prioridades (codigo, nome, nivel_peso, cor_hex, sla_referencia_horas, padrao_abertura)
VALUES
  ('BAIXA', 'Baixa', 1, '#64748B', 72, false),
  ('MEDIA', 'Média', 2, '#0284C7', 24, true),
  ('ALTA', 'Alta', 3, '#EA580C', 8, false),
  ('URGENTE', 'Urgente', 4, '#DC2626', 2, false)
ON CONFLICT (codigo) DO NOTHING;

INSERT INTO public.categorias (unidade_id, nome, descricao, icone, cor_hex, sla_atendimento_horas, sla_resolucao_horas)
SELECT NULL, v.nome, v.descricao, v.icone, v.cor_hex, v.sla_atendimento, v.sla_resolucao
FROM (
  VALUES
    ('Elétrica', 'Lâmpadas, tomadas, disjuntores e cabeamento', 'zap', '#D97706', 4, 12),
    ('Hidráulica', 'Vazamentos, torneiras, registros e encanamento', 'droplets', '#0284C7', 4, 12),
    ('Climatização', 'Ar-condicionado, ventilação e exaustão', 'wind', '#0EA5E9', 6, 24),
    ('Predial', 'Infiltrações, pintura, piso, telhado e alvenaria', 'building-2', '#4F46E5', 12, 48),
    ('Mobiliário', 'Mesas, cadeiras, armários e bancadas', 'armchair', '#64748B', 24, 72),
    ('Serralheria', 'Portas, fechaduras, dobradiças e portões', 'key-round', '#EA580C', 4, 24),
    ('Equipamentos', 'Máquinas e equipamentos operacionais da unidade', 'wrench', '#2563EB', 4, 24),
    ('Outros', 'Demais ocorrências de manutenção', 'layers', '#475569', 12, 48)
) AS v(nome, descricao, icone, cor_hex, sla_atendimento, sla_resolucao)
WHERE NOT EXISTS (
  SELECT 1 FROM public.categorias c WHERE c.unidade_id IS NULL AND lower(c.nome) = lower(v.nome)
);

INSERT INTO public.unidades (codigo, nome, cidade, uf)
VALUES ('MATRIZ', 'Unidade Matriz', 'São Paulo', 'SP')
ON CONFLICT (codigo) DO NOTHING;

INSERT INTO public.setores (unidade_id, nome, sigla, descricao)
SELECT u.id, s.nome, s.sigla, s.descricao
FROM public.unidades u
CROSS JOIN (
  VALUES
    ('Administrativo', 'ADM', 'Recepção, diretoria e salas administrativas'),
    ('Operacional / Salas', 'OPE', 'Salas de aula, laboratórios e escritórios'),
    ('Áreas Comuns', 'COM', 'Corredores, sanitários, auditório e estacionamento')
) AS s(nome, sigla, descricao)
WHERE u.codigo = 'MATRIZ'
ON CONFLICT (unidade_id, nome) DO NOTHING;

INSERT INTO public.locais (unidade_id, setor_id, nome, bloco_predio, andar, ponto_referencia)
SELECT s.unidade_id, s.id, l.nome, l.bloco, l.andar, l.referencia
FROM public.setores s
JOIN public.unidades u ON u.id = s.unidade_id
CROSS JOIN (
  VALUES
    ('Administrativo', 'Recepção Principal', 'Bloco A', 'Térreo', 'Entrada principal'),
    ('Operacional / Salas', 'Sala 101', 'Bloco A', '1º Andar', 'Próximo à escada central'),
    ('Áreas Comuns', 'Sanitários Térreo', 'Bloco A', 'Térreo', 'Corredor lateral'),
    ('Áreas Comuns', 'Auditório', 'Bloco B', 'Térreo', 'Acesso pelo pátio')
) AS l(setor_nome, nome, bloco, andar, referencia)
WHERE u.codigo = 'MATRIZ'
  AND s.nome = l.setor_nome
  AND NOT EXISTS (
    SELECT 1 FROM public.locais loc
    WHERE loc.unidade_id = s.unidade_id AND loc.setor_id = s.id AND lower(loc.nome) = lower(l.nome)
  );
