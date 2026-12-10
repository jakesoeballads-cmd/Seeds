/**
 * Buku sekolah Adiwiyata: modul dashboard untuk sekolah Adiwiyata dan calon Adiwiyata.
 * Tabel ada di supabase/tahap16-adiwiyata.sql.
 * File ini tanpa import alias agar bisa diuji langsung dengan `npm test`.
 */

/** Bidang profil (lib/entities.ts) yang memunculkan kartu Buku sekolah Adiwiyata di dashboard. */
export const ADW_FIELDS = ['adiwiyata'];

export const ADW_ROLES = ['kepala_sekolah', 'guru', 'tendik', 'siswa', 'orang_tua', 'mitra'] as const;
/** Tiga komponen Gerakan PBLHS. */
export const ADW_COMPONENTS = ['perawatan', 'pemanfaatan', 'kreatif'] as const;
export const ADW_TOPICS = ['sampah', 'air', 'energi', 'tanaman', 'sanitasi', 'kantin', 'lainnya'] as const;
export const ADW_KINDS = ['sampah_organik', 'sampah_anorganik', 'kompos', 'tanaman', 'biopori', 'listrik', 'air'] as const;
export type AdwKind = (typeof ADW_KINDS)[number];
export const KIND_UNIT: Record<AdwKind, string> = {
  sampah_organik: 'kg',
  sampah_anorganik: 'kg',
  kompos: 'kg',
  tanaman: 'batang',
  biopori: 'lubang',
  listrik: 'kWh',
  air: 'm³',
};

export type AdwMember = { id: string; name: string; role: (typeof ADW_ROLES)[number]; class_name: string; kader: boolean; active: boolean };
export type AdwActivity = {
  id: string;
  date: string;
  title: string;
  component: (typeof ADW_COMPONENTS)[number];
  topic: (typeof ADW_TOPICS)[number];
  participants: number;
  in_lesson: boolean;
  partner: string;
  description: string;
  evidence_url: string;
  created_at: string;
};
export type AdwRecord = { id: string; date: string; kind: AdwKind; quantity: number; note: string; created_at: string };
export type AdwSchool = { id: string; name: string; npsn: string; city: string; since: string | null; note: string };

export function isMissingAdwTable(error: { code?: string; message?: string } | null | undefined) {
  if (!error) return false;
  return error.code === '42P01' || error.code === 'PGRST205' || error.code === 'PGRST202' || /adw_|schema cache/i.test(error.message ?? '');
}

/** "2026" → rentang [1 Jan, 1 Jan tahun berikutnya). Tahun tidak valid → tahun dari `today`. */
export function yearRange(y: string | null | undefined, today: string) {
  let n = Number(y);
  if (!/^\d{4}$/.test(y ?? '') || n < 2000 || n > 2100) n = Number(today.slice(0, 4));
  return { year: n, start: `${n}-01-01`, end: `${n + 1}-01-01` };
}

const r2 = (n: number) => Math.round(n * 100) / 100;

export type AdwReport = {
  activities: number;
  participants: number;
  inLesson: number;
  withEvidence: number;
  byComponent: Record<string, number>;
  byTopic: Record<string, number>;
  totals: Record<string, number>;
  /** 12 baris (Jan..Des): jumlah kegiatan dan angka catatan per jenis. */
  months: { month: number; activities: number; values: Record<string, number> }[];
};

/** Rekap satu tahun dari kegiatan dan catatan di tahun itu. */
export function summarizeAdw(activities: AdwActivity[], records: AdwRecord[]): AdwReport {
  const months = Array.from({ length: 12 }, (_, i) => ({ month: i + 1, activities: 0, values: {} as Record<string, number> }));
  const byComponent: Record<string, number> = {};
  const byTopic: Record<string, number> = {};
  const totals: Record<string, number> = {};
  for (const a of activities) {
    byComponent[a.component] = (byComponent[a.component] ?? 0) + 1;
    byTopic[a.topic] = (byTopic[a.topic] ?? 0) + 1;
    months[Number(a.date.slice(5, 7)) - 1].activities += 1;
  }
  for (const r of records) {
    const q = Number(r.quantity);
    totals[r.kind] = r2((totals[r.kind] ?? 0) + q);
    const m = months[Number(r.date.slice(5, 7)) - 1].values;
    m[r.kind] = r2((m[r.kind] ?? 0) + q);
  }
  return {
    activities: activities.length,
    participants: activities.reduce((s, a) => s + a.participants, 0),
    inLesson: activities.filter((a) => a.in_lesson).length,
    withEvidence: activities.filter((a) => a.evidence_url).length,
    byComponent,
    byTopic,
    totals,
    months,
  };
}

export const isSafeUrl = (u: string) => /^https?:\/\//i.test(u);
