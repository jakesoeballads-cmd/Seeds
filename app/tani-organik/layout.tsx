import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { mdiLeafCircleOutline } from '@mdi/js';
import { Icon } from '@/components/Icon';
import { OgNav } from '@/components/tani-organik/OgNav';
import { getI18n } from '@/lib/i18n-server';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { getUser } from '@/lib/supabase/server';
import { isMissingOgTable } from '@/lib/tani-organik';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t('og.title') };
}

/** Kerangka semua halaman Buku tani organik: wajib login, judul, tab, dan cek tahap23. */
export default async function OgLayout({ children }: { children: React.ReactNode }) {
  const { t } = await getI18n();
  if (!isSupabaseConfigured) return <p className="alert info narrow">{t('err.needSupabase')}</p>;
  const { supabase, user } = await getUser();
  if (!user || !supabase) redirect('/masuk?next=/tani-organik');
  const { error } = await supabase.from('og_lands').select('id', { head: true, count: 'exact' }).eq('owner_id', user.id).limit(1);

  return (
    <div className="stack bank">
      <div className="bank-head">
        <h1>
          <Icon path={mdiLeafCircleOutline} /> {t('og.title')}
        </h1>
        <Link className="btn small ghost" href="/dashboard">{t('nav.dashboard')}</Link>
      </div>
      <OgNav />
      {error ? <p className="alert info">{isMissingOgTable(error) ? t('og.notReady') : t('err.generic', { msg: error.message })}</p> : children}
      <p className="muted small-print">{t('og.disclaimer')}</p>
    </div>
  );
}
