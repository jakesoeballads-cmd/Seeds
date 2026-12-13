import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { when } from '@/components/ActivityBits';
import { DONOR_BADGES, POINTS, PRICE, VOLUNTEER_BADGES, badgeInfo, type Badge } from '@/lib/constants';
import type { T } from '@/lib/i18n';
import { getI18n } from '@/lib/i18n-server';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { getUser } from '@/lib/supabase/server';
import type { Activity, JoinWithActivity } from '@/lib/types';
import { getWallet } from '@/lib/wallet';
import { PAYMENTS_ENABLED } from '@/lib/features';
import { mdiChevronRight, mdiBankOutline, mdiToolboxOutline, mdiHandHeartOutline, mdiHandshake, mdiHeart, mdiPineTree, mdiSchoolOutline, mdiStorefrontOutline, mdiWeatherPartlyRainy, mdiRecycle, mdiSprout, mdiTree } from '@mdi/js';
import { WASTE_FIELDS } from '@/lib/bank-sampah';
import { SHOP_FIELDS } from '@/lib/toko-hijau';
import { ADW_FIELDS } from '@/lib/adiwiyata';
import { PK_FIELDS } from '@/lib/proklim';
import { RV_FIELDS } from '@/lib/relawan';
import { KOP_FIELDS } from '@/lib/koperasi';
import { SRV_FIELDS } from '@/lib/servis-sewa';
import { ECO_FIELDS } from '@/lib/wisata-hijau';
import { Icon } from '@/components/Icon';

export const metadata: Metadata = { title: 'Dashboard' };
export const dynamic = 'force-dynamic';

export default async function DashboardPage() {
  const { t, f } = await getI18n();
  if (!isSupabaseConfigured) return <p className="alert info narrow">{t('err.needSupabase')}</p>;
  const { supabase, user } = await getUser();
  if (!user || !supabase) redirect('/masuk?next=/dashboard');

  const [{ data: profile }, { data: joinsData }, { data: mineData }, wallet, { data: donationsData }] = await Promise.all([
    supabase.from('profiles').select('*').eq('id', user.id).maybeSingle(),
    supabase
      .from('participants')
      .select('id, activity_id, user_id, role, status, agreed_benih, created_at, activity:activities(id, title, org_name, date, start_time, end_time)')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false }),
    supabase
      .from('activities')
      .select('id, title, location_name, date, start_time, end_time, participant_count, collected_benih, target_benih')
      .eq('owner_id', user.id)
      .order('date', { ascending: false }),
    getWallet(supabase, user.id),
    supabase
      .from('donations')
      .select('id, amount, message, created_at, activity:activities(id, title)')
      .eq('donor_id', user.id)
      .order('created_at', { ascending: false })
      .limit(5),
  ]);

  const joins = (joinsData ?? []) as unknown as JoinWithActivity[];
  const mine = (mineData ?? []) as unknown as Activity[];
  const attended = joins.filter((j) => j.role === 'volunteer' && j.status === 'attended').length;
  const points = attended * POINTS;
  const { balance, donated } = wallet;
  const donations = (donationsData ?? []) as unknown as RecentDonation[];
  const received = mine.reduce((s, a) => s + a.collected_benih, 0);
  const db = badgeInfo(DONOR_BADGES, donated);
  const vb = badgeInfo(VOLUNTEER_BADGES, points);
  // Kartu Buku bank sampah untuk member yang memilih bidang pengelolaan sampah di profilnya.
  const fields: string[] = (profile && 'entity_fields' in profile && profile.entity_fields) || [];
  const showBank = fields.some((x) => WASTE_FIELDS.includes(x));
  const showEco = fields.some((x) => ECO_FIELDS.includes(x));
  const showShop = fields.some((x) => SHOP_FIELDS.includes(x));
  const showAdw = fields.some((x) => ADW_FIELDS.includes(x));
  const showPk = fields.some((x) => PK_FIELDS.includes(x));
  const showRv = fields.some((x) => RV_FIELDS.includes(x));
  const showKop = fields.some((x) => KOP_FIELDS.includes(x));
  const showSrv = fields.some((x) => SRV_FIELDS.includes(x));
  const memberType = profile && 'member_type' in profile ? profile.member_type : null;
  const isOrg = !!memberType && memberType !== 'perorangan';
  // Nama organisasi ditampilkan utuh ("Bank Sampah Melati"), nama orang cukup nama depan.
  const name = (isOrg ? profile?.full_name : profile?.full_name?.split(' ')[0]) || user.email?.split('@')[0] || '';
  const anyTool = showBank || showEco || showShop || showAdw || showPk || showRv || showKop || showSrv;

  return (
    <div className="stack">
      <h1>{t('dash.hello', { name })}</h1>
      {/* Pendaftar lewat Google belum memilih jenis member. */}
      {profile && 'member_type' in profile && !profile.member_type && (
        <p className="alert info">
          {t('profile.typeMissing')} <Link href="/profil">{t('member.edit')}</Link>
        </p>
      )}
      <div className="row">
        <Link className="btn small ghost" href={`/member/${user.id}`}>{t('profile.viewPublic')}</Link>
        <Link className="btn small ghost" href="/profil">{t('member.edit')}</Link>
      </div>
      {showBank && (
        <Link className="card tool-card" href="/bank-sampah">
          <span className="tool-icon"><Icon path={mdiRecycle} /></span>
          <span className="tool-body">
            <strong>{t('bs.title')}</strong>
            <span className="muted">{t('bs.dashCard')}</span>
          </span>
          <Icon path={mdiChevronRight} />
        </Link>
      )}
      {showEco && (
        <Link className="card tool-card" href="/wisata-hijau">
          <span className="tool-icon"><Icon path={mdiPineTree} /></span>
          <span className="tool-body">
            <strong>{t('wh.title')}</strong>
            <span className="muted">{t('wh.dashCard')}</span>
          </span>
          <Icon path={mdiChevronRight} />
        </Link>
      )}
      {showShop && (
        <Link className="card tool-card" href="/toko-hijau">
          <span className="tool-icon"><Icon path={mdiStorefrontOutline} /></span>
          <span className="tool-body">
            <strong>{t('th.title')}</strong>
            <span className="muted">{t('th.dashCard')}</span>
          </span>
          <Icon path={mdiChevronRight} />
        </Link>
      )}
      {showAdw && (
        <Link className="card tool-card" href="/adiwiyata">
          <span className="tool-icon"><Icon path={mdiSchoolOutline} /></span>
          <span className="tool-body">
            <strong>{t('aw.title')}</strong>
            <span className="muted">{t('aw.dashCard')}</span>
          </span>
          <Icon path={mdiChevronRight} />
        </Link>
      )}
      {showPk && (
        <Link className="card tool-card" href="/proklim">
          <span className="tool-icon"><Icon path={mdiWeatherPartlyRainy} /></span>
          <span className="tool-body">
            <strong>{t('pk.title')}</strong>
            <span className="muted">{t('pk.dashCard')}</span>
          </span>
          <Icon path={mdiChevronRight} />
        </Link>
      )}
      {showRv && (
        <Link className="card tool-card" href="/relawan">
          <span className="tool-icon"><Icon path={mdiHandHeartOutline} /></span>
          <span className="tool-body">
            <strong>{t('rv.title')}</strong>
            <span className="muted">{t('rv.dashCard')}</span>
          </span>
          <Icon path={mdiChevronRight} />
        </Link>
      )}
      {showKop && (
        <Link className="card tool-card" href="/koperasi">
          <span className="tool-icon"><Icon path={mdiBankOutline} /></span>
          <span className="tool-body">
            <strong>{t('ko.title')}</strong>
            <span className="muted">{t('ko.dashCard')}</span>
          </span>
          <Icon path={mdiChevronRight} />
        </Link>
      )}
      {showSrv && (
        <Link className="card tool-card" href="/servis-sewa">
          <span className="tool-icon"><Icon path={mdiToolboxOutline} /></span>
          <span className="tool-body">
            <strong>{t('sr.title')}</strong>
            <span className="muted">{t('sr.dashCard')}</span>
          </span>
          <Icon path={mdiChevronRight} />
        </Link>
      )}
      {/* Organisasi yang belum memilih bidang belum melihat buku kerja apa pun: arahkan ke profil. */}
      {isOrg && !anyTool && (
        <Link className="card tool-card" href="/profil">
          <span className="tool-icon"><Icon path={mdiSprout} /></span>
          <span className="tool-body">
            <strong>{t('dash.toolsTitle')}</strong>
            <span className="muted">{t('dash.toolsHint')}</span>
          </span>
          <Icon path={mdiChevronRight} />
        </Link>
      )}
      {!PAYMENTS_ENABLED && balance > 0 && (
        <p className="alert info">
          <Link href="/dompet">{t('off.dashBalance', { n: f.num(balance) })}</Link>
        </p>
      )}
      <div className="stats">
        {PAYMENTS_ENABLED && (
        <>
        <div className="stat">
          <span className="stat-label">{t('dash.owned')}</span>
          <span className="stat-value"><Icon path={mdiSprout} /> {f.num(balance)}</span>
          <Link className="btn small" href="/dompet">{t('dash.buyWithdraw')}</Link>
        </div>
        <div className="stat">
          <span className="stat-label">{t('dash.donated')}</span>
          <span className="stat-value"><Icon path={mdiHeart} /> {f.num(donated)}</span>
          <BadgeTile t={t} b={db} unit="Benih" num={f.num} />
        </div>
        </>
        )}
        <div className="stat">
          <span className="stat-label">{t('dash.points')}</span>
          <span className="stat-value"><Icon path={mdiHandshake} /> {f.num(points)}</span>
          <BadgeTile t={t} b={vb} unit={t('unit.points')} num={f.num} />
          <span className="muted">{t('dash.volEvents', { n: attended, p: POINTS })}</span>
        </div>
        <div className="stat">
          <span className="stat-label">{PAYMENTS_ENABLED ? t('dash.received') : t('dash.mine')}</span>
          <span className="stat-value"><Icon path={mdiTree} /> {f.num(PAYMENTS_ENABLED ? received : mine.length)}</span>
          {PAYMENTS_ENABLED && <span className="muted">{t('dash.fromN', { n: mine.length })}</span>}
          <Link className="btn small" href="/buat">{t('home.ctaCreate')}</Link>
        </div>
      </div>

      <section className="card stack tight">
        <h2>{t('dash.history')}</h2>
        {joins.length === 0 ? (
          <p className="muted">
            {t('dash.noJoins')} <Link href="/">{t('nav.explore')}</Link>
          </p>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>{t('th.activity')}</th>
                  <th>{t('th.date')}</th>
                  <th>{t('th.role')}</th>
                  <th>{t('th.status')}</th>
                </tr>
              </thead>
              <tbody>
                {joins.map((j) => (
                  <tr key={j.id}>
                    <td>
                      {j.activity ? <Link href={`/kegiatan/${j.activity.id}`}>{j.activity.title}</Link> : '—'}
                      {j.activity && (
                        <>
                          <br />
                          <span className="muted">{t('by', { name: j.activity.org_name })}</span>
                        </>
                      )}
                    </td>
                    <td>{j.activity ? when(t, f, j.activity) : ''}</td>
                    <td>{j.role === 'paid' ? t('role.paid') : t('role.vol')}</td>
                    <td>
                      <span className={`badge ${j.status}`}>{t('st.' + j.status)}</span>
                      {j.role === 'volunteer' && j.status === 'attended' && (
                        <>
                          <br />
                          <span className="muted">{t('dash.plusPoints', { n: POINTS })}</span>
                        </>
                      )}
                      {j.agreed_benih ? (
                        <>
                          <br />
                          <span className="muted">{f.num(j.agreed_benih)} Benih</span>
                        </>
                      ) : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="card stack tight">
        <h2>{t('dash.mine')}</h2>
        {mine.length === 0 ? (
          <p className="muted">
            {t('dash.noMine')} <Link href="/buat">{t('home.ctaCreate')}</Link>
          </p>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>{t('th.activity')}</th>
                  <th>{t('th.date')}</th>
                  <th>{t('th.participants')}</th>
                  {PAYMENTS_ENABLED && <th>{t('th.collected')}</th>}
                </tr>
              </thead>
              <tbody>
                {mine.map((a) => (
                  <tr key={a.id}>
                    <td>
                      <Link href={`/kegiatan/${a.id}`}>{a.title}</Link>
                      <br />
                      <span className="muted">{a.location_name}</span>
                    </td>
                    <td>{when(t, f, a)}</td>
                    <td>{f.num(a.participant_count)}</td>
                    {PAYMENTS_ENABLED && (
                      <td>
                        <strong>{f.num(a.collected_benih)}</strong>
                        {a.target_benih ? ' / ' + f.num(a.target_benih) : ''}
                        <br />
                        <span className="muted">{f.rp(a.collected_benih * PRICE)}</span>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {PAYMENTS_ENABLED && (
      <section className="card stack tight">
        <h2>{t('dash.recentDonations')}</h2>
        {donations.length === 0 ? (
          <p className="muted">
            {t('dash.noDonations')} <Link href="/">{t('nav.explore')}</Link>
          </p>
        ) : (
          <ul className="history">
            {donations.map((d) => (
              <li key={d.id}>
                <span>
                  {d.activity ? <Link href={`/kegiatan/${d.activity.id}`}>{d.activity.title}</Link> : '—'}
                  {d.message && (
                    <>
                      <br />
                      <span className="muted">“{d.message}”</span>
                    </>
                  )}
                  <br />
                  <span className="muted">{f.date(d.created_at)}</span>
                </span>
                <strong><Icon path={mdiHeart} /> {f.num(d.amount)} Benih</strong>
              </li>
            ))}
          </ul>
        )}
      </section>

      )}

      <div className="badge-columns">
        {PAYMENTS_ENABLED && (
          <section className="card stack tight">
            <h2>{t('dash.donorBadges')}</h2>
            <BadgeList t={t} tiers={DONOR_BADGES} total={donated} req={(x) => t('badge.donorReq', { n: f.num(x.min) })} />
          </section>
        )}
        <section className="card stack tight">
          <h2>{t('dash.volBadges')}</h2>
          <BadgeList t={t} tiers={VOLUNTEER_BADGES} total={points} req={(x) => t('badge.volReq', { pts: f.num(x.min), n: x.min / POINTS })} />
        </section>
      </div>
    </div>
  );
}

type RecentDonation = { id: string; amount: number; message: string | null; created_at: string; activity: { id: string; title: string } | null };

function BadgeTile({ t, b, unit, num }: { t: T; b: ReturnType<typeof badgeInfo>; unit: string; num: (n: number) => string }) {
  return (
    <>
      {b.current ? (
        <span className="badge-pill">
          <span className="coin" aria-hidden="true">{b.current.icon}</span> {t(b.current.key)}
        </span>
      ) : (
        <span className="muted">{t('badge.none')}</span>
      )}
      {b.next ? (
        <>
          <div className="bar" style={{ width: '100%' }}>
            <div style={{ width: `${Math.round(b.progress * 100)}%` }} />
          </div>
          <span className="muted">{t('badge.toNext', { n: num(b.remaining), unit, badge: `${b.next.icon} ${t(b.next.key)}` })}</span>
        </>
      ) : (
        <span className="muted">{t('badge.max')}</span>
      )}
    </>
  );
}

function BadgeList({ t, tiers, total, req }: { t: T; tiers: Badge[]; total: number; req: (b: Badge) => string }) {
  return (
    <ul className="badge-list">
      {tiers.map((x) => (
        <li key={x.key} className={total >= x.min ? 'earned' : ''}>
          <span className="coin" aria-hidden="true">{x.icon}</span> <strong>{t(x.key)}</strong> <span className="muted">{req(x)}</span>
        </li>
      ))}
    </ul>
  );
}
