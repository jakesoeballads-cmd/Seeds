'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { mdiAccountPlusOutline, mdiClose } from '@mdi/js';
import { getBrowserClient } from '@/lib/supabase/client';
import { rpcErrorText } from '@/lib/rpc-errors';
import { useI18n } from './I18nProvider';
import { Icon } from './Icon';

/** Admin menambah developer lewat email akun Benih-nya. */
export function AddDeveloper({ demo }: { demo?: boolean }) {
  const { t } = useI18n();
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  async function add(e: React.FormEvent) {
    e.preventDefault();
    const supabase = getBrowserClient();
    if (demo || !supabase) return setMsg({ ok: false, text: t('err.needSupabase') });
    setBusy(true);
    const { error } = await supabase.rpc('admin_add_developer', { p_email: email.trim() });
    setBusy(false);
    if (error) {
      return setMsg({ ok: false, text: error.hint === 'notFound' ? t('work.devNotFound') : /admin_add_developer/.test(error.message) ? t('work.notReady') : rpcErrorText(t, error) });
    }
    setMsg({ ok: true, text: t('work.devAdded') });
    setEmail('');
    router.refresh();
  }

  return (
    <form className="stack tight" onSubmit={add}>
      <div className="row admin-search">
        <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder={t('work.devEmailPh')} aria-label={t('work.devEmailPh')} required />
        <button className="btn small" type="submit" disabled={busy}>
          <Icon path={mdiAccountPlusOutline} /> {t('work.devAdd')}
        </button>
      </div>
      {msg && <p className={`alert ${msg.ok ? 'success' : 'error'}`} role="status">{msg.text}</p>}
    </form>
  );
}

/** Mencabut status developer. Catatan jam kerjanya tetap tersimpan. */
export function RemoveDeveloper({ id, name, demo }: { id: string; name: string; demo?: boolean }) {
  const { t } = useI18n();
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function remove() {
    if (!confirm(t('work.devRemoveConfirm', { name }))) return;
    const supabase = getBrowserClient();
    if (demo || !supabase) return;
    setBusy(true);
    const { error } = await supabase.rpc('admin_remove_developer', { p_user_id: id });
    setBusy(false);
    if (error) return alert(rpcErrorText(t, error));
    router.refresh();
  }

  return (
    <button type="button" className="icon-btn" onClick={remove} disabled={busy} aria-label={t('work.devRemove', { name })} title={t('work.devRemove', { name })}>
      <Icon path={mdiClose} />
    </button>
  );
}
