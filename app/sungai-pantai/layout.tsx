import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { mdiWaves } from '@mdi/js';
import { Icon } from '@/components/Icon';
import { SgNav } from '@/components/sungai-pantai/SgNav';
import { getI18n } from '@/lib/i18n-server';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { getUser } from '@/lib/supabase/server';
import { isMissingSgTable } from '@/lib/sungai-pantai';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t('sg.title') };
}

/** Kerangka semua halaman Buku sungai & pantai: wajib login, judul, tab, dan cek tahap28. */
export default async function SgLayout({ children }: { children: React.ReactNode }) {
  const { t } = await getI18n();
  if (!isSupabaseConfigured) return <p className="alert info narrow">{t('err.needSupabase')}</p>;
  const { supabase, user } = await getUser();
  if (!user || !supabase) redirect('/masuk?next=/sungai-pantai');
  const { error } = await supabase.from('sg_sites').select('id', { head: true, count: 'exact' }).eq('owner_id', user.id).limit(1);

  return (
    <div className="stack bank">
      <div className="bank-head">
        <h1>
          <Icon path={mdiWaves} /> {t('sg.title')}
        </h1>
        <Link className="btn small ghost" href="/dashboard">{t('nav.dashboard')}</Link>
      </div>
      <SgNav />
      {error ? <p className="alert info">{isMissingSgTable(error) ? t('sg.notReady') : t('err.generic', { msg: error.message })}</p> : children}
      <p className="muted small-print">{t('sg.disclaimer')}</p>
    </div>
  );
}
