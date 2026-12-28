'use client';

import type { HealthResponse } from '@manutix/shared';
import { Activity, RefreshCw, WifiOff } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { fetchApiHealth } from '@/lib/api';

type ConnectionState =
  | { kind: 'waking' }
  | { kind: 'online'; data: HealthResponse }
  | { kind: 'offline' };

export function SystemHealthPill() {
  const [state, setState] = useState<ConnectionState>({ kind: 'waking' });

  const check = useCallback(async () => {
    setState({ kind: 'waking' });
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    try {
      const data = await fetchApiHealth(controller.signal);
      setState({ kind: 'online', data });
    } catch {
      setState({ kind: 'offline' });
    } finally {
      clearTimeout(timer);
    }
  }, []);

  useEffect(() => {
    void check();
  }, [check]);

  if (state.kind === 'waking') {
    return (
      <div className="inline-flex items-center gap-2 rounded-full border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-medium text-amber-800">
        <RefreshCw className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
        <span>Despertando servidor API...</span>
      </div>
    );
  }

  if (state.kind === 'online') {
    return (
      <div className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-medium text-emerald-800">
        <Activity className="h-3.5 w-3.5" aria-hidden="true" />
        <span>
          API Online ({state.data.environment} · Supabase: {state.data.supabase})
        </span>
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={() => void check()}
      className="inline-flex min-h-[36px] items-center gap-2 rounded-full border border-slate-300 bg-slate-100 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-200"
    >
      <WifiOff className="h-3.5 w-3.5" aria-hidden="true" />
      <span>Modo Offline Local · Tentar reconectar</span>
    </button>
  );
}
