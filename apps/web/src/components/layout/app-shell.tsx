'use client';

import { USER_ROLE_LABELS } from '@manutix/shared';
import {
  BarChart3,
  Bell,
  Building2,
  ClipboardList,
  FileSpreadsheet,
  Home,
  Kanban,
  Layers,
  LogOut,
  PlusCircle,
  User,
  Users,
  Wrench,
} from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import { SystemHealthPill } from '@/components/system-health-pill';
import { useAuth } from '@/contexts/auth-context';
import { getSupabaseBrowserClient, isSupabaseConfigured } from '@/lib/supabase';
import { cn } from '@/lib/utils';

export function AppShell({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const {
    profile,
    selectedUnidadeId,
    setSelectedUnidadeId,
    rolesInSelectedUnit,
    isManutencao,
    isGestor,
    signOut,
  } = useAuth();
  const [naoLidas, setNaoLidas] = useState(0);

  useEffect(() => {
    if (!profile || !isSupabaseConfigured()) {
      setNaoLidas(0);
      return;
    }
    void getSupabaseBrowserClient()
      .from('notificacoes')
      .select('id', { count: 'exact', head: true })
      .eq('usuario_id', profile.id)
      .eq('lida', false)
      .then(({ count }) => {
        setNaoLidas(count ?? 0);
      });
  }, [profile, pathname]);

  const units = useMemo(() => {
    if (!profile) return [];
    const map = new Map<string, { id: string; codigo: string; nome: string }>();
    for (const v of profile.vinculos) {
      if (v.ativo && !map.has(v.unidadeId)) {
        map.set(v.unidadeId, {
          id: v.unidadeId,
          codigo: v.unidadeCodigo,
          nome: v.unidadeNome,
        });
      }
    }
    return Array.from(map.values());
  }, [profile]);

  const navItems = useMemo(() => {
    const base = [
      { href: '/', label: 'Início', icon: Home },
      { href: '/solicitacoes/nova/', label: 'Nova (+)', icon: PlusCircle },
      { href: '/solicitacoes/', label: 'Minhas', icon: ClipboardList },
      ...(isManutencao
        ? [{ href: '/manutencao/', label: 'Manutenção', icon: Wrench }]
        : []),
      { href: '/perfil/', label: 'Perfil', icon: User },
    ];
    if (!isGestor) return base;
    return [
      { href: '/', label: 'Início', icon: Home },
      { href: '/gestao/solicitacoes/', label: 'Central', icon: Kanban },
      { href: '/gestao/dashboard/', label: 'Dashboard', icon: BarChart3 },
      { href: '/gestao/relatorios/', label: 'Relatórios', icon: FileSpreadsheet },
      { href: '/manutencao/', label: 'Manutenção', icon: Wrench },
      { href: '/solicitacoes/nova/', label: 'Nova (+)', icon: PlusCircle },
      { href: '/solicitacoes/', label: 'Minhas', icon: ClipboardList },
      { href: '/admin/estrutura/', label: 'Estrutura', icon: Building2 },
      { href: '/admin/catalogos/', label: 'Catálogos', icon: Layers },
      { href: '/admin/usuarios/', label: 'Usuários', icon: Users },
      { href: '/perfil/', label: 'Perfil', icon: User },
    ];
  }, [isGestor, isManutencao]);

  const handleLogout = async () => {
    await signOut();
    router.push('/login/');
  };

  return (
    <div className="min-h-screen bg-canvas pb-20 lg:flex lg:pb-0">
      {/* Sidebar Desktop */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:border-r lg:border-border lg:bg-navy lg:text-white">
        <div className="flex items-center gap-3 border-b border-slate-800 px-5 py-5">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-action text-white">
            <Wrench className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <p className="text-base font-bold tracking-tight">Manutix</p>
            <p className="text-xs text-slate-400">Identifique. Registre. Resolva.</p>
          </div>
        </div>

        <nav className="flex-1 space-y-1 p-3" aria-label="Navegação principal">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  'flex min-h-[48px] items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors',
                  active
                    ? 'bg-action text-white'
                    : 'text-slate-300 hover:bg-slate-800 hover:text-white',
                )}
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        {profile && (
          <div className="border-t border-slate-800 p-4">
            <p className="truncate text-sm font-semibold text-white">
              {profile.nome}
            </p>
            <p className="font-mono text-xs text-amber-accent">
              SN {profile.sn}
            </p>
            <button
              type="button"
              onClick={() => void handleLogout()}
              className="mt-3 flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-slate-700 px-3 text-xs font-semibold text-slate-200 hover:bg-slate-800"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Sair</span>
            </button>
          </div>
        )}
      </aside>

      {/* Conteúdo Principal */}
      <div className="flex flex-1 flex-col">
        <header className="border-b border-border bg-surface px-4 py-4 sm:px-6">
          <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="text-xl font-bold tracking-tight text-navy">
                {title}
              </h1>
              {subtitle && (
                <p className="text-xs text-slate-600 sm:text-sm">{subtitle}</p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {profile && (
                <span className="rounded-full border border-border bg-canvas px-2.5 py-1 font-mono text-xs font-semibold text-navy">
                  SN {profile.sn}
                </span>
              )}
              {rolesInSelectedUnit.length > 0 && (
                <span className="rounded-full bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-800">
                  {rolesInSelectedUnit
                    .map((r) => USER_ROLE_LABELS[r])
                    .join(' · ')}
                </span>
              )}
              {units.length > 1 && selectedUnidadeId && (
                <select
                  aria-label="Unidade ativa"
                  value={selectedUnidadeId}
                  onChange={(e) => setSelectedUnidadeId(e.target.value)}
                  className="min-h-[40px] rounded-xl border border-border bg-surface px-3 text-xs font-semibold text-navy"
                >
                  {units.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.codigo} — {u.nome}
                    </option>
                  ))}
                </select>
              )}
              {profile && (
                <Link
                  href="/notificacoes/"
                  aria-label="Notificações"
                  className="relative inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl border border-border bg-canvas text-navy hover:bg-slate-100"
                >
                  <Bell className="h-4 w-4" />
                  {naoLidas > 0 && (
                    <span className="absolute -right-1 -top-1 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-status-danger px-1 font-mono text-[10px] font-bold text-white">
                      {naoLidas > 99 ? '99+' : naoLidas}
                    </span>
                  )}
                </Link>
              )}
              <SystemHealthPill />
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6 sm:px-6">
          {children}
        </main>
      </div>

      {/* Barra Inferior Mobile-First */}
      <nav
        className="fixed inset-x-0 bottom-0 z-40 flex border-t border-border bg-surface lg:hidden"
        aria-label="Navegação móvel"
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                'flex min-h-[56px] flex-1 flex-col items-center justify-center gap-1 px-1 text-[11px] font-semibold',
                active ? 'text-action' : 'text-slate-600',
              )}
            >
              <Icon className="h-4 w-4" aria-hidden="true" />
              <span className="truncate">{item.label}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
