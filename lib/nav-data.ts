import { cache } from 'react';
import { isAdmin } from '@/lib/admin';
import { getUnreadCount } from '@/lib/social';
import { getUser } from '@/lib/supabase/server';
import { TOOLS } from '@/lib/tools';

/** Data menu (atas, bawah, samping) untuk satu permintaan; cache() supaya Nav dan Sidebar tidak query dua kali. */
export const getNavData = cache(async () => {
  const { supabase, user } = await getUser();
  if (!supabase || !user) return null;
  const [unread, admin, { data: profile }] = await Promise.all([
    getUnreadCount(supabase),
    isAdmin(supabase),
    supabase.from('profiles').select('full_name, entity_fields').eq('id', user.id).maybeSingle(),
  ]);
  const fields: string[] = profile?.entity_fields ?? [];
  return {
    userId: user.id,
    name: profile?.full_name || user.email?.split('@')[0] || '',
    unread,
    admin,
    books: TOOLS.filter((x) => fields.some((v) => x.fields.includes(v))).map((x) => ({ key: x.key, href: x.href, icon: x.icon })),
  };
});
