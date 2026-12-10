'use client';

import { useState } from 'react';
import { mdiUndoVariant } from '@mdi/js';
import { Msg, useBankAction } from '../bank/useBankAction';
import { Icon } from '../Icon';
import { useI18n } from '../I18nProvider';

/** Batalkan penjualan atau stok masuk yang salah catat; stok dikembalikan (dua langkah, tanpa dialog browser). */
export function CancelEntry({ kind, id }: { kind: 'sale' | 'restock'; id: string }) {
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
        <button type="button" className="btn small secondary" disabled={busy} onClick={() => run((sb) => sb.rpc('shop_delete_entry', { p_kind: kind, p_id: id }))}>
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
