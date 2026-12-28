import { HealthResponseSchema, type HealthResponse } from '@manutix/shared';
import { getSupabaseBrowserClient, isSupabaseConfigured } from './supabase';

export function resolveApiBaseUrl(
  rawUrl = process.env.NEXT_PUBLIC_API_URL,
): string {
  const fallback = 'http://localhost:3333';
  const trimmed = (rawUrl || fallback).trim();
  return trimmed.replace(/\/+$/, '');
}

export function buildApiUrl(path: string, baseUrl?: string): string {
  const normalizedBase = resolveApiBaseUrl(baseUrl);
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  return `${normalizedBase}${normalizedPath}`;
}

export async function fetchApiHealth(
  signal?: AbortSignal,
): Promise<HealthResponse> {
  const response = await fetch(buildApiUrl('/api/v1/health'), {
    method: 'GET',
    headers: { Accept: 'application/json' },
    cache: 'no-store',
    signal,
  });

  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`);
  }

  const json: unknown = await response.json();
  return HealthResponseSchema.parse(json);
}

export async function apiFetch<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const headers = new Headers(options.headers);
  headers.set('Accept', 'application/json');
  if (options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  if (isSupabaseConfigured()) {
    const supabase = getSupabaseBrowserClient();
    const {
      data: { session },
    } = await supabase.auth.getSession();
    if (session?.access_token) {
      headers.set('Authorization', `Bearer ${session.access_token}`);
    }
  }

  const response = await fetch(buildApiUrl(path), {
    ...options,
    headers,
    cache: 'no-store',
  });

  const data = (await response.json().catch(() => ({}))) as {
    error?: string;
  } & T;

  if (!response.ok) {
    throw new Error(data.error || `Erro HTTP ${response.status}`);
  }

  return data;
}
