import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { mdiBankOutline } from '@mdi/js';
import { Icon } from '@/components/Icon';
import { KopNav } from '@/components/koperasi/KopNav';
import { getI18n } from '@/lib/i18n-server';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { getUser } from '@/lib/supabase/server';
import { isMissingKopTable } from '@/lib/koperasi';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t('ko.title') };
}

/** Kerangka semua halaman Buku koperasi: wajib login, judul, tab, dan cek tahap19. */
export default async function KopLayout({ children }: { children: React.ReactNode }) {
  const { t } = await getI18n();
  if (!isSupabaseConfigured) return <p className="alert info narrow">{t('err.needSupabase')}</p>;
  const { supabase, user } = await getUser();
  if (!user || !supabase) redirect('/masuk?next=/koperasi');
  const { error } = await supabase.from('kop_members').select('id', { head: true, count: 'exact' }).eq('owner_id', user.id).limit(1);

  return (
    <div className="stack bank">
      <div className="bank-head">
        <h1>
          <Icon path={mdiBankOutline} /> {t('ko.title')}
        </h1>
        <Link className="btn small ghost" href="/dashboard">{t('nav.dashboard')}</Link>
      </div>
      <KopNav />
      {error ? <p className="alert info">{isMissingKopTable(error) ? t('ko.notReady') : t('err.generic', { msg: error.message })}</p> : children}
      <p className="muted small-print">{t('ko.disclaimer')}</p>
    </div>
  );
}
