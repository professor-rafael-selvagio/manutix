'use client';

import type { UserRole, UserSessionProfile } from '@manutix/shared';
import type { Session } from '@supabase/supabase-js';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { getSupabaseBrowserClient, isSupabaseConfigured } from '@/lib/supabase';

interface AuthContextValue {
  session: Session | null;
  profile: UserSessionProfile | null;
  selectedUnidadeId: string | null;
  setSelectedUnidadeId: (id: string) => void;
  rolesInSelectedUnit: UserRole[];
  isManutencao: boolean;
  isGestor: boolean;
  loading: boolean;
  refreshProfile: () => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

const STORAGE_UNIT_KEY = 'manutix_selected_unidade_id';

async function loadProfileFromSupabase(
  userId: string,
): Promise<UserSessionProfile | null> {
  const supabase = getSupabaseBrowserClient();
  const { data: userRow, error: userErr } = await supabase
    .from('usuarios')
    .select('id, sn, nome, email, telefone, cargo, ativo')
    .eq('id', userId)
    .maybeSingle();

  if (userErr || !userRow) return null;

  const { data: vinculosRows } = await supabase
    .from('usuario_perfis_unidade')
    .select('id, unidade_id, ativo, perfis(codigo), unidades(codigo, nome)')
    .eq('usuario_id', userId);

  const vinculos = (vinculosRows ?? []).map((v: Record<string, unknown>) => {
    const perfilObj = (v.perfis ?? {}) as Record<string, unknown>;
    const unidadeObj = (v.unidades ?? {}) as Record<string, unknown>;
    return {
      id: String(v.id),
      unidadeId: String(v.unidade_id),
      unidadeCodigo: String(unidadeObj.codigo ?? ''),
      unidadeNome: String(unidadeObj.nome ?? ''),
      perfil: perfilObj.codigo as UserRole,
      ativo: Boolean(v.ativo),
    };
  });

  return {
    id: String(userRow.id),
    sn: String(userRow.sn),
    nome: String(userRow.nome),
    email: String(userRow.email),
    telefone: (userRow.telefone as string | null) ?? null,
    cargo: (userRow.cargo as string | null) ?? null,
    ativo: Boolean(userRow.ativo),
    vinculos,
  };
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<UserSessionProfile | null>(null);
  const [selectedUnidadeId, setSelectedUnidadeIdState] = useState<string | null>(
    null,
  );
  const [loading, setLoading] = useState(true);

  const syncSelectedUnit = useCallback((loadedProfile: UserSessionProfile | null) => {
    if (!loadedProfile) {
      setSelectedUnidadeIdState(null);
      return;
    }
    const activeUnitIds = Array.from(
      new Set(
        loadedProfile.vinculos
          .filter((v) => v.ativo)
          .map((v) => v.unidadeId),
      ),
    );
    const saved =
      typeof window !== 'undefined'
        ? window.localStorage.getItem(STORAGE_UNIT_KEY)
        : null;
    if (saved && activeUnitIds.includes(saved)) {
      setSelectedUnidadeIdState(saved);
    } else {
      setSelectedUnidadeIdState(activeUnitIds[0] ?? null);
    }
  }, []);

  const refreshProfile = useCallback(async () => {
    if (!isSupabaseConfigured()) {
      setSession(null);
      setProfile(null);
      setLoading(false);
      return;
    }

    const supabase = getSupabaseBrowserClient();
    const {
      data: { session: currentSession },
    } = await supabase.auth.getSession();

    setSession(currentSession);
    if (currentSession?.user) {
      const loaded = await loadProfileFromSupabase(currentSession.user.id);
      setProfile(loaded);
      syncSelectedUnit(loaded);
    } else {
      setProfile(null);
      syncSelectedUnit(null);
    }
    setLoading(false);
  }, [syncSelectedUnit]);

  useEffect(() => {
    void refreshProfile();
    if (!isSupabaseConfigured()) return;

    const supabase = getSupabaseBrowserClient();
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      if (nextSession?.user) {
        void loadProfileFromSupabase(nextSession.user.id).then((loaded) => {
          setProfile(loaded);
          syncSelectedUnit(loaded);
          setLoading(false);
        });
      } else {
        setProfile(null);
        syncSelectedUnit(null);
        setLoading(false);
      }
    });

    return () => subscription.unsubscribe();
  }, [refreshProfile, syncSelectedUnit]);

  const setSelectedUnidadeId = useCallback((id: string) => {
    setSelectedUnidadeIdState(id);
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(STORAGE_UNIT_KEY, id);
    }
  }, []);

  const signOut = useCallback(async () => {
    if (isSupabaseConfigured()) {
      await getSupabaseBrowserClient().auth.signOut();
    }
    setSession(null);
    setProfile(null);
    setSelectedUnidadeIdState(null);
  }, []);

  const rolesInSelectedUnit = useMemo(() => {
    if (!profile || !selectedUnidadeId) return [];
    return profile.vinculos
      .filter((v) => v.ativo && v.unidadeId === selectedUnidadeId)
      .map((v) => v.perfil);
  }, [profile, selectedUnidadeId]);

  const isManutencao = useMemo(
    () =>
      Boolean(
        profile?.vinculos.some(
          (v) =>
            v.ativo &&
            (v.perfil === 'MANUTENCAO' || v.perfil === 'GESTOR'),
        ),
      ),
    [profile],
  );

  const isGestor = useMemo(
    () =>
      Boolean(
        profile?.vinculos.some((v) => v.ativo && v.perfil === 'GESTOR'),
      ),
    [profile],
  );

  return (
    <AuthContext.Provider
      value={{
        session,
        profile,
        selectedUnidadeId,
        setSelectedUnidadeId,
        rolesInSelectedUnit,
        isManutencao,
        isGestor,
        loading,
        refreshProfile,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth deve ser utilizado dentro de <AuthProvider>.');
  }
  return ctx;
}
