import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { mdiStorefrontOutline } from '@mdi/js';
import { Icon } from '@/components/Icon';
import { TokoNav } from '@/components/toko/TokoNav';
import { getI18n } from '@/lib/i18n-server';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { getUser } from '@/lib/supabase/server';
import { isMissingShopTable } from '@/lib/toko-hijau';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t('th.title') };
}

/** Kerangka semua halaman Buku toko hijau: wajib login, judul, tab, dan cek tahap15. */
export default async function TokoLayout({ children }: { children: React.ReactNode }) {
  const { t } = await getI18n();
  if (!isSupabaseConfigured) return <p className="alert info narrow">{t('err.needSupabase')}</p>;
  const { supabase, user } = await getUser();
  if (!user || !supabase) redirect('/masuk?next=/toko-hijau');
  const { error } = await supabase.from('shop_products').select('id', { head: true, count: 'exact' }).eq('owner_id', user.id).limit(1);

  return (
    <div className="stack bank">
      <div className="bank-head">
        <h1>
          <Icon path={mdiStorefrontOutline} /> {t('th.title')}
        </h1>
        <Link className="btn small ghost" href="/dashboard">{t('nav.dashboard')}</Link>
      </div>
      <TokoNav />
      {error ? <p className="alert info">{isMissingShopTable(error) ? t('th.notReady') : t('err.generic', { msg: error.message })}</p> : children}
      <p className="muted small-print">{t('th.disclaimer')}</p>
    </div>
  );
}
