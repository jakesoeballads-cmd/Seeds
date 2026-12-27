'use client';

import { useState } from 'react';
import { mdiCheck, mdiClose, mdiPlus } from '@mdi/js';
import { todayIn } from '@/lib/bank-sampah';
import { COLORS, SG_CATEGORIES, SG_FATES, TRASH_LEVELS, type SgSite } from '@/lib/sungai-pantai';
import { Msg, useBankAction } from '../bank/useBankAction';
import { Icon } from '../Icon';
import { useI18n } from '../I18nProvider';

const int = (s: string) => Math.max(0, Math.round(Number(s) || 0));
const dec = (s: string) => Math.max(0, Math.round((Number(s) || 0) * 100) / 100);

type Line = { category: string; kg: string; fate: string };
const newLine = (category = 'plastik', fate = 'bank_sampah'): Line => ({ category, kg: '', fate });

/** Catat aksi bersih: lokasi, relawan, jam, panjang area, dan sampah per jenis dengan tujuannya. */
export function CleanupForm({ userId, sites }: { userId: string; sites: SgSite[] }) {
  const { t, f } = useI18n();
  const { busy, msg, run } = useBankAction();
  const empty = { site: sites[0]?.id ?? '', date: todayIn(), volunteers: '', hours: '', length: '', partner: '', note: '' };
  const [v, setV] = useState(empty);
  const [lines, setLines] = useState<Line[]>([newLine(), newLine('residu', 'tpa')]);
  const used = lines.filter((l) => dec(l.kg) > 0);
  const total = used.reduce((a, l) => a + dec(l.kg), 0);
  const setLine = (i: number, p: Partial<Line>) => setLines(lines.map((l, j) => (j === i ? { ...l, ...p } : l)));
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const ok = await run(async (sb) => {
      const { data, error } = await sb
        .from('sg_cleanups')
        .insert({ owner_id: userId, site_id: v.site, date: v.date, volunteers: int(v.volunteers), hours: Math.min(1000, dec(v.hours)), length_m: int(v.length), partner: v.partner.trim(), note: v.note.trim() })
        .select('id')
        .single();
      if (error || !data) return { error: error ?? { message: 'insert failed' } };
      if (!used.length) return { error: null };
      const r = await sb.from('sg_waste').insert(used.map((l) => ({ owner_id: userId, cleanup_id: data.id, category: l.category, kg: dec(l.kg), fate: l.fate })));
      if (r.error) await sb.from('sg_cleanups').delete().eq('id', data.id);
      return r;
    }, t('sg.cl.saved', { kg: f.num(total, { maximumFractionDigits: 1 }) }));
    if (ok) {
      setV({ ...empty, site: v.site });
      setLines([newLine(), newLine('residu', 'tpa')]);
    }
  }
  return (
    <form className="grid-form" onSubmit={submit}>
      <label>
        {t('sg.site')}
        <select value={v.site} onChange={(e) => setV({ ...v, site: e.target.value })} required>
          {sites.map((s) => (
            <option key={s.id} value={s.id}>{s.name}</option>
          ))}
        </select>
      </label>
      <label>
        {t('bs.date')}
        <input type="date" min="2000-01-01" max="2100-12-31" value={v.date} onChange={(e) => setV({ ...v, date: e.target.value })} required />
      </label>
      <label>
        {t('sg.cl.volunteers')}
        <input type="number" inputMode="numeric" min={0} value={v.volunteers} onChange={(e) => setV({ ...v, volunteers: e.target.value })} required />
      </label>
      <label>
        {t('sg.cl.hours')}
        <input type="number" inputMode="decimal" min={0} step="0.5" value={v.hours} onChange={(e) => setV({ ...v, hours: e.target.value })} />
      </label>
      <label>
        {t('sg.cl.length')}
        <input type="number" inputMode="numeric" min={0} value={v.length} onChange={(e) => setV({ ...v, length: e.target.value })} />
      </label>
      <label>
        {t('sg.cl.partner')}
        <input value={v.partner} onChange={(e) => setV({ ...v, partner: e.target.value })} maxLength={160} placeholder={t('sg.cl.partnerPh')} />
      </label>
      <fieldset className="full sg-lines">
        <legend>{t('sg.cl.waste')}</legend>
        {lines.map((l, i) => (
          <div key={i} className="sg-line">
            <select aria-label={t('fb.category')} value={l.category} onChange={(e) => setLine(i, { category: e.target.value })}>
              {SG_CATEGORIES.map((c) => (
                <option key={c} value={c}>{t('sg.cat.' + c)}</option>
              ))}
            </select>
            <input aria-label="kg" type="number" inputMode="decimal" min={0} step="any" placeholder="kg" value={l.kg} onChange={(e) => setLine(i, { kg: e.target.value })} />
            <select aria-label={t('sg.cl.fate')} value={l.fate} onChange={(e) => setLine(i, { fate: e.target.value })}>
              {SG_FATES.map((x) => (
                <option key={x} value={x}>{t('sg.fate.' + x)}</option>
              ))}
            </select>
            <button type="button" className="btn small ghost" aria-label={t('bs.delete')} onClick={() => setLines(lines.filter((_, j) => j !== i))} disabled={lines.length === 1}>
              <Icon path={mdiClose} />
            </button>
          </div>
        ))}
        <div className="row">
          <button type="button" className="btn small ghost" onClick={() => setLines([...lines, newLine(SG_CATEGORIES.find((c) => !lines.some((l) => l.category === c)) ?? 'plastik')])}>
            <Icon path={mdiPlus} /> {t('sg.cl.addLine')}
          </button>
          <span className="muted">{t('sg.cl.total', { kg: f.num(total, { maximumFractionDigits: 1 }) })}</span>
        </div>
      </fieldset>
      <label className="full">
        {t('bs.note')}
        <input value={v.note} onChange={(e) => setV({ ...v, note: e.target.value })} maxLength={300} placeholder={t('sg.cl.notePh')} />
      </label>
      <div className="full">
        <button className="btn aksen" disabled={busy || !v.site}>
          <Icon path={mdiCheck} /> {t('sg.cl.submit')}
        </button>
      </div>
      <div className="full">
        <Msg msg={msg} />
      </div>
    </form>
  );
}

/** Catat pemantauan lokasi: warna air, bau, tingkat sampah, pH (opsional). */
export function CheckForm({ userId, sites }: { userId: string; sites: SgSite[] }) {
  const { t } = useI18n();
  const { busy, msg, run } = useBankAction();
  const empty = { site: sites[0]?.id ?? '', date: todayIn(), color: 'jernih', trash: 0, smell: false, ph: '', note: '' };
  const [v, setV] = useState(empty);
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const ph = v.ph === '' ? null : Math.min(14, Math.max(0, Math.round(Number(v.ph) * 10) / 10));
    const ok = await run((sb) => sb.from('sg_checks').insert({ owner_id: userId, site_id: v.site, date: v.date, color: v.color, trash: v.trash, smell: v.smell, ph, note: v.note.trim() }), t('sg.ck.saved'));
    if (ok) setV({ ...empty, date: v.date });
  }
  return (
    <form className="grid-form" onSubmit={submit}>
      <label>
        {t('sg.site')}
        <select value={v.site} onChange={(e) => setV({ ...v, site: e.target.value })} required>
          {sites.map((s) => (
            <option key={s.id} value={s.id}>{s.name}</option>
          ))}
        </select>
      </label>
      <label>
        {t('bs.date')}
        <input type="date" min="2000-01-01" max="2100-12-31" value={v.date} onChange={(e) => setV({ ...v, date: e.target.value })} required />
      </label>
      <div className="full stack tight">
        <span className="small-print">{t('sg.ck.color')}</span>
        <div className="row rv-direction">
          {COLORS.map((c) => (
            <button key={c} type="button" className={`chip${v.color === c ? ' on' : ''}`} aria-pressed={v.color === c} onClick={() => setV({ ...v, color: c })}>
              <span className={`sg-dot sg-c-${c}`} aria-hidden /> {t('sg.color.' + c)}
            </button>
          ))}
        </div>
      </div>
      <div className="full stack tight">
        <span className="small-print">{t('sg.ck.trash')}</span>
        <div className="row rv-direction">
          {TRASH_LEVELS.map((n) => (
            <button key={n} type="button" className={`chip${v.trash === n ? ' on' : ''}`} aria-pressed={v.trash === n} onClick={() => setV({ ...v, trash: n })}>
              {t('sg.trash.' + n)}
            </button>
          ))}
        </div>
      </div>
      <label className="kt-check">
        <input type="checkbox" checked={v.smell} onChange={(e) => setV({ ...v, smell: e.target.checked })} /> {t('sg.ck.smell')}
      </label>
      <label>
        {t('sg.ck.ph')}
        <input type="number" inputMode="decimal" min={0} max={14} step="0.1" value={v.ph} onChange={(e) => setV({ ...v, ph: e.target.value })} placeholder={t('sg.ck.phPh')} />
      </label>
      <label className="full">
        {t('bs.note')}
        <input value={v.note} onChange={(e) => setV({ ...v, note: e.target.value })} maxLength={300} placeholder={t('sg.ck.notePh')} />
      </label>
      <div className="full">
        <button className="btn aksen" disabled={busy || !v.site}>
          <Icon path={mdiCheck} /> {t('sg.ck.submit')}
        </button>
      </div>
      <div className="full">
        <Msg msg={msg} />
      </div>
    </form>
  );
}

/** Hapus satu aksi atau pemantauan (dengan konfirmasi). Sampah ikut terhapus bersama aksinya. */
export function DeleteSg({ table, id }: { table: 'sg_cleanups' | 'sg_checks'; id: string }) {
  const { t } = useI18n();
  const { busy, msg, run } = useBankAction();
  const [ask, setAsk] = useState(false);
  if (!ask)
    return (
      <button type="button" className="link-btn muted" onClick={() => setAsk(true)}>
        {t('bs.delete')}
      </button>
    );
  return (
    <span className="row">
      <button type="button" className="btn small secondary" disabled={busy} onClick={() => run((sb) => sb.from(table).delete().eq('id', id))}>
        {t('wh.bk.deleteYes')}
      </button>
      <button type="button" className="btn small ghost" onClick={() => setAsk(false)}>
        {t('bs.cancelNo')}
      </button>
      <Msg msg={msg} />
    </span>
  );
}
