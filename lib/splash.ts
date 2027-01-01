// Layar pembuka: skrip kecil di <head> yang menandai <html> dengan .tanpa-pembuka sebelum
// halaman tampil bila pembuka sudah dilihat sesi ini atau pengguna memilih gerak dikurangi,
// jadi tidak ada kedipan. Dipakai app/layout.tsx dan components/SplashScreen.tsx.
export const SPLASH_KEY = 'benih-pembuka';
export const SPLASH_SCRIPT = `try{if(sessionStorage.getItem('${SPLASH_KEY}')||matchMedia('(prefers-reduced-motion: reduce)').matches)document.documentElement.classList.add('tanpa-pembuka')}catch(e){document.documentElement.classList.add('tanpa-pembuka')}`;
