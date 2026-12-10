import { Members } from '@/components/koperasi/Members';
import { todayIn } from '@/lib/bank-sampah';
import { loanStatus, savingBalances, wajibArrears } from '@/lib/koperasi';
import { getKopLoans, getKopMembers, getKopRepayments, getKopSavings, getKopSettings } from '@/lib/koperasi-data';
import { getUser } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

/** Anggota koperasi dengan saldo simpanan, sisa pinjaman, dan tunggakan simpanan wajib. */
export default async function KopMembersPage() {
  const { supabase, user } = await getUser();
  if (!user || !supabase) return null;
  const today = todayIn();
  let data;
  try {
    const [members, savings, loans, repayments, settings] = await Promise.all([
      getKopMembers(supabase, user.id),
      getKopSavings(supabase, user.id),
      getKopLoans(supabase, user.id),
      getKopRepayments(supabase, user.id),
      getKopSettings(supabase, user.id),
    ]);
    data = { members, savings, loans, repayments, settings };
  } catch {
    return null;
  }
  const bal = savingBalances(data.savings);
  const loanLeft: Record<string, number> = {};
  for (const l of data.loans) loanLeft[l.member_id] = (loanLeft[l.member_id] ?? 0) + loanStatus(l, data.repayments, today).left;
  const stats = Object.fromEntries(
    data.members.map((m) => [m.id, { saving: bal[m.id]?.total ?? 0, loan: loanLeft[m.id] ?? 0, wajibDue: m.active ? wajibArrears(m, data.savings, today, data.settings.wajib) : 0 }]),
  );
  return <Members userId={user.id} members={data.members} stats={stats} />;
}
