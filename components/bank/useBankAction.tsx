'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { rpcErrorText } from '@/lib/rpc-errors';
import { getBrowserClient } from '@/lib/supabase/client';
import { useI18n } from '../I18nProvider';

type Sb = NonNullable<ReturnType<typeof getBrowserClient>>;
type Result = { error: { code?: string; hint?: string | null; message: string } | null };

/** Jalankan satu aksi Supabase dengan status sibuk, pesan galat yang ramah, lalu muat ulang data halaman. */
export function useBankAction() {
  const { t } = useI18n();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  async function run(fn: (sb: Sb) => PromiseLike<Result>, okText?: string) {
    const sb = getBrowserClient();
    if (!sb) {
      setMsg({ ok: false, text: t('err.needSupabase') });
      return false;
    }
    setBusy(true);
    setMsg(null);
    const { error } = await fn(sb);
    setBusy(false);
    if (error) {
      const text =
        error.code === '23505' ? t('bs.err.duplicate') : error.code === '23503' ? t('bs.err.inUse') : rpcErrorText(t, error);
      setMsg({ ok: false, text });
      return false;
    }
    if (okText) setMsg({ ok: true, text: okText });
    router.refresh();
    return true;
  }

  return { busy, msg, setMsg, run };
}

export function Msg({ msg }: { msg: { ok: boolean; text: string } | null }) {
  if (!msg) return null;
  return (
    <p className={`alert ${msg.ok ? 'success' : 'error'}`} role={msg.ok ? 'status' : 'alert'}>
      {msg.text}
    </p>
  );
}
