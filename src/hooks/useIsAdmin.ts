import { useCallback, useEffect, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { extractErrorMessage } from '../utils/networkError';

export interface UseIsAdminResult {
  user: User | null;
  isAdmin: boolean;
  isLoading: boolean;
  checkError: string | null;
  isTableMissing: boolean;
  refreshAdminStatus: () => Promise<void>;
  signOutAdmin: () => Promise<void>;
}

function isMissingTableError(err: { code?: string; message?: string } | null | undefined): boolean {
  if (!err) return false;
  if (err.code === '42P01' || err.code === 'PGRST205') return true;
  const msg = (err.message ?? '').toLowerCase();
  return msg.includes('does not exist') || msg.includes('schema cache');
}

/**
 * Verifies whether the currently signed-in Supabase Auth user
 * exists in the `app_admins` table.
 * Never trusts localStorage or hardcoded email addresses.
 */
export function useIsAdmin(): UseIsAdminResult {
  const [user, setUser] = useState<User | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [isLoading, setIsLoading] = useState<boolean>(isSupabaseConfigured && Boolean(supabase));
  const [checkError, setCheckError] = useState<string | null>(null);
  const [isTableMissing, setIsTableMissing] = useState(false);

  const verifyUserInAppAdmins = useCallback(async (activeUser: User | null) => {
    const client = supabase;
    if (!activeUser || !client) {
      setIsAdmin(false);
      setCheckError(null);
      setIsTableMissing(false);
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    setCheckError(null);
    setIsTableMissing(false);

    try {
      const { data, error } = await client
        .from('app_admins')
        .select('user_id')
        .eq('user_id', activeUser.id)
        .maybeSingle();

      if (error) {
        setIsAdmin(false);
        setIsTableMissing(isMissingTableError(error));
        setCheckError(extractErrorMessage(error) || 'Admin verification failed.');
        return;
      }

      setIsAdmin(Boolean(data?.user_id));
    } catch (err: unknown) {
      setIsAdmin(false);
      setCheckError(extractErrorMessage(err) || 'Admin verification failed.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    const client = supabase;
    if (!isSupabaseConfigured || !client) {
      setUser(null);
      setIsAdmin(false);
      setIsLoading(false);
      return;
    }

    let mounted = true;

    void client.auth
      .getSession()
      .then(({ data }) => {
        if (!mounted) return;
        const nextUser = data.session?.user ?? null;
        setUser(nextUser);
        void verifyUserInAppAdmins(nextUser);
      })
      .catch(() => {
        if (!mounted) return;
        setUser(null);
        setIsAdmin(false);
        setIsLoading(false);
      });

    const { data: authListener } = client.auth.onAuthStateChange((_event, session) => {
      if (!mounted) return;
      const nextUser = session?.user ?? null;
      setUser(nextUser);
      void verifyUserInAppAdmins(nextUser);
    });

    return () => {
      mounted = false;
      authListener.subscription.unsubscribe();
    };
  }, [verifyUserInAppAdmins]);

  const refreshAdminStatus = useCallback(async () => {
    const client = supabase;
    if (!isSupabaseConfigured || !client) return;
    const { data } = await client.auth.getSession();
    const nextUser = data.session?.user ?? null;
    setUser(nextUser);
    await verifyUserInAppAdmins(nextUser);
  }, [verifyUserInAppAdmins]);

  const signOutAdmin = useCallback(async () => {
    const client = supabase;
    if (client) {
      await client.auth.signOut().catch(() => {});
    }
    setUser(null);
    setIsAdmin(false);
    setCheckError(null);
    setIsTableMissing(false);
  }, []);

  return {
    user,
    isAdmin,
    isLoading,
    checkError,
    isTableMissing,
    refreshAdminStatus,
    signOutAdmin,
  };
}
