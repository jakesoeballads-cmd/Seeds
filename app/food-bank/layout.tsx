import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { mdiFoodApple } from '@mdi/js';
import { Icon } from '@/components/Icon';
import { FbNav } from '@/components/food-bank/FbNav';
import { getI18n } from '@/lib/i18n-server';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { getUser } from '@/lib/supabase/server';
import { isMissingFbTable } from '@/lib/food-bank';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t('fb.title') };
}

/** Kerangka semua halaman Buku food bank: wajib login, judul, tab, dan cek tahap26. */
export default async function FbLayout({ children }: { children: React.ReactNode }) {
  const { t } = await getI18n();
  if (!isSupabaseConfigured) return <p className="alert info narrow">{t('err.needSupabase')}</p>;
  const { supabase, user } = await getUser();
  if (!user || !supabase) redirect('/masuk?next=/food-bank');
  const { error } = await supabase.from('fb_donors').select('id', { head: true, count: 'exact' }).eq('owner_id', user.id).limit(1);

  return (
    <div className="stack bank">
      <div className="bank-head">
        <h1>
          <Icon path={mdiFoodApple} /> {t('fb.title')}
        </h1>
        <Link className="btn small ghost" href="/dashboard">{t('nav.dashboard')}</Link>
      </div>
      <FbNav />
      {error ? <p className="alert info">{isMissingFbTable(error) ? t('fb.notReady') : t('err.generic', { msg: error.message })}</p> : children}
      <p className="muted small-print">{t('fb.disclaimer')}</p>
    </div>
  );
}
