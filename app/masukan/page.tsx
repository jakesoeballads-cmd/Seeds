import type { Metadata } from 'next';
import { FeedbackForm } from '@/components/FeedbackForm';
import { getI18n } from '@/lib/i18n-server';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t('masukan.title') };
}

export default async function FeedbackPage() {
  const { t } = await getI18n();
  return (
    <article className="card narrow stack" style={{ maxWidth: 640 }}>
      <h1>{t('masukan.title')}</h1>
      <p className="muted">{t('masukan.lead')}</p>
      <FeedbackForm />
    </article>
  );
}
