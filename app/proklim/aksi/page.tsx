import Link from 'next/link';
import { mdiChevronLeft, mdiChevronRight } from '@mdi/js';
import { Icon } from '@/components/Icon';
import { ActionForm } from '@/components/proklim/ActionForm';
import { ActionList } from '@/components/proklim/ActionList';
import { monthRange, todayIn } from '@/lib/bank-sampah';
import { getI18n } from '@/lib/i18n-server';
import type { PkAction } from '@/lib/proklim';
import { getPkActions, getPkGroups, PK_ACTION_COLS } from '@/lib/proklim-data';
import { getUser } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

/** Aksi ProKlim per bulan dan form aksi baru. ?ubah=<id> membuka form ubah. */
export default async function ActionsPage({ searchParams }: { searchParams: Promise<{ bulan?: string; ubah?: string }> }) {
  const sp = await searchParams;
  const m = monthRange(sp.bulan, todayIn());
  const { t, f } = await getI18n();
  const { supabase, user } = await getUser();
  if (!user || !supabase) return null;
  let data;
  let editing: PkAction | null = null;
  try {
    const [rows, groups] = await Promise.all([getPkActions(supabase, user.id, m), getPkGroups(supabase, user.id)]);
    data = { rows, groups };
    if (sp.ubah && /^[0-9a-f-]{36}$/i.test(sp.ubah)) {
      const { data: one } = await supabase.from('pk_actions').select(PK_ACTION_COLS).eq('owner_id', user.id).eq('id', sp.ubah).maybeSingle();
      editing = (one as PkAction | null) ?? null;
    }
  } catch {
    return null;
  }
  const names = new Map(data.groups.map((g) => [g.id, g.name]));
  return (
    <>
      <details className="card" open={!!editing || data.rows.length === 0}>
        <summary className="bank-summary">{editing ? t('pk.act.edit') : t('pk.act.new')}</summary>
        <ActionForm key={editing?.id ?? 'baru'} userId={user.id} groups={data.groups.filter((g) => g.active || g.id === editing?.group_id)} action={editing ?? undefined} />
      </details>
      <section className="card stack tight">
        <div className="list-header">
          <Link className="btn small ghost" href={`/proklim/aksi?bulan=${m.prev}`} aria-label={t('bs.rep.prev')}>
            <Icon path={mdiChevronLeft} />
          </Link>
          <h2>{f.monthYear(m.start)}</h2>
          <Link className="btn small ghost" href={`/proklim/aksi?bulan=${m.next}`} aria-label={t('bs.rep.next')}>
            <Icon path={mdiChevronRight} />
          </Link>
        </div>
        <ActionList rows={data.rows} groups={names} />
      </section>
    </>
  );
}
