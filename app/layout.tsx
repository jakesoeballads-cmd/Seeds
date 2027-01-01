import type { Metadata, Viewport } from 'next';
import Link from 'next/link';
import './globals.css';
import { I18nProvider } from '@/components/I18nProvider';
import { LangSelect } from '@/components/LangSelect';
import { Nav } from '@/components/Nav';
import { Sidebar } from '@/components/Sidebar';
import { Logo } from '@/components/Logo';
import { TiltCards } from '@/components/TiltCards';
import { InstallApp } from '@/components/InstallApp';
import { SplashScreen } from '@/components/SplashScreen';
import { SPLASH_SCRIPT } from '@/lib/splash';
import { getI18n } from '@/lib/i18n-server';
import { isSupabaseConfigured, supabaseConfigInvalid } from '@/lib/supabase/config';

export const metadata: Metadata = {
  title: { default: 'Benih', template: '%s · Benih' },
  description: 'Tempat para environmentalist berkontribusi dan saling mendukung untuk pelestarian lingkungan.',
  metadataBase: new URL('https://benih.earth'),
  icons: {
    icon: [
      { url: '/favicon.ico', sizes: '48x48' },
      { url: '/favicon-32.png', type: 'image/png', sizes: '32x32' },
      { url: '/favicon-16.png', type: 'image/png', sizes: '16x16' },
    ],
    apple: '/apple-touch-icon.png',
  },
  manifest: '/site.webmanifest',
  appleWebApp: { capable: true, title: 'Benih', statusBarStyle: 'default' },
  openGraph: { type: 'website', siteName: 'Benih', locale: 'id_ID', images: [{ url: '/og-image.png', width: 1200, height: 630 }] },
  twitter: { card: 'summary_large_image' },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#174c39',
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const { lang, t } = await getI18n();
  return (
    <html lang={lang} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: SPLASH_SCRIPT }} />
        <noscript><style>{'#layar-pembuka{display:none}'}</style></noscript>
        <link rel="preload" href="/video/layar-pembuka-poster.webp" as="image" />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        {/* eslint-disable-next-line @next/next/no-page-custom-font */}
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Bitter:ital,wght@0,500;0,600;0,700;1,500;1,600&family=Raleway:wght@400;500;600;700&display=swap"
        />
      </head>
      <body>
        <I18nProvider lang={lang}>
          <SplashScreen />
          <a className="skip-link" href="#isi">{t('skip')}</a>
          {!isSupabaseConfigured && <div className="notice">{t(supabaseConfigInvalid ? 'setup.invalid' : 'setup.notice')}</div>}
          <header className="topbar">
            <Link className="brand" href="/" aria-label={t('brand.label')}>
              <Logo height={40} />
              <span className="wordmark">Benih</span>
            </Link>
            <Nav />
            <LangSelect />
          </header>
          <Sidebar />
          <main id="isi" tabIndex={-1} className="container">{children}</main>
          <TiltCards />
          <footer className="footer">
            <InstallApp />
            © {new Date().getFullYear()} PT Daya Reforestasi Indonesia
            <span className="footer-links">
              <Link href="/privasi">{t('legal.privacy')}</Link>
              <Link href="/syarat">{t('legal.terms')}</Link>
            </span>
          </footer>
        </I18nProvider>
      </body>
    </html>
  );
}
