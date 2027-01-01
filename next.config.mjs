// Content Security Policy: browser hanya memuat skrip, gambar, dan iframe dari sumber di bawah.
// Google Maps butuh banyak host Google (lihat panduan CSP Maps JavaScript API).
// ponytail: script-src masih 'unsafe-inline' karena Next.js menyisipkan skrip inline; versi
// tanpa itu butuh nonce per permintaan (semua halaman jadi dinamis). Tetap memblokir skrip dari host luar.
const dev = process.env.NODE_ENV !== 'production';
const google = 'https://*.googleapis.com https://*.gstatic.com https://*.google.com https://*.ggpht.com';
// Supabase lokal (npx supabase start) hanya diizinkan saat dev.
const lokal = dev ? ' http://127.0.0.1:54321 ws://127.0.0.1:54321' : '';
const midtrans = 'https://app.midtrans.com https://app.sandbox.midtrans.com';
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${dev ? " 'unsafe-eval'" : ''} https://maps.googleapis.com https://maps.gstatic.com ${midtrans}`,
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' https://fonts.gstatic.com",
  `img-src 'self' data: blob: https://*.supabase.co${lokal} ${google}`,
  `connect-src 'self' https://*.supabase.co wss://*.supabase.co${lokal} https://nominatim.openstreetmap.org ${google}`,
  `frame-src https://www.google.com https://maps.google.com ${midtrans}`,
  "worker-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join('; ');

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Hasil build tetap jalan walau lint belum diatur; tipe tetap dicek.
  eslint: { ignoreDuringBuilds: true },
  // Service worker selalu diambil ulang agar versi baru langsung dipakai.
  async headers() {
    return [
      { source: '/sw.js', headers: [{ key: 'Cache-Control', value: 'no-cache' }] },
      { source: '/:path*', headers: [{ key: 'Content-Security-Policy', value: csp }] },
    ];
  },
};

export default nextConfig;
