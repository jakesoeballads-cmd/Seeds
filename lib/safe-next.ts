/**
 * Tujuan kembali setelah login (?next=…) hanya boleh path di situs ini.
 * Cek `startsWith('/') && !startsWith('//')` saja tidak cukup: `/\evil.com` dan `/\tevil.com`
 * dibaca browser dan `new URL()` sebagai https://evil.com. Karena itu path di-resolve
 * terhadap origin palsu dan hasilnya harus tetap di origin itu.
 */
const BASE = 'https://benih.invalid';

export function safeNext(next: string | null | undefined, fallback = '/dashboard'): string {
  if (!next || !next.startsWith('/') || /[\\\x00-\x1f\x7f]/.test(next)) return fallback;
  try {
    const url = new URL(next, BASE);
    return url.origin === BASE ? url.pathname + url.search + url.hash : fallback;
  } catch {
    return fallback;
  }
}
