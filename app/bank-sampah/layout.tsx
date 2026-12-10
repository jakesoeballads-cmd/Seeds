import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { mdiRecycle } from '@mdi/js';
import { BankNav } from '@/components/bank/BankNav';
import { Icon } from '@/components/Icon';
import { isMissingTable } from '@/lib/bank-sampah';
import { getI18n } from '@/lib/i18n-server';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { getUser } from '@/lib/supabase/server';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t('bs.title') };
}

/** Kerangka semua halaman Buku bank sampah: wajib login, judul, tab, dan cek tahap13. */
export default async function BankLayout({ children }: { children: React.ReactNode }) {
  const { t } = await getI18n();
  if (!isSupabaseConfigured) return <p className="alert info narrow">{t('err.needSupabase')}</p>;
  const { supabase, user } = await getUser();
  if (!user || !supabase) redirect('/masuk?next=/bank-sampah');
  const { error } = await supabase.from('waste_types').select('id', { head: true, count: 'exact' }).eq('owner_id', user.id).limit(1);

  return (
    <div className="stack bank">
      <div className="bank-head">
        <h1>
          <Icon path={mdiRecycle} /> {t('bs.title')}
        </h1>
        <Link className="btn small ghost" href="/dashboard">{t('nav.dashboard')}</Link>
      </div>
      <BankNav />
      {error ? <p className="alert info">{isMissingTable(error) ? t('bs.notReady') : t('err.generic', { msg: error.message })}</p> : children}
      <p className="muted small-print">{t('bs.disclaimer')}</p>
    </div>
  );
}
