import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { mdiSproutOutline } from '@mdi/js';
import { Icon } from '@/components/Icon';
import { KbNav } from '@/components/kebun/KbNav';
import { getI18n } from '@/lib/i18n-server';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { getUser } from '@/lib/supabase/server';
import { isMissingKbTable } from '@/lib/kebun';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t('kb.title') };
}

/** Kerangka semua halaman Buku kebun komunitas: wajib login, judul, tab, dan cek tahap22. */
export default async function KbLayout({ children }: { children: React.ReactNode }) {
  const { t } = await getI18n();
  if (!isSupabaseConfigured) return <p className="alert info narrow">{t('err.needSupabase')}</p>;
  const { supabase, user } = await getUser();
  if (!user || !supabase) redirect('/masuk?next=/kebun');
  const { error } = await supabase.from('kb_plots').select('id', { head: true, count: 'exact' }).eq('owner_id', user.id).limit(1);

  return (
    <div className="stack bank">
      <div className="bank-head">
        <h1>
          <Icon path={mdiSproutOutline} /> {t('kb.title')}
        </h1>
        <Link className="btn small ghost" href="/dashboard">{t('nav.dashboard')}</Link>
      </div>
      <KbNav />
      {error ? <p className="alert info">{isMissingKbTable(error) ? t('kb.notReady') : t('err.generic', { msg: error.message })}</p> : children}
      <p className="muted small-print">{t('kb.disclaimer')}</p>
    </div>
  );
}
