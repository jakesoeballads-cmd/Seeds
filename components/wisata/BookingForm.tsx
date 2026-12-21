'use client';

import { useRouter } from 'next/navigation';
import { useMemo, useState } from 'react';
import { mdiCheck, mdiClose, mdiPlus } from '@mdi/js';
import { todayIn } from '@/lib/bank-sampah';
import { BOOKING_STATUSES, type EcoBooking, type EcoPackage, type EcoPartner } from '@/lib/wisata-hijau';
import { Msg, useBankAction } from '../bank/useBankAction';
import { Icon } from '../Icon';
import { useI18n } from '../I18nProvider';

type Share = { key: number; partner: string; amount: string };

/** Catat pemesanan baru (tanpa `booking`) atau ubah pemesanan, termasuk bagian mitra warga dan dampak kunjungan. */
export function BookingForm({
  packages,
  partners,
  booking,
  initialDate,
}: {
  packages: EcoPackage[];
  partners: EcoPartner[];
  booking?: EcoBooking;
  initialDate?: string;
}) {
  const { t, f } = useI18n();
  const router = useRouter();
  const { busy, msg, run } = useBankAction();
  const b = booking;
  const [v, setV] = useState({
    pkg: b?.package_id ?? (packages.length === 1 ? packages[0].id : ''),
    date: b?.visit_date ?? initialDate ?? todayIn(),
    guest: b?.guest_name ?? '',
    phone: b?.guest_phone ?? '',
    origin: b?.origin ?? '',
    guests: String(b?.guests ?? ''),
    status: b?.status ?? 'dipesan',
    paid: b?.paid ?? false,
    note: b?.note ?? '',
    trees: b?.trees ? String(b.trees) : '',
    waste: b?.waste_kg ? String(b.waste_kg) : '',
    conservation: b?.conservation ? String(b.conservation) : '',
  });
  const [customTotal, setCustomTotal] = useState(b ? String(b.total) : '');
  const [shares, setShares] = useState<Share[]>(() => (b?.shares ?? []).map((s, i) => ({ key: i + 1, partner: s.partner_id, amount: String(s.amount) })));
  const byId = useMemo(() => new Map(packages.map((p) => [p.id, p])), [packages]);
  const pkg = byId.get(v.pkg);
  const guests = Math.max(0, Math.round(Number(v.guests) || 0));
  // Harga lama tetap dipakai bila paket tidak diganti (sama seperti di database).
  const unit = b && b.package_id === v.pkg ? b.price : (pkg?.price ?? 0);
  const auto = guests * unit;
  const total = customTotal.trim() === '' ? auto : Math.max(0, Math.round(Number(customTotal) || 0));
  const shareSum = shares.reduce((s, x) => s + (Math.round(Number(x.amount)) || 0), 0);
  const activePartners = partners.filter((p) => p.active || shares.some((s) => s.partner === p.id));
  const set = (patch: Partial<typeof v>) => setV((x) => ({ ...x, ...patch }));
  const setShare = (key: number, patch: Partial<Share>) => setShares((ls) => ls.map((s) => (s.key === key ? { ...s, ...patch } : s)));
  const valid = pkg && v.guest.trim() && guests > 0 && shareSum <= total;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    let id = '';
    const ok = await run(async (sb) => {
      const r = await sb.rpc('eco_save_booking', {
        p_id: b?.id ?? null,
        p_package: v.pkg,
        p_date: v.date,
        p_guest: v.guest,
        p_phone: v.phone,
        p_origin: v.origin,
        p_guests: guests,
        p_total: customTotal.trim() === '' ? null : total,
        p_status: v.status,
        p_paid: v.paid,
        p_note: v.note,
        p_trees: Math.max(0, Math.round(Number(v.trees) || 0)),
        p_waste: Math.max(0, Number(v.waste) || 0),
        p_conservation: Math.max(0, Math.round(Number(v.conservation) || 0)),
        p_shares: shares.filter((s) => s.partner && Number(s.amount) > 0).map((s) => ({ partner: s.partner, amount: Math.round(Number(s.amount)) })),
      });
      id = (r.data as string | null) ?? '';
      return r;
    }, t('bs.saved'));
    if (ok && !b && id) router.push(`/wisata-hijau/pemesanan/${id}?baru=1`);
  }

  return (
    <form className="card stack tight" onSubmit={submit}>
      <div className="grid-form">
        <label>
          {t('wh.bk.package')}
          <select value={v.pkg} onChange={(e) => set({ pkg: e.target.value })} required>
            <option value="">{t('wh.bk.pickPackage')}</option>
            {packages.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} ({f.rp(p.price)}/{t('wh.perPerson')})
              </option>
            ))}
          </select>
          {pkg && <span className="muted small-print">{pkg.capacity > 0 ? t('wh.bk.capacity', { n: pkg.capacity }) : t('wh.bk.noCapacity')}</span>}
        </label>
        <label>
          {t('wh.bk.date')}
          <input type="date" min="2000-01-01" max="2100-12-31" value={v.date} onChange={(e) => set({ date: e.target.value })} required />
        </label>
        <label>
          {t('wh.bk.guest')}
          <input value={v.guest} onChange={(e) => set({ guest: e.target.value })} maxLength={120} required placeholder={t('wh.bk.guestPh')} />
        </label>
        <label>
          {t('wh.phone')}
          <input type="tel" value={v.phone} onChange={(e) => set({ phone: e.target.value })} maxLength={30} />
        </label>
        <label>
          {t('wh.bk.origin')}
          <input value={v.origin} onChange={(e) => set({ origin: e.target.value })} maxLength={120} placeholder={t('wh.bk.originPh')} />
        </label>
        <label>
          {t('wh.bk.guests')}
          <input type="number" inputMode="numeric" min={1} max={10000} value={v.guests} onChange={(e) => set({ guests: e.target.value })} required />
        </label>
        <label>
          {t('wh.bk.status')}
          <select value={v.status} onChange={(e) => set({ status: e.target.value as typeof v.status })}>
            {BOOKING_STATUSES.map((s) => (
              <option key={s} value={s}>{t('wh.st.' + s)}</option>
            ))}
          </select>
        </label>
        <label className="check">
          <input type="checkbox" checked={v.paid} onChange={(e) => set({ paid: e.target.checked })} /> {t('wh.bk.paid')}
        </label>
        <label>
          {t('wh.bk.total')}
          <input type="number" inputMode="numeric" min={0} value={customTotal} placeholder={String(auto)} onChange={(e) => setCustomTotal(e.target.value)} />
          <span className="muted small-print">{t('wh.bk.totalHint', { n: guests, price: f.rp(unit) })}</span>
        </label>
        <label>
          {t('bs.note')}
          <input value={v.note} onChange={(e) => set({ note: e.target.value })} maxLength={300} placeholder={t('bs.notePh')} />
        </label>
      </div>

      <fieldset className="stack tight eco-fieldset">
        <legend>{t('wh.bk.sharesTitle')}</legend>
        <p className="muted small-print">{t('wh.bk.sharesHint')}</p>
        {activePartners.length === 0 ? (
          <p className="muted">{t('wh.bk.noPartners')}</p>
        ) : (
          <>
            {shares.map((s) => (
              <div key={s.key} className="deposit-line eco-share">
                <select aria-label={t('wh.ptn.name')} value={s.partner} onChange={(e) => setShare(s.key, { partner: e.target.value })}>
                  <option value="">{t('wh.bk.pickPartner')}</option>
                  {activePartners.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} · {t('wh.role.' + p.role)}
                    </option>
                  ))}
                </select>
                <input aria-label={t('wh.bk.shareAmount')} type="number" inputMode="numeric" min={1} value={s.amount} placeholder="Rp" onChange={(e) => setShare(s.key, { amount: e.target.value })} />
                <button type="button" className="btn small ghost" aria-label={t('bs.dep.removeLine')} onClick={() => setShares((ls) => ls.filter((x) => x.key !== s.key))}>
                  <Icon path={mdiClose} />
                </button>
              </div>
            ))}
            <div>
              <button type="button" className="btn small ghost" disabled={shares.length >= 20} onClick={() => setShares((ls) => [...ls, { key: Date.now(), partner: '', amount: '' }])}>
                <Icon path={mdiPlus} /> {t('wh.bk.addShare')}
              </button>
            </div>
          </>
        )}
      </fieldset>

      <fieldset className="grid-form eco-fieldset">
        <legend>{t('wh.bk.impactTitle')}</legend>
        <label>
          {t('wh.bk.trees')}
          <input type="number" inputMode="numeric" min={0} value={v.trees} onChange={(e) => set({ trees: e.target.value })} placeholder="0" />
        </label>
        <label>
          {t('wh.bk.waste')}
          <input type="number" inputMode="decimal" min={0} step={0.1} value={v.waste} onChange={(e) => set({ waste: e.target.value })} placeholder="0" />
        </label>
        <label>
          {t('wh.bk.conservation')}
          <input type="number" inputMode="numeric" min={0} value={v.conservation} onChange={(e) => set({ conservation: e.target.value })} placeholder="0" />
        </label>
      </fieldset>

      <div className="deposit-total">
        <span>
          {t('wh.bk.total')}
          {shareSum > 0 && (
            <span className="muted small-print">
              {' · '}
              {t('wh.bk.localPart', { amount: f.rp(shareSum), pct: total ? Math.round((shareSum / total) * 100) : 0 })}
            </span>
          )}
        </span>
        <strong>{f.rp(total)}</strong>
      </div>
      {shareSum > total && <p className="alert error">{t('wh.err.shares')}</p>}
      <div>
        <button className="btn aksen" disabled={busy || !valid}>
          <Icon path={mdiCheck} /> {b ? t('bs.save') : t('wh.bk.submit')}
        </button>
      </div>
      <Msg msg={msg} />
    </form>
  );
}
