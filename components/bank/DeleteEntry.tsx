'use client';

import { useState } from 'react';
import { mdiUndoVariant } from '@mdi/js';
import { Icon } from '../Icon';
import { useI18n } from '../I18nProvider';
import { Msg, useBankAction } from './useBankAction';

/** Batalkan setoran atau penarikan yang salah catat (dua langkah, tanpa dialog browser). */
export function DeleteEntry({ kind, id }: { kind: 'deposit' | 'payout'; id: string }) {
  const { t } = useI18n();
  const { busy, msg, run } = useBankAction();
  const [ask, setAsk] = useState(false);

  if (!ask)
    return (
      <button type="button" className="link-btn muted" onClick={() => setAsk(true)}>
        <Icon path={mdiUndoVariant} /> {t('bs.cancelEntry')}
      </button>
    );
  return (
    <span className="stack tight">
      <span className="row">
        <button type="button" className="btn small secondary" disabled={busy} onClick={() => run((sb) => sb.rpc('waste_delete_entry', { p_kind: kind, p_id: id }))}>
          {t('bs.cancelYes')}
        </button>
        <button type="button" className="btn small ghost" onClick={() => setAsk(false)}>
          {t('bs.cancelNo')}
        </button>
      </span>
      <Msg msg={msg} />
    </span>
  );
}
