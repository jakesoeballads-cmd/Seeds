'use client';

import { useEffect, useState } from 'react';
import { useI18n } from './I18nProvider';

type InstallEvent = Event & { prompt: () => Promise<void> };

/** Mendaftarkan service worker dan menampilkan tombol pasang aplikasi bila browser mendukung. */
export function InstallApp() {
  const { t } = useI18n();
  const [prompt, setPrompt] = useState<InstallEvent | null>(null);
  const [iosHint, setIosHint] = useState(false);

  useEffect(() => {
    if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});
    const standalone = window.matchMedia('(display-mode: standalone)').matches
      || (navigator as Navigator & { standalone?: boolean }).standalone === true;
    if (standalone) return;
    // iOS tidak punya prompt otomatis: tampilkan petunjuk "Tambah ke Layar Utama".
    if (/iphone|ipad|ipod/i.test(navigator.userAgent)) setIosHint(true);
    const onPrompt = (e: Event) => { e.preventDefault(); setPrompt(e as InstallEvent); };
    const onInstalled = () => setPrompt(null);
    window.addEventListener('beforeinstallprompt', onPrompt);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  if (prompt) {
    return (
      <button type="button" className="btn small ghost install-btn" onClick={() => { prompt.prompt(); setPrompt(null); }}>
        {t('pwa.install')}
      </button>
    );
  }
  return iosHint ? <p className="install-hint">{t('pwa.iosHint')}</p> : null;
}
