/**
 * Perhitungan jam kerja developer. Minggu dihitung Senin–Minggu dalam WIB (UTC+7, tanpa musim panas),
 * sehingga totalnya sama di mana pun halaman dibuka.
 */

export type WorkLog = {
  id: string;
  user_id: string;
  started_at: string;
  ended_at: string | null;
  note: string;
  manual: boolean;
};

export const WIB_OFFSET_MS = 7 * 3600_000;
const DAY_MS = 86400_000;
export const MAX_ENTRY_MS = 16 * 3600_000;

/** Tanggal WIB (YYYY-MM-DD) dari sebuah waktu. */
export function wibDate(t: string | number | Date): string {
  return new Date(new Date(t).getTime() + WIB_OFFSET_MS).toISOString().slice(0, 10);
}

/** Jam WIB (JJ:MM) dari sebuah waktu. */
export function wibTime(t: string | number | Date): string {
  return new Date(new Date(t).getTime() + WIB_OFFSET_MS).toISOString().slice(11, 16);
}

/** Waktu UTC (ISO) dari tanggal dan jam WIB yang diketik pengguna. Null bila formatnya salah. */
export function fromWib(date: string, time: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(time)) return null;
  const ms = Date.parse(`${date}T${time}:00Z`);
  return Number.isNaN(ms) ? null : new Date(ms - WIB_OFFSET_MS).toISOString();
}

/** Senin (YYYY-MM-DD, WIB) dari minggu yang memuat tanggal ini. */
export function mondayOf(date: string): string {
  const d = new Date(date + 'T00:00:00Z');
  const back = (d.getUTCDay() + 6) % 7;
  return new Date(d.getTime() - back * DAY_MS).toISOString().slice(0, 10);
}

/** Tambah n hari ke tanggal YYYY-MM-DD. */
export function addDays(date: string, n: number): string {
  return new Date(Date.parse(date + 'T00:00:00Z') + n * DAY_MS).toISOString().slice(0, 10);
}

/** Batas minggu dari parameter ?minggu= (tanggal mana pun di minggu itu), default minggu ini. */
export function weekRange(param: string | undefined, now: number = Date.now()) {
  const valid = !!param && /^\d{4}-\d{2}-\d{2}$/.test(param) && !Number.isNaN(Date.parse(param + 'T00:00:00Z'));
  const monday = mondayOf(valid ? param! : wibDate(now));
  const fromIso = new Date(Date.parse(monday + 'T00:00:00Z') - WIB_OFFSET_MS).toISOString();
  const toIso = new Date(Date.parse(monday + 'T00:00:00Z') - WIB_OFFSET_MS + 7 * DAY_MS).toISOString();
  const days = Array.from({ length: 7 }, (_, i) => addDays(monday, i));
  return { monday, sunday: days[6], fromIso, toIso, days, isCurrent: monday === mondayOf(wibDate(now)) };
}

/** Lama satu catatan dalam milidetik. Timer yang masih berjalan dihitung sampai sekarang (maks. 16 jam). */
export function durationMs(log: Pick<WorkLog, 'started_at' | 'ended_at'>, now: number = Date.now()): number {
  const start = Date.parse(log.started_at);
  const end = log.ended_at ? Date.parse(log.ended_at) : now;
  return Math.max(0, Math.min(end - start, MAX_ENTRY_MS));
}

export function totalMs(logs: Pick<WorkLog, 'started_at' | 'ended_at'>[], now: number = Date.now()): number {
  return logs.reduce((s, l) => s + durationMs(l, now), 0);
}

/** Jumlah per hari (YYYY-MM-DD WIB, menurut waktu mulai). */
export function perDay(logs: Pick<WorkLog, 'started_at' | 'ended_at'>[], now: number = Date.now()): Record<string, number> {
  const out: Record<string, number> = {};
  for (const l of logs) {
    const k = wibDate(l.started_at);
    out[k] = (out[k] ?? 0) + durationMs(l, now);
  }
  return out;
}

/** Jam dan menit (dibulatkan ke bawah ke menit). */
export function splitHm(ms: number): { h: number; m: number } {
  const mins = Math.floor(ms / 60_000);
  return { h: Math.floor(mins / 60), m: mins % 60 };
}

/** Jam desimal untuk ekspor, mis. 7,5 jam → "7.50". */
export function decimalHours(ms: number): string {
  return (Math.round(ms / 36_000) / 100).toFixed(2);
}

/** Satu sel CSV yang aman (tanda kutip, koma, baris baru, dan rumus spreadsheet). */
export function csvCell(v: string | number): string {
  let s = String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
  return /[",\n\r;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}
