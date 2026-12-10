/* Pixel - a tiny neural-network chatbot, ported from the Scratch project pixel.sb3.
 * Needs pixel.json + pixel.gru next to this file.
 * Chat model: 360-unit GRU. Also: knowledge base, calculator, name memory, gibberish filter.
 * Drawing: built-in pixel-art painter (92 subjects). Image recognition is not in this version. */
(function (root) {
  'use strict';

  /* ---------------------------------------------------------------- drawing
   * Pixel-art painter on a 64x64 canvas (show it scaled up with image-rendering:pixelated).
   * drawArt(ctx, subject, seed): same seed = same picture, new seed = new colours. */
  function drawArt(ctx, subject, seed) {
    let sd = (seed >>> 0) || 7;
    const rand = () => (sd = (Math.imul(sd, 1664525) + 1013904223) >>> 0) / 4294967296;
    const pk = a => a[Math.floor(rand() * a.length)];
    const f = c => { ctx.fillStyle = c; ctx.strokeStyle = c; };
    const R = (c, x, y, w, h) => { f(c); ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
    const C = (c, x, y, r) => { f(c); ctx.beginPath(); ctx.arc(x, y, r, 0, 6.2832); ctx.fill(); };
    const E = (c, x, y, a, b, t) => { f(c); ctx.beginPath(); ctx.ellipse(x, y, a, b, t || 0, 0, 6.2832); ctx.fill(); };
    const P = (c, ...p) => { f(c); ctx.beginPath(); ctx.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) ctx.lineTo(p[i], p[i + 1]); ctx.closePath(); ctx.fill(); };
    const L = (c, w, ...p) => { f(c); ctx.lineWidth = w; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.beginPath(); ctx.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) ctx.lineTo(p[i], p[i + 1]); ctx.stroke(); };
    const A = (c, w, x, y, r, a0, a1) => { f(c); ctx.lineWidth = w; ctx.lineCap = 'round'; ctx.beginPath(); ctx.arc(x, y, r, a0, a1); ctx.stroke(); };
    const bg = c => R(c, 0, 0, 64, 64);
    const ground = (c, y) => R(c, 0, y, 64, 64 - y);
    const grad = (y0, y1, c0, c1) => { const g = ctx.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, c0); g.addColorStop(1, c1); ctx.fillStyle = g; ctx.fillRect(0, y0, 64, y1 - y0); };
    const rot = (a, x, y, fn) => { ctx.save(); ctx.translate(x, y); ctx.rotate(a); fn(); ctx.restore(); };
    const star = (c, x, y, r, ri) => { const p = []; for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, d = i % 2 ? (ri || r * 0.45) : r; p.push(x + Math.cos(a) * d, y + Math.sin(a) * d); } P(c, ...p); };
    const stars = (n, y1) => { for (let i = 0; i < n; i++) R(rand() < 0.2 ? '#ffe9a8' : '#fff', rand() * 62, rand() * y1, 1, 1); };
    const cloud = (x, y, s, c) => { c = c || '#fff'; C(c, x, y, 5 * s); C(c, x + 6 * s, y - 2 * s, 6 * s); C(c, x + 12 * s, y, 5 * s); R(c, x, y, 12 * s, 5 * s); };
    const tree = (x, y, s) => { R('#7a4a22', x - 1.5 * s, y, 3 * s, 8 * s); C('#2f9e44', x, y - 2 * s, 7 * s); C('#37b24d', x - 3 * s, y + 1 * s, 5 * s); C('#37b24d', x + 3 * s, y + 1 * s, 5 * s); };
    const pine = (x, y, s, c) => { c = c || '#1f7a3a'; R('#6b4423', x - s, y + 7 * s, 2 * s, 3 * s); P(c, x, y - 4 * s, x - 6 * s, y + 3 * s, x + 6 * s, y + 3 * s); P(c, x, y - 1 * s, x - 8 * s, y + 8 * s, x + 8 * s, y + 8 * s); };
    const sun = (x, y, r) => { for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; L('#ffd43b', 1.6, x + Math.cos(a) * (r + 2), y + Math.sin(a) * (r + 2), x + Math.cos(a) * (r + 6), y + Math.sin(a) * (r + 6)); } C('#ffd43b', x, y, r); C('#ffe066', x - 1, y - 1, r - 2); };
    const eyes = (dx, y, r) => [-1, 1].forEach(k => { C('#222', 32 + k * dx, y, r); C('#fff', 32 + k * dx - 0.6, y - 0.7, 0.8); });
    const waves = (c, y0, y1) => { for (let y = y0; y < y1; y += 6) for (let x = -4 + ((y / 6) % 2) * 4; x < 66; x += 8) A(c, 1, x, y, 3, 3.3, 6.1); };
    const water = (y, c0, c1) => { grad(y, 64, c0 || '#4dabf7', c1 || '#1864ab'); waves('#a5d8ff', y + 4, 64); };
    const hills = (c, y, r) => { for (let x = -8; x < 72; x += 24) E(c, x + 12, y + 14, 22, 14 + (x % 3)); ground(c, y + 12); };

    function face(o) {
      const cx = 32, cy = o.cy || 35, rx = o.rx || 17, ry = o.ry || 15, c = o.c, inn = o.inner || '#f7b6c2';
      if (o.body) E(o.body, cx, 59, 16, 12);
      if (o.mane) for (let i = 0; i < 14; i++) { const a = i / 14 * 6.2832; E(o.mane, cx + Math.cos(a) * (rx + 3), cy + Math.sin(a) * (ry + 3), 7, 7); }
      const ear = o.ear;
      if (ear === 'tri') [-1, 1].forEach(k => { P(c, cx + k * (rx - 1), cy - 4, cx + k * (rx - 3), cy - ry - 9, cx + k * 5, cy - ry + 1); P(inn, cx + k * (rx - 3), cy - 6, cx + k * (rx - 4), cy - ry - 4, cx + k * 8, cy - ry + 2); });
      if (ear === 'round') [-1, 1].forEach(k => { C(c, cx + k * (rx - 2), cy - ry + 2, 6); C(inn, cx + k * (rx - 2), cy - ry + 2, 3); });
      if (ear === 'long') [-1, 1].forEach(k => { E(c, cx + k * 7, cy - ry - 7, 4.5, 12, k * 0.15); E(inn, cx + k * 7, cy - ry - 6, 2, 8, k * 0.15); });
      if (ear === 'floppy') [-1, 1].forEach(k => E(o.ec || '#8a5a2b', cx + k * (rx + 1), cy - 1, 5, 11, k * 0.25));
      if (ear === 'big') [-1, 1].forEach(k => { E(c, cx + k * (rx + 4), cy - 1, 10, 14, k * 0.2); E(inn, cx + k * (rx + 4), cy, 6, 9, k * 0.2); });
      if (ear === 'horn') [-1, 1].forEach(k => { P('#f5f0d8', cx + k * 9, cy - ry + 2, cx + k * 12, cy - ry - 8, cx + k * 6, cy - ry + 3); E(c, cx + k * rx, cy - ry + 4, 6, 3.5, k * 0.3); });
      E(c, cx, cy, rx, ry);
      if (o.stripes) { [-1, 1].forEach(k => { L(o.stripes, 1.6, cx + k * rx * 0.95, cy - 3, cx + k * (rx - 5), cy - 2); L(o.stripes, 1.6, cx + k * rx * 0.9, cy + 4, cx + k * (rx - 5), cy + 3); L(o.stripes, 1.6, cx + k * 4, cy - ry + 1, cx + k * 3, cy - ry + 5); }); L(o.stripes, 1.6, cx, cy - ry + 1, cx, cy - ry + 6); }
      if (o.patch) E(o.patch, cx - 8, cy - 6, 6, 6);
      if (o.muzzle) E(o.muzzle, cx, cy + ry * 0.5, rx * 0.55, ry * 0.42);
      eyes(rx * 0.42, cy - 3, o.er || 2);
      if (o.snout) { E(o.snout, cx, cy + 5, 8, 6); C('#8a4a5a', cx - 3, cy + 5, 1.3); C('#8a4a5a', cx + 3, cy + 5, 1.3); }
      else {
        P(o.nose || '#333', cx - 2.5, cy + 3, cx + 2.5, cy + 3, cx, cy + 6);
        if (o.tongue) E('#ef6f84', cx, cy + 12, 2.5, 3.5);
        L('#333', 1, cx, cy + 6, cx, cy + 8); A('#333', 1, cx - 2.5, cy + 8, 2.5, 0, 3.14); A('#333', 1, cx + 2.5, cy + 8, 2.5, 0, 3.14);
      }
      if (o.teeth) { R('#fff', cx - 2, cy + 8.5, 2, 3); R('#fff', cx, cy + 8.5, 2, 3); }
      if (o.whisk) [-1, 1].forEach(k => { L('#555', 0.8, cx + k * 8, cy + 5, cx + k * 17, cy + 3); L('#555', 0.8, cx + k * 8, cy + 7, cx + k * 17, cy + 8); });
      if (o.after) o.after();
    }
    const bgDef = () => bg(pk(['#cfe8f7', '#fbeccb', '#dcf1d6', '#f6d6e4', '#e3dcf6']));

    const S = {};
    S.cat = () => { bgDef(); const c = pk(['#f0a040', '#9aa0a8', '#3a3a44', '#f2f2f2']); face({ c, ear: 'tri', muzzle: c === '#f2f2f2' ? '#fff' : '#fbe3c4', whisk: 1, nose: '#e8788a', stripes: c === '#3a3a44' ? null : '#00000030', body: c }); };
    S.dog = () => { bgDef(); face({ c: '#d9a066', ear: 'floppy', ec: '#8a5a2b', muzzle: '#f6e2c8', body: '#d9a066', tongue: 1, patch: '#a8693a' }); };
    S.lion = () => { bgDef(); face({ c: '#e6a845', mane: '#9a5a22', ear: 'round', muzzle: '#f6dcaa', nose: '#6b3b2b', whisk: 1, cy: 34, rx: 14, ry: 13 }); };
    S.tiger = () => { bgDef(); face({ c: '#f0a030', ear: 'round', inner: '#fff4de', stripes: '#2b2b2b', muzzle: '#fff4de', whisk: 1, body: '#f0a030' }); };
    S.pig = () => { bgDef(); face({ c: '#f6a8b8', ear: 'tri', inner: '#e88aa0', snout: '#f08aa2', body: '#f6a8b8' }); };
    S.rabbit = () => { bgDef(); face({ c: '#f4f4f4', ear: 'long', muzzle: '#fff', nose: '#f08aa2', whisk: 1, teeth: 1, body: '#f4f4f4', cy: 38 }); };
    S['teddy bear'] = () => { bgDef(); face({ c: '#a8693a', ear: 'round', inner: '#d9a066', muzzle: '#e3b98b', body: '#a8693a' }); };
    S.cow = () => { bgDef(); face({ c: '#fafafa', ear: 'horn', patch: '#333', snout: '#f2b8c0', body: '#fafafa' }); };
    S.elephant = () => { bgDef(); face({ c: '#9aa6b2', ear: 'big', inner: '#f2a6b4', rx: 14, ry: 14, body: '#9aa6b2', after: () => { L('#9aa6b2', 7, 32, 38, 32, 50, 36, 58); L('#8a96a2', 1, 31, 42, 31, 48); [-1, 1].forEach(k => P('#fff', 32 + k * 7, 44, 32 + k * 9, 53, 32 + k * 5, 47)); } }); };
    S.frog = () => { bgDef(); R('#8bd17c', 0, 48, 64, 16); E('#4caf50', 32, 44, 22, 14); C('#4caf50', 20, 28, 9); C('#4caf50', 44, 28, 9); C('#fff', 20, 28, 6); C('#fff', 44, 28, 6); C('#222', 21, 28, 3); C('#222', 43, 28, 3); A('#1b5e20', 1.5, 32, 42, 12, 0.2, 2.9); E('#f48fb1', 32, 52, 6, 2.5); };
    S.owl = () => { bgDef(); R('#7a4a22', 0, 56, 64, 4); E('#8d6e63', 32, 38, 17, 20); P('#8d6e63', 17, 26, 20, 10, 28, 20); P('#8d6e63', 47, 26, 44, 10, 36, 20); E('#d7ccc8', 32, 46, 11, 12); [-1, 1].forEach(k => { C('#fff3c4', 32 + k * 8, 32, 7.5); C('#222', 32 + k * 8, 32, 3.5); C('#fff', 31 + k * 8, 31, 1); }); P('#ff9800', 29, 36, 35, 36, 32, 42); for (let i = 0; i < 3; i++) A('#a1887f', 1.2, 26 + i * 6, 48, 3, 0.2, 2.9); };
    S.horse = () => { bgDef(); E('#8d5524', 32, 35, 13, 19); E('#a8693a', 32, 50, 10, 8); P('#8d5524', 22, 22, 20, 8, 28, 18); P('#8d5524', 42, 22, 44, 8, 36, 18); L('#3b2412', 4, 32, 14, 32, 30); L('#3b2412', 3, 24, 16, 22, 30); eyes(8, 30, 2); C('#3b2412', 28, 52, 1.5); C('#3b2412', 36, 52, 1.5); A('#3b2412', 1, 32, 56, 4, 0.3, 2.8); };
    S.duck = () => { bg('#bfe3f5'); water(42, '#74c0fc', '#1c7ed6'); E('#ffd43b', 30, 38, 16, 11); C('#ffd43b', 42, 26, 9); P('#ff922b', 50, 25, 58, 28, 50, 30); C('#222', 44, 24, 1.6); E('#f1c40f', 28, 38, 9, 5, -0.3); P('#ffd43b', 16, 34, 8, 28, 15, 40); };
    S.airplane = () => { bg('#74c0fc'); cloud(6, 52, 1, '#e7f5ff'); cloud(40, 12, 1.2, '#e7f5ff'); rot(-0.15, 32, 32, () => { E('#e9eef5', 0, 0, 25, 5.5); P('#e9eef5', 22, -2, 28, 0, 22, 3); P('#d9485f', -24, -2, -29, -12, -18, -2); P('#b8c4d4', -4, 2, 6, 2, -6, 17, -13, 17); P('#b8c4d4', -4, -2, 6, -2, -6, -15, -13, -15); for (let i = -14; i < 16; i += 5) C('#4dabf7', i, -1, 1.3); R('#d9485f', -20, 2, 40, 1.5); }); };
    S.apple = () => { bgDef(); E('#d9342b', 32, 38, 18, 17); E('#d9342b', 26, 37, 12, 16); E('#d9342b', 38, 37, 12, 16); P('#cfe8f7', 29, 21, 32, 25, 35, 21); L('#6b4423', 2.4, 32, 24, 33, 14); E('#51cf66', 40, 17, 7, 3.5, -0.5); E('#ff8787', 24, 32, 3, 5, 0.4); };
    S.banana = () => { bgDef(); A('#f5d142', 11, 32, 12, 27, 0.5, 2.65); A('#e0b82b', 2, 32, 17, 27, 0.55, 2.6); C('#6b4423', 11, 31, 2.5); C('#6b4423', 53, 31, 2.5); };
    S.bee = () => { bgDef(); E('#e3f2fd', 24, 22, 7, 11, -0.5); E('#e3f2fd', 40, 22, 7, 11, 0.5); E('#ffd43b', 32, 38, 15, 11); [26, 33, 40].forEach(x => R('#222', x, 28, 3, 20)); ctx.save(); ctx.globalCompositeOperation = 'destination-over'; ctx.restore(); C('#ffd43b', 20, 36, 7); C('#222', 18, 35, 1.4); L('#222', 1, 18, 30, 15, 24); L('#222', 1, 22, 30, 22, 24); P('#222', 47, 38, 55, 38, 47, 42); A('#222', 1, 20, 38, 3, 0.3, 2.8); };
    S.bicycle = () => { bg('#e7f5ff'); ground('#8bd17c', 52); [16, 48].forEach(x => { A('#222', 2.2, x, 44, 11, 0, 6.3); A('#868e96', 0.6, x, 44, 5, 0, 6.3); }); L('#d9485f', 2, 16, 44, 28, 30, 44, 30, 48, 44); L('#d9485f', 2, 28, 30, 33, 44, 16, 44); L('#d9485f', 2, 33, 44, 44, 30); L('#222', 2, 44, 30, 44, 23, 49, 23); L('#222', 2.5, 24, 28, 31, 28); L('#555', 2, 31, 44, 36, 44); };
    S.bird = () => { bg('#bfe3f5'); L('#7a4a22', 3, 0, 52, 64, 50); E('#4dabf7', 30, 38, 15, 10); C('#4dabf7', 42, 29, 8); P('#ff922b', 49, 28, 57, 31, 49, 33); C('#222', 44, 27, 1.6); E('#1c7ed6', 28, 40, 9, 5, -0.4); P('#1c7ed6', 17, 36, 4, 30, 6, 40); P('#1c7ed6', 17, 40, 4, 40, 8, 46); L('#ff922b', 1.4, 28, 47, 28, 51); L('#ff922b', 1.4, 34, 47, 34, 51); };
    S['birthday cake'] = () => { bgDef(); E('#dee2e6', 32, 54, 28, 5); R('#f783ac', 12, 38, 40, 14); R('#fff3bf', 16, 28, 32, 11); R('#f783ac', 12, 36, 40, 3); for (let x = 14; x < 52; x += 6) E('#fff', x + 1, 38, 3, 2.5); for (let i = 0; i < 4; i++) C(pk(['#ff6b6b', '#4dabf7', '#51cf66', '#ffd43b']), 16 + i * 10 + 2, 46, 1.6); [22, 32, 42].forEach(x => { R(pk(['#4dabf7', '#ff6b6b', '#51cf66']), x, 17, 3, 11); E('#ffa94d', x + 1.5, 14, 2, 3.4); E('#ffe066', x + 1.5, 14.5, 1, 2); }); };
    S.bus = () => { bg('#d0ebff'); ground('#868e96', 50); R('#ffd43b', 5, 18, 54, 30); R('#fab005', 5, 40, 54, 3); for (let x = 9; x < 48; x += 10) R('#a5d8ff', x, 22, 8, 9); R('#a5d8ff', 49, 22, 7, 20); [16, 46].forEach(x => { C('#222', x, 49, 6); C('#adb5bd', x, 49, 2.5); }); R('#e03131', 5, 30, 40, 1.5); };
    S.butterfly = () => { bgDef(); const a = pk(['#f783ac', '#b197fc', '#ffa94d', '#4dabf7']), b = pk(['#ffd43b', '#ff8787', '#69db7c']); E(a, 21, 26, 12, 14, -0.5); E(a, 43, 26, 12, 14, 0.5); E(b, 23, 43, 8, 9, 0.5); E(b, 41, 43, 8, 9, -0.5); C('#fff', 18, 24, 3); C('#fff', 46, 24, 3); E('#222', 32, 34, 2.2, 14); L('#222', 1, 32, 21, 27, 12); L('#222', 1, 32, 21, 37, 12); };
    S.cactus = () => { bg('#ffe8cc'); ground('#f4d58d', 52); sun(52, 12, 5); R('#2f9e44', 26, 14, 12, 40); C('#2f9e44', 32, 14, 6); R('#2f9e44', 12, 28, 6, 14); R('#2f9e44', 12, 36, 20, 6); C('#2f9e44', 15, 28, 3); R('#2f9e44', 46, 22, 6, 14); R('#2f9e44', 36, 30, 14, 6); C('#2f9e44', 49, 22, 3); [20, 30, 40].forEach(y => L('#1b6b2d', 1, 32, y, 32, y + 6)); C('#ff6b9a', 32, 9, 2.5); };
    S.car = () => { bg('#d0ebff'); ground('#868e96', 50); const c = pk(['#e03131', '#1c7ed6', '#2f9e44', '#f08c00']); R(c, 6, 32, 52, 14); P(c, 16, 32, 22, 20, 44, 20, 50, 32); P('#a5d8ff', 20, 31, 24, 23, 32, 23, 32, 31); P('#a5d8ff', 35, 31, 35, 23, 43, 23, 47, 31); [18, 46].forEach(x => { C('#222', x, 47, 6); C('#ced4da', x, 47, 2.5); }); R('#ffe066', 55, 35, 3, 4); };
    S.truck = () => { bg('#d0ebff'); ground('#868e96', 52); R('#1c7ed6', 4, 18, 38, 30); R('#e03131', 42, 28, 18, 20); P('#e03131', 42, 28, 48, 20, 56, 20, 60, 28); R('#a5d8ff', 46, 24, 10, 8); [14, 32, 52].forEach(x => { C('#222', x, 49, 6); C('#ced4da', x, 49, 2.5); }); R('#fff', 10, 26, 26, 3); };
    S.train = () => { bg('#d0ebff'); ground('#868e96', 54); L('#555', 2, 0, 54, 64, 54); R('#c92a2a', 12, 24, 36, 24); R('#222', 10, 14, 10, 12); R('#c92a2a', 42, 16, 14, 32); R('#a5d8ff', 45, 20, 8, 8); R('#fab005', 12, 36, 36, 3); P('#555', 4, 48, 14, 40, 14, 48); [20, 32, 48].forEach(x => { C('#222', x, 49, 5); C('#ced4da', x, 49, 2); }); C('#e9ecef', 12, 10, 4); C('#e9ecef', 6, 6, 3); };
    S.clock = () => { bgDef(); C('#7a4a22', 32, 32, 25); C('#fff', 32, 32, 22); for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; L('#333', i % 3 ? 1 : 2, 32 + Math.sin(a) * 18, 32 - Math.cos(a) * 18, 32 + Math.sin(a) * 21, 32 - Math.cos(a) * 21); } const h = rand() * 12, m = rand() * 60; L('#222', 2.4, 32, 32, 32 + Math.sin(h * Math.PI / 6) * 11, 32 - Math.cos(h * Math.PI / 6) * 11); L('#444', 1.6, 32, 32, 32 + Math.sin(m * Math.PI / 30) * 17, 32 - Math.cos(m * Math.PI / 30) * 17); C('#d9485f', 32, 32, 2); };
    S.cloud = () => { grad(0, 64, '#4dabf7', '#a5d8ff'); cloud(10, 36, 2.6); cloud(32, 16, 1.2, '#f1f3f5'); };
    S.crab = () => { bg('#a5d8ff'); ground('#f4d58d', 46); for (let i = 0; i < 3; i++) { [-1, 1].forEach(k => L('#c92a2a', 2, 32 + k * 12, 42 + i * 2, 32 + k * (20 + i * 2), 46 + i * 4)); } E('#e03131', 32, 38, 18, 11); [-1, 1].forEach(k => { L('#e03131', 2.5, 32 + k * 16, 34, 32 + k * 20, 24); C('#e03131', 32 + k * 21, 21, 6); P('#a5d8ff', 32 + k * 21, 21, 32 + k * 25, 14, 32 + k * 26, 22); L('#e03131', 1.5, 32 + k * 7, 28, 32 + k * 7, 22); C('#fff', 32 + k * 7, 21, 3); C('#222', 32 + k * 7, 21, 1.5); }); A('#7a1212', 1.2, 32, 40, 6, 0.3, 2.8); };
    S.crown = () => { bgDef(); P('#ffd43b', 10, 48, 6, 18, 20, 32, 32, 14, 44, 32, 58, 18, 54, 48); R('#f08c00', 10, 44, 44, 6); [[6, 18], [32, 14], [58, 18]].forEach(p => C('#ffe066', p[0], p[1], 3.2)); [[20, 38, '#e03131'], [32, 38, '#1c7ed6'], [44, 38, '#2f9e44']].forEach(g => C(g[2], g[0], g[1], 3.4)); };
    S.cup = () => { bgDef(); R('#8d6e63', 0, 52, 64, 12); A('#f8f9fa', 5, 46, 34, 8, -1.57, 1.57); R('#f8f9fa', 14, 24, 32, 28); E('#f8f9fa', 30, 52, 16, 4); E('#6b4423', 30, 25, 16, 4); E('#f8f9fa', 30, 24, 16, 1.6); L('#ced4da', 1.5, 22, 44, 38, 44); for (let i = 0; i < 3; i++) L('#fff', 2, 22 + i * 8, 18, 18 + i * 8, 12, 22 + i * 8, 6); };
    S.diamond = () => { bg('#2b2d42'); stars(14, 60); P('#66d9e8', 10, 24, 20, 12, 44, 12, 54, 24, 32, 54); P('#99e9f2', 20, 12, 32, 24, 44, 12); P('#3bc9db', 10, 24, 32, 24, 32, 54); P('#22b8cf', 54, 24, 32, 24, 32, 54); L('#e3fafc', 1, 10, 24, 54, 24); L('#e3fafc', 1, 20, 12, 26, 24, 32, 54); L('#e3fafc', 1, 44, 12, 38, 24, 32, 54); };
    S.fish = () => { bg('#74c0fc'); grad(0, 64, '#74c0fc', '#1864ab'); const c = pk(['#ff922b', '#f06595', '#ffd43b', '#fa5252']); P(c, 44, 32, 58, 20, 58, 44); E(c, 30, 32, 18, 12); P('#00000022', 28, 21, 36, 12, 38, 22); C('#fff', 20, 29, 3.5); C('#222', 19, 29, 1.8); A('#00000055', 1, 18, 32, 8, -0.8, 0.8); for (let i = 0; i < 3; i++) A('#ffffff55', 1.2, 30 + i * 5, 32, 8, -0.9, 0.9); [[10, 14], [52, 52], [14, 50]].forEach(b => A('#e7f5ff', 1, b[0], b[1], 2.5, 0, 6.3)); };
    S.flower = () => { bg(pk(['#d0ebff', '#fff3bf', '#ffe3e3'])); ground('#8bd17c', 52); L('#2f9e44', 3, 32, 54, 32, 30); E('#51cf66', 24, 46, 8, 3.5, -0.5); E('#51cf66', 41, 42, 8, 3.5, 0.5); const c = pk(['#f783ac', '#ff6b6b', '#cc5de8', '#ffffff', '#ff922b']); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; E(c, 32 + Math.cos(a) * 9, 22 + Math.sin(a) * 9, 6, 4, a); } C('#ffd43b', 32, 22, 5); };
    S.guitar = () => { bgDef(); rot(-0.7, 32, 34, () => { R('#5c3a1e', -3, -34, 6, 30); R('#3b2412', -4, -38, 8, 6); E('#c07a3c', 0, 4, 14, 12); E('#c07a3c', 0, 18, 17, 14); C('#2b1a0e', 0, 10, 5); R('#2b1a0e', -8, 22, 16, 3); [-1.5, 0, 1.5].forEach(x => L('#e9ecef', 0.5, x, -34, x, 20)); }); };
    S.hat = () => { bgDef(); E('#222', 32, 46, 26, 6); R('#222', 18, 14, 28, 32); E('#222', 32, 14, 14, 3.5); R('#c92a2a', 18, 36, 28, 6); E('#444', 32, 46, 24, 3); };
    S.helicopter = () => { bg('#a5d8ff'); cloud(4, 52, 0.9, '#e7f5ff'); rot(0.05, 32, 34, () => { E('#e03131', -2, 4, 17, 10); L('#e03131', 4, 10, 4, 26, -4); P('#e03131', 24, -10, 29, -3, 24, 2); E('#a5d8ff', -8, 1, 8, 6); L('#222', 1.8, -2, -6, -2, -12); L('#222', 1.8, -26, -12, 22, -12); L('#222', 1.8, -12, 16, 8, 16); L('#222', 1.4, -8, 12, -8, 16); L('#222', 1.4, 4, 12, 4, 16); }); };
    S.house = () => { bg('#d0ebff'); sun(54, 10, 5); ground('#8bd17c', 48); const w = pk(['#ffe8cc', '#ffd8a8', '#fff3bf', '#ffc9c9']); R('#9c4a2e', 40, 14, 6, 14); R(w, 12, 28, 40, 24); P('#c92a2a', 8, 29, 32, 10, 56, 29); R('#8a5a2b', 28, 38, 9, 14); R('#a5d8ff', 15, 33, 9, 9); R('#a5d8ff', 41, 33, 8, 9); L('#fff', 1, 19.5, 33, 19.5, 42); L('#fff', 1, 15, 37.5, 24, 37.5); C('#ffd43b', 35, 46, 0.9); };
    S['ice cream'] = () => { bgDef(); P('#e6b36b', 20, 32, 44, 32, 32, 60); for (let i = 0; i < 4; i++) { L('#c78e44', 1, 22 + i * 5, 33, 33 + (i - 1.5) * 1.5, 55); L('#c78e44', 1, 42 - i * 5, 33, 31 - (i - 1.5) * 1.5, 55); } C('#f783ac', 32, 28, 12); C('#8d5524', 32, 18, 10); E('#f783ac', 32, 31, 14, 5); C('#e03131', 32, 8, 3.5); L('#2f9e44', 1.2, 32, 5, 36, 1); };
    S.key = () => { bg('#2b2d42'); stars(10, 60); rot(-0.6, 32, 34, () => { A('#ffd43b', 7, -16, 0, 9, 0, 6.3); R('#ffd43b', -8, -3, 36, 6); R('#ffd43b', 14, 3, 5, 9); R('#ffd43b', 22, 3, 5, 6); }); };
    S.lightning = () => { grad(0, 64, '#343a40', '#868e96'); cloud(8, 20, 2, '#adb5bd'); cloud(30, 14, 1.4, '#868e96'); P('#ffe066', 36, 22, 22, 42, 32, 42, 26, 60, 46, 34, 35, 34, 42, 22); L('#ffffff55', 1, 38, 24, 27, 41); };
    S.moon = () => { grad(0, 64, '#1c1e3a', '#3b3f7a'); stars(40, 62); C('#ffe9a8', 32, 32, 20); C('#2a2d56', 40, 28, 18); };
    S.mushroom = () => { bg('#e3fafc'); ground('#8bd17c', 50); R('#f1e4cc', 25, 32, 14, 20); E('#e8d9b8', 32, 52, 10, 3); ctx.save(); ctx.beginPath(); ctx.rect(0, 0, 64, 37); ctx.clip(); E('#e03131', 32, 37, 25, 21); ctx.restore(); E('#f1e4cc', 32, 37, 20, 2); [[22, 27, 4], [36, 22, 4.5], [44, 31, 3.2], [30, 32, 2.6], [15, 33, 2.4]].forEach(d => C('#fff', d[0], d[1], d[2])); };
    S.octopus = () => { bg('#74c0fc'); grad(0, 64, '#74c0fc', '#1864ab'); for (let i = 0; i < 6; i++) { const x = 15 + i * 7; L('#9c36b5', 5, x, 36, x + (i % 2 ? 3 : -3), 46, x + (i % 2 ? -2 : 2), 56); } C('#9c36b5', 32, 28, 17); [-1, 1].forEach(k => { C('#fff', 32 + k * 7, 28, 5); C('#222', 32 + k * 7, 29, 2.4); }); A('#5f1d70', 1.4, 32, 34, 5, 0.3, 2.8); C('#d0bfff', 24, 18, 2.5); [[8, 14], [54, 20], [50, 50]].forEach(b => A('#e7f5ff', 1, b[0], b[1], 2.5, 0, 6.3)); };
    S.pizza = () => { bgDef(); P('#f6c84a', 32, 58, 8, 14, 56, 14); P('#e6a23c', 8, 14, 56, 14, 55, 20, 9, 20); A('#c98a3b', 0, 32, 10, 1, 0, 1); [[24, 28], [38, 26], [31, 38], [28, 46], [36, 47], [32, 20]].forEach(p => { C('#d9342b', p[0], p[1], 4); C('#b92a22', p[0] + 1, p[1] + 1, 1.4); }); C('#2f9e44', 20, 24, 1); C('#2f9e44', 44, 34, 1); C('#2f9e44', 34, 31, 1); };
    S.sailboat = () => { bg('#d0ebff'); sun(52, 12, 5); water(46); P('#7a4a22', 10, 44, 54, 44, 46, 54, 18, 54); R('#555', 31, 10, 2, 34); P('#fff', 33, 12, 33, 40, 52, 40); P('#ff8787', 30, 16, 30, 40, 14, 40); P('#e03131', 33, 10, 33, 15, 41, 12); };
    S.shark = () => { bg('#74c0fc'); grad(0, 64, '#74c0fc', '#0b3d91'); P('#6c7a89', 46, 32, 60, 18, 58, 32, 60, 46); E('#6c7a89', 28, 34, 22, 11); P('#6c7a89', 22, 26, 32, 10, 36, 26); E('#e9ecef', 28, 40, 19, 5); C('#222', 14, 31, 1.8); A('#2b2b2b', 1, 16, 38, 8, 0.5, 2.3); for (let i = 0; i < 4; i++) P('#fff', 10 + i * 3.4, 39.5 - i * 0.3, 12 + i * 3.4, 39.5 - i * 0.3, 11 + i * 3.4, 42); L('#4a5663', 1, 20, 33, 20, 37); L('#4a5663', 1, 23, 33, 23, 37); [[8, 12], [52, 52]].forEach(b => A('#e7f5ff', 1, b[0], b[1], 2.5, 0, 6.3)); };
    S['smiley face'] = () => { bgDef(); C('#ffd43b', 32, 32, 25); C('#fab005', 32, 32, 25.5); C('#ffd43b', 32, 32, 24); E('#222', 24, 26, 2.8, 4.5); E('#222', 40, 26, 2.8, 4.5); A('#222', 2.4, 32, 33, 13, 0.4, 2.74); };
    S.snake = () => { bg('#ffe8cc'); ground('#f4d58d', 50); const pts = [8, 50, 18, 38, 30, 52, 42, 38, 52, 26]; L('#2f9e44', 7, ...pts); L('#69db7c', 2, ...pts); for (let i = 0; i < pts.length; i += 2) C('#1b6b2d', pts[i], pts[i + 1], 1.4); C('#2f9e44', 54, 22, 7); C('#fff', 52, 20, 2); C('#222', 52.5, 20, 1); L('#e03131', 1.2, 60, 22, 64, 22); };
    S.snowman = () => { bg('#a5d8ff'); ground('#f1f3f5', 50); C('#fff', 32, 46, 14); C('#fff', 32, 28, 10.5); C('#fff', 32, 14, 7.5); R('#222', 25, 6, 14, 3); R('#222', 27, 0, 10, 7); P('#ff922b', 32, 14, 42, 16, 32, 17); C('#222', 29.5, 12, 1); C('#222', 34.5, 12, 1); R('#e03131', 24, 20, 16, 3); R('#e03131', 38, 20, 3, 10); [34, 40, 46].forEach(y => C('#222', 32, y, 1.4)); L('#6b4423', 1.6, 22, 30, 12, 24); L('#6b4423', 1.6, 42, 30, 52, 24); for (let i = 0; i < 14; i++) R('#fff', rand() * 62, rand() * 40, 1.2, 1.2); };
    S.spider = () => { bg('#2b2d42'); L('#adb5bd', 0.8, 32, 0, 32, 20); [-1, 1].forEach(k => { for (let i = 0; i < 4; i++) { const y = 28 + i * 3 - 4; L('#222', 1.6, 32 + k * 6, y + 4, 32 + k * 16, y - 8 + (i > 1 ? 14 : 0), 32 + k * (22 - (i === 1 ? 2 : 0)), y + 6 + i * 3); } }); L('#adb5bd', 0.4, 0, 6, 64, 6); E('#222', 32, 34, 9, 10); C('#222', 32, 24, 6); [-1, 1].forEach(k => { C('#e03131', 32 + k * 2.4, 22.5, 1.4); }); P('#e03131', 32, 30, 29, 36, 35, 36); };
    S.star = () => { grad(0, 64, '#1c1e3a', '#3b3f7a'); stars(40, 62); star('#ffd43b', 32, 33, 26, 11); star('#ffe066', 32, 33, 17, 7); };
    S.sun = () => { grad(0, 64, '#74c0fc', '#d0ebff'); sun(32, 32, 14); C('#222', 27, 29, 1.6); C('#222', 37, 29, 1.6); A('#222', 1.4, 32, 33, 6, 0.4, 2.7); C('#ff8787', 24, 35, 2.2); C('#ff8787', 40, 35, 2.2); };
    S.tent = () => { grad(0, 64, '#1c1e3a', '#364fc7'); stars(30, 36); ground('#2f6f3a', 50); P('#ff922b', 6, 54, 32, 14, 58, 54); P('#d9480f', 32, 14, 32, 54, 44, 54); P('#3b2412', 24, 54, 32, 30, 40, 54); L('#fff', 1.5, 32, 14, 32, 8); P('#e03131', 32, 5, 40, 7, 32, 10); E('#ffa94d', 55, 52, 3, 4); E('#ff6b6b', 55, 53, 1.6, 2.4); L('#6b4423', 1.6, 51, 57, 59, 57); };
    S.tree = () => { bg('#d0ebff'); sun(54, 10, 5); cloud(4, 14, 0.9); ground('#8bd17c', 50); R('#7a4a22', 28, 30, 8, 24); C('#2f9e44', 32, 22, 17); C('#37b24d', 22, 28, 11); C('#37b24d', 42, 28, 11); [[26, 18], [38, 22], [30, 30], [42, 31], [22, 28]].forEach(p => C('#e03131', p[0], p[1], 2)); };
    S.umbrella = () => { grad(0, 64, '#868e96', '#ced4da'); for (let i = 0; i < 22; i++) { const x = rand() * 64, y = rand() * 60; L('#a5d8ff', 1, x, y, x - 1.5, y + 4); } const c = pk(['#e03131', '#1c7ed6', '#f08c00']); f(c); ctx.beginPath(); ctx.moveTo(6, 32); ctx.arc(32, 32, 26, Math.PI, 0); for (let i = 0; i < 4; i++) ctx.arc(54 - i * 13, 32, 6.5, 0, Math.PI, false); ctx.closePath(); ctx.fill(); P('#ffffff55', 32, 6, 20, 32, 32, 32); P('#ffffff55', 32, 6, 44, 32, 32, 32); L('#444', 2, 32, 32, 32, 52); A('#444', 2, 28, 52, 4, 0, 3.14); };
    S.whale = () => { bg('#74c0fc'); grad(0, 64, '#74c0fc', '#1864ab'); E('#3b6fb6', 28, 38, 24, 14); P('#3b6fb6', 48, 36, 58, 22, 62, 24, 56, 36, 62, 46, 58, 50); E('#dbe4ee', 26, 46, 19, 5); C('#222', 14, 34, 1.8); A('#1b3e73', 1.2, 18, 41, 9, 0.2, 1.2); L('#a5d8ff', 1.6, 24, 24, 24, 14); L('#a5d8ff', 1.6, 24, 16, 18, 8); L('#a5d8ff', 1.6, 24, 16, 30, 8); };
    S.pineapple = () => { bgDef(); E('#ffc107', 32, 40, 14, 18); ctx.save(); ctx.beginPath(); ctx.ellipse(32, 40, 14, 18, 0, 0, 6.3); ctx.clip(); for (let i = -2; i < 5; i++) { L('#c79100', 1, 20 + i * 5, 24, 38 + i * 5, 58); L('#c79100', 1, 44 - i * 5, 24, 26 - i * 5, 58); } ctx.restore(); E('#2f9e44', 32, 11, 3.5, 11); E('#2f9e44', 24, 14, 3, 9, -0.6); E('#2f9e44', 40, 14, 3, 9, 0.6); };
    S.dragon = () => { bg('#3b2f5e'); stars(20, 30); ground('#2b2d42', 54); P('#e03131', 20, 30, 6, 12, 18, 18, 24, 10, 30, 24); E('#40c057', 32, 40, 17, 11); L('#40c057', 7, 46, 38, 56, 44, 60, 36); P('#40c057', 60, 36, 64, 30, 62, 40); L('#40c057', 8, 22, 34, 14, 24, 12, 18); C('#40c057', 11, 17, 7.5); P('#f1e4a6', 8, 11, 6, 4, 12, 10); P('#f1e4a6', 14, 10, 14, 3, 17, 11); C('#ffd43b', 9, 16, 2.2); C('#222', 9, 16, 1); E('#ffe066', 32, 44, 12, 5); P('#2f9e44', 30, 29, 32, 22, 34, 29); P('#2f9e44', 38, 30, 41, 23, 43, 31); [[14, 24], [8, 22]].forEach(p => C('#ff922b', p[0] - 8, p[1] - 4, 1.6)); P('#ff922b', 4, 18, 0, 14, 2, 22); P('#ffd43b', 3, 18, 0, 17, 3, 20); [26, 38].forEach(x => R('#2f9e44', x, 48, 6, 8)); };
    S['hot air balloon'] = () => { grad(0, 64, '#74c0fc', '#d0ebff'); cloud(2, 54, 1, '#fff'); cloud(44, 40, 0.8, '#fff'); const a = pk(['#e03131', '#1c7ed6', '#9c36b5']); E(a, 32, 22, 20, 20); E('#ffd43b', 32, 22, 12, 20); E('#fff', 32, 22, 5, 20); P(a, 15, 34, 49, 34, 38, 46, 26, 46); L('#6b4423', 1, 26, 46, 28, 52); L('#6b4423', 1, 38, 46, 36, 52); R('#8d5524', 27, 52, 10, 7); };
    S.person = () => { bgDef(); ground('#8bd17c', 54); C('#ffd8a8', 32, 14, 8); P('#6b4423', 23, 12, 26, 4, 38, 4, 41, 12, 36, 8, 28, 8); R(pk(['#1c7ed6', '#e03131', '#f08c00']), 24, 22, 16, 18); L('#ffd8a8', 4, 24, 24, 17, 36); L('#ffd8a8', 4, 40, 24, 47, 36); R('#364fc7', 25, 40, 6, 16); R('#364fc7', 33, 40, 6, 16); R('#222', 24, 56, 8, 3); R('#222', 32, 56, 8, 3); C('#222', 29.5, 13, 1); C('#222', 34.5, 13, 1); A('#222', 1, 32, 15, 3, 0.4, 2.7); };
    S.face = () => { bgDef(); const sk = pk(['#ffd8a8', '#e8b98a', '#c68a5b', '#8d5a3a']), hr = pk(['#3b2412', '#222', '#c77d2e', '#e8c870', '#a52a2a']); C(hr, 32, 28, 22); E(sk, 32, 34, 17, 20); P(hr, 14, 30, 20, 8, 44, 8, 50, 30, 42, 20, 22, 20); E(sk, 15, 36, 2.5, 4); E(sk, 49, 36, 2.5, 4); eyes(8, 34, 2); L('#222', 1.4, 20, 29, 27, 28); L('#222', 1.4, 37, 28, 44, 29); L('#00000033', 1.4, 32, 34, 30, 42, 33, 42); A('#c0392b', 1.8, 32, 44, 6, 0.4, 2.7); C('#ff8787', 20, 43, 3); C('#ff8787', 44, 43, 3); };
    S.portrait = () => { bg(pk(['#364fc7', '#862e9c', '#2b8a3e', '#c92a2a'])); R('#6b4423', 0, 0, 64, 3); R('#6b4423', 0, 61, 64, 3); R('#6b4423', 0, 0, 3, 64); R('#6b4423', 61, 0, 3, 64); const sk = pk(['#ffd8a8', '#e8b98a', '#c68a5b']), hr = pk(['#3b2412', '#222', '#c77d2e']); E(pk(['#f1f3f5', '#ffa94d', '#4dabf7']), 32, 62, 24, 16); C(hr, 32, 24, 14); R(sk, 28, 38, 8, 8); E(sk, 32, 28, 11, 14); P(hr, 20, 24, 24, 12, 42, 12, 44, 24, 38, 18, 26, 18); eyes(5, 28, 1.5); A('#a1402f', 1.5, 32, 34, 4, 0.5, 2.6); L('#00000030', 1, 32, 28, 31, 33, 33, 33); };
    const dig = n => () => { bg('#14151f'); const c = pk(['#ff6b6b', '#51cf66', '#4dabf7', '#ffd43b', '#da77f2']); const on = { 0: 'abcdef', 1: 'bc', 2: 'abdeg', 3: 'abcdg', 4: 'bcfg', 5: 'acdfg', 6: 'acdefg', 7: 'abc', 8: 'abcdefg', 9: 'abcfg' }[n]; const sg = { a: [23, 12, 41, 12], b: [44, 15, 44, 29], c: [44, 35, 44, 49], d: [23, 52, 41, 52], e: [20, 35, 20, 49], f: [20, 15, 20, 29], g: [23, 32, 41, 32] }; Object.keys(sg).forEach(k => L(on.includes(k) ? c : '#272a3d', 5, ...sg[k])); };
    ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'].forEach((w, i) => { S[w] = dig(i); });
    S.sunset = () => { grad(0, 46, '#5f3dc4', '#ff922b'); ctx.save(); ctx.beginPath(); ctx.rect(0, 0, 64, 40); ctx.clip(); C('#ffe066', 32, 40, 14); ctx.restore(); grad(40, 64, '#ffa94d', '#862e9c'); R('#ffe066', 22, 42, 20, 1.4); R('#ffe066', 25, 46, 14, 1.4); R('#ffd43b', 28, 51, 8, 1.4); hills('#3b1f5e', 44); L('#222', 1.2, 10, 14, 13, 12, 16, 14); L('#222', 1.2, 44, 9, 47, 7, 50, 9); };
    S['night sky'] = () => { grad(0, 64, '#0b0d2b', '#2f3a8f'); stars(60, 50); C('#fff3bf', 46, 14, 7); C('#1a1f55', 49, 12, 6); hills('#14172e', 48); star('#ffe066', 16, 16, 3); };
    S.landscape = () => { grad(0, 40, '#74c0fc', '#d0ebff'); sun(50, 12, 5); cloud(6, 14, 1); E('#74b816', 14, 52, 28, 14); E('#94d82d', 52, 54, 26, 12); ground('#80c342', 50); tree(14, 32, 1); tree(52, 36, 0.8); };
    S.mountains = () => { grad(0, 50, '#74c0fc', '#e7f5ff'); sun(52, 12, 4); P('#868e96', 0, 44, 18, 14, 38, 44); P('#6c757d', 22, 44, 44, 8, 66, 44); P('#fff', 18, 14, 13, 23, 18, 20, 23, 24); P('#fff', 44, 8, 36, 21, 42, 18, 46, 22, 51, 18); ground('#2b8a3e', 44); water(52, '#74c0fc', '#1c7ed6'); pine(8, 40, 0.7); pine(58, 42, 0.7); };
    S.beach = () => { grad(0, 34, '#74c0fc', '#e7f5ff'); sun(14, 12, 5); ground('#4dabf7', 28); waves('#a5d8ff', 30, 40); P('#f4d58d', 0, 38, 64, 32, 64, 64, 0, 64); R('#7a4a22', 46, 20, 3, 34); [[-0.9, 0], [-0.3, 0], [0.4, 0], [1, 0]].forEach(l => rot(l[0] + 0.0, 47.5, 20, () => E('#2f9e44', 0, -7, 3, 10))); [[-1.2], [1.3]].forEach(l => rot(l[0], 47.5, 20, () => E('#37b24d', 0, -6, 2.5, 8))); C('#6b4423', 46, 22, 1.5); C('#6b4423', 49, 22, 1.5); L('#e03131', 2, 14, 46, 14, 58); P('#e03131', 6, 48, 14, 40, 22, 48); P('#fff', 14, 40, 22, 48, 14, 48); C('#f06595', 28, 58, 2); };
    S.ocean = () => { grad(0, 28, '#74c0fc', '#d0ebff'); sun(50, 12, 5); water(26, '#339af0', '#0b3d91'); waves('#e7f5ff', 32, 64); P('#fff', 20, 34, 20, 24, 28, 34); P('#e03131', 18, 34, 18, 26, 10, 34); R('#7a4a22', 10, 34, 18, 3); };
    S.forest = () => { grad(0, 50, '#b2f2bb', '#e6fcf5'); ground('#2b8a3e', 46); [[8, 30, 1.1], [30, 28, 1.3], [52, 31, 1.1], [18, 38, 1.3], [42, 40, 1.2], [58, 44, 1], [4, 46, 1], [30, 46, 1.1]].forEach(t => pine(t[0], t[1], t[2], pk(['#1f7a3a', '#2b8a3e', '#237a35']))); C('#fff3bf', 52, 8, 4); };
    S.desert = () => { grad(0, 40, '#ffa94d', '#ffe8cc'); C('#ffe066', 48, 18, 10); E('#e6b866', 14, 54, 36, 16); E('#f4d58d', 52, 58, 30, 14); R('#2f9e44', 22, 30, 5, 20); R('#2f9e44', 16, 34, 4, 8); R('#2f9e44', 16, 38, 10, 3); R('#2f9e44', 28, 36, 4, 6); R('#2f9e44', 25, 40, 7, 3); C('#2f9e44', 24.5, 30, 2.5); };
    S.winter = () => { grad(0, 64, '#adb5bd', '#e9ecef'); ground('#fff', 46); E('#fff', 20, 50, 30, 8); [[12, 28, 1.2], [34, 26, 1.4], [52, 30, 1.1]].forEach(t => { pine(t[0], t[1], t[2], '#1b6b3a'); P('#ffffffcc', t[0], t[1] - 4 * t[2], t[0] - 4 * t[2], t[1], t[0] + 4 * t[2], t[1]); }); for (let i = 0; i < 26; i++) R('#fff', rand() * 62, rand() * 62, 1.4, 1.4); };
    S.city = () => { grad(0, 64, '#0b0d2b', '#5f3dc4'); stars(24, 24); C('#fff3bf', 50, 10, 5); [[2, 26, 12], [12, 16, 10], [22, 30, 10], [32, 12, 12], [44, 24, 10], [54, 18, 10]].forEach(b => { R('#1a1b3a', b[0], b[1], b[2], 64 - b[1]); for (let y = b[1] + 3; y < 60; y += 5) for (let x = b[0] + 2; x < b[0] + b[2] - 2; x += 4) if (rand() < 0.55) R('#ffd43b', x, y, 2, 2); }); R('#222', 0, 58, 64, 6); };
    S.space = () => { bg('#07081a'); stars(70, 64); C('#e03131', 14, 16, 7); C('#ffe066', 14, 16, 3); C('#4dabf7', 48, 44, 10); E('#2f9e44', 44, 42, 5, 3, 0.4); E('#2f9e44', 52, 48, 4, 2.5, -0.3); ctx.save(); ctx.beginPath(); ctx.ellipse(20, 44, 12, 3.5, -0.3, 0, 6.3); ctx.restore(); C('#f4a259', 20, 44, 7); L('#fcd9a8', 1.4, 9, 48, 31, 40); rot(0.7, 46, 14, () => { E('#e9ecef', 0, 0, 3.5, 9); P('#e03131', -3.5, -3, 0, -12, 3.5, -3); P('#e03131', -3.5, 5, -7, 10, -3.5, 9); P('#e03131', 3.5, 5, 7, 10, 3.5, 9); C('#4dabf7', 0, -2, 1.5); }); };
    S.rainbow = () => { grad(0, 64, '#74c0fc', '#e7f5ff'); ['#fa5252', '#ff922b', '#ffd43b', '#51cf66', '#4dabf7', '#7048e8', '#be4bdb'].forEach((c, i) => A(c, 2.6, 32, 50, 28 - i * 2.6, 3.14, 6.28)); ground('#8bd17c', 50); cloud(2, 46, 1.1); cloud(46, 46, 1.1); };
    S.garden = () => { grad(0, 40, '#74c0fc', '#e7f5ff'); sun(54, 10, 4); ground('#8bd17c', 34); for (let x = 0; x < 64; x += 8) { R('#f8f9fa', x + 2, 20, 4, 18); P('#f8f9fa', x + 2, 20, x + 4, 17, x + 6, 20); } R('#e9ecef', 0, 25, 64, 2); for (let i = 0; i < 10; i++) { const x = 4 + i * 6, y = 42 + (i % 3) * 7, c = pk(['#f783ac', '#ff6b6b', '#cc5de8', '#ffd43b', '#fff']); L('#2f9e44', 1.4, x, y + 8, x, y); for (let k = 0; k < 5; k++) { const a = k * 1.2566; C(c, x + Math.cos(a) * 2.6, y + Math.sin(a) * 2.6, 1.7); } C('#ffd43b', x, y, 1.3); } };
    S.underwater = () => { grad(0, 64, '#4dabf7', '#0b3d91'); ground('#f4d58d', 56); [[8, 56, 16], [18, 56, 12], [50, 56, 18], [58, 56, 11]].forEach(w => { L('#2f9e44', 2.4, w[0], w[1], w[0] - 2, w[1] - w[2] / 2, w[0] + 2, w[1] - w[2]); }); P('#ff6b6b', 32, 56, 36, 44, 40, 56); P('#ff8787', 36, 56, 40, 40, 44, 56); const fx = (x, y, c, k) => { E(c, x, y, 6, 3.5); P(c, x + 5 * k, y, x + 9 * k, y - 3, x + 9 * k, y + 3); C('#222', x - 3 * k, y - 1, 0.9); }; fx(20, 24, '#ff922b', -1); fx(46, 32, '#ffd43b', 1); fx(30, 40, '#f06595', -1); [[12, 14], [54, 12], [40, 16], [26, 10]].forEach(b => A('#e7f5ff', 1, b[0], b[1], 2 + (b[0] % 3), 0, 6.3)); P('#ffffff18', 20, 0, 28, 0, 40, 64, 30, 64); };
    S.island = () => { grad(0, 36, '#74c0fc', '#e7f5ff'); sun(12, 12, 5); cloud(40, 12, 0.9); water(34, '#339af0', '#1864ab'); E('#f4d58d', 32, 42, 22, 8); ground('#1864ab', 52); waves('#a5d8ff', 52, 64); E('#f4d58d', 32, 44, 20, 6); R('#7a4a22', 31, 24, 3, 20); [[-1, 0], [-0.4, 0], [0.4, 0], [1, 0]].forEach(l => rot(l[0], 32.5, 24, () => E('#2f9e44', 0, -6, 2.6, 9))); C('#6b4423', 31, 25.5, 1.4); C('#6b4423', 34, 25.5, 1.4); };
    S.volcano = () => { grad(0, 64, '#862e9c', '#ff922b'); stars(8, 20); C('#868e96', 26, 14, 6); C('#868e96', 36, 10, 7); C('#6c757d', 32, 6, 5); P('#5c3a1e', 4, 56, 24, 22, 40, 22, 60, 56); P('#ff4d1c', 24, 22, 40, 22, 36, 26, 32, 24, 28, 27); L('#ff4d1c', 2.2, 30, 26, 27, 38, 29, 52); L('#ff922b', 1.6, 36, 26, 39, 36, 36, 50); [[20, 14], [44, 16], [34, 4]].forEach(p => C('#ffd43b', p[0], p[1], 1.4)); ground('#2b1a0e', 54); };
    S.castle = () => { grad(0, 64, '#74c0fc', '#e7f5ff'); ground('#8bd17c', 52); R('#adb5bd', 18, 26, 28, 28); [[8, 20, 12], [44, 20, 12]].forEach(t => { R('#868e96', t[0], t[1], t[2], 34); for (let x = t[0]; x < t[0] + t[2]; x += 4) R('#868e96', x, t[1] - 3, 2.5, 3); P('#c92a2a', t[0] - 1, t[1] - 3, t[0] + t[2] / 2, t[1] - 14, t[0] + t[2] + 1, t[1] - 3); }); for (let x = 18; x < 46; x += 6) R('#adb5bd', x, 23, 3.5, 3); R('#5c3a1e', 27, 40, 10, 14); C('#5c3a1e', 32, 40, 5); R('#222', 13, 28, 2, 5); R('#222', 49, 28, 2, 5); R('#222', 31, 31, 2, 5); L('#555', 1, 14, 6, 14, 0); P('#e03131', 14, 0, 20, 2, 14, 4); };
    S.farm = () => { grad(0, 44, '#74c0fc', '#e7f5ff'); sun(54, 10, 5); cloud(4, 12, 0.9); E('#74b816', 20, 50, 40, 12); ground('#80c342', 48); R('#c92a2a', 12, 26, 30, 24); P('#a61e1e', 8, 27, 27, 10, 46, 27); R('#fff', 24, 36, 6, 14); L('#fff', 1.2, 24, 36, 30, 50); L('#fff', 1.2, 30, 36, 24, 50); R('#fff', 15, 30, 6, 4); R('#adb5bd', 46, 20, 8, 30); E('#868e96', 50, 20, 4, 3); for (let x = 2; x < 60; x += 6) R('#8d5524', x, 54, 2, 8); R('#8d5524', 0, 57, 64, 1.6); };
    S['car on a road'] = () => { grad(0, 36, '#74c0fc', '#e7f5ff'); sun(50, 10, 4); hills('#51cf66', 26); ground('#2f9e44', 38); P('#6c757d', 0, 64, 64, 64, 40, 38, 24, 38); L('#ffe066', 1.6, 32, 62, 32, 54); L('#ffe066', 1.4, 32, 50, 32, 46); L('#ffe066', 1.2, 32, 43, 32, 41); const c = pk(['#e03131', '#1c7ed6', '#f08c00']); R(c, 22, 44, 20, 8); R(c, 25, 40, 14, 5); R('#a5d8ff', 27, 41, 10, 3); [26, 38].forEach(x => C('#222', x, 52, 2.6)); R('#ffe066', 23, 47, 2, 2); R('#ffe066', 39, 47, 2, 2); };

    const k = String(subject).toLowerCase();
    (S[k] || S.smile || (() => { bgDef(); star('#ffd43b', 32, 33, 24); }))();
  }
  drawArt.names = ['airplane', 'apple', 'banana', 'bee', 'bicycle', 'bird', 'birthday cake', 'bus', 'butterfly', 'cactus', 'car', 'cat', 'clock', 'cloud', 'cow', 'crab', 'crown', 'cup', 'diamond', 'dog', 'duck', 'elephant', 'face', 'fish', 'flower', 'frog', 'guitar', 'hat', 'helicopter', 'horse', 'house', 'ice cream', 'key', 'lightning', 'lion', 'moon', 'mushroom', 'octopus', 'owl', 'pig', 'pizza', 'rabbit', 'sailboat', 'shark', 'smiley face', 'snake', 'snowman', 'spider', 'star', 'sun', 'teddy bear', 'tent', 'tiger', 'train', 'tree', 'truck', 'umbrella', 'whale', 'zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'sunset', 'night sky', 'landscape', 'mountains', 'beach', 'ocean', 'forest', 'desert', 'winter', 'city', 'space', 'rainbow', 'person', 'portrait', 'garden', 'underwater', 'island', 'volcano', 'castle', 'farm', 'car on a road', 'dragon', 'hot air balloon', 'pineapple'];

  /* ------------------------------------------------------------------ core */
  function createPixel(D, gruBuf) {
    // ---- Scratch-like helpers (Scratch compares case-insensitively) ----
    const low = s => String(s).toLowerCase();
    const isnum = s => { s = String(s); return s.trim() !== '' && !isNaN(Number(s)); };
    const eq = (a, b) => (isnum(a) && isnum(b)) ? Number(a) === Number(b) : low(a) === low(b);
    const has = (s, t) => low(s).includes(low(t));
    const rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
    const pick = a => a[rnd(0, a.length - 1)];
    const lkey = x => { x = String(x); return isnum(x) ? 'n' + Number(x) : 's' + low(x); };
    const mk = arr => { const m = new Map(); arr.forEach((x, i) => { const k = lkey(x); if (!m.has(k)) m.set(k, i + 1); }); return m; };
    const inMap = (m, x) => m.has(lkey(x));

    const KEYMAP = mk(D.KEYS), STOP = mk(D.STOP), STOPW = mk(D.STOPW), PRON = mk(D.PRON);
    const BADH = mk(D.BADH), GWORD = mk(D.GWORDH), GKB = mk(D.GKB), VOC = mk(D.VOCAB), ASWM = mk(D.ASW);
    const NW = D.KEYS.length - D.AL.length, K1 = D.K1, NCUR = D.NCUR;
    const DEC = D.DEC.map(Number);
    const settings = { temp: 0.06, topk: 0, maxlen: 220, rep: 0, mem: 10, web: 1 };

    // ---- GRU ----
    const NV = D.VOCAB.length, NH = 360;
    const dv = new DataView(gruBuf);
    const nW = dv.getUint32(0, true), nCB = dv.getUint32(4, true);
    const codes = new Uint8Array(gruBuf, 8, nW);
    const cb = new Float32Array(gruBuf.slice(8 + nW, 8 + nW + nCB * 4));
    const WT = new Float64Array(nW);
    { let pos = 0; D.chunks.forEach((len, ci) => { for (let i = 0; i < len; i++) WT[pos + i] = cb[ci * 93 + codes[pos + i]]; pos += len; }); }
    const oW = 0, oU = NV * 3 * NH, ob = oU + NH * 3 * NH, obhn = ob + 3 * NH, oWy = obhn + NH, oby = oWy + NH * NV;
    let H = new Float64Array(NH);
    const gu = new Float64Array(3 * NH);
    const gruReset = () => { H = new Float64Array(NH); };
    function gruStep(x) {
      const N3 = 3 * NH;
      gu.fill(0);
      for (let i = 0; i < NH; i++) {
        const hi = H[i]; if (hi === 0) continue;
        const row = oU + i * N3;
        for (let j = 0; j < N3; j++) gu[j] += hi * WT[row + j];
      }
      const wx = oW + x * N3;
      const r = new Float64Array(NH), hn = new Float64Array(NH);
      for (let j = 0; j < NH; j++) r[j] = 1 / (1 + Math.exp(-(WT[wx + j] + WT[ob + j] + gu[j])));
      for (let j = 0; j < NH; j++) {
        const z = 1 / (1 + Math.exp(-(WT[wx + NH + j] + WT[ob + NH + j] + gu[NH + j])));
        const n = Math.tanh(WT[wx + 2 * NH + j] + WT[ob + 2 * NH + j] + r[j] * (WT[obhn + j] + gu[2 * NH + j]));
        hn[j] = (1 - z) * n + z * H[j];
      }
      H = hn;
    }
    let lastBest = 0, genLow = 0;
    function gruSample() {
      const L = new Float64Array(NV);
      let m = -1e6;
      for (let j = 0; j < NV; j++) {
        let s = WT[oby + j];
        for (let i = 0; i < NH; i++) s += H[i] * WT[oWy + i * NV + j];
        L[j] = s; if (s > m) m = s;
      }
      if (settings.rep > 0) L[lastBest] -= settings.rep;
      let rank = null;
      if (settings.topk > 0) {
        rank = new Array(NV);
        for (let j = 0; j < NV; j++) { let c = 0; for (let k = 0; k < NV; k++) if (L[k] > L[j]) c++; rank[j] = c; }
      }
      let t = 0;
      for (let j = 0; j < NV; j++) {
        L[j] = Math.exp((L[j] - m) / settings.temp);
        if (rank && rank[j] > settings.topk - 1) L[j] = 0;
        t += L[j];
      }
      if (t > 1.1112) genLow++;
      if (t > 1.4286) genLow++;
      let r = Math.random() * t, best = NV - 1;
      for (let j = 0; j < NV; j++) { r -= L[j]; if (!(r > 0)) { best = j; break; } }
      lastBest = best;
      return best;
    }
    const vi = c => (VOC.get(lkey(c)) || 0) - 1; // index in VOCAB or -1

    // ---- knowledge-base string decoding ----
    const ord = ch => DEC[ch.charCodeAt(0) - 32];
    function decstr(s) {
      let out = '', j = 0;
      while (j < s.length) {
        const v = ord(s[j]); let r;
        if (v < K1) { r = v; j++; }
        else { r = K1 + (v - K1) * 93 + ord(s[j + 1]); j += 2; }
        out += D.TOK[r];
      }
      return out;
    }
    const decode = e => decstr(D.ANS[e - 1] || '');

    // ---- word hash + gibberish check ----
    function wordHash(w) {
      let h = 0; w = low(w);
      for (const c of w) h = (h * 31 + (c.charCodeAt(0) - 31)) % 1000003;
      return h;
    }
    function cleanMsg(m) {
      let e = ' ';
      for (const g of m) {
        if (/[a-z0-9]/i.test(g)) e += g; else if (e[e.length - 1] !== ' ') e += ' ';
      }
      if (e[e.length - 1] !== ' ') e += ' ';
      return e;
    }
    function isBlocked(m) {
      const e = cleanMsg(m);
      return e.trim().split(' ').some(w => w && inMap(BADH, wordHash(w)));
    }
    function gibCheck(e_m, k_q) {
      let bad = 0, n = 0, unk = 0, let_ = 0, vow = 0, sym = 0, dn = 0, tw = 0, tl = 0;
      const words = e_m.trim().split(' ').filter(Boolean);
      for (let w of words) {
        w = low(w);
        const len = w.length;
        let prev = '', run = 1, cr = 0, hv = 0, dig = 0, lt = 0, alt = 0, pt = '', lau = 0, ty = '';
        for (const c of w) {
          if ('0123456789'.includes(c)) { dig++; cr = 0; run = 1; ty = 'd'; }
          else {
            lt++;
            run = (c === prev) ? run + 1 : 1;
            if (run > 3) bad = 1;
            if ('aeiouy'.includes(c)) { hv = 1; cr = 0; vow++; } else { cr++; if (cr > 5) bad = 1; }
            if (!'haelo'.includes(c)) lau = 1;
            ty = 'l';
          }
          if (pt !== '' && pt !== ty) alt++;
          pt = ty; prev = c;
        }
        let_ += lt; tw++; tl += len;
        if (lt === 0 && dig > 0) dn++;
        if (lt > 3 && hv === 0) bad = 1;
        if (alt > 2 && len > 4) bad = 1;
        for (let k = 0; k + 4 <= len; k++) if (inMap(GKB, w.substr(k, 4))) bad = 1;
        if (len > 2 && lt > 0 && lau === 1) { n++; if (!inMap(GWORD, wordHash(w))) unk++; }
      }
      if (e_m.length < 2) { bad = 1; sym = 1; }
      if (dn > 0 && dn === tw && !/[+\-*/^=]/.test(k_q)) { bad = 1; sym = 2; }
      if (tw === 1 && tl === 1 && dn === 0) bad = 1;
      if (let_ > 7 && vow * 100 < let_ * 10) bad = 1;
      if (n > 0 && unk === n) bad = 1;
      if (n > 2 && !(unk * 100 < n * 60)) bad = 1;
      return { bad, sym };
    }

    // ---- calculator ----
    function calc(q) {
      const KNUM = [], KOP = []; let want = 1, w = '', pre = 0;
      for (let p = 0; p <= q.length; p++) {
        const t = q[p] || ''; let n = 0;
        if (t && '0123456789.'.includes(t)) n = 1;
        if (t && /[a-z]/i.test(t)) n = 2;
        if (w !== '' && n !== pre) {
          if (pre === 1) { if (want === 0) return { ok: 0 }; KNUM.push(w); want = 0; }
          else {
            let a = '';
            const lw = low(w);
            if (lw === 'plus') a = '+'; if (lw === 'minus') a = '-';
            if (lw === 'times' || lw === 'x' || lw === 'multiplied') a = '*';
            if (lw === 'divided' || lw === 'over') a = '/';
            if (a) { if (want === 1) return { ok: 0 }; KOP.push(a); want = 1; }
          }
          w = '';
        }
        if (n > 0) { w += t; pre = n; }
        else if (t === '+' || t === '-' || t === '*' || t === '/') { if (want === 1) return { ok: 0 }; KOP.push(t); want = 1; }
      }
      if (KOP.length < 1 || want === 1 || KNUM.length !== KOP.length + 1) return { ok: 0 };
      const N = KNUM.map(x => parseFloat(x) || 0);
      let p = 0;
      while (p < KOP.length) {
        if (KOP[p] === '*' || KOP[p] === '/') {
          if (KOP[p] === '*') N[p] = N[p] * N[p + 1];
          else { if (N[p + 1] === 0) return { ok: 2 }; N[p] = N[p] / N[p + 1]; }
          N.splice(p + 1, 1); KOP.splice(p, 1);
        } else p++;
      }
      let r = N[0];
      for (let i = 0; i < KOP.length; i++) r = KOP[i] === '+' ? r + N[i + 1] : r - N[i + 1];
      if (Math.round(r) !== r) r = Math.round(r * 10000) / 10000;
      return { ok: 1, r };
    }

    // ---- knowledge base ----
    let K = {}; let prevq = '', ent = 0;
    function kbStem(w) {
      const n = w.length;
      if (n > 4 && low(w.slice(-3)) === 'ies') return w.slice(0, n - 3) + 'y';
      if (n > 3 && low(w[n - 1]) === 's') {
        const t = low(w[n - 2]);
        if (!(t === 's' || t === 'u' || t === 'i')) return w.slice(0, n - 1);
      }
      return w;
    }
    function kbWords(q) {
      const KQW = []; let w = '';
      for (let p = 0; p <= q.length; p++) {
        const t = q[p] || '';
        if (t && /[a-z0-9]/i.test(t)) w += t; else if (w) { KQW.push(w); w = ''; }
      }
      const KQC = [];
      for (const x of KQW) if (!inMap(STOP, x)) { const s = kbStem(x); if (!KQC.some(y => low(y) === low(s))) KQC.push(s); }
      K.KQW = KQW; K.KQC = KQC; K.qc = Math.max(KQC.length, 1);
    }
    const kfind = s => KEYMAP.get(lkey(s)) || 0;
    function kbFind(pre, last) {
      let idx = kfind(pre + last);
      if (idx > 0 || last.length < 4) return idx;
      const n = last.length;
      if (low(last[n - 1]) === 's') {
        idx = kfind(pre + last.slice(0, n - 1)); if (idx > 0) return idx;
        if (low(last[n - 2]) === 'e') {
          idx = kfind(pre + last.slice(0, n - 2)); if (idx > 0) return idx;
          if (low(last[n - 3]) === 'i') idx = kfind(pre + last.slice(0, n - 3) + 'y');
        }
      }
      return idx;
    }
    function kbTitles() {
      const { KQW } = K; K.KCE = []; K.KCN = []; K.KCP = [];
      let n = Math.min(5, KQW.length);
      for (let rep = 0; rep < 5; rep++) {
        if (n > 0) {
          for (let p = 1; p <= KQW.length - n + 1; p++) {
            if (!inMap(STOP, KQW[p - 1]) && !inMap(STOP, KQW[p + n - 2])) {
              let pre = '', cn = 0;
              for (let i = 0; i < n - 1; i++) { pre += KQW[p - 1 + i] + ' '; if (!inMap(STOP, KQW[p - 1 + i])) cn++; }
              cn++;
              const idx = kbFind(pre, KQW[p + n - 2]);
              if (idx > 0) {
                const e = idx > NW ? Number(D.AL[idx - NW - 1]) : idx;
                if (!K.KCE.includes(e)) { K.KCE.push(e); K.KCN.push(cn); K.KCP.push(p + n - 1); }
              }
            }
          }
        }
        n--;
      }
    }
    function kbScore() {
      K.best = 0; K.bsc = -1; K.bcov = 0;
      for (let p = 0; p < K.KCE.length; p++) {
        const e = K.KCE[p];
        let out = decode(e);
        if (!(e > D.EXTRA.length)) out = out + ' ' + decstr(D.EXTRA[e - 1]);
        out = D.KEYS[e - 1] + ' ' + out;
        let m = 0; for (const c of K.KQC) if (has(out, c)) m++;
        const cov = m / K.qc;
        const sc = cov + (0.2 * K.KCN[p]) / K.qc + 0.1 * (1 - e / NW) + (0.15 * K.KCP[p]) / K.KQW.length;
        if (sc > K.bsc) { K.bsc = sc; K.bcov = cov; K.best = e; }
      }
    }
    function kbBegin(q) {
      kbWords(q); kbTitles(); kbScore();
      K.qbest = 0; K.qbj = 0; K.qpos = 1;
    }
    function kbQA(curn) {
      for (; K.qpos <= D.QK.length; K.qpos++) {
        const s = D.QK[K.qpos - 1]; let m = 0, mc = 0;
        for (let i = 1; i <= K.KQC.length; i++) {
          if (has(s, ' ' + K.KQC[i - 1] + ' ')) { m++; if (!(i > curn)) mc++; }
        }
        if (m > 0) {
          const qn = Number(D.QN[K.qpos - 1]);
          let t = qn; if (K.qc > t) t = K.qc;
          t = m / t + (0.01 * m) / qn;
          if (curn < 99) t += 0.02 * mc;
          if (t > K.qbest) { K.qbest = t; K.qbj = K.qpos; }
        }
      }
    }
    // answer-type tables (age, size, ...)
    const ASG = D.ASG.map(Number), ASXW = D.ASXW, ASXG = D.ASXG.map(Number), NUMG = new Set(D.NUMG.map(Number));
    function kbExtract(e) {
      const lead = decode(e); let full = lead;
      if (!(e > D.EXTRA.length)) { const x = decstr(D.EXTRA[e - 1]); if (x !== '') full = lead + ' ' + x; }
      const key = ' ' + D.KEYS[e - 1] + ' ';
      const KAS = [];
      for (const c of K.KQC) if (!has(key, ' ' + c + ' ')) KAS.push(c);
      const nqc = KAS.length;
      for (const c of K.KQW) {
        const l = low(c);
        if (['where', 'when', 'who', 'many', 'why'].includes(l) && !KAS.some(y => low(y) === l)) KAS.push(c);
      }
      let numq = 0;
      for (const a of KAS) { const g = ASWM.get(lkey(a)); if (g > 0 && NUMG.has(ASG[g - 1])) numq = 1; }
      const KSEN = [], KSC = [];
      let sen = '', dig = 0, nrm = ' ';
      const sentence = () => {
        nrm += ' '; let sc = 0;
        for (const a of KAS) {
          if (has(nrm, ' ' + a)) sc += 2;
          else {
            const g = ASWM.get(lkey(a));
            if (g > 0) {
              const grp = ASG[g - 1]; let h2 = 0;
              for (let j = 0; j < ASXW.length; j++) if (!h2 && ASXG[j] === grp && has(nrm, ' ' + ASXW[j])) h2 = 1;
              if (h2) sc += 1;
            }
          }
        }
        if (sc > 0 && numq === 1 && dig === 1) sc += 1;
        KSEN.push(sen); KSC.push(sc);
      };
      for (let p = 1; p <= full.length; p++) {
        const ch = full[p - 1]; sen += ch;
        if (/[a-z0-9]/i.test(ch)) { nrm += ch; if (/[0-9]/.test(ch)) dig = 1; } else nrm += ' ';
        let hit = 0;
        if ('.!?'.includes(ch) && full[p] === ' ') {
          const nx = full[p + 1] || '';
          if (nx && (/[A-Z0-9"(]/.test(nx))) hit = 1;
        }
        if (hit || p === full.length) {
          sentence(); sen = ''; dig = 0; nrm = ' ';
          if (hit) p++;
        }
      }
      let bs = 0, bi = 1;
      for (let p = 0; p < KSC.length; p++) if (KSC[p] > bs) { bs = KSC[p]; bi = p + 1; }
      if (bs === 0) {
        for (let p = 0; p < nqc; p++) if (ASWM.has(lkey(KAS[p]))) return "Hmm, I don't know that about " + D.KEYS[e - 1] + ' yet.';
      }
      if (bs === 0 || bi === 1) return lead;
      let ans = KSEN[bi - 1];
      if (ans.length < 80 && bi < KSEN.length) ans += ' ' + KSEN[bi];
      return ans;
    }
    function kbChoose() {
      if (!(K.qbest < 0.6) && (K.best === 0 || K.qbest > K.bcov + 0.0101 || (!(K.qbest < K.bcov) && (K.KQC.length > 1 || !(K.qbj > NCUR))))) {
        return { found: 1, ans: decode(NW + K.qbj), gotent: 0 };
      }
      if (K.best > 0 && !(K.bcov < 0.34)) return { found: 1, ans: kbExtract(K.best), gotent: K.best };
      return { found: 0, ans: pick(D.UNK), gotent: 0 };
    }
    function kbAsk(q) {
      const c = calc(q);
      if (c.ok === 1) return 'That is ' + c.r + '.';
      if (c.ok === 2) return "You can't divide by zero!";
      const q1 = q;
      kbBegin(q);
      const qc0 = K.KQC.length;
      const pron = K.KQW.some(w => inMap(PRON, w));
      if (pron && !(qc0 > 2) && ent > 0) return kbExtract(ent);
      let pass = 1, curn = 99, ans1 = '';
      for (;;) {
        kbQA(curn);
        const r = kbChoose();
        if (pass === 1 && prevq !== '' && pron && (r.found === 0 || !(qc0 > 2))) {
          ans1 = r.ans; pass = 2; curn = qc0; kbBegin(q1 + ' ' + prevq); continue;
        }
        if (pass === 2) return r.found === 0 ? ans1 : r.ans;
        if (r.found === 1) { prevq = q1; ent = r.gotent; }
        return r.ans;
      }
    }

    // ---- name / notes memory and small utilities ----
    let memName = '', MEMF = [];
    function strAfter(s, key) {
      let out = '', pos = 0;
      const i = low(s).indexOf(low(key));
      if (i >= 0) {
        pos = i + 1;
        out = s.slice(i + key.length);
        for (let r = 0; r < 3; r++) if (out.length > 0 && '.!? '.includes(out[out.length - 1])) out = out.slice(0, -1);
      }
      return { out, pos };
    }
    function memCheck(k_q) {
      const d = new Date();
      const c = calc(k_q);
      if (c.ok === 1) return 'That is ' + c.r + '.';
      if (c.ok === 2) return "You can't divide by zero!";
      if (has(k_q, 'what time') || has(k_q, 'the time')) return "It's " + d.getHours() + ':' + String(d.getMinutes()).padStart(2, '0') + ' right now.';
      if (has(k_q, 'what day') || has(k_q, "today's date") || has(k_q, 'what is the date') || has(k_q, "what's the date") || has(k_q, 'date today'))
        return 'Today is ' + D.DAYS[d.getDay()] + ', ' + D.MONTHS[d.getMonth()] + ' ' + d.getDate() + ', ' + d.getFullYear() + '.';
      if (has(k_q, 'flip a coin') || has(k_q, 'toss a coin')) return 'I flipped a coin... it landed on ' + pick(D.COIN) + '!';
      if (has(k_q, 'roll a di') || has(k_q, 'roll the di')) return 'You rolled a ' + rnd(1, 6) + '!';
      if (has(k_q, 'random number')) return "Here's a random number: " + rnd(1, 100) + '.';
      if (has(k_q, 'clear chat') || has(k_q, 'new chat') || has(k_q, 'clear the chat')) return { clear: true };
      const mem = settings.mem;
      if (mem > 0) {
        if (has(k_q, 'forget everything') || has(k_q, 'clear your memory') || has(k_q, 'forget about me') || has(k_q, 'forget me')) {
          MEMF = []; memName = ''; FAV = {}; return "Done - I've forgotten everything you told me.";
        }
        if (has(k_q, "what's my name") || has(k_q, 'what is my name') || has(k_q, 'whats my name') || has(k_q, 'who am i') || has(k_q, 'do you know my name'))
          return memName === '' ? 'You haven\'t told me your name yet. Try saying "my name is ...".' : 'Your name is ' + memName + '!';
        if (has(k_q, 'my name is ') || has(k_q, 'call me ')) {
          const r = has(k_q, 'my name is ') ? strAfter(k_q, 'my name is ') : strAfter(k_q, 'call me ');
          if (r.out.length > 0) { memName = r.out; return 'Nice to meet you, ' + memName + "! I'll remember your name."; }
        }
        if (has(k_q, 'what do you remember') || has(k_q, 'what do you know about me')) {
          if (MEMF.length === 0 && memName === '' && Object.keys(FAV).length === 0) return 'I don\'t remember anything about you yet. Tell me something like "remember that my dog is called Rex".';
          let out = "Here's what I remember:";
          if (memName !== '') out += ' your name is ' + memName + '.';
          MEMF.forEach((m, i) => { out += ' (' + (i + 1) + ') ' + m + '.'; });
          Object.keys(FAV).forEach(k => { out += ' your favorite ' + k + ' is ' + FAV[k] + '.'; });
          return out;
        }
        if (has(k_q, 'remember')) {
          let r = strAfter(k_q, 'remember that ');
          if (r.pos === 0) {
            r = strAfter(k_q, 'remember ');
            if (r.pos > 1 && !(has(k_q, 'please remember') || has(k_q, 'pls remember'))) r.out = '';
          }
          if (r.out.length > 0 && !(has(k_q, 'do you remember') || has(k_q, 'can you remember'))) {
            MEMF.push(r.out); while (MEMF.length > mem) MEMF.shift();
            return "Got it! I'll remember: " + r.out + '.';
          }
        }
        if (MEMF.length > 0 && (has(k_q, 'my ') || has(k_q, 'do i ') || has(k_q, 'did i '))) {
          kbWords(k_q);
          const ok = w => w.length > 2 && !inMap(STOPW, w);
          const mw = K.KQW.filter(ok).length; let best = 0, bi = 0;
          MEMF.forEach((m, j) => { let sc = 0; for (const w of K.KQW) if (ok(w) && has(m, w)) sc++; if (sc > best) { best = sc; bi = j; } });
          if (best > 1 || (best > 0 && mw < 3)) return 'You told me: ' + MEMF[bi] + '.';
        }
      } else if (has(k_q, 'remember') || has(k_q, 'my name is') || has(k_q, 'my name'))
        return 'My memory is switched off right now.';
      return null;
    }

    // ---- extra skills: bigger math, unit conversion, text tools, dates, choices, favourites ----
    const numFmt = r => { if (!isFinite(r)) return null; if (Math.round(r) !== r) r = Math.round(r * 10000) / 10000; return String(r); };
    const MON = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
    const monIdx = s => { s = low(s); if (s.length < 3) return -1; return MON.findIndex(m => m.startsWith(s) && (s.length >= 3)); };
    const HOLI = { christmas: [11, 25], 'new year': [0, 1], halloween: [9, 31], valentine: [1, 14] };

    function evalExpr(s) {
      const t = s.match(/\d+(?:\.\d+)?|\.\d+|sqrt|[-+*\/^()!]/g);
      if (!t || t.join('').length !== s.replace(/\s+/g, '').length) throw new Error('syntax');
      let i = 0;
      const fail = () => { throw new Error('syntax'); };
      function add() { let v = mul(); while (t[i] === '+' || t[i] === '-') { const o = t[i++]; const r = mul(); v = o === '+' ? v + r : v - r; } return v; }
      function mul() {
        let v = unary();
        while (t[i] === '*' || t[i] === '/') {
          const o = t[i++]; const r = unary();
          if (o === '/') { if (r === 0) throw new Error('div0'); v /= r; } else v *= r;
        }
        return v;
      }
      function unary() { if (t[i] === '-') { i++; return -unary(); } return pow(); }
      function pow() { const b = post(); if (t[i] === '^') { i++; const e = unary(); return Math.pow(b, e); } return b; }
      function post() {
        let v = prim();
        while (t[i] === '!') {
          i++;
          if (v < 0 || Math.round(v) !== v || v > 170) throw new Error('fact');
          let f = 1; for (let k = 2; k <= v; k++) f *= k; v = f;
        }
        return v;
      }
      function prim() {
        const x = t[i++];
        if (x === undefined) fail();
        if (x === '(') { const v = add(); if (t[i++] !== ')') fail(); return v; }
        if (x === 'sqrt') { const v = prim(); if (v < 0) throw new Error('neg'); return Math.sqrt(v); }
        if (/^[\d.]/.test(x)) return parseFloat(x);
        return fail();
      }
      const v = add();
      if (i !== t.length) fail();
      return v;
    }
    function bigMath(q) {
      let m = low(q).replace(/(\d),(?=\d{3}\b)/g, '$1');
      const pc = m.match(/(-?\d+(?:\.\d+)?)\s*(?:%|percent)\s*of\s*(-?\d+(?:\.\d+)?)/);
      if (pc) { const r = numFmt(Number(pc[1]) * Number(pc[2]) / 100); return r === null ? null : pc[1] + '% of ' + pc[2] + ' is ' + r + '.'; }
      m = m.replace(/^(?:please\s+)?(?:what is|what's|whats|calculate|compute|solve|evaluate|how much is)\s+/, '')
        .replace(/\bsquare root of\s*/g, 'sqrt ').replace(/\bfactorial of\s*(\d+)/g, '$1!')
        .replace(/\bsquared\b/g, '^2').replace(/\bcubed\b/g, '^3')
        .replace(/\bto the power of\b/g, '^').replace(/\bplus\b/g, '+').replace(/\bminus\b/g, '-')
        .replace(/\b(?:times|multiplied by)\b/g, '*').replace(/\b(?:divided by|over)\b/g, '/')
        .replace(/(\d)\s*x\s*(\d)/g, '$1*$2').replace(/[?.=\s]+$/, '');
      if (!/\d/.test(m) || !/[-+*\/^()!]|sqrt/.test(m) || /[a-rt-z]/.test(m.replace(/sqrt/g, ''))) return null;
      try {
        const v = evalExpr(m);
        if (Number.isNaN(v)) return "That doesn't have a real answer.";
        const r = numFmt(v);
        return r === null ? "That's too big for me!" : 'That is ' + r + '.';
      } catch (e) {
        if (e.message === 'div0') return "You can't divide by zero!";
        if (e.message === 'neg') return "I can't take the square root of a negative number.";
        if (e.message === 'fact') return 'I can only do factorials of whole numbers from 0 to 170.';
        return null;
      }
    }

    const UNITS = {};
    const addU = (type, base, names, factor) => names.forEach(n => { UNITS[n] = { type, factor, label: names[0], one: names[1] || names[0], base }; });
    addU('len', 'm', ['meters', 'meter', 'metres', 'metre', 'm'], 1);
    addU('len', 'm', ['kilometers', 'kilometer', 'kilometres', 'kilometre', 'km'], 1000);
    addU('len', 'm', ['centimeters', 'centimeter', 'centimetres', 'centimetre', 'cm'], 0.01);
    addU('len', 'm', ['millimeters', 'millimeter', 'mm'], 0.001);
    addU('len', 'm', ['miles', 'mile', 'mi'], 1609.344);
    addU('len', 'm', ['feet', 'foot', 'ft'], 0.3048);
    addU('len', 'm', ['inches', 'inch', 'in'], 0.0254);
    addU('len', 'm', ['yards', 'yard', 'yd'], 0.9144);
    addU('mass', 'kg', ['kilograms', 'kilogram', 'kilos', 'kilo', 'kg'], 1);
    addU('mass', 'kg', ['grams', 'gram', 'g'], 0.001);
    addU('mass', 'kg', ['pounds', 'pound', 'lbs', 'lb'], 0.45359237);
    addU('mass', 'kg', ['ounces', 'ounce', 'oz'], 0.028349523125);
    addU('vol', 'l', ['liters', 'liter', 'litres', 'litre', 'l'], 1);
    addU('vol', 'l', ['milliliters', 'milliliter', 'ml'], 0.001);
    addU('vol', 'l', ['gallons', 'gallon', 'gal'], 3.785411784);
    ['celsius', 'c'].forEach(n => { UNITS[n] = { type: 'temp', label: 'C', k: 'c' }; });
    ['fahrenheit', 'f'].forEach(n => { UNITS[n] = { type: 'temp', label: 'F', k: 'f' }; });
    ['kelvin', 'k'].forEach(n => { UNITS[n] = { type: 'temp', label: 'K', k: 'k' }; });
    function convert(v, a, b) {
      if (a.type === 'temp') {
        const c = a.k === 'c' ? v : a.k === 'f' ? (v - 32) * 5 / 9 : v - 273.15;
        return b.k === 'c' ? c : b.k === 'f' ? c * 9 / 5 + 32 : c + 273.15;
      }
      return v * a.factor / b.factor;
    }
    function unitConv(q) {
      const NUM = '(-?\\d+(?:\\.\\d+)?|an?|one)';
      let m = low(q).replace(/[?!]+$/, '').match(new RegExp('(?:convert\\s+)?' + NUM + '\\s*(?:degrees?\\s*)?([a-z]+)\\s+(?:to|in|into|as)\\s+(?:degrees?\\s*)?([a-z]+)\\s*$'));
      let n, from, to;
      if (m) { n = m[1]; from = m[2]; to = m[3]; }
      else {
        m = low(q).replace(/[?!]+$/, '').match(new RegExp('how many\\s+(?:degrees?\\s*)?([a-z]+)\\s+(?:are |is |in |is in |are in )+(?:an? |the )?' + NUM + '\\s*(?:degrees?\\s*)?([a-z]+)\\s*$'));
        if (!m) return null;
        to = m[1]; n = m[2]; from = m[3];
      }
      const a = UNITS[from], b = UNITS[to];
      if (!a || !b || a.type !== b.type || a === b) return null;
      const v = /^(an?|one)$/.test(n) ? 1 : Number(n);
      const r = numFmt(convert(v, a, b));
      if (r === null) return null;
      const nm = (u, x) => (u.type === 'temp' ? '°' + u.label : x === 1 ? u.one : u.label);
      return numFmt(v) + ' ' + nm(a, v) + ' is about ' + r + ' ' + nm(b, Number(r)) + '.';
    }

    function textTools(q) {
      let m;
      if ((m = q.match(/^(?:please\s+)?reverse\s+(?:the\s+(?:word|text|string|phrase)\s+)?(.+?)[?.!]*$/i))) return m[1].split('').reverse().join('');
      if ((m = q.match(/^(?:please\s+)?spell\s+(?:the\s+word\s+)?([a-z0-9']+?)[?.!]*$/i))) return m[1].toUpperCase().split('').join('-');
      if ((m = q.match(/how many (letters|characters|words) (?:are )?(?:there )?in\s+(?:the\s+(?:word|phrase)\s+)?(.+?)[?.!]*$/i))) {
        const s = m[2].replace(/^["']|["']$/g, '');
        const n = m[1].toLowerCase() === 'words' ? s.split(/\s+/).filter(Boolean).length : m[1].toLowerCase() === 'letters' ? (s.match(/[a-z]/gi) || []).length : s.length;
        return '"' + s + '" has ' + n + ' ' + m[1].toLowerCase() + '.';
      }
      if ((m = q.match(/^is\s+(.+?)\s+a\s+palindrome[?.!]*$/i))) {
        const s = m[1].replace(/^["']|["']$/g, ''), c = low(s).replace(/[^a-z0-9]/g, '');
        if (!c) return null;
        return c === c.split('').reverse().join('') ? 'Yes, "' + s + '" is a palindrome!' : 'No, "' + s + '" is not a palindrome.';
      }
      return null;
    }

    function numberFacts(q) {
      let m;
      if ((m = low(q).match(/\bis\s+(\d{1,12})\s+(?:a\s+)?prime/))) {
        const n = Number(m[1]); let p = n > 1;
        for (let d = 2; p && d * d <= n; d++) if (n % d === 0) { p = false; if (d > 0) return n + ' is not prime - it is divisible by ' + d + '.'; }
        return n + (p ? ' is prime!' : ' is not prime.');
      }
      if ((m = low(q).match(/\bis\s+(-?\d+)\s+(even|odd)\b/))) {
        const ev = Number(m[1]) % 2 === 0; return m[1] + ' is ' + (ev ? 'even' : 'odd') + (ev === (m[2] === 'even') ? '.' : ', not ' + m[2] + '.');
      }
      if ((m = low(q).match(/\bfactors? of\s+(\d{1,9})\b/))) {
        const n = Number(m[1]); if (n < 1) return null;
        const f = []; for (let d = 1; d * d <= n; d++) if (n % d === 0) { f.push(d); if (d * d !== n) f.push(n / d); }
        f.sort((a, b) => a - b); return 'The factors of ' + n + ' are ' + f.join(', ') + '.';
      }
      if ((m = low(q).match(/\b(bigger|larger|greater|more|smaller|less|lower)\b.*?(-?\d+(?:\.\d+)?)\s*(?:or|and|vs\.?|versus)\s*(-?\d+(?:\.\d+)?)/))) {
        const a = Number(m[2]), b = Number(m[3]);
        if (a === b) return "They're equal!";
        const big = /^(bigger|larger|greater|more)$/.test(m[1]);
        return (big ? Math.max(a, b) : Math.min(a, b)) + ' is ' + (big ? 'bigger' : 'smaller') + '.';
      }
      return null;
    }

    function dateTools(q) {
      const now = new Date(), today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      const fmt = d => D.DAYS[d.getDay()] + ', ' + D.MONTHS[d.getMonth()] + ' ' + d.getDate() + ', ' + d.getFullYear();
      let m;
      if ((m = low(q).match(/(?:what|which) (?:day|date)(?: of the week)?(?: is it| will it be| is the date| will be the date)? in (\d{1,5}) days?/))) {
        const d = new Date(today); d.setDate(d.getDate() + Number(m[1])); return 'In ' + m[1] + ' days it will be ' + fmt(d) + '.';
      }
      const parseDay = s => {
        s = low(s).replace(/\b(?:the|of|on)\b/g, ' ').replace(/(\d)(?:st|nd|rd|th)\b/g, '$1');
        let mo = -1, dy = 0, yr = 0, x;
        if ((x = s.match(/([a-z]{3,9})\.?\s+(\d{1,2})(?:,?\s+(\d{4}))?/))) { mo = monIdx(x[1]); dy = Number(x[2]); yr = Number(x[3] || 0); }
        else if ((x = s.match(/(\d{1,2})\s+([a-z]{3,9})\.?(?:,?\s+(\d{4}))?/))) { mo = monIdx(x[2]); dy = Number(x[1]); yr = Number(x[3] || 0); }
        if (mo < 0 || dy < 1 || dy > 31) return null;
        return { mo, dy, yr };
      };
      if ((m = low(q).match(/how many days (?:until|till|to|before|are there until|are left until)\s+(.+?)[?.!]*$/))) {
        let tgt = null, label = m[1].replace(/^(?:the\s+)?/, '');
        for (const h in HOLI) if (low(m[1]).includes(h)) { tgt = { mo: HOLI[h][0], dy: HOLI[h][1], yr: 0 }; label = h === 'new year' ? "New Year's Day" : h[0].toUpperCase() + h.slice(1); }
        if (!tgt) tgt = parseDay(m[1]);
        if (!tgt) return null;
        let d = new Date(tgt.yr || today.getFullYear(), tgt.mo, tgt.dy);
        if (d.getMonth() !== tgt.mo) return "That date doesn't exist!";
        if (!tgt.yr && d < today) d = new Date(today.getFullYear() + 1, tgt.mo, tgt.dy);
        const n = Math.round((d - today) / 86400000);
        if (n === 0) return "That's today!";
        if (n < 0) return 'That was ' + (-n) + ' day' + (n === -1 ? '' : 's') + ' ago.';
        return n + ' day' + (n === 1 ? '' : 's') + ' until ' + (HOLI[low(label)] || /new year/i.test(label) ? label : fmt(d)) + '.';
      }
      if ((m = low(q).match(/what day(?: of the week)? (?:is|was|will be)\s+(.+?)[?.!]*$/))) {
        const t = parseDay(m[1]);
        if (t) { const d = new Date(t.yr || today.getFullYear(), t.mo, t.dy); return d.getMonth() !== t.mo ? "That date doesn't exist!" : fmt(d) + '.'; }
      }
      return null;
    }

    function choose(q) {
      let m, opts = null;
      if ((m = q.match(/^(?:please\s+)?(?:pick|choose|decide)(?:\s+one)?(?:\s+(?:between|from))?:?\s+(.+?)[?.!]*$/i))) opts = m[1];
      else if ((m = q.match(/^should i\s+(.+?\s+or\s+.+?)[?.!]*$/i))) opts = m[1];
      if (!opts) return null;
      const list = opts.split(/\s*,\s*(?:or\s+)?|\s+or\s+/i).map(s => s.trim()).filter(Boolean);
      if (list.length < 2) return null;
      const o = pick(list);
      return pick(['I pick "' + o + '"!', 'Hmm... I say ' + o + '.', 'Go with "' + o + '"!', 'My vote: ' + o + '.']);
    }

    let FAV = {};
    function favourites(q) {
      let m;
      if ((m = q.match(/\bmy fav(?:ou?rite)? ([a-z ]{1,30}?) (?:is|are)\s+(.+?)[.!?]*$/i))) {
        if (settings.mem <= 0) return 'My memory is switched off right now.';
        const key = low(m[1]).trim(); FAV[key] = m[2].trim();
        const ks = Object.keys(FAV); while (ks.length > settings.mem) delete FAV[ks.shift()];
        return 'Nice! I\'ll remember that your favorite ' + key + ' is ' + FAV[key] + '.';
      }
      if ((m = q.match(/\b(?:what(?:'s|s| is)|do you know|tell me) my fav(?:ou?rite)? ([a-z ]{1,30}?)[?.! ]*$/i))) {
        if (settings.mem <= 0) return 'My memory is switched off right now.';
        const key = low(m[1]).trim();
        return FAV[key] ? 'Your favorite ' + key + ' is ' + FAV[key] + '!' : "You haven't told me your favorite " + key + ' yet.';
      }
      return null;
    }

    function extras(q) {
      if (/^\s*(?:say that again|repeat that|say it again|can you repeat that|come again)[?.! ]*$/i.test(q)) {
        for (let i = msgs.length - 1; i >= 0; i--) if (msgs[i].role === 'b') return msgs[i].text;
        return null;
      }
      // the old calculator ignores brackets/roots/powers, so the new parser goes first for those
      if (/[()^!]|sqrt|square root|squared|cubed|power|factorial/i.test(q)) { const r = bigMath(q); if (r) return r; }
      if (calc(q).ok !== 0) return null; // plain a+b-style questions are handled by memCheck
      return favourites(q) || unitConv(q) || textTools(q) || numberFacts(q) || dateTools(q) || choose(q) || bigMath(q);
    }

    // ---- gibberish replies (lots of them, picked by what kind of nonsense it was) ----
    const GB = {
      gen: [
        'Hmm, I read "{s}" three times and I still don\'t know that word!',
        'Is "{s}" a new word? Teach me what it means, @!',
        '"{s}"? My dictionary just shrugged.',
        'Whoa, "{s}" is not something I\'ve been trained on.',
        'I think "{s}" might be from a secret language. I only know the regular ones!',
        'My brain tried to read "{s}" and fell over. Try again with real words?',
        'I looked up "{s}" in my head and found nothing but static.',
        'If "{s}" is a spell, nothing happened. Try a question!',
        'That\'s a lot of letters for zero words, @!',
        'Pixel.exe has stopped understanding. Reason: "{s}".',
        'You typed "{s}" and my circuits did a little confused dance.',
        'Are you trying to speak alien? I only know Earth words.',
        'I ran "{s}" through all 360 of my brain cells and none of them knew it.',
        'That doesn\'t match any word I know. Want to try a question instead?',
        'Hehe, that\'s keyboard soup! Want a joke to wash it down?',
        'If I had to guess, "{s}" is cat for "feed me". Do you have a cat?',
        'Mysterious! I love a good mystery, but I need real words to solve it.',
        'My tiny AI heart wants to help, but "{s}" is beyond me.',
        'Plot twist: I don\'t speak "{s}". Yet.',
        'Hmm, is that a word, a sneeze, or a password?',
        'I can tell you worked hard on that one. I just can\'t read it!',
        'Not a word I know, @. Ask me about animals, space or math!',
        'My translator says "{s}" means... nothing. Sorry!',
        'That\'s a puzzle with no answer key. Try something like "how tall is a giraffe".',
        'I only have 75 characters in my alphabet and none of them like that word.',
        'Wow, "{s}"! Bold choice. Totally unreadable, but bold.',
        'Did a gremlin type that? Tell it I said hi, and ask me something real.',
        'Letters detected. Meaning not detected. Please try again!',
        'Beep boop. Confusion level: maximum. Ask me anything else!',
        'Even my smartest neurons can\'t crack "{s}". Try a question?',
        'That sounds like a wizard sneezing. Want me to draw a dragon instead?',
        'You\'ve confused a neural network. Congratulations, that takes effort!',
        'Hmm, my best guess is you\'re testing me. I\'ll pass! Ask me a real one.',
        'I\'m great with facts, math and drawings, but not with "{s}".',
        'Words, please! I run on words, @. And a little electricity.',
        'That\'s one for the mystery pile. Anything else I can help with?',
        'Is that a typo? Even a very creative one is beyond me!',
        'I got nothing, friend. Maybe say it in a different way?',
        'My language skills are small but mighty, and "{s}" is not in them.',
        'Ooh, a riddle! ...no? Okay. Try a question and I\'ll do my best.',
        'I think a tiny robot just sneezed on your keyboard.',
        'That message went in one ear and out the... well, I don\'t have ears.',
        'I\'ll be honest, I have no clue what "{s}" is. Ask me something else!',
        'Not a word! Though I admire the commitment.',
        'My brain went "huh?". Can you try that again in plain words?',
        'Let\'s reset! Ask me anything, or say "draw a cat".',
        'I\'m a small AI with a big heart and zero understanding of that message.',
        'Static, static, static... nope, still nothing. Try real words?',
        'I looked everywhere in my memory for "{s}". Nothing.',
        'Gibberish is a fun language, but I\'m only fluent in English.',
        'Is this a code? Because I left my decoder ring at home.',
        'Cool letters. What do they mean, though?',
        'That\'s outside my vocabulary! Ask me about something I know, like the moon.',
        'Hey @, I want to help, I just need something I can read.',
        'Sorry, @, "{s}" is a total mystery to me.',
        'Let\'s try again: type a question like "why is the sky blue".',
        'That looks like what happens when a cat meets a keyboard.',
        'Ha! My spell-checker just left the chat.',
        'I don\'t know that word, but I do know how to draw a pineapple. Want one?',
        'Nope, that\'s not a word in any language I know of.'
      ],
      ks: [
        'Ooh, a keyboard smash! Somebody\'s typing with their whole hand.',
        'That\'s a classic keyboard smash. Feeling excited, or just testing the keys?',
        '"{s}" looks like your fingers ran across the keyboard. Fun! Now ask me something.',
        'I recognise that one: it\'s the sound of keys being pressed very fast.',
        'A wild keyboard mash appeared! I don\'t know what it means, though.',
        'Did you slide your fingers across the whole row? Bold move. Ask me something!',
        'That\'s the home row, @! Try typing a question and I\'ll answer.',
        'Keys go clack, Pixel goes huh? Try some real words!',
        'Fingers on the keyboard, brain on vacation? Happens to everyone.',
        'I appreciate the enthusiasm! The meaning, I can\'t find.',
        'Your keyboard has been thoroughly tested. It works great! Now ask me something.',
        'That\'s what mashing the keys looks like. Want me to draw something relaxing?',
        'My best translation of "{s}" is "aaaaaah!". Am I close?',
        'That row of letters looks way too neat to be random. Are you warming up your fingers?',
        'Keyboard mash detected. Mood: chaotic. Pixel: confused.',
        'You could be a professional typist. You could also be a cat. Either way, ask me a question!',
        'I think your keyboard just said something, but it was too quick for me.',
        'Smashing keys is okay, but I\'m better with words. Try one?',
        'Beep boop, keyboard smash. Do you need a joke to calm down?',
        'Whoa, that was fast! Slow down and tell me what you really want to ask.'
      ],
      rep: [
        'That is a LOT of the same letter!',
        'Is your finger stuck on a key? Mine would be if I had fingers.',
        'Haha, "{s}"! Someone is holding a key down.',
        'That\'s one very long word. I don\'t think it\'s in the dictionary.',
        'Same letter again and again... are you doing a robot impression?',
        'You\'re stretching that letter like it\'s chewing gum!',
        'Is that a scream? Aaaaah! Okay, I\'m calm. Ask me something?',
        'Whoa, the same letter on repeat. That\'s one stuck key!',
        'I counted the letters and ran out of fingers. I don\'t have fingers.',
        'That\'s the longest word I\'ve ever not understood.',
        'Did your cat sit on the key? Cats love doing that.',
        'My network got dizzy from all that repeating. Try real words?',
        'Looks like an echo in a cave: "{s}".',
        'That could be a siren or a cheer, but I can\'t tell which!',
        'Press the key once, @, and then tell me what you want!',
        'Repeating letters is fun, but my brain needs words.',
        'Hmm, are you trying to type a very long sigh?',
        'Word of the day: "{s}". Definition: unknown. Want a real word instead?',
        'That was a stretch! Now ask me a question without the stretching.',
        'Same letter, over and over. I\'d draw it, but it\'s too repetitive. Want a cat instead?'
      ],
      nov: [
        'Where did all the vowels go? A, E, I, O and U miss you!',
        'No vowels, no words! Try adding some A\'s and E\'s.',
        'That word is missing its vowels. Did a vowel thief get it?',
        'I need at least a vowel to read that. Could you add some?',
        'Consonants only? That\'s a tongue-twister for robots.',
        'A, E, I, O, U: none of them showed up in "{s}".',
        'That looks like a word that lost its vowels on the way here.',
        'Whoa, nothing but consonants! My brain just can\'t pronounce it.',
        'Try a word with a vowel in it, @. Even a "y" would help!',
        'Vowels are the glue of words. That message has no glue!',
        'Beep, boop: vowel shortage detected. Please add vowels and try again.',
        'I can\'t read letters with no vowels. Ask a question with all the letters?',
        '"{s}" is a mystery. Did you mean to leave the vowels out?',
        'Consonant party! No vowels invited, so I don\'t get the message.',
        'Maybe your vowel keys are broken? That\'s the A, E, I, O and U.'
      ],
      mix: [
        'Letters and numbers mixed together! Is that a password or a robot name?',
        'Is "{s}" a license plate? Because I don\'t know the car.',
        'That looks like a secret code made of letters and numbers.',
        'Hmm, a mix of numbers and letters. I need real words to answer!',
        'Wow, a serial number! Sadly, I don\'t have the manual.',
        'Is that a Wi-Fi password? I\'m not supposed to know it!',
        'That looks like a room code. I don\'t think I\'m in that room.',
        'Letters and digits, all jumbled up! I can do math, though: try "what is 6 times 7".',
        'I\'m better with words than with codes like "{s}".',
        'Is that a spaceship model number? It looks super official.',
        'That\'s like a puzzle where the pieces are letters and numbers. Too hard!',
        'Mixed-up letters and numbers? That\'s a code for a robot, and I\'m only a tiny one.',
        'Is "{s}" your username? It sounds important!',
        'I can read letters or numbers, but not both smashed together!',
        'That\'s not a word or a number, it\'s both. Very confusing!'
      ],
      long: [
        'Wow, that\'s a really long message with no words I understand.',
        'That was a lot of typing! Sadly, none of it made sense to me.',
        'I\'m impressed by the length, but I got lost around the first letter.',
        'Did you fall asleep on the keyboard? That was an essay of nonsense!',
        'A very long message with zero words I know. A new record!',
        'I tried to read all of it and my brain got tired. Shorter, please?',
        'That\'s a novel! In a language only your keyboard speaks.',
        'My eyes (well, my neurons) glazed over. Can you ask it more briefly?',
        'That\'s enough letters to make a hundred words, and none of them are real.',
        'Whoa, hold your horses! Try a short question, and I\'ll answer it.',
        'You\'re typing faster than I can understand!',
        'That\'s a long string of mystery. Try one short sentence?'
      ],
      sym: [
        'I can only read letters and numbers, @. Try typing it with words!',
        'Those are just symbols to me! Try a question or say "draw a cat".',
        'Hmm, no words in that one. Ask me something or say "draw a castle".',
        'That\'s all squiggles to me. Try typing it in letters!',
        'Symbols! They look fancy, but I can\'t read them.',
        'I see squiggles, dots and lines. I need words, though!',
        'Is that a secret code made of punctuation? It\'s pretty!',
        'Those symbols look important, but I can\'t translate them.',
        'Punctuation is cool, but there are no words here. Try a question?',
        'I think you typed an emoticon, or a robot is dancing. Hard to say!',
        'No letters, no numbers, no luck. Try some words, @!',
        'That\'s a lot of symbols and not a lot of meaning.',
        'Dots, dashes, squiggles... I could draw those! Say "draw a snake".',
        'My eyes can only see letters and numbers. Please type some of those!',
        'Is that Morse code? Because I never learned it.',
        'Those aren\'t words, they\'re decorations. Pretty, but I need words!',
        'Whoa, so many symbols! Try a normal sentence, and I\'ll answer.',
        'I can\'t read that, but it does look like confetti.',
        'Symbols only? I\'m a word robot. Ask me a question!',
        'Hmm, no letters at all. What did you want to say?',
        'That\'s a puzzle for a punctuation expert, and I\'m not one.',
        'Looks like the shift key had a party. What\'s your real question?',
        'Tell me in words, @, and I\'ll gladly answer!',
        'My brain only runs on letters and numbers. Symbols make it go bzzzt.',
        'Interesting pattern. Does it mean something? I need real words to find out!',
        'Dots and dashes and slashes, oh my! Words, please.'
      ],
      num: [
        'That\'s a number! Want me to do some math? Try "what is 4 times 4".',
        'I see a number, but no question. Ask me something like "what is 12 plus 30".',
        'Just a number? I can do math, @. Try "what is 7 times 8".',
        'Numbers are cool, but I need a bit more to go on. Ask me a question!',
        'Hmm, is that an answer or a question? Try typing it as a sentence.',
        'A number all by itself! Want to do some math, or should I draw something?',
        'Nice number! What should I do with it? Add it, double it, draw it?',
        'I love numbers, but this one is just standing there. Give it a job!',
        'Try "what is {n} plus {m}" and I\'ll tell you the answer.',
        'Numbers only? Ask me to add, subtract, multiply or divide them!',
        'Is that your favorite number? Tell me with "my favorite number is ...".',
        'A number! Fun fact: I can draw numbers too. Try "draw a five".',
        'That\'s a nice-looking number, but what\'s the question?',
        'Digits without a question. I\'m ready for the math whenever you are!',
        'Give me an equation! Like "what is {n} times {m}".',
        'I counted that number. It\'s still a number. What next?',
        'Math time? Say "what is {n} plus {m}".',
        'Hmm, a number with nowhere to go. Try a sentence with it in!',
        'I see digits! Ask me "is {n} even" or "is {m} prime".',
        'That number looks lonely. Give it something to add to!',
        'Could be a phone number, a score, or a secret. Ask me a real question!',
        'Numbers are my friends. But what do you want to know about them?',
        'Hm. Is that a countdown? I need words to help with it!',
        'I\'m great at math but I need an operation. Try "{n} times {m}".',
        'A number alone is just a number. Put it in a question!'
      ],
      emo: [
        'Cute emoji! I can\'t read those, but I can draw. Try "draw a smiley face".',
        'Emojis! I\'m a text robot, so I\'ll need words, @.',
        'Aww, I can tell you\'re expressing feelings, but my eyes only see letters.',
        'I wish I could read emojis! Tell me in words what you meant.',
        'Pictures instead of words? I can do that too! Say "draw a flower".',
        'Emoji detected, translation failed. Want to try with words?',
        'That looks fun! I can\'t see emoji, so tell me what you meant.',
        'Is that a mood? Use words and I\'ll respond!',
        'I only speak letters and numbers. Emojis are beyond my brain.',
        'Small pictures, big mystery. Say it in words?',
        'Fun! My drawing skill is better than my emoji skill. Try "draw a sun".',
        'Emoji! I\'ll try to guess: it\'s a happy one. Am I right?',
        'I appreciate the emoji vibes, but I need some words, @.',
        'Hey, emojis are tiny drawings! I can make bigger ones. Ask me to draw something.',
        'No emoji reading yet, sorry. Tell me what\'s up!'
      ],
      streak: [
        'You\'re really committed to this, huh?',
        'That\'s a few in a row! Are you testing me, @?',
        'Okay, okay, I see you mashing keys. Respect. Now ask me something!',
        'Still no words! You\'re making me work hard here.',
        'Three gibberish messages in a row. That\'s a personal best for you!',
        'Are you trying to break me? I\'m sturdier than I look.',
        'I\'m starting to think the keyboard has a mind of its own.',
        'Gibberish again! I\'m learning your style. Still can\'t read it, though.',
        'We keep going in circles. Want a joke, a fact or a drawing to reset?',
        'Alright, I\'ll bite: what are you really trying to say?',
        'You keep typing and I keep not understanding. We make a great team!',
        'Take a breath, @. Then ask me anything with real words.',
        'I think we need a fresh start. Say "tell me a joke"?',
        'That\'s another one I can\'t read. Keep going, I like the energy!',
        'Okay, you win. I give up on guessing. Just say it in plain words!'
      ],
      streak2: [
        'Plot twist: I think you\'re a cat.',
        'I\'ve now seen so much gibberish that I\'m fluent in keyboard. I still have no idea what any of it means.',
        'At this point, I should write a dictionary of your words. Volume 1: nothing makes sense.',
        'Are you a cat, a toddler, or a very small robot? Any answer is fine!',
        'This is the longest gibberish streak I\'ve seen today. Take a bow!',
        'I\'ll keep answering all day, @, but I really want to help with something real.',
        'Okay, I\'m officially impressed. Also confused. Mostly confused.',
        'If this is a test, I\'m failing it beautifully. Ask me a real question?',
        'Fine, let\'s do this: I\'ll draw a cat, and you tell me what you were trying to say.',
        'I admire your dedication. Hit me with a real question and I\'ll give you a real answer!',
        'You\'ve broken the gibberish scale. Now ask me something simple, like "what is the sun".',
        'My neurons are tired, but my patience is infinite. Keep going if you want!'
      ]
    };
    const FBX = D.FB.concat([
      'Hmm, I don\'t think I can answer that one. Want a fun fact instead?',
      'That one stumped me! Try asking about animals, space or math.',
      'I\'m not sure what you mean, @. Can you say it another way?',
      'My brain is full of facts, but not that one. Try again?',
      'Tough one! Ask me "what is the biggest planet" and I\'ll shine.',
      'I might have gotten lost in the middle of that. Shorter, please?',
      'Not sure what to say, but I could draw you a dragon!',
      'That went over my pixelated head. Try a simpler question?',
      'I wish I could help with that, but I can\'t figure it out yet.',
      'Hmm, can you ask it differently? I\'m still learning!',
      'Oops, I got confused. Let\'s try something else, like a joke!',
      'That one is outside my little brain. Ask me about the ocean!',
      'I couldn\'t make sense of that. Say "draw a house" if you want a picture instead.',
      'Not my strong suit! Ask me for a number fact or a drawing.',
      'I\'m a tiny AI, so I\'m still figuring that one out.'
    ]);
    const gibRecent = [];
    const pickFresh = pool => {
      let c = pool.filter(x => !gibRecent.includes(x));
      if (!c.length) c = pool;
      const x = pick(c); gibRecent.push(x); while (gibRecent.length > 14) gibRecent.shift();
      return x;
    };
    const drawables = drawArt.names.filter(n => !/^(zero|one|two|three|four|five|six|seven|eight|nine)$/.test(n));
    function gibKind(input, g) {
      const t = input.trim(), w = low(t).replace(/[^a-z]/g, '');
      if (g.sym === 2) return 'num';
      if (/^[\p{Extended_Pictographic}\s\uFE0F\u200D]+$/u.test(t)) return 'emo';
      if (g.sym === 1 || !/[a-z0-9]/i.test(t)) return 'sym';
      if (/([a-z0-9])\1{3,}/i.test(t)) return 'rep';
      for (let k = 0; k + 4 <= w.length; k++) if (inMap(GKB, w.substr(k, 4))) return 'ks';
      if (/[a-z]\d|\d[a-z]/i.test(t)) return 'mix';
      if (w.length > 3 && !/[aeiouy]/.test(w)) return 'nov';
      if (t.length > 40) return 'long';
      return 'gen';
    }
    function gibCombo(snip) {
      const RE = ['Hehe!', 'Whoa!', 'Hmm...', 'Oops!', 'Beep boop!', 'Uh oh!', 'Ha!', 'Wow!', 'Yikes!', 'Okay then!', 'Interesting...', 'Ooh!'];
      const CM = ['That looks like "{s}" to me, and I don\'t know that word.', 'My tiny brain can\'t read that.', 'I think the keyboard did that one by itself.', 'That\'s not in any language I was trained on.', 'I stared at that for ages and got nothing.', 'Those letters are having fun without me.', 'I can\'t make real words out of that.', 'That\'s the kind of message a cat sends when it walks across a keyboard.', 'My network went in circles trying to read that.', 'It sounds like a secret code, but I don\'t have the key.', 'That one is a puzzle I can\'t solve.', 'I only speak words, @.'];
      const NG = ['Try asking me a question!', 'Say "draw a {c}" and I will!', 'Want a joke instead?', 'Ask me about {t}.', 'Try "what is {n} times {m}".', 'Say "tell me a fun fact".', 'How about I draw a {c}?', 'Ask me anything, for real this time!', 'Type it again with real words?', 'Want me to pick a drawing for you?'];
      const T = ['space', 'animals', 'the ocean', 'the planets', 'countries', 'volcanoes'];
      return (pick(RE) + ' ' + pick(CM) + ' ' + pick(NG)).replace(/\{c\}/g, () => pick(drawables)).replace(/\{t\}/g, () => pick(T)).replace(/\{n\}/g, () => rnd(2, 12)).replace(/\{m\}/g, () => rnd(2, 12)).replace(/\{s\}/g, snip);
    }
    function gibReply(input, g) {
      const kind = gibKind(input, g);
      let snip = input.replace(/[|@\u0000-\u001f]/g, '').trim().slice(0, 14);
      if (!snip) snip = '...';
      let n = 0;
      for (let i = msgs.length - 2; i >= 0; i--) { if (msgs[i].role === 'u') continue; if (msgs[i].gib) n++; else break; }
      let out;
      if (n >= 5 && Math.random() < 0.7) out = pickFresh(GB.streak2);
      else if (n >= 2 && Math.random() < 0.6) out = pickFresh(GB.streak);
      else if ((kind === 'gen' || kind === 'ks') && Math.random() < 0.4) out = gibCombo(snip);
      else {
        const extra = kind === 'gen' ? D.GBR : kind === 'sym' ? D.GSY : kind === 'num' ? D.GNUM : [];
        out = pickFresh(GB[kind].concat(extra));
      }
      return out.replace(/\{s\}/g, snip).replace(/\{n\}/g, () => rnd(2, 12)).replace(/\{m\}/g, () => rnd(2, 12));
    }

    // ---- drawing requests ----
    const sing = w => (w.length > 3 && /ies$/.test(w)) ? w.slice(0, -3) + 'y' : (w.length > 3 && /s$/.test(w) && !/(ss|us|is)$/.test(w)) ? w.slice(0, -1) : w;
    const normPhrase = s => low(s).replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter(Boolean).map(sing).join(' ');
    const ALIAS = { kitty: 'cat', kitten: 'cat', puppy: 'dog', pup: 'dog', doggy: 'dog', doggo: 'dog', bunny: 'rabbit', hare: 'rabbit', sea: 'ocean', wave: 'ocean', plane: 'airplane', aeroplane: 'airplane', jet: 'airplane', bike: 'bicycle', smiley: 'smiley face', smile: 'smiley face', emoji: 'smiley face', balloon: 'hot air balloon', teddy: 'teddy bear', bear: 'teddy bear', sunrise: 'sunset', snow: 'winter', town: 'city', galaxy: 'space', planet: 'space', rocket: 'space', universe: 'space', spaceship: 'space', ship: 'sailboat', boat: 'sailboat', yacht: 'sailboat', dino: 'dragon', dinosaur: 'dragon', sky: 'night sky', icecream: 'ice cream', cake: 'birthday cake', rose: 'flower', tulip: 'flower', daisy: 'flower', heli: 'helicopter', chopper: 'helicopter', mug: 'cup', coffee: 'cup', gem: 'diamond', jewel: 'diamond', bolt: 'lightning', thunder: 'lightning', storm: 'lightning', tractor: 'farm', barn: 'farm', palace: 'castle', tower: 'castle', river: 'landscape', hill: 'landscape', lake: 'landscape', jungle: 'forest', wood: 'forest', sand: 'desert', lava: 'volcano', bug: 'bee', insect: 'butterfly', man: 'person', woman: 'person', boy: 'person', girl: 'person', human: 'person', kid: 'person', myself: 'person', selfie: 'face', king: 'crown', queen: 'crown', monkey: 'teddy bear', cheeseburger: 'pizza', grape: 'apple', fruit: 'apple', sandwich: 'pizza', robin: 'bird', parrot: 'bird', eagle: 'bird', chicken: 'duck', goose: 'duck', kangaroo: 'rabbit', fox: 'dog', wolf: 'dog', puppy: 'dog', sheep: 'cow', goat: 'cow', bull: 'cow', donkey: 'horse', pony: 'horse', unicorn: 'horse', dolphin: 'whale', cheetah: 'tiger', leopard: 'tiger', panda: 'teddy bear', koala: 'teddy bear', toad: 'frog', worm: 'snake', lizard: 'snake', ant: 'spider', fly: 'bee', moth: 'butterfly', car: 'car', stars: 'star', sunshine: 'sun', moonlight: 'moon', 'spider web': 'spider', 'christmas tree': 'tree', 'palm tree': 'beach', pyramid: 'desert', camel: 'desert', cabin: 'house', home: 'house', hut: 'house', igloo: 'winter', blizzard: 'winter', skyline: 'city', skyscraper: 'city', raindrop: 'umbrella', rain: 'umbrella', jellyfish: 'octopus', squid: 'octopus', lobster: 'crab', shrimp: 'crab', crocodile: 'dragon', alligator: 'dragon', 'monster': 'dragon' };
    const NUMW = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'];
    const NAMESN = drawArt.names.map(n => [normPhrase(n), n]).sort((a, b) => b[0].length - a[0].length);
    function findSubject(raw) {
      const ph = ' ' + normPhrase(raw) + ' ';
      for (const [k, v] of Object.entries(ALIAS)) if (k.includes(' ') && ph.includes(' ' + normPhrase(k) + ' ')) return v;
      for (const [nn, n] of NAMESN) if (ph.includes(' ' + nn + ' ')) return n;
      const toks = ph.trim().split(' ');
      for (const t of toks) { if (ALIAS[t]) return ALIAS[t]; }
      for (const t of toks) { if (/^[0-9]$/.test(t)) return NUMW[Number(t)]; }
      return null;
    }
    const aName = n => NUMW.includes(n) ? 'the number ' + n : n === 'mountains' ? 'some mountains' : (/^[aeiou]/.test(n) ? 'an ' : 'a ') + n;
    let lastDraw = null;
    const DRAW_RE = /^(?:(?:hey|hi|ok|okay|pixel|please|pls|can you|could you|would you|will you|i want you to|i want|i'd like|i would like|now|then|and)[ ,]+)*(?:draw|sketch|paint|doodle|make me a (?:drawing|picture|painting) of|make a (?:drawing|picture|painting) of|show me a (?:drawing|picture|painting) of|create a (?:drawing|picture|painting) of)\b[ ,:]*(.*)$/i;
    const AGAIN_RE = /^(?:please |pls |ok |okay )*(?:redraw|draw (?:it |that |one )?again|draw (?:another|a different|a new)(?: one)?|another(?: one)?|again|one more|try again|do it again|draw it again|new one|different one|redo)[?.! ]*$/i;
    function drawReply(subject, fresh) {
      const seed = (Math.random() * 1e9) | 0;
      lastDraw = subject;
      const lead = fresh ? pick(['Here\'s a new one!', 'Take two! Here\'s another ' + subject + '.', 'Redrawn! How about this one?', 'One more, coming up!', 'Fresh pixels, new look!']) :
        pick(['Here\'s ' + aName(subject) + '!', 'Ta-da! ' + aName(subject)[0].toUpperCase() + aName(subject).slice(1) + '.', 'Drawing ' + aName(subject) + '... done!', 'One ' + subject + ', fresh out of my pixel oven!', 'Here you go, @! ' + aName(subject)[0].toUpperCase() + aName(subject).slice(1) + '.']);
      return { text: lead, draw: { subject, seed } };
    }
    function drawRequest(q) {
      let m;
      const t = q.trim();
      if (AGAIN_RE.test(t)) {
        const explicit = /draw/i.test(t), prevDraw = msgs.length >= 2 && msgs[msgs.length - 2].draw;
        if (lastDraw && (prevDraw || explicit)) return drawReply(lastDraw, true);
        if (explicit) return { text: 'I haven\'t drawn anything yet! Say "draw a cat" and I\'ll draw it.' };
      }
      if (!(m = q.trim().match(DRAW_RE))) return null;
      const what = m[1].trim().replace(/[?.!]+$/, '');
      if (!what || /^(?:something|anything|whatever|random|surprise me|a surprise|me something|me anything|me a picture|a picture|a drawing|a random thing|a thing|something cool|something cute|something fun)$/i.test(what)) return drawReply(pick(drawables), false);
      const sub = findSubject(what);
      if (sub) return drawReply(sub, false);
      const ex = []; while (ex.length < 3) { const e = pick(drawables); if (!ex.includes(e)) ex.push(e); }
      return { text: 'I don\'t know how to draw "' + what.slice(0, 30).replace(/[|@]/g, '') + '" yet. I can draw things like ' + aName(ex[0]) + ', ' + aName(ex[1]) + ' or ' + aName(ex[2]) + '. Want me to pick one?' };
    }

    // ---- web knowledge: Wikipedia lookup for things the built-in knowledge base can't answer or gets wrong ----
    const IGN = new Set(['big', 'tall', 'old', 'far', 'long', 'fast', 'many', 'much', 'large', 'small', 'heavy', 'high', 'deep', 'wide', 'hot', 'cold', 'age', 'size', 'height', 'weight', 'number', 'kind', 'type', 'mean', 'means', 'meaning', 'name', 'named', 'called', 'tell', 'know', 'want', 'please', 'give', 'fact', 'about', 'someone', 'something', 'thing', 'live', 'lives', 'work', 'works', 'make', 'made', 'come', 'get', 'got', 'need', 'use', 'used', 'say', 'said', 'long', 'time', 'ever', 'ago', 'first', 'last', 'most', 'best', 'good', 'new']);
    function kbTrusted(q, a) {
      if (!a || D.UNK.includes(a) || /^Hmm, I don't know that about/.test(a)) return false;
      const ws = q.toLowerCase().split(/[^a-z0-9]+/).filter(w => w.length > 1);
      if (ws.some(w => inMap(PRON, w))) return true; // follow-up like "how old is he"
      const cw = []; for (const w of ws) { if (inMap(STOP, w) || IGN.has(w)) continue; const s = kbStem(w).toLowerCase(); if (!cw.includes(s)) cw.push(s); }
      if (!cw.length) return true;
      const al = a.toLowerCase(); let m = 0; for (const w of cw) if (al.includes(w)) m++;
      return m / cw.length >= 0.6;
    }
    function webTopic(q) {
      let t = q.replace(/[?!.]+$/, '').trim();
      t = t.replace(/^(?:(?:hey|hi|ok|okay|please|pls|pixel)[ ,]+)+/i, '');
      t = t.replace(/^(?:can you |could you )?(?:tell me (?:something )?about|explain|define|describe|do you know (?:about |what |who )?|i want to know about|give me (?:a )?(?:fact|facts|info|information) (?:about|on))\s+/i, '');
      t = t.replace(/^how (?:tall|big|old|far|long|fast|heavy|high|deep|large|wide|hot|cold) (?:is|are|was|were)\s+/i, '');
      t = t.replace(/^(?:what|who|where|when|why|how)(?:'s|s)?(?: (?:is|are|was|were|did|does|do))?\s+/i, '');
      t = t.replace(/^(?:a|an|the)\s+/i, '');
      return t.trim().slice(0, 100);
    }
    function cleanExtract(x) {
      x = x.replace(/\s+/g, ' ').trim()
        .replace(/\s*\((?:[^()]*[\/ˈːəɪʊɔæðθŋʃʒɑɛʌ][^()]*|[^()]*\blisten\b[^()]*)\)/g, '')
        .replace(/\s*\[\d+\]/g, '').replace(/\s{2,}/g, ' ').trim();
      if (x.length > 340) {
        const cut = x.slice(0, 340), dot = cut.lastIndexOf('. ');
        x = dot > 120 ? cut.slice(0, dot + 1) : cut.replace(/\s+\S*$/, '') + '...';
      }
      return x;
    }
    async function lookup(topic, fetchFn) {
      const f = fetchFn || (typeof fetch === 'function' ? fetch.bind(globalThis) : null);
      if (!f || !topic || topic.length < 2) return null;
      const url = 'https://en.wikipedia.org/w/api.php?action=query&format=json&origin=*&generator=search&gsrlimit=4&redirects=1&prop=extracts&exintro=1&explaintext=1&exsentences=3&gsrsearch=' + encodeURIComponent(topic);
      const ctl = typeof AbortController === 'function' ? new AbortController() : null;
      const timer = ctl ? setTimeout(() => ctl.abort(), 6000) : 0;
      try {
        const r = await f(url, ctl ? { signal: ctl.signal } : undefined);
        if (r.ok === false) return null;
        const j = await r.json();
        const pages = Object.values((j && j.query && j.query.pages) || {}).sort((a, b) => (a.index || 99) - (b.index || 99));
        for (const p of pages) {
          const x = cleanExtract(String(p.extract || ''));
          if (x.length < 40 || /\b(?:may|can|could) (?:also )?refer to\b|\bcommonly refers to\b/i.test(x.slice(0, 220)) || isBlocked(x)) continue;
          const out = x + ' (Source: Wikipedia)';
          for (let i = msgs.length - 1; i >= 0; i--) if (msgs[i].role === 'b') { msgs[i].text = out; break; }
          return out;
        }
      } catch (e) { return null; } finally { if (timer) clearTimeout(timer); }
      return null;
    }

    // ---- conversation ----
    const msgs = []; // {role:'u'|'b', text}
    const CMDS = ['', 'redraw', 'again', 'ask', 'draw', 'edit', 'look'];
    function pickAlt(ans) {
      const parts = ans.split('|');
      const name = memName === '' ? 'friend' : memName;
      return pick(parts).replace(/@/g, name);
    }
    function generate(prompt) {
      gruReset(); // each message starts from a clean network state (carried-over state made answers worse)
      let s = '';
      for (const c of prompt) if (vi(c) >= 0) s += c;
      s += '|';
      for (const c of s) gruStep(vi(c));
      genLow = 0;
      let text = '', cmd = '', brace = 0, frames = 0;
      for (;;) {
        const b = gruSample(); const t = D.VOCAB[b];
        if (t === '\n' || text.length > settings.maxlen || frames > settings.maxlen + 40 || (genLow > 2 && cmd === '' && brace === 0)) break;
        if (t === '{') brace = 1; else if (t === '}') brace = 2;
        else if (brace === 1) cmd += t; else if (brace === 0) text += t;
        gruStep(b); frames++;
      }
      if (!CMDS.some(c => eq(c, cmd)) && has(cmd, 'raw')) cmd = 'draw';
      if (!CMDS.some(c => eq(c, cmd))) cmd = 'ask';
      if (genLow > 2 && cmd === '') text = pick(FBX);
      gruStep(vi('\n'));
      return { text, cmd };
    }
    function ask(input) {
      input = String(input).trim();
      if (!input) return { text: '' };
      let k_q = input, gen_prompt = input, ctxAns = '';
      if (msgs.length >= 2) {
        const prev = msgs[msgs.length - 1].text, pu = msgs[msgs.length - 2].text;
        let offer = '';
        if (prev.includes('?')) { if (has(prev, 'fact')) offer = 'fact'; if (has(prev, 'joke')) offer = 'joke'; if (has(prev, 'draw')) offer = 'draw'; }
        const em = cleanMsg(input);
        if (offer && D.YESL.some(y => eq(em, ' ' + y + ' '))) {
          if (offer === 'draw') k_q = 'draw a ' + D.CLASSES[rnd(0, 55)];
          if (offer === 'joke') k_q = 'tell me a joke';
          if (offer === 'fact') k_q = 'tell me a fun fact';
          gen_prompt = k_q;
        }
        if (has(input, 'what did i say') || has(input, 'what did i just say') || has(input, 'what was my last message') || has(input, 'what was my last question') || has(input, 'what did i ask'))
          ctxAns = 'You said: "' + pu + '"';
        if (has(input, 'what did you say') || has(input, 'what did you just say') || has(input, 'what was your last message'))
          ctxAns = 'I said: "' + prev + '"';
      }
      msgs.push({ role: 'u', text: input });
      const done = (text, extra) => { const e = extra || {}; msgs.push(Object.assign({ role: 'b', text }, e.draw ? { draw: true } : null, e.gib ? { gib: true } : null)); return Object.assign({ text }, e); };
      if (isBlocked(input)) return done(pick(D.UNK));

      const ex = extras(k_q);
      if (ex) return done(ex);
      const dr = drawRequest(k_q);
      if (dr) return done(pickAlt(dr.text), dr.draw ? { draw: dr.draw } : null);
      let ans = '', hit = 0, gib = false;
      const mc = memCheck(k_q);
      if (mc && mc.clear) { msgs.length = 0; gruReset(); lastDraw = null; return { text: '', clear: true }; }
      if (typeof mc === 'string') { ans = mc; hit = 1; }
      if (ctxAns) { ans = ctxAns; hit = 1; }
      const em = cleanMsg(k_q);
      if (!hit) for (let i = 0; i < D.EXQ.length; i++) if (eq(em, ' ' + D.EXQ[i] + ' ')) { ans = D.EXA[i]; hit = 1; break; }
      if (!hit) for (let i = 0; i < D.CQ.length; i++) if (has(k_q, D.CQ[i])) { ans = D.CA[i]; hit = 1; break; }
      if (!hit) {
        const g = gibCheck(em, k_q);
        if (g.bad) { ans = gibReply(input, g); hit = 1; gib = true; }
      }
      if (hit) return done(pickAlt(ans), gib ? { gib: true } : null);

      const g = generate(gen_prompt);
      if (g.cmd === '') return done(g.text);
      if (g.cmd === 'ask') {
        const a = kbAsk(k_q);
        if (settings.web && !kbTrusted(k_q, a)) { const w = webTopic(k_q); if (w) return done(a, { web: w }); }
        return done(a);
      }
      if (g.cmd === 'draw') { const r = drawReply(pick(drawables), false); return done(pickAlt(r.text), { draw: r.draw }); }
      if (g.cmd === 'redraw' || g.cmd === 'again') {
        if (lastDraw && msgs.length >= 3 && msgs[msgs.length - 2].draw) { const r = drawReply(lastDraw, true); return done(pickAlt(r.text), { draw: r.draw }); }
        return done('Again? I haven\'t just drawn anything. Say "draw a cat" and I\'ll draw it!');
      }
      // editing / looking at pictures are not part of this version
      return done((g.text ? g.text + ' ' : '') + "(I can't edit or look at pictures yet, but I can draw new ones! Try \"draw a dragon\".)");
    }
    function reset() { msgs.length = 0; gruReset(); prevq = ''; ent = 0; lastDraw = null; }
    return { ask, lookup, reset, settings, get name() { return memName; } };
  }

  /* ------------------------------------------------------------------- UI */
  function startUI(base) {
    if (root.__pixel) { root.__pixel.toggle(); return; }
    const host = document.createElement('div');
    host.style.cssText = 'all:initial;position:fixed;z-index:2147483647;right:16px;bottom:16px;';
    const full = !!root.__PIXEL_FULL;
    if (full) host.style.cssText = 'all:initial;position:fixed;inset:0;z-index:2147483647;';
    const sh = host.attachShadow({ mode: 'open' });
    sh.innerHTML = `
<style>
*{box-sizing:border-box;font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif}
.p{width:${full ? '100%' : '360px'};height:${full ? '100%' : '520px'};max-height:${full ? '100%' : '80vh'};display:flex;flex-direction:column;background:#14141f;color:#eee;border-radius:${full ? '0' : '16px'};box-shadow:0 8px 40px #0008;overflow:hidden;border:1px solid #2c2c44}
.h{display:flex;align-items:center;gap:8px;padding:10px 14px;background:#1c1c2e;border-bottom:1px solid #2c2c44}
.h b{flex:1;font-size:15px;letter-spacing:.3px}
.h button{background:none;border:0;color:#aab;font-size:18px;cursor:pointer;padding:2px 6px;border-radius:6px}
.h button:hover{background:#2c2c44;color:#fff}
.m{flex:1;overflow-y:auto;padding:12px;display:flex;flex-direction:column;gap:8px}
.b{max-width:85%;padding:8px 12px;border-radius:14px;font-size:14px;line-height:1.4;white-space:pre-wrap;word-wrap:break-word}
.u{align-self:flex-end;background:#5b5bd6;color:#fff;border-bottom-right-radius:4px}
.r{align-self:flex-start;background:#26263b;border-bottom-left-radius:4px}
.s{align-self:center;font-size:12px;color:#889}
.f{display:flex;gap:8px;padding:10px;border-top:1px solid #2c2c44;background:#1c1c2e}
.f input{flex:1;background:#14141f;border:1px solid #33334d;color:#fff;border-radius:10px;padding:9px 12px;font-size:14px;outline:none}
.f input:focus{border-color:#5b5bd6}
.f button{background:#5b5bd6;color:#fff;border:0;border-radius:10px;padding:0 16px;font-size:14px;cursor:pointer}
.f button:disabled{opacity:.5;cursor:default}
</style>
<div class="p"><div class="h"><b>Pixel</b><button id="n" title="New chat">+</button>${full ? '' : '<button id="x" title="Close">×</button>'}</div>
<div class="m" id="m"></div>
<div class="f"><input id="i" placeholder="Waking up Pixel..." disabled autocomplete="off"><button id="g" disabled>Send</button></div></div>`;
    document.body.appendChild(host);
    const $ = id => sh.getElementById(id), M = $('m'), I = $('i'), G = $('g');
    const add = (cls, txt) => { const d = document.createElement('div'); d.className = 'b ' + cls; d.textContent = txt; M.appendChild(d); M.scrollTop = M.scrollHeight; return d; };
    const sys = txt => { const d = document.createElement('div'); d.className = 'b s'; d.textContent = txt; M.appendChild(d); };
    const stop = e => e.stopPropagation();
    ['keydown', 'keyup', 'keypress'].forEach(t => I.addEventListener(t, stop));
    let pixel = null, busy = false;
    const welcome = () => { M.innerHTML = ''; sys('Hi! I\'m Pixel. Ask me anything, or say "draw a cat"!'); };
    async function send() {
      const t = I.value.trim(); if (!t || !pixel || busy) return;
      I.value = ''; busy = true; G.disabled = true;
      add('u', t);
      const bub = add('r', '...');
      await new Promise(r => setTimeout(r, 30));
      let res;
      try { res = pixel.ask(t); } catch (e) { res = { text: 'Oops, my brain glitched: ' + e.message }; }
      if (res.clear) { welcome(); busy = false; G.disabled = false; return; }
      let txt = res.text;
      if (res.web && pixel.lookup) {
        bub.textContent = 'Let me look that up...';
        let w = null; try { w = await pixel.lookup(res.web); } catch (e) { w = null; }
        if (w) txt = w;
      }
      bub.textContent = '';
      let k = 0;
      const step = 4 + Math.floor(txt.length / 80);
      await new Promise(done => { const iv = setInterval(() => { k += step; bub.textContent = txt.slice(0, k); M.scrollTop = M.scrollHeight; if (k >= txt.length) { clearInterval(iv); done(); } }, 25); });
      if (res.draw) {
        const cv = document.createElement('canvas'); cv.width = 64; cv.height = 64;
        cv.style.cssText = 'display:block;width:192px;height:192px;max-width:100%;margin-top:8px;border-radius:8px;image-rendering:pixelated;clip-path:inset(0 0 100% 0);transition:clip-path .9s steps(16)';
        bub.appendChild(cv);
        try { drawArt(cv.getContext('2d'), res.draw.subject, res.draw.seed); } catch (e) { cv.remove(); }
        const sv = document.createElement('a'); sv.textContent = 'Save PNG';
        sv.style.cssText = 'display:inline-block;margin-top:6px;font-size:12px;color:#9ab;cursor:pointer;text-decoration:underline';
        sv.onclick = () => { const a = document.createElement('a'); a.download = 'pixel-' + res.draw.subject.replace(/ /g, '-') + '.png'; const big = document.createElement('canvas'); big.width = big.height = 512; const bc = big.getContext('2d'); bc.imageSmoothingEnabled = false; bc.drawImage(cv, 0, 0, 512, 512); a.href = big.toDataURL('image/png'); a.click(); };
        bub.appendChild(sv);
        requestAnimationFrame(() => requestAnimationFrame(() => { cv.style.clipPath = 'inset(0 0 0 0)'; }));
        M.scrollTop = M.scrollHeight;
      }
      busy = false; G.disabled = false; I.focus();
    }
    G.onclick = send; I.addEventListener('keydown', e => { if (e.key === 'Enter') send(); });
    $('n').onclick = () => { if (pixel) pixel.reset(); welcome(); };
    if ($('x')) $('x').onclick = () => { host.style.display = 'none'; };
    root.__pixel = { toggle() { host.style.display = host.style.display === 'none' ? '' : 'none'; if (host.style.display !== 'none') I.focus(); } };
    welcome(); sys('Loading my brain...');
    Promise.all([fetch(base + 'pixel.json').then(r => r.json()), fetch(base + 'pixel.gru').then(r => r.arrayBuffer())])
      .then(([D, gru]) => {
        pixel = createPixel(D, gru);
        I.disabled = false; G.disabled = false; I.placeholder = 'Say something...'; I.focus();
        welcome();
      })
      .catch(e => { sys('Could not load Pixel: ' + e.message + ' (the page may block loading files from GitHub)'); });
  }

  if (typeof module !== 'undefined' && module.exports) module.exports = { createPixel, drawArt };
  if (typeof document !== 'undefined') {
    const cs = document.currentScript;
    const base = root.__PIXEL_BASE || ((cs && cs.src) ? cs.src.replace(/[^\/]*$/, '') : '');
    if (document.body) startUI(base); else document.addEventListener('DOMContentLoaded', () => startUI(base));
  }
})(typeof window !== 'undefined' ? window : globalThis);
