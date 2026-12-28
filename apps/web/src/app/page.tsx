'use client';

import {
  MEDIA_LIMITS,
  PRIORITY_CODES,
  REQUEST_STATUSES,
  USER_ROLE_LABELS,
} from '@manutix/shared';
import {
  BarChart3,
  Building2,
  Camera,
  CheckCircle2,
  ClipboardList,
  FileSpreadsheet,
  Kanban,
  Layers,
  LogIn,
  UserPlus,
  Users,
  Wrench,
} from 'lucide-react';
import Link from 'next/link';
import { AppShell } from '@/components/layout/app-shell';
import { Button } from '@/components/ui/button';
import { Card, CardDescription, CardTitle } from '@/components/ui/card';
import { PriorityBadge } from '@/components/ui/priority-badge';
import { StatusBadge } from '@/components/ui/status-badge';
import { useAuth } from '@/contexts/auth-context';

export default function HomePage() {
  const { profile, rolesInSelectedUnit, isManutencao, isGestor, loading } =
    useAuth();

  return (
    <AppShell
      title={profile ? `Olá, ${profile.nome.split(' ')[0]}` : 'Manutix'}
      subtitle="Manutix — Gestão inteligente de manutenção · Identifique. Registre. Resolva."
    >
      <div className="space-y-6">
        {!loading && !profile && (
          <Card className="space-y-4 bg-navy text-white">
            <div className="space-y-1.5">
              <span className="inline-block rounded-full bg-amber-brand/20 px-3 py-1 text-xs font-semibold text-amber-accent">
                Fase 1 — Autenticação &amp; Estrutura Organizacional
              </span>
              <h2 className="text-xl font-bold sm:text-2xl">
                Acesse com seu e-mail corporativo ou crie sua conta com SN
              </h2>
              <p className="text-sm text-slate-300">
                O primeiro colaborador a realizar auto-cadastro recebe
                automaticamente o perfil Gestor na Unidade Matriz para
                configurar setores, locais e equipe.
              </p>
            </div>
            <div className="flex flex-col gap-3 sm:flex-row">
              <Link href="/login/">
                <Button variant="primary">
                  <LogIn className="h-4 w-4" aria-hidden="true" />
                  <span>Entrar</span>
                </Button>
              </Link>
              <Link href="/autocadastro/">
                <Button
                  variant="outline"
                  className="border-slate-600 bg-slate-800/60 text-white hover:bg-slate-800"
                >
                  <UserPlus className="h-4 w-4" aria-hidden="true" />
                  <span>Auto-Cadastro (SN 7 dígitos)</span>
                </Button>
              </Link>
            </div>
          </Card>
        )}

        {profile && (
          <Card className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <CardTitle>Painel de Acesso</CardTitle>
                <CardDescription>
                  SN <span className="font-mono font-semibold">{profile.sn}</span>{' '}
                  · Perfis na unidade:{' '}
                  {rolesInSelectedUnit
                    .map((r) => USER_ROLE_LABELS[r])
                    .join(', ') || 'Sem vínculo ativo'}
                </CardDescription>
              </div>
            </div>

            <div className="flex flex-col gap-3 sm:flex-row">
              <Link href="/solicitacoes/nova/">
                <Button variant="primary" fullWidth>
                  <Camera className="h-4 w-4" aria-hidden="true" />
                  <span>Registrar Problema</span>
                </Button>
              </Link>
              <Link href="/solicitacoes/">
                <Button variant="outline" fullWidth>
                  <ClipboardList className="h-4 w-4 text-action" />
                  <span>Minhas Solicitações</span>
                </Button>
              </Link>
              {isManutencao && (
                <Link href="/manutencao/">
                  <Button variant="outline" fullWidth>
                    <Wrench className="h-4 w-4 text-amber-brand" />
                    <span>Fila de Manutenção</span>
                  </Button>
                </Link>
              )}
            </div>

            {isGestor && (
              <div className="grid gap-3 pt-1 sm:grid-cols-2 lg:grid-cols-3">
                <Link href="/gestao/solicitacoes/">
                  <Button variant="outline" fullWidth className="justify-start">
                    <Kanban className="h-4 w-4 text-action" />
                    <span>Central &amp; Triagem</span>
                  </Button>
                </Link>
                <Link href="/gestao/dashboard/">
                  <Button variant="outline" fullWidth className="justify-start">
                    <BarChart3 className="h-4 w-4 text-action" />
                    <span>Dashboard Gerencial</span>
                  </Button>
                </Link>
                <Link href="/gestao/relatorios/">
                  <Button variant="outline" fullWidth className="justify-start">
                    <FileSpreadsheet className="h-4 w-4 text-action" />
                    <span>Relatórios &amp; CSV</span>
                  </Button>
                </Link>
                <Link href="/admin/estrutura/">
                  <Button variant="outline" fullWidth className="justify-start">
                    <Building2 className="h-4 w-4 text-action" />
                    <span>Unidades, Setores &amp; Locais</span>
                  </Button>
                </Link>
                <Link href="/admin/catalogos/">
                  <Button variant="outline" fullWidth className="justify-start">
                    <Layers className="h-4 w-4 text-action" />
                    <span>Categorias &amp; Prioridades</span>
                  </Button>
                </Link>
                <Link href="/admin/usuarios/">
                  <Button variant="outline" fullWidth className="justify-start">
                    <Users className="h-4 w-4 text-action" />
                    <span>Usuários &amp; Permissões</span>
                  </Button>
                </Link>
              </div>
            )}
          </Card>
        )}

        <section className="grid gap-4 sm:grid-cols-2">
          <Card className="space-y-3">
            <CardTitle>Regras Consolidadas (@manutix/shared)</CardTitle>
            <CardDescription>
              Contratos tipados compartilhados entre Frontend e Backend.
            </CardDescription>
            <ul className="space-y-2 text-sm text-slate-700">
              <li className="flex items-center gap-2">
                <CheckCircle2
                  className="h-4 w-4 shrink-0 text-status-success"
                  aria-hidden="true"
                />
                <span>
                  Auto-cadastro com <strong className="font-mono">SN</strong> de
                  7 dígitos numéricos
                </span>
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2
                  className="h-4 w-4 shrink-0 text-status-success"
                  aria-hidden="true"
                />
                <span>
                  Até {MEDIA_LIMITS.MAX_IMAGES_PER_STAGE} fotos (~500 KB) e{' '}
                  {MEDIA_LIMITS.MAX_VIDEOS_PER_STAGE} vídeo de até{' '}
                  {MEDIA_LIMITS.MAX_VIDEO_DURATION_SECONDS}s / 50 MB
                </span>
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2
                  className="h-4 w-4 shrink-0 text-status-success"
                  aria-hidden="true"
                />
                <span>Reabertura permitida sem limite de prazo</span>
              </li>
            </ul>
          </Card>

          <Card className="space-y-3">
            <CardTitle>Prioridades &amp; Máquina de Estados</CardTitle>
            <CardDescription>
              Escala acessível com destaque visual para urgências e 8 status.
            </CardDescription>
            <div className="flex flex-wrap gap-2">
              {PRIORITY_CODES.map((priority) => (
                <PriorityBadge key={priority} priority={priority} />
              ))}
            </div>
            <div className="flex flex-wrap gap-2 pt-1">
              {REQUEST_STATUSES.map((status) => (
                <StatusBadge key={status} status={status} />
              ))}
            </div>
          </Card>
        </section>
      </div>
    </AppShell>
  );
}
