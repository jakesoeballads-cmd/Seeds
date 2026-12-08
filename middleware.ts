import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';
import { SUPABASE_ANON_KEY, SUPABASE_URL, isSupabaseConfigured } from '@/lib/supabase/config';
import { RECOVERY_COOKIE } from '@/lib/constants';
import { PAYMENTS_ENABLED } from '@/lib/features';

/**
 * Bila Redirect URL di Supabase belum mengizinkan /auth/callback, tautan email jatuh ke Site URL
 * (beranda) dengan ?code=… atau ?error_code=…. Teruskan ke tempat yang benar.
 */
function strayAuthRedirect(request: NextRequest) {
  const { pathname, searchParams } = request.nextUrl;
  if (pathname.startsWith('/auth/')) return null;
  const recovery = request.cookies.has(RECOVERY_COOKIE);
  const code = searchParams.get('code');
  if (code) {
    const url = request.nextUrl.clone();
    url.pathname = '/auth/callback';
    url.search = '';
    url.searchParams.set('code', code);
    url.searchParams.set('next', recovery ? '/atur-password' : '/dashboard');
    return NextResponse.redirect(url);
  }
  if (recovery && searchParams.has('error_code') && pathname !== '/atur-password') {
    const url = request.nextUrl.clone();
    url.pathname = '/atur-password';
    url.search = '';
    return NextResponse.redirect(url);
  }
  return null;
}

/** Memperbarui sesi login Supabase di setiap permintaan. */
export async function middleware(request: NextRequest) {
  // Fitur uang dimatikan: pembelian, simulasi, dan alur PayPal tidak bisa dibuka.
  // /dompet tetap terbuka untuk menampilkan saldo lama; notifikasi Midtrans tetap diterima
  // agar transaksi yang sempat dibayar tetap tercatat.
  if (!PAYMENTS_ENABLED) {
    const p = request.nextUrl.pathname;
    if (p.startsWith('/api/payments/checkout') || p.startsWith('/api/payments/simulate')) {
      return NextResponse.json({ error: 'err.paymentsOff' }, { status: 404 });
    }
    if (p.startsWith('/dompet/simulasi') || p.startsWith('/dompet/paypal')) {
      const url = request.nextUrl.clone();
      url.pathname = '/dompet';
      url.search = '';
      return NextResponse.redirect(url);
    }
  }
  let response = NextResponse.next({ request });
  if (!isSupabaseConfigured) return response;
  const stray = strayAuthRedirect(request);
  if (stray) return stray;

  const supabase = createServerClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (toSet) => {
        toSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        toSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });
  try {
    await supabase.auth.getUser();
  } catch (err) {
    console.error('[benih] middleware: sesi Supabase gagal diperbarui', err);
  }
  return response;
}

export const config = {
  // Aset statis (gambar, sw.js, manifest) tidak perlu memperbarui sesi. Route yang memeriksa fitur
  // uang juga memeriksanya sendiri, karena path seperti /api/payments/simulate/x.png lolos dari sini.
  matcher: ['/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|js|webmanifest)$).*)'],
};
