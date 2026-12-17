import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { mdiLogout } from '@mdi/js';
import { Icon } from '@/components/Icon';
import { ProfileForm } from '@/components/ProfileForm';
import { getI18n } from '@/lib/i18n-server';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { getUser } from '@/lib/supabase/server';

export const metadata: Metadata = { title: 'Profil' };
export const dynamic = 'force-dynamic';

export default async function ProfilePage() {
  const { t } = await getI18n();
  if (!isSupabaseConfigured) return <p className="alert info narrow">{t('err.needSupabase')}</p>;
  const { supabase, user } = await getUser();
  if (!user || !supabase) redirect('/masuk?next=/profil');

  const [{ data: profile }, { data: details }] = await Promise.all([
    supabase.from('profiles').select('*').eq('id', user.id).maybeSingle(),
    supabase.from('profile_details').select('bio, city, is_private').eq('user_id', user.id).maybeSingle(),
  ]);

  return (
    <>
    <ProfileForm
      userId={user.id}
      initial={{
        full_name: profile?.full_name ?? '',
        member_type: profile?.member_type ?? '',
        avatar_url: profile?.avatar_url ?? null,
        entity: profile && 'entity_fields' in profile ? { sector: profile.entity_sector ?? '', fields: profile.entity_fields ?? [] } : null,
        bio: details?.bio ?? '',
        city: details?.city ?? '',
        is_private: !!details?.is_private,
      }}
    />
    {/* Di ponsel menu akun tersembunyi, jadi tombol keluar juga ada di sini. Form biasa, tanpa JavaScript. */}
    <form action="/keluar" method="post" className="narrow">
      <button className="btn ghost" type="submit">
        <Icon path={mdiLogout} /> {t('nav.logout')}
      </button>
    </form>
    </>
  );
}
