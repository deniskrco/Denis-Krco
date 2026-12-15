import { useCallback, useEffect, useState } from 'react';

export const INSTALL_DISMISSED_STORAGE_KEY = 'parkingsabac_install_dismissed';

export interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

let sharedDeferredPrompt: BeforeInstallPromptEvent | null = null;
let sharedIsInstalled = false;
let listenersInitialized = false;
const subscribers = new Set<() => void>();

function notifySubscribers(): void {
  subscribers.forEach((cb) => cb());
}

function detectStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    (window.navigator as unknown as { standalone?: boolean }).standalone === true
  );
}

function detectIOSDevice(): boolean {
  if (typeof window === 'undefined') return false;
  const ua = window.navigator.userAgent.toLowerCase();
  const isAppleMobile = /iphone|ipad|ipod/.test(ua);
  const isIPadOSDesktop =
    window.navigator.platform === 'MacIntel' && window.navigator.maxTouchPoints > 1;
  return isAppleMobile || isIPadOSDesktop;
}

function initSharedInstallListeners(): void {
  if (listenersInitialized || typeof window === 'undefined') return;
  listenersInitialized = true;
  sharedIsInstalled = detectStandalone();

  window.addEventListener('beforeinstallprompt', (e: Event) => {
    e.preventDefault();
    sharedDeferredPrompt = e as BeforeInstallPromptEvent;
    notifySubscribers();
  });

  window.addEventListener('appinstalled', () => {
    sharedIsInstalled = true;
    sharedDeferredPrompt = null;
    notifySubscribers();
  });

  try {
    const mq = window.matchMedia('(display-mode: standalone)');
    mq.addEventListener?.('change', (ev) => {
      if (ev.matches) {
        sharedIsInstalled = true;
        sharedDeferredPrompt = null;
        notifySubscribers();
      }
    });
  } catch {
    // Ignore matchMedia listener errors on older WebKit
  }
}

export function isInstallPromptDismissed(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(INSTALL_DISMISSED_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

export function dismissInstallPrompt(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(INSTALL_DISMISSED_STORAGE_KEY, '1');
  } catch {
    // Ignore storage errors
  }
}

export function usePWAInstall() {
  initSharedInstallListeners();

  const [, setTick] = useState(0);
  const [isIOS] = useState<boolean>(() => detectIOSDevice());

  useEffect(() => {
    const handleUpdate = () => setTick((n) => n + 1);
    subscribers.add(handleUpdate);
    if (detectStandalone() && !sharedIsInstalled) {
      sharedIsInstalled = true;
      handleUpdate();
    }
    return () => {
      subscribers.delete(handleUpdate);
    };
  }, []);

  const install = useCallback(async () => {
    if (!sharedDeferredPrompt) return false;
    await sharedDeferredPrompt.prompt();
    const { outcome } = await sharedDeferredPrompt.userChoice;
    if (outcome === 'accepted') {
      sharedIsInstalled = true;
      sharedDeferredPrompt = null;
      notifySubscribers();
      return true;
    }
    return false;
  }, []);

  return {
    isInstallable: Boolean(sharedDeferredPrompt),
    isInstalled: sharedIsInstalled,
    isIOS,
    install,
  };
}
