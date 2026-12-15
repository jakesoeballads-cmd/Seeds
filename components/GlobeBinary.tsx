'use client';

import { useEffect, useRef, useState } from 'react';

/**
 * Bola dunia dari titik daratan (public/globe-land.json, pasangan lat/lng) yang digambar sebagai
 * kode biner 0/1 atau titik bulat di canvas 2D. Kegiatan tampil sebagai titik terakota berdenyut,
 * dihubungkan busur dekoratif. Awalnya menghadap Indonesia, bisa digeser, berhenti saat tidak
 * terlihat, dan diam bila pengguna memilih kurangi gerakan.
 */
type Mode = 'bin' | 'dots';
type Arc = { a: number[]; b: number[]; t: number };

const RAD = Math.PI / 180;
// Kota cadangan agar busur tetap ada saat kegiatan sedikit.
const KOTA = [[-6.2, 106.8], [-6.9, 107.6], [-7.3, 112.7], [3.6, 98.7], [-5.1, 119.4], [-8.7, 115.2], [0.5, 101.4], [-0.9, 119.9]];

const vec = ([lat, lng]: number[]) => [Math.cos(lat * RAD) * Math.sin(lng * RAD), Math.sin(lat * RAD), Math.cos(lat * RAD) * Math.cos(lng * RAD)];

export function GlobeBinary({ points }: { points: [number, number][] }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  // ponytail: sakelar gaya hanya untuk prototipe, dibuang setelah gaya dipilih.
  const [mode, setMode] = useState<Mode>('bin');
  const modeRef = useRef(mode);
  modeRef.current = mode;

  useEffect(() => {
    const cv = canvas.current;
    if (!cv) return;
    const ctx = cv.getContext('2d');
    if (!ctx) return;
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let land: number[][] = [];
    let bits: number[] = [];
    let lon = -118, tilt = 0.12; // menghadap Indonesia
    let frame = 0, visible = true, last = 0;
    let drag: { x: number; y: number; lon: number; tilt: number } | null = null;
    const spots = (points.length >= 2 ? points : [...points, ...KOTA]).map(vec);
    const arcs: Arc[] = [];
    const css = getComputedStyle(cv);
    const ink = css.getPropertyValue('--globe-ink').trim() || '#9fd8b5';
    const hot = css.getPropertyValue('--globe-hot').trim() || '#e58a66';
    const ocean = [css.getPropertyValue('--globe-sea').trim() || '#2f7fb8', css.getPropertyValue('--globe-sea-deep').trim() || '#0c2f52'];

    const project = (v: number[]) => {
      const c = Math.cos(lon * RAD), s = Math.sin(lon * RAD);
      const x = v[0] * c + v[2] * s, z0 = -v[0] * s + v[2] * c;
      const ct = Math.cos(tilt), st = Math.sin(tilt);
      return [x, v[1] * ct - z0 * st, v[1] * st + z0 * ct];
    };

    const draw = (now: number) => {
      const dpr = Math.min(devicePixelRatio || 1, 1.5);
      const w = cv.clientWidth, h = cv.clientHeight;
      if (cv.width !== Math.round(w * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      const R = Math.min(w, h) * 0.46, cx = w / 2, cy = h / 2;
      const k = R / 220;
      const bin = modeRef.current === 'bin';
      // Laut: bola biru dengan cahaya dari kiri atas.
      const sea = ctx.createRadialGradient(cx - R * 0.35, cy - R * 0.4, R * 0.1, cx, cy, R);
      sea.addColorStop(0, ocean[0]); sea.addColorStop(1, ocean[1]);
      ctx.globalAlpha = 1; ctx.fillStyle = sea; ctx.beginPath(); ctx.arc(cx, cy, R, 0, 7); ctx.fill();
      ctx.font = `600 ${Math.max(7, 9 * k)}px ui-monospace, Menlo, monospace`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillStyle = ink;
      for (let i = 0; i < land.length; i++) {
        const [x, y, z] = project(land[i]);
        if (z <= 0) continue;
        ctx.globalAlpha = 0.15 + 0.75 * z;
        const sx = cx + x * R, sy = cy - y * R;
        if (bin) ctx.fillText(bits[i] ? '1' : '0', sx, sy);
        else { ctx.beginPath(); ctx.arc(sx, sy, 1.4 * k, 0, 7); ctx.fill(); }
      }

      // Busur: tergambar lalu memudar; maks tiga sekaligus.
      if (!still && arcs.length < 3 && Math.random() < 0.02) {
        const a = spots[(Math.random() * spots.length) | 0], b = spots[(Math.random() * spots.length) | 0];
        if (a !== b) arcs.push({ a, b, t: 0 });
      }
      ctx.strokeStyle = hot; ctx.lineWidth = 1.5 * k;
      for (let j = arcs.length - 1; j >= 0; j--) {
        const arc = arcs[j];
        arc.t += 0.006;
        if (arc.t > 1.6) { arcs.splice(j, 1); continue; }
        const head = Math.min(arc.t, 1), fade = arc.t > 1 ? 1 - (arc.t - 1) / 0.6 : 1;
        ctx.globalAlpha = 0.9 * fade;
        ctx.beginPath();
        let open = false;
        for (let s = 0; s <= 40 * head; s++) {
          const u = s / 40, lift = 1 + 0.22 * Math.sin(Math.PI * u);
          const v = arc.a.map((n, d) => n * (1 - u) + arc.b[d] * u);
          const len = Math.hypot(v[0], v[1], v[2]) || 1;
          const [x, y, z] = project(v.map((n) => (n / len) * lift));
          if (z < 0) { open = false; continue; }
          if (open) ctx.lineTo(cx + x * R, cy - y * R); else ctx.moveTo(cx + x * R, cy - y * R);
          open = true;
        }
        ctx.stroke();
      }

      // Kegiatan: titik terakota berdenyut.
      ctx.fillStyle = hot; ctx.strokeStyle = hot;
      const pulse = still ? 0 : (now / 1600) % 1;
      for (const v of spots.slice(0, points.length || spots.length)) {
        const [x, y, z] = project(v);
        if (z <= 0) continue;
        const sx = cx + x * R, sy = cy - y * R;
        ctx.globalAlpha = 1; ctx.beginPath(); ctx.arc(sx, sy, 2.6 * k, 0, 7); ctx.fill();
        if (pulse) { ctx.globalAlpha = 1 - pulse; ctx.lineWidth = 1.2 * k; ctx.beginPath(); ctx.arc(sx, sy, (3 + 10 * pulse) * k, 0, 7); ctx.stroke(); }
      }
      ctx.globalAlpha = 1;
    };

    const loop = (now: number) => {
      frame = 0;
      if (!visible) return;
      const dt = last ? Math.min(now - last, 50) : 16; last = now;
      if (!drag) lon += dt * 0.004;
      for (let n = 0; n < 6; n++) { const i = (Math.random() * bits.length) | 0; bits[i] ^= 1; }
      draw(now);
      frame = requestAnimationFrame(loop);
    };
    const kick = () => { if (still) draw(0); else if (!frame && visible) { last = 0; frame = requestAnimationFrame(loop); } };

    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; kick(); });
    const ro = new ResizeObserver(() => draw(performance.now()));
    const down = (e: PointerEvent) => { drag = { x: e.clientX, y: e.clientY, lon, tilt }; cv.setPointerCapture(e.pointerId); };
    const move = (e: PointerEvent) => {
      if (!drag) return;
      lon = drag.lon + (e.clientX - drag.x) * 0.3;
      tilt = Math.max(-0.9, Math.min(0.9, drag.tilt + (e.clientY - drag.y) * 0.005));
      if (still) draw(0);
    };
    const up = () => { drag = null; };
    cv.addEventListener('pointerdown', down);
    cv.addEventListener('pointermove', move);
    cv.addEventListener('pointerup', up);
    cv.addEventListener('pointercancel', up);

    let cancelled = false;
    fetch('/globe-land.json').then((r) => r.json()).then((flat: number[]) => {
      if (cancelled) return;
      for (let i = 0; i < flat.length; i += 2) land.push(vec([flat[i], flat[i + 1]]));
      bits = land.map(() => (Math.random() < 0.5 ? 1 : 0));
      io.observe(cv); ro.observe(cv); kick();
    }).catch(() => { /* tanpa data daratan, hero tetap tampil */ });

    return () => {
      cancelled = true; cancelAnimationFrame(frame); io.disconnect(); ro.disconnect();
      cv.removeEventListener('pointerdown', down); cv.removeEventListener('pointermove', move);
      cv.removeEventListener('pointerup', up); cv.removeEventListener('pointercancel', up);
    };
  }, [points]);

  return (
    <div className="globe">
      <canvas ref={canvas} aria-hidden="true" />
      <button type="button" className="globe-mode" onClick={() => setMode(mode === 'bin' ? 'dots' : 'bin')}>
        {mode === 'bin' ? '0/1' : '•••'}
      </button>
    </div>
  );
}
