import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { mdiSchoolOutline } from '@mdi/js';
import { Icon } from '@/components/Icon';
import { AdwNav } from '@/components/adiwiyata/AdwNav';
import { getI18n } from '@/lib/i18n-server';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { getUser } from '@/lib/supabase/server';
import { isMissingAdwTable } from '@/lib/adiwiyata';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t('aw.title') };
}

/** Kerangka semua halaman Buku sekolah Adiwiyata: wajib login, judul, tab, dan cek tahap16. */
export default async function AdwLayout({ children }: { children: React.ReactNode }) {
  const { t } = await getI18n();
  if (!isSupabaseConfigured) return <p className="alert info narrow">{t('err.needSupabase')}</p>;
  const { supabase, user } = await getUser();
  if (!user || !supabase) redirect('/masuk?next=/adiwiyata');
  const { error } = await supabase.from('adw_activities').select('id', { head: true, count: 'exact' }).eq('owner_id', user.id).limit(1);

  return (
    <div className="stack bank">
      <div className="bank-head">
        <h1>
          <Icon path={mdiSchoolOutline} /> {t('aw.title')}
        </h1>
        <Link className="btn small ghost" href="/dashboard">{t('nav.dashboard')}</Link>
      </div>
      <AdwNav />
      {error ? <p className="alert info">{isMissingAdwTable(error) ? t('aw.notReady') : t('err.generic', { msg: error.message })}</p> : children}
      <p className="muted small-print">{t('aw.disclaimer')}</p>
    </div>
  );
}
