import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Avatar } from '@/components/Avatar';
import { LocalTime } from '@/components/LocalTime';
import { getI18n } from '@/lib/i18n-server';
import { getContacts, getConversations, type Contact } from '@/lib/social';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { getUser } from '@/lib/supabase/server';
import type { Conversation } from '@/lib/types';
import { mdiSprout } from '@mdi/js';
import { Icon } from '@/components/Icon';

export const metadata: Metadata = { title: 'Pesan' };
export const dynamic = 'force-dynamic';

export default async function InboxPage() {
  const { t } = await getI18n();
  if (!isSupabaseConfigured) return <p className="alert info narrow">{t('err.needSupabase')}</p>;
  const { supabase, user } = await getUser();
  if (!user || !supabase) redirect('/masuk?next=/pesan');

  let list: Conversation[] = [];
  let contacts: Contact[] = [];
  let failed = false;
  try {
    [list, contacts] = await Promise.all([getConversations(supabase, user.id), getContacts(supabase, user.id).catch(() => [])]);
  } catch (err) {
    console.error('[benih] Gagal memuat pesan:', err);
    failed = true;
  }

  return (
    <section className="card narrow stack tight" style={{ maxWidth: 640 }}>
      <h1>{t('msg.title')}</h1>
      {failed && <p className="alert error">{t('msg.loadFail')}</p>}
      <div className="contacts-head">
        <h2>{t('contact.title')}</h2>
      </div>
      {contacts.length === 0 ? (
        <p className="muted">{t('contact.empty')}</p>
      ) : (
        <ul className="contacts">
          {contacts.map((c) => (
            <li key={c.id}>
              <Link href={`/pesan/${c.id}`} aria-label={t('contact.chat', { name: c.name || t('member.title') })}>
                <Avatar name={c.name} src={c.avatar} />
                <span className="contact-name">{c.name || t('member.title')}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      <h2 className="inbox-head">{t('msg.chats')}</h2>
      {list.length === 0 ? (
        <p className="muted">{t('msg.empty')}</p>
      ) : (
        <ul className="inbox">
          {list.map((c) => (
            <li key={c.url} className={c.unread ? 'unread' : ''}>
              <Link href={c.url}>
                <Avatar name={c.otherName} src={c.otherAvatar} />
                <span className="inbox-text">
                  <span className="inbox-top">
                    <strong>{c.otherName || t('member.title')}</strong>
                    <LocalTime iso={c.lastAt} />
                  </span>
                  <span className="inbox-tag">{c.kind === 'activity' ? <><Icon path={mdiSprout} /> {c.activityTitle}</> : t('msg.direct')}</span>
                  <span className="inbox-preview">
                    {c.lastFromMe ? t('msg.you') + ' ' : ''}
                    {c.lastBody}
                  </span>
                </span>
                {c.unread > 0 && <span className="unread-dot" aria-label={t('msg.unread', { n: c.unread })} />}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
