import type { Metadata } from 'next';
import Link from 'next/link';
import { mdiMagnify, mdiMapMarker, mdiMapSearchOutline, mdiTree } from '@mdi/js';
import { Avatar } from '@/components/Avatar';
import { GROUP_ICONS, SECTOR_ICONS } from '@/components/EntityBits';
import { Icon } from '@/components/Icon';
import { ENTITY_SECTORS, FIELD_GROUPS, isField, isSector } from '@/lib/entities';
import { getI18n } from '@/lib/i18n-server';
import { searchEntities } from '@/lib/social';
import { getUser } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t('cari.title') };
}

type Params = { q?: string; sektor?: string; bidang?: string };

/** Tautan /cari dengan filter yang sama, kecuali yang diganti. */
function href(cur: { q: string; sector: string | null; field: string | null }, next: Partial<{ sector: string | null; field: string | null }>) {
  const v = { ...cur, ...next };
  const p = new URLSearchParams();
  if (v.q) p.set('q', v.q);
  if (v.sector) p.set('sektor', v.sector);
  if (v.field) p.set('bidang', v.field);
  const s = p.toString();
  return s ? `/cari?${s}` : '/cari';
}

/** Halaman Cari: penggiat ekologi menurut sektor (siapa) dan bidang (apa). */
export default async function SearchPage({ searchParams }: { searchParams: Promise<Params> }) {
  const sp = await searchParams;
  const q = String(sp.q ?? '').trim().slice(0, 80);
  const sector = isSector(sp.sektor) ? sp.sektor : null;
  const field = isField(sp.bidang) ? sp.bidang : null;
  const cur = { q, sector, field };

  const { t } = await getI18n();
  const { supabase, user } = await getUser();
  const res = await searchEntities(supabase, cur);
  const filtered = !!(q || sector || field);

  return (
    <div className="stack cari">
      <header className="stack tight">
        <h1>{t('cari.title')}</h1>
        <p className="muted">{t('cari.lead')}</p>
        <form className="search-bar" role="search" action="/cari">
          <label className="visually-hidden" htmlFor="cari-q">{t('cari.label')}</label>
          <input id="cari-q" name="q" type="search" autoComplete="off" defaultValue={q} placeholder={t('cari.ph')} />
          {sector && <input type="hidden" name="sektor" value={sector} />}
          {field && <input type="hidden" name="bidang" value={field} />}
          <button className="btn" type="submit"><Icon path={mdiMagnify} /> {t('search.btn')}</button>
        </form>
      </header>

      <nav className="stack tight" aria-label={t('cari.sector')}>
        <h2 className="filter-title">{t('cari.sector')}</h2>
        <div className="chips scroll">
          <Link className="chip" href={href(cur, { sector: null })} aria-current={!sector ? 'true' : undefined}>{t('cari.all')}</Link>
          {ENTITY_SECTORS.map((s) => (
            <Link key={s} className="chip" href={href(cur, { sector: sector === s ? null : s })} aria-current={sector === s ? 'true' : undefined} title={t(`es.${s}.d`)}>
              <Icon path={SECTOR_ICONS[s]} /> {t('es.' + s)}
            </Link>
          ))}
        </div>
      </nav>

      <div className="cari-layout">
        <nav className="field-groups" aria-label={t('cari.field')}>
          <h2 className="filter-title">{t('cari.field')}</h2>
          {FIELD_GROUPS.map((g) => (
            <div key={g.key} className="field-group">
              <h3><Icon path={GROUP_ICONS[g.key]} /> {t('efg.' + g.key)}</h3>
              <div className="chips scroll">
                {g.fields.map((k) => (
                  <Link key={k} className="chip small" href={href(cur, { field: field === k ? null : k })} aria-current={field === k ? 'true' : undefined}>
                    {t('ef.' + k)}
                  </Link>
                ))}
              </div>
            </div>
          ))}
        </nav>

        <section className="stack tight" aria-live="polite">
          {res === null ? (
            <p className="alert info">{t('cari.notReady')}</p>
          ) : (
            <>
              <div className="list-header">
                <p className="muted" style={{ margin: 0 }}>{t('cari.count', { n: res.list.length })}</p>
                {filtered && <Link className="btn small ghost" href="/cari">{t('cari.reset')}</Link>}
              </div>
              {res.sample && <p className="alert info">{t('cari.sample')}</p>}
              {res.list.length === 0 ? (
                <p className="card muted">{t('cari.none')}</p>
              ) : (
                <ul className="entity-list">
                  {res.list.map((e, i) => (
                    <li key={e.id + i}>
                      <Link className="entity-card" href={`/member/${e.id}`}>
                        <Avatar name={e.full_name} src={e.avatar_url} />
                        <div className="entity-body">
                          <strong className="entity-name">{e.full_name || t('member.title')}</strong>
                          <span className="entity-meta">
                            {e.entity_sector && (
                              <span className="member-type"><Icon path={SECTOR_ICONS[e.entity_sector]} /> {t('es.' + e.entity_sector)}</span>
                            )}
                            {e.city && <span className="muted"><Icon path={mdiMapMarker} /> {e.city}</span>}
                            {e.activity_count > 0 && <span className="muted"><Icon path={mdiTree} /> {t('cari.activities', { n: e.activity_count })}</span>}
                          </span>
                          {e.entity_fields.length > 0 && (
                            <span className="field-tags">
                              {e.entity_fields.map((k) => (
                                <span key={k} className={field === k ? 'on' : undefined}>{t('ef.' + k)}</span>
                              ))}
                            </span>
                          )}
                        </div>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </>
          )}

          <div className="card stack tight cari-join">
            <h2>{t('cari.joinTitle')}</h2>
            <p className="muted">{t('cari.joinText')}</p>
            <div className="row">
              <Link className="btn" href={user ? '/profil' : '/daftar'}>{t('cari.joinBtn')}</Link>
              <Link className="btn ghost" href="/#cari"><Icon path={mdiMapSearchOutline} /> {t('cari.activitiesLink')}</Link>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
