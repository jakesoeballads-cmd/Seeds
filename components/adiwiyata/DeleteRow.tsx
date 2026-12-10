'use client';

import { useState } from 'react';
import { mdiDeleteOutline } from '@mdi/js';
import { Msg, useBankAction } from '../bank/useBankAction';
import { Icon } from '../Icon';
import { useI18n } from '../I18nProvider';

const TABLES = ['adw_members', 'adw_activities', 'adw_records', 'adw_schools', 'pk_groups', 'pk_actions', 'pk_outputs'] as const;

/** Hapus satu baris milik sendiri (dua langkah, tanpa dialog browser). */
export function DeleteRow({ table, id }: { table: (typeof TABLES)[number]; id: string }) {
  const { t } = useI18n();
  const { busy, msg, run } = useBankAction();
  const [ask, setAsk] = useState(false);
  if (!ask)
    return (
      <button type="button" className="link-btn muted" onClick={() => setAsk(true)}>
        <Icon path={mdiDeleteOutline} /> {t('bs.delete')}
      </button>
    );
  return (
    <span className="stack tight">
      <span className="row">
        <button type="button" className="btn small secondary" disabled={busy} onClick={() => run((sb) => sb.from(table).delete().eq('id', id))}>
          {t('wh.bk.deleteYes')}
        </button>
        <button type="button" className="btn small ghost" onClick={() => setAsk(false)}>
          {t('bs.cancelNo')}
        </button>
      </span>
      <Msg msg={msg} />
    </span>
  );
}
