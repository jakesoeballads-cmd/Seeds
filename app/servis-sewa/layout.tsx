import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { mdiToolboxOutline } from '@mdi/js';
import { Icon } from '@/components/Icon';
import { SrvNav } from '@/components/servis/SrvNav';
import { getI18n } from '@/lib/i18n-server';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { getUser } from '@/lib/supabase/server';
import { isMissingSrvTable } from '@/lib/servis-sewa';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t('sr.title') };
}

/** Kerangka semua halaman Buku thrift, servis & sewa: wajib login, judul, tab, dan cek tahap20. */
export default async function SrvLayout({ children }: { children: React.ReactNode }) {
  const { t } = await getI18n();
  if (!isSupabaseConfigured) return <p className="alert info narrow">{t('err.needSupabase')}</p>;
  const { supabase, user } = await getUser();
  if (!user || !supabase) redirect('/masuk?next=/servis-sewa');
  const { error } = await supabase.from('srv_repairs').select('id', { head: true, count: 'exact' }).eq('owner_id', user.id).limit(1);

  return (
    <div className="stack bank">
      <div className="bank-head">
        <h1>
          <Icon path={mdiToolboxOutline} /> {t('sr.title')}
        </h1>
        <Link className="btn small ghost" href="/dashboard">{t('nav.dashboard')}</Link>
      </div>
      <SrvNav />
      {error ? <p className="alert info">{isMissingSrvTable(error) ? t('sr.notReady') : t('err.generic', { msg: error.message })}</p> : children}
      <p className="muted small-print">{t('sr.disclaimer')}</p>
    </div>
  );
}
