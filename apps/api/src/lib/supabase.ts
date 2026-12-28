import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { AppEnv } from '../config/env.js';

export type SupabaseHealthStatus = 'connected' | 'unconfigured' | 'error';

export function createSupabaseServerClient(
  env: AppEnv,
): SupabaseClient | null {
  if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) {
    return null;
  }

  return createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

export async function checkSupabaseHealth(
  client: SupabaseClient | null,
): Promise<SupabaseHealthStatus> {
  if (!client) {
    return 'unconfigured';
  }

  try {
    const { error } = await client.storage.listBuckets();
    return error ? 'error' : 'connected';
  } catch {
    return 'error';
  }
}
