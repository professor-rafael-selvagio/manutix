'use client';

import { Download, X } from 'lucide-react';
import { useEffect, useState } from 'react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export function PwaRegister() {
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined' || !('serviceWorker' in navigator)) {
      return;
    }

    const basePath = process.env.NEXT_PUBLIC_BASE_PATH || '';
    const swUrl = `${basePath}/sw.js`;
    void navigator.serviceWorker.register(swUrl).catch(() => undefined);

    const handler = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  if (!deferredPrompt || dismissed) {
    return null;
  }

  const handleInstall = async () => {
    await deferredPrompt.prompt();
    await deferredPrompt.userChoice;
    setDeferredPrompt(null);
  };

  return (
    <div className="fixed bottom-16 right-4 z-50 flex items-center gap-2 rounded-2xl border border-border bg-navy px-4 py-3 text-xs text-white shadow-lg lg:bottom-4">
      <button
        type="button"
        onClick={() => void handleInstall()}
        className="inline-flex items-center gap-2 font-semibold hover:text-amber-accent"
      >
        <Download className="h-4 w-4 text-amber-accent" />
        <span>Instalar Manutix no celular</span>
      </button>
      <button
        type="button"
        aria-label="Fechar aviso"
        onClick={() => setDismissed(true)}
        className="rounded p-1 text-slate-400 hover:text-white"
      >
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}
