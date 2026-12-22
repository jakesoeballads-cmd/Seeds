'use client';

import { useI18n } from '@/components/I18nProvider';

// ponytail: mailto, tanpa tabel/server. Ganti ke tabel Supabase kalau masukan perlu dikumpulkan di admin.
export const FEEDBACK_EMAIL = 'benih@benih.earth'; // belum final, tunggu keputusan Jake

const KINDS = ['bug', 'idea', 'question', 'other'] as const;

export function FeedbackForm() {
  const { t } = useI18n();

  function send(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const from = document.referrer.startsWith(location.origin) ? document.referrer.slice(location.origin.length) : '-';
    const body = `${fd.get('message')}\n\n---\n${t('masukan.page')}: ${from}\n${navigator.userAgent}`;
    // CSP form-action 'self' memblokir <form action="mailto:">, jadi lewat location.
    location.href = `mailto:${FEEDBACK_EMAIL}?subject=${encodeURIComponent(`[Benih] ${t('masukan.k.' + fd.get('kind'))}`)}&body=${encodeURIComponent(body)}`;
  }

  return (
    <form className="stack" onSubmit={send}>
      <label>
        {t('masukan.kind')}
        <select name="kind" defaultValue="bug">
          {KINDS.map((k) => <option key={k} value={k}>{t('masukan.k.' + k)}</option>)}
        </select>
      </label>
      <label>
        {t('masukan.message')}
        <textarea name="message" rows={6} maxLength={2000} required placeholder={t('masukan.messagePh')} />
      </label>
      <button className="btn" type="submit">{t('masukan.send')}</button>
      <p className="muted">{t('masukan.note')} <a href={`mailto:${FEEDBACK_EMAIL}`}>{FEEDBACK_EMAIL}</a></p>
    </form>
  );
}
