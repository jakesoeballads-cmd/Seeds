import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { mdiPineTree } from '@mdi/js';
import { Icon } from '@/components/Icon';
import { WisataNav } from '@/components/wisata/WisataNav';
import { getI18n } from '@/lib/i18n-server';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { getUser } from '@/lib/supabase/server';
import { isMissingEcoTable } from '@/lib/wisata-hijau';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t('wh.title') };
}

/** Kerangka semua halaman Buku wisata hijau: wajib login, judul, tab, dan cek tahap14. */
export default async function WisataLayout({ children }: { children: React.ReactNode }) {
  const { t } = await getI18n();
  if (!isSupabaseConfigured) return <p className="alert info narrow">{t('err.needSupabase')}</p>;
  const { supabase, user } = await getUser();
  if (!user || !supabase) redirect('/masuk?next=/wisata-hijau');
  const { error } = await supabase.from('eco_packages').select('id', { head: true, count: 'exact' }).eq('owner_id', user.id).limit(1);

  return (
    <div className="stack bank">
      <div className="bank-head">
        <h1>
          <Icon path={mdiPineTree} /> {t('wh.title')}
        </h1>
        <Link className="btn small ghost" href="/dashboard">{t('nav.dashboard')}</Link>
      </div>
      <WisataNav />
      {error ? <p className="alert info">{isMissingEcoTable(error) ? t('wh.notReady') : t('err.generic', { msg: error.message })}</p> : children}
      <p className="muted small-print">{t('wh.disclaimer')}</p>
    </div>
  );
}
