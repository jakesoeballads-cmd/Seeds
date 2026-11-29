'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { mdiPencilOutline, mdiPlay, mdiPlus, mdiStop, mdiTrashCanOutline } from '@mdi/js';
import { getBrowserClient } from '@/lib/supabase/client';
import { MAX_ENTRY_MS, fromWib, wibDate, wibTime, type WorkLog } from '@/lib/worklog';
import { rpcErrorText } from '@/lib/rpc-errors';
import { useI18n } from './I18nProvider';
import { Icon } from './Icon';

function clock(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000));
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(Math.floor(s / 3600))}:${pad(Math.floor((s % 3600) / 60))}:${pad(s % 60)}`;
}

function useErr() {
  const { t } = useI18n();
  return (error: { message: string; hint?: string | null; code?: string }) => {
    if (/work_logs|is_developer|work_stop/i.test(error.message) && /exist|find|schema/i.test(error.message)) return t('work.notReady');
    if (error.code === '23505') return t('work.alreadyRunning');
    if (/work_logs_max/.test(error.message)) return t('work.tooLong');
    if (/work_logs_order/.test(error.message)) return t('work.endBeforeStart');
    if (error.hint === 'workFuture') return t('work.future');
    return rpcErrorText(t, error);
  };
}

/** Timer mulai/berhenti. Waktu mulai dan selesai diambil dari jam server. */
export function WorkTimer({ me, running, demo }: { me: string; running: WorkLog | null; demo?: boolean }) {
  const { t } = useI18n();
  const router = useRouter();
  const errText = useErr();
  const [note, setNote] = useState(running?.note ?? '');
  const [now, setNow] = useState(() => Date.now());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => setNote(running?.note ?? ''), [running?.id, running?.note]);
  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [running]);

  async function act() {
    const supabase = getBrowserClient();
    if (demo || !supabase) return setError(t('err.needSupabase'));
    setBusy(true);
    setError(null);
    let res;
    if (running) {
      // Simpan catatan terakhir lalu hentikan dengan jam server.
      if (note.trim() !== running.note) await supabase.from('work_logs').update({ note: note.trim() }).eq('id', running.id);
      res = await supabase.rpc('work_stop');
    } else {
      res = await supabase.from('work_logs').insert({ user_id: me, started_at: new Date().toISOString(), note: note.trim() });
    }
    setBusy(false);
    if (res.error) return setError(errText(res.error));
    if (running) setNote('');
    router.refresh();
  }

  const elapsed = running ? Math.min(now - Date.parse(running.started_at), MAX_ENTRY_MS) : 0;

  return (
    <div className={`work-timer${running ? ' on' : ''}`}>
      <div className="work-clock" aria-live="off">
        <span className="work-clock-value">{clock(elapsed)}</span>
        <span className="muted">{running ? t('work.since', { time: wibTime(running.started_at) }) : t('work.idle')}</span>
      </div>
      <label className="work-note">
        <span className="sr-only">{t('work.notePh')}</span>
        <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} placeholder={t('work.notePh')} />
      </label>
      <button type="button" className={`btn${running ? ' stop' : ''}`} onClick={act} disabled={busy}>
        <Icon path={running ? mdiStop : mdiPlay} /> {running ? t('work.stop') : t('work.start')}
      </button>
      {error && <p className="alert error" role="alert">{error}</p>}
    </div>
  );
}

/** Form tambah catatan manual, juga dipakai untuk mengubah catatan. Jam diketik dalam WIB. */
export function WorkEntryForm({ me, entry, defaultDate, onDone, demo }: { me: string; entry?: WorkLog; defaultDate: string; onDone?: () => void; demo?: boolean }) {
  const { t } = useI18n();
  const router = useRouter();
  const errText = useErr();
  const [date, setDate] = useState(entry ? wibDate(entry.started_at) : defaultDate);
  const [start, setStart] = useState(entry ? wibTime(entry.started_at) : '09:00');
  const [end, setEnd] = useState(entry?.ended_at ? wibTime(entry.ended_at) : '12:00');
  const [note, setNote] = useState(entry?.note ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const s = fromWib(date, start);
    // Jam selesai lebih kecil dari jam mulai berarti lewat tengah malam.
    let en = fromWib(date, end);
    if (!s || !en) return setError(t('work.badTime'));
    if (Date.parse(en) <= Date.parse(s)) en = new Date(Date.parse(en) + 86400_000).toISOString();
    if (Date.parse(en) - Date.parse(s) > MAX_ENTRY_MS) return setError(t('work.tooLong'));
    if (Date.parse(en) > Date.now() + 5 * 60_000) return setError(t('work.future'));
    const supabase = getBrowserClient();
    if (demo || !supabase) return setError(t('err.needSupabase'));
    setBusy(true);
    setError(null);
    const row = { started_at: s, ended_at: en, note: note.trim() };
    const { error } = entry
      ? await supabase.from('work_logs').update(row).eq('id', entry.id)
      : await supabase.from('work_logs').insert({ ...row, user_id: me });
    setBusy(false);
    if (error) return setError(errText(error));
    if (!entry) setNote('');
    onDone?.();
    router.refresh();
  }

  return (
    <form className="work-form" onSubmit={save}>
      <label>
        {t('work.date')}
        <input type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
      </label>
      <label>
        {t('work.from')}
        <input type="time" value={start} onChange={(e) => setStart(e.target.value)} required />
      </label>
      <label>
        {t('work.to')}
        <input type="time" value={end} onChange={(e) => setEnd(e.target.value)} required />
      </label>
      <label className="work-form-note">
        {t('work.note')}
        <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} placeholder={t('work.notePh')} />
      </label>
      <div className="row">
        <button className="btn small" type="submit" disabled={busy}>
          <Icon path={entry ? mdiPencilOutline : mdiPlus} /> {entry ? t('work.save') : t('work.add')}
        </button>
        {onDone && entry && (
          <button className="btn small ghost" type="button" onClick={onDone}>{t('admin.cancel')}</button>
        )}
      </div>
      {error && <p className="alert error" role="alert">{error}</p>}
    </form>
  );
}

/** Tombol ubah dan hapus untuk satu catatan milik sendiri. */
export function WorkEntryActions({ me, entry, demo }: { me: string; entry: WorkLog; demo?: boolean }) {
  const { t } = useI18n();
  const router = useRouter();
  const errText = useErr();
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function remove() {
    if (!confirm(t('work.confirmDelete'))) return;
    const supabase = getBrowserClient();
    if (demo || !supabase) return setError(t('err.needSupabase'));
    setBusy(true);
    const { error } = await supabase.from('work_logs').delete().eq('id', entry.id);
    setBusy(false);
    if (error) return setError(errText(error));
    router.refresh();
  }

  return (
    <>
      <span className="work-actions">
        <button type="button" className="icon-btn" onClick={() => setEditing(!editing)} aria-label={t('work.edit')} title={t('work.edit')}>
          <Icon path={mdiPencilOutline} />
        </button>
        <button type="button" className="icon-btn" onClick={remove} disabled={busy} aria-label={t('work.delete')} title={t('work.delete')}>
          <Icon path={mdiTrashCanOutline} />
        </button>
      </span>
      {editing && (
        <div className="work-edit">
          <WorkEntryForm me={me} entry={entry} defaultDate={wibDate(entry.started_at)} onDone={() => setEditing(false)} demo={demo} />
        </div>
      )}
      {error && <p className="alert error work-edit" role="alert">{error}</p>}
    </>
  );
}
