import type { MetadataRoute } from 'next';
import { TOOLS } from '@/lib/tools';

// Halaman publik boleh diindeks; halaman akun dan buku kerja organisasi (data pribadi) tidak.
export default function robots(): MetadataRoute.Robots {
  const pribadi = ['/dashboard', '/profil', '/pesan', '/dompet', '/admin', '/buat', '/keluar', '/auth', '/atur-password', '/lupa-password', '/kegiatan/*/ubah', '/kegiatan/*/pesan'];
  return {
    rules: { userAgent: '*', allow: '/', disallow: [...pribadi, ...TOOLS.map((x) => x.href)] },
    sitemap: 'https://benih.earth/sitemap.xml',
  };
}
