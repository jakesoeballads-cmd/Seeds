'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { compressPhoto } from '@/lib/compress';
import { storagePath } from '@/lib/admin';
import { CATEGORIES, DEFAULT_CENTER, editLocked, MAX_PHOTOS, MAX_PHOTO_INPUT_BYTES, ORG_TYPES, PHOTO_BUCKET } from '@/lib/constants';
import { rpcErrorText } from '@/lib/rpc-errors';
import { getBrowserClient } from '@/lib/supabase/client';
import { PAYMENTS_ENABLED } from '@/lib/features';
import type { Activity } from '@/lib/types';
import { ActivityMap } from './ActivityMap';
import { useI18n } from './I18nProvider';

type Point = { lat: number; lng: number };

function isoDay(offset: number) {
  const d = new Date(Date.now() + offset * 864e5);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** Formulir buat kegiatan; dengan `activity` menjadi formulir edit kegiatan itu. */
export function CreateForm({ userId, defaultOrg, activity, admin = false }: { userId: string; defaultOrg: string; activity?: Activity; admin?: boolean }) {
  const { t, f } = useI18n();
  const router = useRouter();
  const [files, setFiles] = useState<File[]>([]);
  const [previews, setPreviews] = useState<string[]>([]);
  // Foto lama yang dipertahankan saat edit.
  const [kept, setKept] = useState<string[]>(activity?.photos ?? []);
  const [pick, setPick] = useState<Point | null>(activity ? { lat: activity.lat, lng: activity.lng } : null);
  const [center, setCenter] = useState(activity ? { lat: activity.lat, lng: activity.lng } : DEFAULT_CENTER);
  const [timeErr, setTimeErr] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (activity) return;
    navigator.geolocation?.getCurrentPosition(
      (p) => setCenter({ lat: p.coords.latitude, lng: p.coords.longitude }),
      () => {},
      { timeout: 8000, maximumAge: 600000 },
    );
  }, [activity]);

  useEffect(() => () => previews.forEach((u) => URL.revokeObjectURL(u)), [previews]);

  function onFiles(e: React.ChangeEvent<HTMLInputElement>) {
    const all = Array.from(e.target.files ?? []);
    const images = all.filter((x) => x.type.startsWith('image/'));
    const room = MAX_PHOTOS - kept.length;
    const ok = images.filter((x) => x.size <= MAX_PHOTO_INPUT_BYTES).slice(0, room);
    setError(all.length > room ? t('toast.max5') : ok.length < Math.min(images.length, room) ? t('toast.photoTooBig') : null);
    setFiles(ok);
    setPreviews(ok.map((x) => URL.createObjectURL(x)));
  }

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const supabase = getBrowserClient();
    if (!supabase) return setError(t('err.needSupabase'));
    const fd = new FormData(e.currentTarget);
    const v = (k: string) => String(fd.get(k) ?? '').trim();
    const start = v('start');
    const end = v('end');
    if (!(end > start)) return setTimeErr(true);
    setTimeErr(false);
    if (!pick) return setError(t('toast.pickMap'));
    if (activity) {
      if (editLocked(activity)) return setError(t('edit.locked'));
      if (editLocked({ date: v('date'), start_time: start })) return setError(t('edit.dateErr'));
    }

    setBusy(true);
    setError(null);
    try {
      // 1. Unggah foto ke folder milik pengguna.
      const urls: string[] = [];
      if (files.length) setStatus(t('f.compressing'));
      for (const original of files) {
        // Foto diperkecil dulu di browser agar hemat penyimpanan dan cepat dibuka.
        const file = await compressPhoto(original).catch((err: Error) => {
          throw new Error(t(err.message === 'photo-too-large' ? 'toast.photoTooBig' : 'toast.photoUnreadable'));
        });
        const ext = file.type.split('/')[1].replace('jpeg', 'jpg');
        const path = `${userId}/${crypto.randomUUID()}.${ext}`;
        const { error } = await supabase.storage.from(PHOTO_BUCKET).upload(path, file, { contentType: file.type });
        // Ditolak aturan storage = batas jumlah foto per akun tercapai (tahap21).
        if (error) throw /row-level security/i.test(error.message) ? new Error(t('toast.photoQuota')) : error;
        urls.push(supabase.storage.from(PHOTO_BUCKET).getPublicUrl(path).data.publicUrl);
      }
      setStatus(t('btn.saving'));

      // 2. Simpan kegiatan.
      const num = (k: string) => (v(k) ? Number(v(k)) : null);
      const fields = {
        title: v('title'),
        category: v('category'),
        org_name: v('org_name'),
        org_type: v('org_type'),
        description: v('description'),
        location_name: v('location_name'),
        lat: pick.lat,
        lng: pick.lng,
        date: v('date'),
        start_time: start,
        end_time: end,
        max_participants: num('max_participants'),
        target_benih: PAYMENTS_ENABLED ? num('target_benih') : (activity?.target_benih ?? null),
        photos: [...kept, ...urls],
        // Hanya admin yang boleh mengisi (dijaga juga oleh kebijakan database tahap11).
        ...(admin ? { org_contact: v('org_contact') || null } : {}),
      };
      const { data, error } = await (activity
        ? supabase.from('activities').update(fields).eq('id', activity.id)
        : supabase.from('activities').insert(fields)
      )
        .select('id')
        .single();
      if (error) throw error;
      // 3. Foto yang dicopot saat edit ikut dihapus dari storage supaya tidak memakan kuota akun.
      // Hanya file di folder sendiri; gagal hapus tidak menggagalkan simpan.
      const removed = (activity?.photos ?? [])
        .filter((u) => !kept.includes(u))
        .map((u) => storagePath(u, PHOTO_BUCKET))
        .filter((p): p is string => !!p && p.startsWith(`${userId}/`) && !p.includes('..'));
      if (removed.length) await supabase.storage.from(PHOTO_BUCKET).remove(removed).catch(() => {});
      router.push(`/kegiatan/${data.id}`);
      router.refresh();
    } catch (err) {
      const e = err as { hint?: string | null; message?: string };
      setError(e?.hint ? rpcErrorText(t, { hint: e.hint, message: e.message ?? '' }) : t('err.generic', { msg: err instanceof Error ? err.message : e?.message ?? String(err) }));
      setBusy(false);
      setStatus(null);
    }
  }

  return (
    <section className="card stack tight">
      <h1>{t(activity ? 'edit.title' : 'create.title')}</h1>
      <p className="muted">{t(activity ? 'edit.intro' : 'create.intro')}</p>
      <form className="grid-form" onSubmit={onSubmit}>
        <label>
          {t('f.title')}
          <input name="title" required minLength={3} maxLength={140} defaultValue={activity?.title} />
        </label>
        <label>
          {t('f.cat')}
          <select name="category" defaultValue={activity?.category ?? 'reforest'}>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {t('cat.' + c)}
              </option>
            ))}
          </select>
        </label>
        <label>
          {t('f.org')}
          <input name="org_name" required maxLength={140} defaultValue={activity?.org_name ?? defaultOrg} placeholder={t('f.orgPh')} />
        </label>
        <label>
          {t('f.type')}
          <select name="org_type" defaultValue={activity?.org_type ?? 'perorangan'}>
            {ORG_TYPES.map((k) => (
              <option key={k} value={k}>
                {t('org.' + k)}
              </option>
            ))}
          </select>
        </label>
        {admin && (
          <label className="full">
            {t('f.orgContact')}
            <input name="org_contact" minLength={3} maxLength={200} defaultValue={activity?.org_contact ?? ''} placeholder={t('f.orgContactPh')} />
            <span className="muted" style={{ fontSize: '.85rem' }}>{t('f.orgContactHint')}</span>
          </label>
        )}
        <label className="full">
          {t('f.desc')}
          <textarea name="description" rows={4} maxLength={4000} defaultValue={activity?.description} />
        </label>
        <label className="full">
          {t('f.photos')}
          <input type="file" accept="image/*" multiple onChange={onFiles} disabled={kept.length >= MAX_PHOTOS} />
        </label>
        {kept.length > 0 && (
          <div className="full photo-preview">
            {kept.map((s) => (
              <div key={s} className="photo-kept">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={s} alt="" />
                <button type="button" className="btn small ghost" onClick={() => setKept(kept.filter((x) => x !== s))}>
                  {t('edit.removePhoto')}
                </button>
              </div>
            ))}
          </div>
        )}
        {previews.length > 0 && (
          <div className="full photo-preview">
            {previews.map((s) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img key={s} src={s} alt="" />
            ))}
          </div>
        )}
        <label>
          {t('f.loc')}
          <input name="location_name" required maxLength={200} defaultValue={activity?.location_name} />
        </label>
        {PAYMENTS_ENABLED && (
          <label>
            {t('f.target')}
            <input name="target_benih" type="number" min={1} defaultValue={activity?.target_benih ?? undefined} />
          </label>
        )}
        <label>
          {t('f.date')}
          <input name="date" type="date" max="2100-12-31" required min={isoDay(activity ? 2 : 0)} defaultValue={activity?.date ?? isoDay(7)} />
        </label>
        <label>
          {t('f.max')}
          <input name="max_participants" type="number" min={activity?.participant_count || 1} defaultValue={activity?.max_participants ?? undefined} />
        </label>
        <label>
          {t('f.start')}
          <input name="start" type="time" required defaultValue={activity?.start_time.slice(0, 5) ?? '08:00'} aria-invalid={timeErr || undefined} />
        </label>
        <label>
          {t('f.end')}
          <input name="end" type="time" required defaultValue={activity?.end_time.slice(0, 5) ?? '11:00'} aria-invalid={timeErr || undefined} />
        </label>
        {timeErr && (
          <p className="full alert error" role="alert">
            {t('f.timeErr')}
          </p>
        )}
        <div className="full">
          <ActivityMap center={center} picking pick={pick} onPick={setPick} zoom={12} />
        </div>
        <p className="full muted" style={{ margin: 0 }}>
          {pick ? t('f.picked', { lat: f.num(pick.lat, { maximumFractionDigits: 5 }), lng: f.num(pick.lng, { maximumFractionDigits: 5 }) }) : t('f.noPick')}
        </p>
        {error && (
          <p className="full alert error" role="alert">
            {error}
          </p>
        )}
        <div className="full row">
          <button className="btn" type="submit" disabled={busy}>
            {t('f.submit')}
          </button>
          {status && <span className="muted">{status}</span>}
        </div>
      </form>
    </section>
  );
}
