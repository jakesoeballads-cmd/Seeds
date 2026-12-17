/**
 * Buku energi terbarukan: modul dashboard untuk panel surya, biogas, mikrohidro, angin, dan biomassa.
 * Unit pembangkit, catatan produksi (kWh, atau m³ gas untuk biogas), serta perawatan dan gangguan.
 * Tabel dan aturan database ada di supabase/tahap29-energi-terbarukan.sql.
 * File ini tanpa import alias agar bisa diuji langsung dengan `npm test`.
 */

/** Bidang profil (lib/entities.ts) yang memunculkan kartu Buku energi terbarukan di dashboard. */
export const ET_FIELDS = ['energi_terbarukan'];

export const UNIT_KINDS = ['surya', 'biogas', 'mikrohidro', 'angin', 'biomassa', 'lainnya'] as const;
export const MAINT_KINDS = ['rutin', 'perbaikan', 'gangguan'] as const;
export type UnitKind = (typeof UNIT_KINDS)[number];

/**
 * Faktor perkiraan, bukan angka resmi:
 * - CO2_PER_KWH: emisi listrik jaringan PLN yang digantikan, ±0,8 kg CO₂ per kWh (rata-rata kasar jaringan berbasis batu bara).
 * - LPG_PER_M3: 1 m³ biogas setara ±0,46 kg LPG untuk memasak.
 */
export const CO2_PER_KWH = 0.8;
export const LPG_PER_M3 = 0.46;

/** Biogas dicatat dalam m³ gas; jenis lain dalam kWh listrik. */
export const isGas = (kind: string) => kind === 'biogas';

export type EtUnit = { id: string; name: string; kind: UnitKind; capacity: number; installed: string | null; place: string; households: number; active: boolean };
export type EtReading = { id: string; unit_id: string; date: string; amount: number; days: number; note: string; created_at: string };
export type EtMaint = { id: string; unit_id: string; date: string; kind: (typeof MAINT_KINDS)[number]; downtime_h: number; cost: number; resolved: boolean; note: string; created_at: string };

export function isMissingEtTable(error: { code?: string; message?: string } | null | undefined) {
  if (!error) return false;
  return error.code === '42P01' || error.code === 'PGRST205' || error.code === 'PGRST202' || /et_|schema cache/i.test(error.message ?? '');
}

const r1 = (n: number) => Math.round(n * 10) / 10;
const r2 = (n: number) => Math.round(n * 100) / 100;

function minusDays(date: string, n: number) {
  const d = new Date(date + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() - n);
  return d.toISOString().slice(0, 10);
}

/**
 * Keadaan tiap unit: catatan terakhir, rata-rata per hari dari catatan 30 hari terakhir,
 * hasil per kW kapasitas per hari (unit listrik), gangguan yang belum beres, dan apakah catatan sudah lama (>14 hari).
 */
export function unitStatus(units: EtUnit[], readings: EtReading[], maint: EtMaint[], today: string) {
  const since = minusDays(today, 30);
  const staleBefore = minusDays(today, 14);
  const out: Record<string, { last: string | null; perDay: number | null; perKw: number | null; open: number; stale: boolean }> = {};
  for (const u of units) {
    const rs = readings.filter((r) => r.unit_id === u.id);
    const last = rs.reduce<string | null>((a, r) => (!a || r.date > a ? r.date : a), null);
    const recent = rs.filter((r) => r.date > since);
    const days = recent.reduce((a, r) => a + r.days, 0);
    const perDay = days ? r1(recent.reduce((a, r) => a + Number(r.amount), 0) / days) : null;
    const perKw = perDay != null && !isGas(u.kind) && Number(u.capacity) > 0 ? r2(perDay / Number(u.capacity)) : null;
    const open = maint.filter((m) => m.unit_id === u.id && m.kind === 'gangguan' && !m.resolved).length;
    out[u.id] = { last, perDay, perKw, open, stale: !last || last < staleBefore };
  }
  return out;
}

/** Rekap satu periode: kWh, m³ gas, setara LPG, CO₂ dihindari, jam mati, biaya, gangguan, per unit, per bulan. */
export function summarizeEt(f: { start: string; end: string }, units: EtUnit[], readings: EtReading[], maint: EtMaint[]) {
  const inR = (d: string) => d >= f.start && d < f.end;
  const kindOf = new Map(units.map((u) => [u.id, u.kind]));
  const per: Record<string, { amount: number; readings: number; downtime: number; cost: number; faults: number }> = {};
  const unit = (id: string) => (per[id] ??= { amount: 0, readings: 0, downtime: 0, cost: 0, faults: 0 });
  const monthsKwh: number[] = Array(12).fill(0);
  const monthsGas: number[] = Array(12).fill(0);
  let kwh = 0;
  let gas = 0;
  for (const r of readings) {
    if (!inR(r.date)) continue;
    const a = Number(r.amount);
    const m = Number(r.date.slice(5, 7)) - 1;
    if (isGas(kindOf.get(r.unit_id) ?? '')) {
      gas += a;
      monthsGas[m] += a;
    } else {
      kwh += a;
      monthsKwh[m] += a;
    }
    unit(r.unit_id).amount = r2(unit(r.unit_id).amount + a);
    unit(r.unit_id).readings += 1;
  }
  let downtime = 0;
  let cost = 0;
  let faults = 0;
  for (const m of maint) {
    if (!inR(m.date)) continue;
    downtime += Number(m.downtime_h);
    cost += m.cost;
    unit(m.unit_id).downtime = r1(unit(m.unit_id).downtime + Number(m.downtime_h));
    unit(m.unit_id).cost += m.cost;
    if (m.kind === 'gangguan') {
      faults += 1;
      unit(m.unit_id).faults += 1;
    }
  }
  kwh = r1(kwh);
  gas = r1(gas);
  return {
    kwh,
    gas,
    lpgKg: r1(gas * LPG_PER_M3),
    co2Kg: Math.round(kwh * CO2_PER_KWH),
    households: units.filter((u) => u.active).reduce((a, u) => a + u.households, 0),
    downtime: r1(downtime),
    cost,
    faults,
    units: per,
    monthsKwh: monthsKwh.map(r1),
    monthsGas: monthsGas.map(r1),
  };
}
