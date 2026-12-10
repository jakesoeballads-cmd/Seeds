import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { mdiHandHeartOutline } from '@mdi/js';
import { Icon } from '@/components/Icon';
import { RvNav } from '@/components/relawan/RvNav';
import { getI18n } from '@/lib/i18n-server';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { getUser } from '@/lib/supabase/server';
import { isMissingRvTable } from '@/lib/relawan';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t('rv.title') };
}

/** Kerangka semua halaman Buku komunitas relawan: wajib login, judul, tab, dan cek tahap18. */
export default async function RvLayout({ children }: { children: React.ReactNode }) {
  const { t } = await getI18n();
  if (!isSupabaseConfigured) return <p className="alert info narrow">{t('err.needSupabase')}</p>;
  const { supabase, user } = await getUser();
  if (!user || !supabase) redirect('/masuk?next=/relawan');
  const { error } = await supabase.from('rv_members').select('id', { head: true, count: 'exact' }).eq('owner_id', user.id).limit(1);

  return (
    <div className="stack bank">
      <div className="bank-head">
        <h1>
          <Icon path={mdiHandHeartOutline} /> {t('rv.title')}
        </h1>
        <Link className="btn small ghost" href="/dashboard">{t('nav.dashboard')}</Link>
      </div>
      <RvNav />
      {error ? <p className="alert info">{isMissingRvTable(error) ? t('rv.notReady') : t('err.generic', { msg: error.message })}</p> : children}
      <p className="muted small-print">{t('rv.disclaimer')}</p>
    </div>
  );
}
