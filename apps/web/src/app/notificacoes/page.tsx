'use client';

import type { NotificacaoDto } from '@manutix/shared';
import { Bell, CheckCheck } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { AppShell } from '@/components/layout/app-shell';
import { Button } from '@/components/ui/button';
import { Card, CardDescription, CardTitle } from '@/components/ui/card';
import { useAuth } from '@/contexts/auth-context';
import { getSupabaseBrowserClient } from '@/lib/supabase';

export default function NotificacoesPage() {
  const router = useRouter();
  const { profile, loading } = useAuth();
  const [items, setItems] = useState<NotificacaoDto[]>([]);
  const [fetching, setFetching] = useState(true);

  const loadList = useCallback(async () => {
    if (!profile) {
      setFetching(false);
      return;
    }
    setFetching(true);
    try {
      const { data } = await getSupabaseBrowserClient()
        .from('notificacoes')
        .select('*')
        .eq('usuario_id', profile.id)
        .order('criado_em', { ascending: false })
        .limit(50);

      setItems(
        (data ?? []).map((n: Record<string, unknown>) => ({
          id: String(n.id),
          usuarioId: String(n.usuario_id),
          solicitacaoId: (n.solicitacao_id as string | null) ?? null,
          tipoEvento: String(n.tipo_evento),
          titulo: String(n.titulo),
          resumo: String(n.resumo),
          canal: n.canal as 'IN_APP' | 'EMAIL' | 'PUSH',
          lida: Boolean(n.lida),
          lidaEm: (n.lida_em as string | null) ?? null,
          criadoEm: String(n.criado_em),
        })),
      );
    } finally {
      setFetching(false);
    }
  }, [profile]);

  useEffect(() => {
    void loadList();
  }, [loadList]);

  const handleMarkAllRead = async () => {
    if (!profile) return;
    await getSupabaseBrowserClient()
      .from('notificacoes')
      .update({ lida: true, lida_em: new Date().toISOString() })
      .eq('usuario_id', profile.id)
      .eq('lida', false);
    await loadList();
  };

  const handleOpenNotif = async (notif: NotificacaoDto) => {
    if (!notif.lida) {
      await getSupabaseBrowserClient()
        .from('notificacoes')
        .update({ lida: true, lida_em: new Date().toISOString() })
        .eq('id', notif.id);
    }
    if (notif.solicitacaoId) {
      router.push(
        `/solicitacoes/detalhe/?id=${encodeURIComponent(notif.solicitacaoId)}`,
      );
    } else {
      await loadList();
    }
  };

  if (loading) {
    return (
      <AppShell title="Notificações">
        <Card>Carregando...</Card>
      </AppShell>
    );
  }

  if (!profile) {
    return (
      <AppShell title="Notificações">
        <Card className="space-y-4">
          <CardTitle>Faça login para ver suas notificações</CardTitle>
          <Link href="/login/">
            <Button>Entrar</Button>
          </Link>
        </Card>
      </AppShell>
    );
  }

  const naoLidas = items.filter((i) => !i.lida).length;

  return (
    <AppShell
      title="Notificações"
      subtitle="Atualizações em tempo real sobre suas solicitações"
    >
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <p className="text-sm font-semibold text-slate-600">
            {naoLidas} não {naoLidas === 1 ? 'lida' : 'lidas'}
          </p>
          {naoLidas > 0 && (
            <Button
              variant="outline"
              onClick={() => void handleMarkAllRead()}
            >
              <CheckCheck className="h-4 w-4 text-action" />
              <span>Marcar todas como lidas</span>
            </Button>
          )}
        </div>

        {fetching ? (
          <Card>Carregando notificações...</Card>
        ) : items.length === 0 ? (
          <Card className="space-y-1 text-center">
            <Bell className="mx-auto h-6 w-6 text-slate-400" />
            <CardTitle>Sem notificações por enquanto</CardTitle>
            <CardDescription>
              Você será avisado aqui quando houver novidades nos seus chamados.
            </CardDescription>
          </Card>
        ) : (
          <div className="space-y-2.5">
            {items.map((n) => (
              <button
                key={n.id}
                type="button"
                onClick={() => void handleOpenNotif(n)}
                className={`block w-full rounded-2xl border p-4 text-left transition-colors ${
                  n.lida
                    ? 'border-border bg-surface text-slate-700'
                    : 'border-action/40 bg-sky-50/70 text-navy'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-bold">{n.titulo}</span>
                  <span className="text-xs text-slate-500">
                    {new Date(n.criadoEm).toLocaleString('pt-BR')}
                  </span>
                </div>
                <p className="mt-1 text-xs text-slate-600">{n.resumo}</p>
              </button>
            ))}
          </div>
        )}
      </div>
    </AppShell>
  );
}
