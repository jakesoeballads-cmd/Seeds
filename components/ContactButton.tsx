'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { getBrowserClient } from '@/lib/supabase/client';
import { useI18n } from './I18nProvider';
import { mdiAccountCheck, mdiAccountPlusOutline } from '@mdi/js';
import { Icon } from './Icon';

/** Tombol simpan/hapus member dari kontak sendiri (satu arah, tanpa persetujuan). */
export function ContactButton({ me, other, saved }: { me: string; other: string; saved: boolean }) {
  const { t } = useI18n();
  const router = useRouter();
  const [isSaved, setSaved] = useState(saved);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function toggle() {
    const supabase = getBrowserClient();
    if (!supabase) return setError(t('err.needSupabase'));
    setBusy(true);
    setError(null);
    const { error } = isSaved
      ? await supabase.from('contacts').delete().eq('owner_id', me).eq('contact_id', other)
      : await supabase.from('contacts').upsert({ owner_id: me, contact_id: other }, { onConflict: 'owner_id,contact_id', ignoreDuplicates: true });
    setBusy(false);
    if (error) return setError(/contacts/i.test(error.message) ? t('contact.notReady') : t('err.generic', { msg: error.message }));
    setSaved(!isSaved);
    router.refresh();
  }

  return (
    <>
      <button
        type="button"
        className={`btn small${isSaved ? ' ghost' : ' contact-add'}`}
        onClick={toggle}
        disabled={busy}
        aria-pressed={isSaved}
        title={isSaved ? t('contact.removeHint') : undefined}
      >
        <Icon path={isSaved ? mdiAccountCheck : mdiAccountPlusOutline} /> {isSaved ? t('contact.saved') : t('contact.add')}
      </button>
      {error && <p className="alert error" role="alert">{error}</p>}
    </>
  );
}
