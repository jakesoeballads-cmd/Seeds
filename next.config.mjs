/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Hasil build tetap jalan walau lint belum diatur; tipe tetap dicek.
  eslint: { ignoreDuringBuilds: true },
  // Service worker selalu diambil ulang agar versi baru langsung dipakai.
  async headers() {
    return [{ source: '/sw.js', headers: [{ key: 'Cache-Control', value: 'no-cache' }] }];
  },
};

export default nextConfig;
