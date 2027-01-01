'use client';

import { useEffect, useRef, useState } from 'react';
import { useI18n } from '@/components/I18nProvider';
import { SPLASH_KEY } from '@/lib/splash';

// Animasi logo 4 detik, sekali per sesi browser (lihat lib/splash.ts).
export function SplashScreen() {
  const { t } = useI18n();
  const [state, setState] = useState<'show' | 'hide' | 'gone'>('show');
  const video = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    if (document.documentElement.classList.contains('tanpa-pembuka')) { setState('gone'); return; }
    try { sessionStorage.setItem(SPLASH_KEY, '1'); } catch {}
    document.documentElement.classList.add('pembuka-aktif');
    const v = video.current;
    // Batas aman: tutup setelah 6 detik apa pun yang terjadi (video lambat, autoplay diblokir).
    const limit = window.setTimeout(() => setState('hide'), 6000);
    v?.play().catch(() => window.setTimeout(() => setState('hide'), 1200));
    return () => window.clearTimeout(limit);
  }, []);

  useEffect(() => {
    if (state === 'show') return;
    document.documentElement.classList.remove('pembuka-aktif');
    if (state === 'hide') {
      const id = window.setTimeout(() => setState('gone'), 450);
      return () => window.clearTimeout(id);
    }
  }, [state]);

  if (state === 'gone') return null;
  const close = () => setState('hide');
  return (
    <div id="layar-pembuka" className={state === 'hide' ? 'keluar' : undefined} onClick={close} aria-hidden="true">
      <video
        ref={video}
        muted
        playsInline
        preload="auto"
        poster="/video/layar-pembuka-poster.webp"
        onEnded={close}
        onError={close}
      >
        <source src="/video/layar-pembuka.mp4" type="video/mp4" />
        <source src="/video/layar-pembuka.webm" type="video/webm" onError={close} />
      </video>
      <button type="button" className="lewati" onClick={close} tabIndex={-1}>{t('splash.skip')}</button>
    </div>
  );
}
