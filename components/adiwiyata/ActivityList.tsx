import Link from 'next/link';
import { mdiLinkVariant, mdiPencilOutline, mdiSchoolOutline } from '@mdi/js';
import { isSafeUrl, type AdwActivity } from '@/lib/adiwiyata';
import { getI18n } from '@/lib/i18n-server';
import { Icon } from '../Icon';
import { DeleteRow } from './DeleteRow';

/** Daftar kegiatan PBLHS, terbaru dulu. */
export async function ActivityList({ rows, actions = true }: { rows: AdwActivity[]; actions?: boolean }) {
  const { t, f } = await getI18n();
  if (rows.length === 0) return <p className="muted">{t('aw.act.none')}</p>;
  return (
    <ul className="history bank-entries">
      {rows.map((a) => (
        <li key={a.id}>
          <span className="stack tight">
            <span>
              <span className="muted">{f.date(a.date)}</span> · <strong>{a.title}</strong>
            </span>
            <span className="row adw-tags">
              <span className="eco-badge" title={t('aw.comp.' + a.component)}>{t('aw.compShort.' + a.component)}</span>
              <span className="eco-badge st-datang">{t('aw.topic.' + a.topic)}</span>
              {a.in_lesson && (
                <span className="eco-badge">
                  <Icon path={mdiSchoolOutline} /> {t('aw.act.inLessonShort')}
                </span>
              )}
            </span>
            {a.description && <span className="muted small-print">{a.description}</span>}
            {(a.partner || (a.evidence_url && isSafeUrl(a.evidence_url))) && (
              <span className="muted small-print">
                {a.partner && `${t('aw.act.partner')}: ${a.partner}`}
                {a.partner && a.evidence_url && ' · '}
                {a.evidence_url && isSafeUrl(a.evidence_url) && (
                  <a href={a.evidence_url} target="_blank" rel="noopener noreferrer nofollow">
                    <Icon path={mdiLinkVariant} /> {t('aw.act.evidenceLink')}
                  </a>
                )}
              </span>
            )}
            {actions && (
              <span className="row">
                <Link className="link-btn" href={`/adiwiyata/kegiatan?ubah=${a.id}`}>
                  <Icon path={mdiPencilOutline} /> {t('aw.edit')}
                </Link>
                <DeleteRow table="adw_activities" id={a.id} />
              </span>
            )}
          </span>
          <span className="bank-amount">{a.participants > 0 && <strong>{t('wh.guestsN', { n: f.num(a.participants) })}</strong>}</span>
        </li>
      ))}
    </ul>
  );
}
