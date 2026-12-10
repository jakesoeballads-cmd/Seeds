import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { mdiWeatherPartlyRainy } from '@mdi/js';
import { Icon } from '@/components/Icon';
import { PkNav } from '@/components/proklim/PkNav';
import { getI18n } from '@/lib/i18n-server';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { getUser } from '@/lib/supabase/server';
import { isMissingPkTable } from '@/lib/proklim';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t('pk.title') };
}

/** Kerangka semua halaman Buku kampung iklim: wajib login, judul, tab, dan cek tahap17. */
export default async function PkLayout({ children }: { children: React.ReactNode }) {
  const { t } = await getI18n();
  if (!isSupabaseConfigured) return <p className="alert info narrow">{t('err.needSupabase')}</p>;
  const { supabase, user } = await getUser();
  if (!user || !supabase) redirect('/masuk?next=/proklim');
  const { error } = await supabase.from('pk_actions').select('id', { head: true, count: 'exact' }).eq('owner_id', user.id).limit(1);

  return (
    <div className="stack bank">
      <div className="bank-head">
        <h1>
          <Icon path={mdiWeatherPartlyRainy} /> {t('pk.title')}
        </h1>
        <Link className="btn small ghost" href="/dashboard">{t('nav.dashboard')}</Link>
      </div>
      <PkNav />
      {error ? <p className="alert info">{isMissingPkTable(error) ? t('pk.notReady') : t('err.generic', { msg: error.message })}</p> : children}
      <p className="muted small-print">{t('pk.disclaimer')}</p>
    </div>
  );
}
