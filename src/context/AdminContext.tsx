import React, { createContext, useCallback, useContext } from 'react';
import type { User } from '@supabase/supabase-js';
import { useIsAdmin } from '../hooks/useIsAdmin';
import { isSupabaseConfigured, supabase, supabaseConfigError } from '../lib/supabase';
import type { AdminDeletableTable } from '../utils/adminMode';
import { extractErrorMessage } from '../utils/networkError';

interface AdminContextValue {
  user: User | null;
  isAdmin: boolean;
  isAdminLoading: boolean;
  adminCheckError: string | null;
  isAppAdminsMissing: boolean;
  /** Kept for backwards compatibility; no-op since admin login uses /admin Supabase Auth. */
  adminPin: string | null;
  isPinModalOpen: boolean;
  openPinModal: () => void;
  closePinModal: () => void;
  unlockAdmin: (enteredPin: string) => Promise<boolean>;
  logoutAdmin: () => Promise<void>;
  refreshAdminStatus: () => Promise<void>;
  deleteRecordAsAdmin: (tableName: AdminDeletableTable, recordId: string) => Promise<boolean>;
}

const AdminContext = createContext<AdminContextValue | null>(null);

export const AdminProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const {
    user,
    isAdmin,
    isLoading: isAdminLoading,
    checkError: adminCheckError,
    isTableMissing: isAppAdminsMissing,
    refreshAdminStatus,
    signOutAdmin,
  } = useIsAdmin();

  const openPinModal = useCallback(() => {
    // Admin access is strictly via Supabase Auth on /admin and verified in app_admins.
  }, []);

  const closePinModal = useCallback(() => {
    // No-op
  }, []);

  const unlockAdmin = useCallback(async (_enteredPin: string): Promise<boolean> => {
    return false;
  }, []);

  const logoutAdmin = useCallback(async () => {
    await signOutAdmin();
  }, [signOutAdmin]);

  const deleteRecordAsAdmin = useCallback(
    async (tableName: AdminDeletableTable, recordId: string): Promise<boolean> => {
      if (!isAdmin) return false;
      const cleanId = recordId.trim();
      if (!cleanId) return false;

      const client = supabase;
      if (!isSupabaseConfigured || !client) {
        throw new Error(supabaseConfigError || 'Supabase is not configured.');
      }

      const { error } = await client.from(tableName).delete().eq('id', cleanId);
      if (error) {
        throw new Error(extractErrorMessage(error) || 'Admin delete failed.');
      }
      return true;
    },
    [isAdmin]
  );

  return (
    <AdminContext.Provider
      value={{
        user,
        isAdmin,
        isAdminLoading,
        adminCheckError,
        isAppAdminsMissing,
        adminPin: null,
        isPinModalOpen: false,
        openPinModal,
        closePinModal,
        unlockAdmin,
        logoutAdmin,
        refreshAdminStatus,
        deleteRecordAsAdmin,
      }}
    >
      {children}
    </AdminContext.Provider>
  );
};

export function useAdmin(): AdminContextValue {
  const ctx = useContext(AdminContext);
  if (!ctx) {
    throw new Error('useAdmin must be used within AdminProvider');
  }
  return ctx;
}
