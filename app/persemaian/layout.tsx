import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { mdiPotMixOutline } from '@mdi/js';
import { Icon } from '@/components/Icon';
import { PsNav } from '@/components/persemaian/PsNav';
import { getI18n } from '@/lib/i18n-server';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { getUser } from '@/lib/supabase/server';
import { isMissingPsTable } from '@/lib/persemaian';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t('ps.title') };
}

/** Kerangka semua halaman Buku persemaian: wajib login, judul, tab, dan cek tahap27. */
export default async function PsLayout({ children }: { children: React.ReactNode }) {
  const { t } = await getI18n();
  if (!isSupabaseConfigured) return <p className="alert info narrow">{t('err.needSupabase')}</p>;
  const { supabase, user } = await getUser();
  if (!user || !supabase) redirect('/masuk?next=/persemaian');
  const { error } = await supabase.from('ps_species').select('id', { head: true, count: 'exact' }).eq('owner_id', user.id).limit(1);

  return (
    <div className="stack bank">
      <div className="bank-head">
        <h1>
          <Icon path={mdiPotMixOutline} /> {t('ps.title')}
        </h1>
        <Link className="btn small ghost" href="/dashboard">{t('nav.dashboard')}</Link>
      </div>
      <PsNav />
      {error ? <p className="alert info">{isMissingPsTable(error) ? t('ps.notReady') : t('err.generic', { msg: error.message })}</p> : children}
      <p className="muted small-print">{t('ps.disclaimer')}</p>
    </div>
  );
}
