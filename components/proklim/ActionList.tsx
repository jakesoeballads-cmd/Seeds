import Link from 'next/link';
import { mdiLinkVariant, mdiPencilOutline } from '@mdi/js';
import { isSafeUrl } from '@/lib/adiwiyata';
import { getI18n } from '@/lib/i18n-server';
import { pkGroupOf, type PkAction } from '@/lib/proklim';
import { DeleteRow } from '../adiwiyata/DeleteRow';
import { Icon } from '../Icon';

/** Daftar aksi ProKlim, terbaru dulu. */
export async function ActionList({ rows, groups, actions = true }: { rows: PkAction[]; groups: Map<string, string>; actions?: boolean }) {
  const { t, f } = await getI18n();
  if (rows.length === 0) return <p className="muted">{t('pk.act.none')}</p>;
  return (
    <ul className="history bank-entries">
      {rows.map((a) => (
        <li key={a.id}>
          <span className="stack tight">
            <span>
              <span className="muted">{f.date(a.date)}</span> · <strong>{a.title}</strong>
            </span>
            <span className="row adw-tags">
              <span className={`eco-badge pk-${pkGroupOf(a.component)}`}>{t('pk.grp.' + pkGroupOf(a.component))}</span>
              <span className="eco-badge st-datang">{t('pk.comp.' + a.component)}</span>
            </span>
            <span className="muted small-print">
              {[a.location, a.group_id && groups.get(a.group_id), a.funding && `${t('pk.act.funding')}: ${a.funding}`].filter(Boolean).join(' · ')}
              {a.evidence_url && isSafeUrl(a.evidence_url) && (
                <>
                  {' · '}
                  <a href={a.evidence_url} target="_blank" rel="noopener noreferrer nofollow">
                    <Icon path={mdiLinkVariant} /> {t('aw.act.evidenceLink')}
                  </a>
                </>
              )}
            </span>
            {a.description && <span className="muted small-print">{a.description}</span>}
            {actions && (
              <span className="row">
                <Link className="link-btn" href={`/proklim/aksi?ubah=${a.id}`}>
                  <Icon path={mdiPencilOutline} /> {t('aw.edit')}
                </Link>
                <DeleteRow table="pk_actions" id={a.id} />
              </span>
            )}
          </span>
          <span className="bank-amount">{a.participants > 0 && <strong>{t('wh.guestsN', { n: f.num(a.participants) })}</strong>}</span>
        </li>
      ))}
    </ul>
  );
}
