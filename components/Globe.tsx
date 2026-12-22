'use client';

import { useEffect, useRef } from 'react';

/**
 * Bola dunia satelit di canvas 2D: citra NASA Blue Marble (domain publik, public/globe-satelit.jpg)
 * ditempel ke bola per piksel. Kegiatan tampil sebagai titik terakota berdenyut, dihubungkan busur
 * dekoratif. Menghadap Indonesia dan hanya berayun pelan di sekitarnya (tidak berputar penuh) supaya
 * lokasi kegiatan selalu terlihat. Bisa digeser, berhenti saat tidak terlihat, dan diam bila pengguna
 * memilih kurangi gerakan. Tanpa three.js.
 */
type Arc = { a: number[]; b: number[]; t: number };

const RAD = Math.PI / 180;
// Kota cadangan agar busur tetap ada saat kegiatan sedikit.
const KOTA = [[-6.2, 106.8], [-6.9, 107.6], [-7.3, 112.7], [3.6, 98.7], [-5.1, 119.4], [-8.7, 115.2], [0.5, 101.4], [-0.9, 119.9]];

const vec = ([lat, lng]: number[]) => [Math.cos(lat * RAD) * Math.sin(lng * RAD), Math.sin(lat * RAD), Math.cos(lat * RAD) * Math.cos(lng * RAD)];

export function Globe({ points }: { points: [number, number][] }) {
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const cv = canvas.current;
    if (!cv) return;
    const ctx = cv.getContext('2d');
    if (!ctx) return;
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let tex: ImageData | null = null;
    const off = document.createElement('canvas');
    const octx = off.getContext('2d');
    let img: ImageData | null = null;
    let lon = -118, tilt = 0.4; // menghadap Indonesia, agak menunduk agar Indonesia di bawah tulisan hero
    let home = lon, clock = 0; // ayunan ±20° di sekitar home; home pindah kalau bola digeser
    const sway = () => 20 * Math.sin(clock / 7000);
    let frame = 0, visible = true, last = 0;
    let drag: { x: number; y: number; lon: number; tilt: number } | null = null;
    const acts = points.map(vec);
    // Busur butuh minimal dua titik; kota cadangan hanya untuk busur, tidak digambar sebagai kegiatan.
    const spots = acts.length >= 2 ? acts : [...acts, ...KOTA.map(vec)];
    const arcs: Arc[] = [];
    const css = getComputedStyle(cv);
    const hot = css.getPropertyValue('--globe-hot').trim() || '#e58a66';

    const project = (v: number[]) => {
      const c = Math.cos(lon * RAD), s = Math.sin(lon * RAD);
      const x = v[0] * c + v[2] * s, z0 = -v[0] * s + v[2] * c;
      const ct = Math.cos(tilt), st = Math.sin(tilt);
      return [x, v[1] * ct - z0 * st, v[1] * st + z0 * ct];
    };

    // Bola satelit: tiap piksel dipetakan balik ke lat/lng lalu diambil warnanya dari citra.
    // ponytail: resolusi internal dibatasi 640px lalu diskalakan, cukup tajam dan tetap ringan.
    const sphere = (dpr: number, R: number) => {
      if (!tex || !octx) return;
      const S = Math.min(640, Math.round(R * 2 * dpr));
      if (off.width !== S) { off.width = off.height = S; img = octx.createImageData(S, S); }
      if (!img) return;
      const d = img.data, t = tex.data, TW = tex.width, TH = tex.height, half = S / 2;
      const c = Math.cos(lon * RAD), s = Math.sin(lon * RAD), ct = Math.cos(tilt), st = Math.sin(tilt);
      for (let py = 0; py < S; py++) {
        const y2 = -(py + 0.5 - half) / half;
        for (let px = 0; px < S; px++) {
          const x2 = (px + 0.5 - half) / half, r2 = x2 * x2 + y2 * y2, o = (py * S + px) * 4;
          if (r2 > 1) { d[o + 3] = 0; continue; }
          const z2 = Math.sqrt(1 - r2);
          const y = y2 * ct + z2 * st, z0 = -y2 * st + z2 * ct;
          const x = x2 * c - z0 * s, z = x2 * s + z0 * c;
          const u = Math.min(TW - 1, ((Math.atan2(x, z) / Math.PI + 1) / 2 * TW) | 0);
          const v = Math.min(TH - 1, ((0.5 - Math.asin(y) / Math.PI) * TH) | 0);
          const ti = (v * TW + u) * 4;
          const l = 0.3 + 0.9 * Math.max(0, -0.45 * x2 + 0.5 * y2 + 0.74 * z2);
          d[o] = t[ti] * l; d[o + 1] = t[ti + 1] * l; d[o + 2] = t[ti + 2] * l;
          d[o + 3] = Math.min(255, (1 - r2) * half * 128); // tepi halus
        }
      }
      octx.putImageData(img, 0, 0);
    };

    const draw = (now: number) => {
      const dpr = Math.min(devicePixelRatio || 1, 1.5);
      const w = cv.clientWidth, h = cv.clientHeight;
      if (cv.width !== Math.round(w * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      const R = Math.min(w, h) * 0.46, cx = w / 2, cy = h / 2;
      const k = R / 220;
      if (tex && octx) {
        sphere(dpr, R);
        ctx.globalAlpha = 1; ctx.drawImage(off, cx - R, cy - R, R * 2, R * 2);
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
      for (const v of acts) {
        const [x, y, z] = project(v);
        if (z <= 0) continue;
        const sx = cx + x * R, sy = cy - y * R;
        ctx.globalAlpha = 1; ctx.beginPath(); ctx.arc(sx, sy, 2.6 * k, 0, 7); ctx.fill();
        ctx.lineWidth = 1.2 * k; ctx.strokeStyle = '#fff'; ctx.stroke(); ctx.strokeStyle = hot;
        if (pulse) { ctx.globalAlpha = 1 - pulse; ctx.lineWidth = 1.2 * k; ctx.beginPath(); ctx.arc(sx, sy, (3 + 10 * pulse) * k, 0, 7); ctx.stroke(); }
      }
      ctx.globalAlpha = 1;
    };

    const loop = (now: number) => {
      frame = 0;
      if (!visible) return;
      const dt = last ? Math.min(now - last, 50) : 16; last = now;
      if (!drag) { clock += dt; lon = home + sway(); }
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
    const up = () => { if (drag) home = lon - sway(); drag = null; };
    cv.addEventListener('pointerdown', down);
    cv.addEventListener('pointermove', move);
    cv.addEventListener('pointerup', up);
    cv.addEventListener('pointercancel', up);

    let cancelled = false;
    const im = new Image();
    im.onload = () => {
      if (cancelled) return;
      const c = document.createElement('canvas'); c.width = im.width; c.height = im.height;
      const cc = c.getContext('2d'); if (!cc) return;
      cc.drawImage(im, 0, 0); tex = cc.getImageData(0, 0, im.width, im.height);
      io.observe(cv); ro.observe(cv); kick();
    };
    im.src = '/globe-satelit.jpg';

    return () => {
      cancelled = true; cancelAnimationFrame(frame); io.disconnect(); ro.disconnect();
      cv.removeEventListener('pointerdown', down); cv.removeEventListener('pointermove', move);
      cv.removeEventListener('pointerup', up); cv.removeEventListener('pointercancel', up);
    };
  }, [points]);

  return (
    <div className="globe">
      <canvas ref={canvas} aria-hidden="true" />
    </div>
  );
}
