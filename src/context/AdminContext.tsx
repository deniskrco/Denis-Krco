import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  ADMIN_CHANGED_EVENT,
  ADMIN_PIN_STORAGE_KEY,
  adminDeleteRecord,
  clearStoredAdminPin,
  getStoredAdminPin,
  setStoredAdminPin,
  verifyAdminPinViaRpc,
  type AdminDeletableTable,
} from '../utils/adminMode';

interface AdminContextValue {
  adminPin: string | null;
  isAdmin: boolean;
  isPinModalOpen: boolean;
  openPinModal: () => void;
  closePinModal: () => void;
  unlockAdmin: (enteredPin: string) => Promise<boolean>;
  logoutAdmin: () => void;
  deleteRecordAsAdmin: (tableName: AdminDeletableTable, recordId: string) => Promise<boolean>;
}

const AdminContext = createContext<AdminContextValue | null>(null);

export const AdminProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [adminPin, setAdminPin] = useState<string | null>(() => getStoredAdminPin());
  const [isPinModalOpen, setIsPinModalOpen] = useState(false);

  useEffect(() => {
    const syncFromStorage = () => {
      setAdminPin(getStoredAdminPin());
    };
    const handleStorage = (e: StorageEvent) => {
      if (e.key === ADMIN_PIN_STORAGE_KEY || e.key === null) {
        syncFromStorage();
      }
    };

    window.addEventListener(ADMIN_CHANGED_EVENT, syncFromStorage);
    window.addEventListener('storage', handleStorage);
    return () => {
      window.removeEventListener(ADMIN_CHANGED_EVENT, syncFromStorage);
      window.removeEventListener('storage', handleStorage);
    };
  }, []);

  const openPinModal = useCallback(() => {
    setIsPinModalOpen(true);
  }, []);

  const closePinModal = useCallback(() => {
    setIsPinModalOpen(false);
  }, []);

  const unlockAdmin = useCallback(async (enteredPin: string): Promise<boolean> => {
    const ok = await verifyAdminPinViaRpc(enteredPin);
    if (!ok) {
      return false;
    }
    const clean = enteredPin.trim();
    setStoredAdminPin(clean);
    setAdminPin(clean);
    return true;
  }, []);

  const logoutAdmin = useCallback(() => {
    clearStoredAdminPin();
    setAdminPin(null);
  }, []);

  const deleteRecordAsAdmin = useCallback(
    async (tableName: AdminDeletableTable, recordId: string): Promise<boolean> => {
      const currentPin = adminPin ?? getStoredAdminPin();
      if (!currentPin) return false;
      return adminDeleteRecord({
        tableName,
        recordId,
        adminPin: currentPin,
      });
    },
    [adminPin]
  );

  return (
    <AdminContext.Provider
      value={{
        adminPin,
        isAdmin: Boolean(adminPin),
        isPinModalOpen,
        openPinModal,
        closePinModal,
        unlockAdmin,
        logoutAdmin,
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
