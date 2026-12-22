'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CATEGORIES, DEFAULT_CENTER, RADII, distanceKm } from '@/lib/constants';
import { geocode } from '@/lib/maps';
import type { Activity } from '@/lib/types';
import { PAYMENTS_ENABLED } from '@/lib/features';
import { ActivityMap } from './ActivityMap';
import { ProgressBar, collectedText, when } from './ActivityBits';
import { useI18n } from './I18nProvider';
import { mdiAccountMultiple, mdiMapMarker, mdiPlus, mdiSprout } from '@mdi/js';
import { Icon } from './Icon';

export function NearbyActivities({ activities, userId }: { activities: Activity[]; userId: string | null }) {
  const { t, f, lang } = useI18n();
  const [center, setCenter] = useState(DEFAULT_CENTER);
  const [located, setLocated] = useState<boolean | null>(null);
  const [radius, setRadius] = useState<number>(25);
  const [cat, setCat] = useState<string | null>(null);
  const [activeId, setActiveId] = useState<string | null>(null);
  // Diisi saat pengunjung mencari lokasi lain (mis. dari Jerman mencari Bandung).
  const [place, setPlace] = useState<string | null>(null);
  const [searchMsg, setSearchMsg] = useState<string | null>(null);
  const [searching, setSearching] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  const locate = useCallback(() => {
    if (!('geolocation' in navigator)) return setLocated(false);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCenter({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setLocated(true);
      },
      () => setLocated(false),
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 600000 },
    );
  }, []);

  useEffect(locate, [locate]);

  // Kartu "Ikuti kegiatan" dan halaman /cari membuka /#cari.
  useEffect(() => {
    const focus = () => {
      if (window.location.hash !== '#cari') return;
      input.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      input.current?.focus({ preventScroll: true });
    };
    focus();
    window.addEventListener('hashchange', focus);
    return () => window.removeEventListener('hashchange', focus);
  }, []);

  async function search(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const q = String(new FormData(e.currentTarget).get('q') ?? '').trim();
    if (!q) return;
    setSearching(true);
    setSearchMsg(t('search.searching', { place: q }));
    try {
      const hit = await geocode(q, lang);
      if (!hit) return setSearchMsg(t('search.notFound', { place: q }));
      setCenter({ lat: hit.lat, lng: hit.lng });
      setPlace(hit.name);
      setActiveId(null);
      setSearchMsg(null);
    } catch {
      setSearchMsg(t('search.failed'));
    } finally {
      setSearching(false);
    }
  }

  function myLocation() {
    if (input.current) input.current.value = '';
    setPlace(null);
    setSearchMsg(null);
    setCenter(DEFAULT_CENTER);
    locate();
  }

  const all = useMemo(
    () =>
      activities
        .map((a) => ({ ...a, km: distanceKm(center, a) }))
        .filter((a) => !cat || a.category === cat)
        .sort((a, b) => a.km - b.km),
    [activities, center, cat],
  );
  const inRadius = useMemo(() => all.filter((a) => a.km <= radius), [all, radius]);
  // Kosong di radius ini tapi ada di tempat lain: tampilkan tiga yang terdekat daripada daftar kosong.
  const nearestOnly = inRadius.length === 0 && all.length > 0;
  const list = nearestOnly ? all.slice(0, 3) : inRadius;

  const pins = useMemo(() => list.map((a) => ({ id: a.id, title: a.title, lat: a.lat, lng: a.lng })), [list]);

  function select(id: string) {
    setActiveId(id);
    document.getElementById('item-' + id)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  const countText = activities.length === 0
    ? t('home.firstEmpty')
    : place
    ? inRadius.length
      ? t('home.countPlace', { n: list.length, r: f.num(radius), place })
      : t('home.nonePlace', { place })
    : inRadius.length
      ? t('home.count', { n: list.length, r: f.num(radius) })
      : t('home.none');

  return (
    <div className="near">
      <div className="near-tools">
        <div className="chips" role="group" aria-label={t('home.list')}>
          <button type="button" className={'chip' + (cat ? '' : ' on')} aria-pressed={!cat} onClick={() => setCat(null)}>
            {t('cari.all')}
          </button>
          {CATEGORIES.map((c) => (
            <button key={c} type="button" className={'chip' + (cat === c ? ' on' : '')} aria-pressed={cat === c} onClick={() => setCat(c)}>
              {t('cat.' + c)}
            </button>
          ))}
        </div>
        <form className="search-bar" role="search" onSubmit={search}>
          <label className="visually-hidden" htmlFor="cari">
            {t('search.label')}
          </label>
          <input ref={input} id="cari" name="q" type="search" autoComplete="off" placeholder={t('search.ph')} />
          <button className="btn" type="submit" disabled={searching}>
            {t('search.btn')}
          </button>
          <button className="btn ghost" type="button" onClick={myLocation}>
            <Icon path={mdiMapMarker} /> {t('search.mine')}
          </button>
        </form>
      </div>
      {searchMsg && (
        <p className="muted" role="status" style={{ margin: 0 }}>
          {searchMsg}
        </p>
      )}
      <div className="near-split">
        <ActivityMap center={center} pins={pins} activeId={activeId} onSelect={select} showYou={!place} zoom={radius > 25 ? 10 : 11} />
        <aside className="near-list">
          <div className="near-head">
            <strong>{countText}</strong>
            <select aria-label={t('home.radius')} value={radius} onChange={(e) => setRadius(Number(e.target.value))}>
              {RADII.map((r) => (
                <option key={r} value={r}>
                  {f.num(r)} km
                </option>
              ))}
            </select>
          </div>
          {located === false && !place && <p className="muted near-note">{t('home.locFallback')}</p>}
          {nearestOnly && <p className="muted near-note">{t('home.nearest')}</p>}
          {list.length === 0 && (
            <div className="near-empty">
              <Link className="btn aksen" href="/buat">
                <Icon path={mdiPlus} /> {t('home.ctaCreate')}
              </Link>
            </div>
          )}
          <ul className="ev-list">
            {list.map((a) => {
              const own = userId === a.owner_id;
              const d = new Date(a.date + 'T00:00:00');
              return (
                <li key={a.id} id={'item-' + a.id} className={activeId === a.id ? 'on' : ''} onClick={() => setActiveId(a.id)} onFocus={() => setActiveId(a.id)}>
                  <span className="date-block" aria-hidden="true">
                    <small>{d.toLocaleDateString(lang, { weekday: 'short' })}</small>
                    <b>{d.getDate()}</b>
                  </span>
                  <div>
                    <h3>
                      <Link href={`/kegiatan/${a.id}`}>{a.title}</Link>
                    </h3>
                    <p className="muted">
                      {a.org_contact ? (
                        a.org_name
                      ) : (
                        <Link className="org-link" href={`/member/${a.owner_id}`}>
                          {own ? t('me.you') : a.org_name}
                        </Link>
                      )}{' '}
                      · {f.km(a.km)} km · {when(t, f, a)}
                    </p>
                    <p className="tags">
                      <span className="tag">{t('cat.' + a.category)}</span>
                      {a.max_participants ? (
                        <span className="tag warm">
                          <Icon path={mdiAccountMultiple} /> {f.num(a.participant_count)}/{f.num(a.max_participants)}
                        </span>
                      ) : null}
                    </p>
                    <ProgressBar a={a} />
                    {PAYMENTS_ENABLED && <p className="muted"><Icon path={mdiSprout} /> {collectedText(t, f, a)}</p>}
                  </div>
                </li>
              );
            })}
          </ul>
        </aside>
      </div>
    </div>
  );
}
