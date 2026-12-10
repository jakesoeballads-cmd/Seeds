/**
 * Tautan untuk kontak penyelenggara (kolom org_contact): nomor telepon jadi tautan WhatsApp,
 * email jadi mailto, URL http(s) dipakai apa adanya. Selain itu null (tampil sebagai teks biasa).
 */
export function contactHref(contact: string): string | null {
  const s = contact.trim();
  if (/^https?:\/\/[^\s]+$/i.test(s)) return s;
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s)) return `mailto:${s}`;
  if (/^\+?[\d\s().-]{8,20}$/.test(s)) {
    const digits = s.replace(/\D/g, '').replace(/^0/, '62');
    return digits.length >= 9 ? `https://wa.me/${digits}` : null;
  }
  return null;
}
