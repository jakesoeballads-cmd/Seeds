'use client';

import { useState } from 'react';
import { mdiAccountCheckOutline, mdiCashCheck, mdiCloseCircleOutline, mdiDeleteOutline, mdiUndoVariant } from '@mdi/js';
import type { BookingStatus } from '@/lib/wisata-hijau';
import { Msg, useBankAction } from '../bank/useBankAction';
import { Icon } from '../Icon';
import { useI18n } from '../I18nProvider';

/** Tombol cepat di daftar pemesanan: tandai datang, lunas, batal, atau aktifkan lagi. */
export function BookingQuick({ id, status, paid }: { id: string; status: BookingStatus; paid: boolean }) {
  const { t } = useI18n();
  const { busy, msg, run } = useBankAction();
  const set = (s: BookingStatus, p: boolean) => run((sb) => sb.rpc('eco_set_booking', { p_id: id, p_status: s, p_paid: p }));
  return (
    <span className="stack tight">
      <span className="row eco-quick">
        {status === 'dipesan' && (
          <button type="button" className="btn small" disabled={busy} onClick={() => set('datang', paid)}>
            <Icon path={mdiAccountCheckOutline} /> {t('wh.q.arrived')}
          </button>
        )}
        {status !== 'batal' && !paid && (
          <button type="button" className="btn small ghost" disabled={busy} onClick={() => set(status, true)}>
            <Icon path={mdiCashCheck} /> {t('wh.q.paid')}
          </button>
        )}
        {status === 'dipesan' && (
          <button type="button" className="btn small ghost" disabled={busy} onClick={() => set('batal', paid)}>
            <Icon path={mdiCloseCircleOutline} /> {t('wh.q.cancel')}
          </button>
        )}
        {status === 'batal' && (
          <button type="button" className="btn small ghost" disabled={busy} onClick={() => set('dipesan', paid)}>
            <Icon path={mdiUndoVariant} /> {t('wh.q.restore')}
          </button>
        )}
      </span>
      <Msg msg={msg && !msg.ok ? msg : null} />
    </span>
  );
}

/** Hapus pemesanan yang salah catat (dua langkah, tanpa dialog browser). */
export function DeleteBooking({ id }: { id: string }) {
  const { t } = useI18n();
  const { busy, msg, run } = useBankAction();
  const [ask, setAsk] = useState(false);
  if (!ask)
    return (
      <button type="button" className="link-btn muted" onClick={() => setAsk(true)}>
        <Icon path={mdiDeleteOutline} /> {t('wh.bk.delete')}
      </button>
    );
  return (
    <span className="stack tight">
      <span className="row">
        <button
          type="button"
          className="btn small secondary"
          disabled={busy}
          onClick={async () => {
            if (await run((sb) => sb.rpc('eco_delete_booking', { p_id: id }))) window.location.assign('/wisata-hijau/pemesanan');
          }}
        >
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
