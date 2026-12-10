'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { mdiAccountPlusOutline, mdiContentSave } from '@mdi/js';
import type { WasteCustomer } from '@/lib/bank-sampah';
import { Icon } from '../Icon';
import { useI18n } from '../I18nProvider';
import { Msg, useBankAction } from './useBankAction';

/** Tambah nasabah baru (tanpa `customer`) atau ubah data nasabah. */
export function CustomerForm({ userId, customer, suggestedCode }: { userId: string; customer?: WasteCustomer; suggestedCode?: string }) {
  const { t } = useI18n();
  const router = useRouter();
  const { busy, msg, run } = useBankAction();
  const empty = { code: suggestedCode ?? '', name: '', phone: '', address: '', active: true };
  const [v, setV] = useState(customer ? { code: customer.code, name: customer.name, phone: customer.phone, address: customer.address, active: customer.active } : empty);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const row = { code: v.code.trim(), name: v.name.trim(), phone: v.phone.trim(), address: v.address.trim(), active: v.active };
    if (customer) {
      await run((sb) => sb.from('waste_customers').update(row).eq('id', customer.id), t('bs.saved'));
      return;
    }
    let newId = '';
    const ok = await run(async (sb) => {
      const r = await sb.from('waste_customers').insert({ ...row, owner_id: userId }).select('id').single();
      newId = r.data?.id ?? '';
      return r;
    });
    if (ok && newId) router.push(`/bank-sampah/nasabah/${newId}`);
  }

  return (
    <form className="grid-form" onSubmit={submit}>
      <label>
        {t('bs.cust.code')}
        <input value={v.code} onChange={(e) => setV({ ...v, code: e.target.value })} maxLength={20} required />
      </label>
      <label>
        {t('bs.cust.name')}
        <input value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} maxLength={120} required />
      </label>
      <label>
        {t('bs.cust.phone')}
        <input type="tel" value={v.phone} onChange={(e) => setV({ ...v, phone: e.target.value })} maxLength={30} />
      </label>
      <label>
        {t('bs.cust.address')}
        <input value={v.address} onChange={(e) => setV({ ...v, address: e.target.value })} maxLength={300} />
      </label>
      {customer && (
        <label className="check full">
          <input type="checkbox" checked={v.active} onChange={(e) => setV({ ...v, active: e.target.checked })} /> {t('bs.cust.active')}
        </label>
      )}
      <div className="full row">
        <button className="btn" disabled={busy}>
          <Icon path={customer ? mdiContentSave : mdiAccountPlusOutline} /> {customer ? t('bs.save') : t('bs.cust.add')}
        </button>
      </div>
      <div className="full">
        <Msg msg={msg} />
      </div>
    </form>
  );
}
