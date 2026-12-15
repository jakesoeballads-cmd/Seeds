import { LbItems, LbMembers } from '@/components/lumbung/Setup';
import { todayIn } from '@/lib/bank-sampah';
import { getI18n } from '@/lib/i18n-server';
import { loanStatus, stockByItem } from '@/lib/lumbung';
import { getLbItems, getLbLedger, getLbMembers } from '@/lib/lumbung-data';
import { getUser } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

/** Jenis pangan (dengan stok) dan anggota (dengan setoran dan sisa pinjaman). */
export default async function SetupPage() {
  const { t, f } = await getI18n();
  const { supabase, user } = await getUser();
  if (!user || !supabase) return null;
  let data;
  try {
    const [items, members, ledger] = await Promise.all([getLbItems(supabase, user.id), getLbMembers(supabase, user.id), getLbLedger(supabase, user.id)]);
    data = { items, members, ...ledger };
  } catch {
    return null;
  }
  const today = todayIn();
  const stock = stockByItem(data.moves, data.loans, data.repays);
  const unit = new Map(data.items.map((i) => [i.id, i.unit]));
  const stats: Record<string, string> = {};
  for (const m of data.members) {
    const dep = data.moves.filter((x) => x.kind === 'setor' && x.member_id === m.id);
    const open = data.loans.filter((l) => l.member_id === m.id).map((l) => ({ l, s: loanStatus(l, data.repays, today) })).filter((x) => x.s.left > 0);
    const parts = [];
    if (dep.length) parts.push(t('lb.mem.deposits', { n: dep.length }));
    for (const x of open) parts.push(t(x.s.state === 'terlambat' ? 'lb.mem.owesLate' : 'lb.mem.owes', { n: f.num(x.s.left), unit: unit.get(x.l.item_id) ?? '' }));
    stats[m.id] = parts.join(' · ');
  }
  return (
    <>
      <LbItems userId={user.id} items={data.items} stock={stock} />
      <LbMembers userId={user.id} members={data.members} stats={stats} />
    </>
  );
}
