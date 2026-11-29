import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { mdiChevronLeft, mdiChevronRight, mdiDownload, mdiTimerOutline } from '@mdi/js';
import { AddDeveloper, RemoveDeveloper } from '@/components/AdminDevelopers';
import { Icon } from '@/components/Icon';
import { WorkEntryActions, WorkEntryForm, WorkTimer } from '@/components/WorkTimer';
import { isAdmin, isDeveloper } from '@/lib/admin';
import { LOCALES, type T } from '@/lib/i18n';
import { getI18n } from '@/lib/i18n-server';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { getUser } from '@/lib/supabase/server';
import { durationMs, perDay, splitHm, totalMs, weekRange, wibDate, wibTime, type WorkLog } from '@/lib/worklog';

export const metadata: Metadata = { title: 'Jam kerja' };
export const dynamic = 'force-dynamic';

type Dev = { id: string; name: string };

const hm = (t: T, ms: number) => t('work.hm', splitHm(ms));

/** Data contoh agar tampilan bisa dilihat sebelum Supabase terhubung. */
function demoData(days: string[], now: number) {
  const at = (d: number, time: string) => new Date(Date.parse(`${days[d]}T${time}:00Z`) - 7 * 3600_000).toISOString();
  const devs: Dev[] = [
    { id: 'me', name: 'Rizky Pratama' },
    { id: 'd2', name: 'Ayu Lestari' },
  ];
  const mk = (id: string, user: string, d: number, a: string, b: string | null, note: string, manual = false): WorkLog => ({
    id, user_id: user, started_at: at(d, a), ended_at: b ? at(d, b) : null, note, manual,
  });
  const logs: WorkLog[] = [
    mk('l1', 'me', 0, '09:00', '12:15', 'Halaman jam kerja: tabel dan aturan akses'),
    mk('l2', 'me', 0, '13:00', '17:30', 'Timer dan catatan manual'),
    mk('l3', 'me', 1, '09:30', '11:45', 'Perbaiki tampilan ponsel di halaman Cari', true),
    mk('l4', 'me', 1, '13:00', '16:40', 'Ekspor CSV untuk admin'),
    mk('l5', 'me', 2, '08:45', '12:00', 'Review keamanan RLS'),
    mk('l6', 'me', 3, '10:00', '15:20', 'Notifikasi pesan baru'),
    mk('l7', 'd2', 0, '10:00', '15:00', 'Integrasi Google Maps'),
    mk('l8', 'd2', 1, '08:00', '12:00', 'Uji pembayaran Midtrans'),
    mk('l9', 'd2', 2, '09:00', '17:00', 'Halaman profil publik', true),
    mk('l10', 'd2', 4, '13:00', '16:30', 'Perbaikan bug galeri foto'),
  ].filter((l) => Date.parse(l.started_at) < now);
  const running: WorkLog = { id: 'l6', user_id: 'me', started_at: new Date(now - 47 * 60_000 - 12_000).toISOString(), ended_at: null, note: 'Rapikan halaman admin', manual: false };
  const inWeek = days.includes(wibDate(running.started_at));
  return { devs, logs: inWeek ? [...logs, running] : logs, running };
}

export default async function WorkPage({ searchParams }: { searchParams: Promise<{ minggu?: string }> }) {
  const { t, f, lang } = await getI18n();
  const param = (await searchParams).minggu;
  const now = Date.now();
  const week = weekRange(param, now);
  const demo = !isSupabaseConfigured;

  let me = 'me';
  let isDev = true;
  let admin = true;
  let mine: WorkLog[] = [];
  let running: WorkLog | null = null;
  let team: { dev: Dev; logs: WorkLog[] }[] = [];
  let failed = false;
  let currentDevs = new Set<string>();

  if (demo) {
    const d = demoData(week.days, now);
    mine = d.logs.filter((l) => l.user_id === 'me');
    running = d.running;
    currentDevs = new Set(d.devs.map((x) => x.id));
    team = d.devs.map((dev) => ({ dev, logs: d.logs.filter((l) => l.user_id === dev.id) }));
  } else {
    const { supabase, user } = await getUser();
    if (!user || !supabase) redirect('/masuk?next=/jam-kerja');
    me = user.id;
    [isDev, admin] = await Promise.all([isDeveloper(supabase), isAdmin(supabase)]);
    if (!isDev && !admin) notFound();

    const cols = 'id, user_id, started_at, ended_at, note, manual';
    const [weekRes, runRes, devsRes] = await Promise.all([
      supabase
        .from('work_logs')
        .select(cols)
        .gte('started_at', week.fromIso)
        .lt('started_at', week.toIso)
        .order('started_at', { ascending: true })
        .limit(2000),
      supabase.from('work_logs').select(cols).eq('user_id', me).is('ended_at', null).maybeSingle(),
      admin ? supabase.from('developers').select('user_id, profile:profiles(full_name)') : Promise.resolve({ data: [], error: null }),
    ]);
    if (weekRes.error) {
      console.error('[benih] Gagal memuat jam kerja:', weekRes.error);
      failed = true;
    }
    const all = (weekRes.data ?? []) as WorkLog[];
    mine = all.filter((l) => l.user_id === me);
    running = (runRes.data as WorkLog | null) ?? null;
    if (admin) {
      const rows = (devsRes.data ?? []) as unknown as { user_id: string; profile: { full_name: string | null } | null }[];
      const devs: Dev[] = rows.map((r) => ({ id: r.user_id, name: r.profile?.full_name || t('admin.member') }));
      currentDevs = new Set(devs.map((d) => d.id));
      // Developer yang sudah dicabut tapi punya catatan minggu ini tetap ditampilkan.
      const extra = [...new Set(all.map((l) => l.user_id))].filter((id) => !devs.some((d) => d.id === id));
      if (extra.length) {
        const { data: profs } = await supabase.from('profiles').select('id, full_name').in('id', extra);
        for (const id of extra) devs.push({ id, name: (profs ?? []).find((p) => p.id === id)?.full_name || t('admin.member') });
      }
      devs.sort((a, b) => a.name.localeCompare(b.name));
      team = devs.map((dev) => ({ dev, logs: all.filter((l) => l.user_id === dev.id) }));
    }
  }

  const myDays = perDay(mine, now);
  const myTotal = totalMs(mine, now);
  const todayKey = wibDate(now);
  const maxDay = Math.max(8 * 3600_000, ...Object.values(myDays));
  const range = `${f.date(week.monday)} – ${f.date(week.sunday)}`;
  const weekday = (d: string, style: 'long' | 'short') => new Intl.DateTimeFormat(LOCALES[lang], { weekday: style, timeZone: 'UTC' }).format(new Date(d + 'T12:00:00Z'));

  return (
    <div className="stack">
      <div className="work-head">
        <h1><Icon path={mdiTimerOutline} /> {t('work.title')}</h1>
        <nav className="work-week" aria-label={t('work.weekNav')}>
          <Link className="icon-btn" href={`/jam-kerja?minggu=${addWeek(week.monday, -1)}`} aria-label={t('work.prevWeek')}>
            <Icon path={mdiChevronLeft} />
          </Link>
          <span className="work-range">{week.isCurrent ? t('work.thisWeek') : range}</span>
          <Link className="icon-btn" href={`/jam-kerja?minggu=${addWeek(week.monday, 1)}`} aria-label={t('work.nextWeek')}>
            <Icon path={mdiChevronRight} />
          </Link>
          {!week.isCurrent && <Link className="btn small ghost" href="/jam-kerja">{t('work.thisWeek')}</Link>}
        </nav>
      </div>
      {demo && <p className="alert info">{t('work.demo')}</p>}
      {failed && <p className="alert error">{t('work.notReady')}</p>}
      <p className="muted work-tz">{week.isCurrent ? range + ' · ' : ''}{t('work.tz')}</p>

      {isDev && (
        <>
          <section className="card stack tight">
            <h2>{t('work.timer')}</h2>
            <WorkTimer me={me} running={running} demo={demo} />
          </section>

          <div className="stats">
            <div className="stat">
              <span className="stat-label">{t('work.weekTotal')}</span>
              <span className="stat-value">{hm(t, myTotal)}</span>
              <span className="muted">{t('work.entries', { n: mine.length })}</span>
            </div>
            {week.isCurrent && (
              <div className="stat">
                <span className="stat-label">{t('work.today')}</span>
                <span className="stat-value">{hm(t, myDays[todayKey] ?? 0)}</span>
              </div>
            )}
          </div>

          <section className="card stack tight">
            <h2>{t('work.myLog')}</h2>
            <ul className="work-days">
              {week.days.map((d) => {
                const ms = myDays[d] ?? 0;
                const entries = mine.filter((l) => wibDate(l.started_at) === d).reverse();
                return (
                  <li key={d} className={d === todayKey ? 'today' : ''}>
                    <div className="work-day-head">
                      <span className="work-day-name">{weekday(d, 'long')}<span className="muted"> {f.date(d)}</span></span>
                      <span className="work-bar" aria-hidden><span style={{ width: `${(ms / maxDay) * 100}%` }} /></span>
                      <strong className="work-day-total">{ms ? hm(t, ms) : '–'}</strong>
                    </div>
                    {entries.length > 0 && (
                      <ul className="work-entries">
                        {entries.map((l) => (
                          <li key={l.id}>
                            <span className="work-time">
                              {wibTime(l.started_at)}–{l.ended_at ? wibTime(l.ended_at) : t('work.now')}
                            </span>
                            <span className="work-entry-note">
                              {l.note || <span className="muted">{t('work.noNote')}</span>}
                              {l.manual && <span className="badge pending">{t('work.manual')}</span>}
                              {!l.ended_at && <span className="badge success">{t('work.running')}</span>}
                            </span>
                            <span className="work-dur">{hm(t, durationMs(l, now))}</span>
                            {l.ended_at && <WorkEntryActions me={me} entry={l} demo={demo} />}
                          </li>
                        ))}
                      </ul>
                    )}
                  </li>
                );
              })}
            </ul>
            <details className="work-add">
              <summary>{t('work.addManual')}</summary>
              <p className="muted">{t('work.addHelp')}</p>
              <WorkEntryForm me={me} defaultDate={week.isCurrent ? todayKey : week.monday} demo={demo} />
            </details>
          </section>
        </>
      )}

      {admin && (
        <section className="card stack tight" id="tim">
          <div className="work-team-head">
            <h2>{t('work.team')}</h2>
            <a className="btn small ghost" href={`/jam-kerja/csv?minggu=${week.monday}`} download>
              <Icon path={mdiDownload} /> {t('work.csv')}
            </a>
          </div>
          <p className="muted" style={{ margin: 0 }}>{t('work.teamHelp')}</p>
          {team.length === 0 ? (
            <p className="muted">{t('work.noDevs')}</p>
          ) : (
            <ul className="work-team">
              {team.map(({ dev, logs }) => {
                const total = totalMs(logs, now);
                const days = perDay(logs, now);
                const live = logs.some((l) => !l.ended_at);
                return (
                  <li key={dev.id}>
                    <details>
                      <summary>
                        <span className="work-dev">
                          <Link href={`/member/${dev.id === 'me' ? 'sample' : dev.id}`}>{dev.name}</Link>
                          {live && <span className="badge success">{t('work.running')}</span>}
                          {!currentDevs.has(dev.id) && <span className="badge failed">{t('work.devFormer')}</span>}
                        </span>
                        <span className="work-mini" aria-hidden>
                          {week.days.map((d) => (
                            <span key={d} title={weekday(d, 'short')} style={{ height: `${Math.min(100, ((days[d] ?? 0) / (8 * 3600_000)) * 100)}%` }} />
                          ))}
                        </span>
                        <strong className="work-dur">{hm(t, total)}</strong>
                      </summary>
                      {logs.length === 0 ? (
                        <p className="muted">{t('work.noEntries')}</p>
                      ) : (
                        <ul className="work-entries">
                          {[...logs].reverse().map((l) => (
                            <li key={l.id}>
                              <span className="work-time">
                                {f.date(wibDate(l.started_at))} · {wibTime(l.started_at)}–{l.ended_at ? wibTime(l.ended_at) : t('work.now')}
                              </span>
                              <span className="work-entry-note">
                                {l.note || <span className="muted">{t('work.noNote')}</span>}
                                {l.manual && <span className="badge pending">{t('work.manual')}</span>}
                              </span>
                              <span className="work-dur">{hm(t, durationMs(l, now))}</span>
                            </li>
                          ))}
                        </ul>
                      )}
                      {currentDevs.has(dev.id) && (
                        <div className="row work-remove">
                          <RemoveDeveloper id={dev.id} name={dev.name} demo={demo} />
                          <span className="muted">{t('work.devRemoveHint')}</span>
                        </div>
                      )}
                    </details>
                  </li>
                );
              })}
            </ul>
          )}
          <h3 style={{ margin: '8px 0 0' }}>{t('work.devAddTitle')}</h3>
          <p className="muted" style={{ margin: 0 }}>{t('work.devAddHelp')}</p>
          <AddDeveloper demo={demo} />
        </section>
      )}
    </div>
  );
}

function addWeek(monday: string, n: number) {
  return new Date(Date.parse(monday + 'T00:00:00Z') + n * 7 * 86400_000).toISOString().slice(0, 10);
}
