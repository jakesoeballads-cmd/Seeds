import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { mdiSolarPowerVariantOutline } from '@mdi/js';
import { Icon } from '@/components/Icon';
import { EtNav } from '@/components/energi/EtNav';
import { getI18n } from '@/lib/i18n-server';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { getUser } from '@/lib/supabase/server';
import { isMissingEtTable } from '@/lib/energi';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t('et.title') };
}

/** Kerangka semua halaman Buku energi terbarukan: wajib login, judul, tab, dan cek tahap29. */
export default async function EtLayout({ children }: { children: React.ReactNode }) {
  const { t } = await getI18n();
  if (!isSupabaseConfigured) return <p className="alert info narrow">{t('err.needSupabase')}</p>;
  const { supabase, user } = await getUser();
  if (!user || !supabase) redirect('/masuk?next=/energi');
  const { error } = await supabase.from('et_units').select('id', { head: true, count: 'exact' }).eq('owner_id', user.id).limit(1);

  return (
    <div className="stack bank">
      <div className="bank-head">
        <h1>
          <Icon path={mdiSolarPowerVariantOutline} /> {t('et.title')}
        </h1>
        <Link className="btn small ghost" href="/dashboard">{t('nav.dashboard')}</Link>
      </div>
      <EtNav />
      {error ? <p className="alert info">{isMissingEtTable(error) ? t('et.notReady') : t('err.generic', { msg: error.message })}</p> : children}
      <p className="muted small-print">{t('et.disclaimer')}</p>
    </div>
  );
}
