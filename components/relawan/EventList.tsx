import Link from 'next/link';
import { mdiPencilOutline } from '@mdi/js';
import { getI18n } from '@/lib/i18n-server';
import type { RvEvent } from '@/lib/relawan';
import { Icon } from '../Icon';
import { DeleteEvent } from './EventForm';

/** Daftar kegiatan dengan jumlah hadir dan nama peserta. */
export async function EventList({ rows, names, actions = true }: { rows: RvEvent[]; names: Map<string, string>; actions?: boolean }) {
  const { t, f } = await getI18n();
  if (rows.length === 0) return <p className="muted">{t('rv.ev.list0')}</p>;
  return (
    <ul className="history bank-entries">
      {rows.map((e) => {
        const att = e.attendance ?? [];
        return (
          <li key={e.id}>
            <span className="stack tight">
              <span>
                <span className="muted">{f.date(e.date)}</span> · <strong>{e.title}</strong>
                {e.location && <span className="muted"> · {e.location}</span>}
              </span>
              {att.length > 0 && <span className="muted small-print">{att.map((a) => names.get(a.member_id) ?? '—').join(', ')}</span>}
              {e.note && <span className="muted small-print">{e.note}</span>}
              {actions && (
                <span className="row">
                  <Link className="link-btn" href={`/relawan/kegiatan?ubah=${e.id}`}>
                    <Icon path={mdiPencilOutline} /> {t('aw.edit')}
                  </Link>
                  <DeleteEvent id={e.id} />
                </span>
              )}
            </span>
            <span className="bank-amount">
              <strong>{t('wh.guestsN', { n: att.length })}</strong>
              <span className="muted">{t('rv.hoursN', { n: f.num(Number(e.hours), { maximumFractionDigits: 1 }) })}</span>
            </span>
          </li>
        );
      })}
    </ul>
  );
}
