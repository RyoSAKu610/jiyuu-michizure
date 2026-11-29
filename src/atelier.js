// =====================================================================
//  ATELIER — 手描きの画材をcanvasで再現する小さな道具箱
//  画材: 2B鉛筆 / 色鉛筆 / ソフトパステル / 白コンテ / ひかり色鉛筆(架空)
// =====================================================================
const AT = (() => {
  let _make = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const setFactory = f => { _make = f; };
  // 作業用キャンバスの追跡と解放（iPhoneのキャンバス総メモリ上限対策）
  let MADE = null;
  const mk = (w, h) => { const c = _make(Math.max(1, Math.ceil(w)), Math.max(1, Math.ceil(h))); if (MADE) MADE.push(c); return c; };
  const track = () => { if (!MADE) MADE = []; return MADE.length; };
  const isCanvas = o => o && typeof o === 'object' && typeof o.getContext === 'function' && 'width' in o;
  function collect(root, set = new Set()) { const seen = new Set(); const walk = o => { if (!o || typeof o !== 'object' || seen.has(o)) return; seen.add(o); if (isCanvas(o)) { set.add(o); return; } for (const k in o) { try { walk(o[k]); } catch (e) { } } }; walk(root); return set; }
  function release(c) { try { c.width = 0; c.height = 0; } catch (e) { } }
  // from以降に作ったキャンバスのうち、keepに無いものを解放
  function sweep(from, keep, stop = true) {
    if (!MADE) return; const k = keep instanceof Set ? keep : collect(keep); for (const c of caches()) k.add(c);
    const rest = []; for (let i = from; i < MADE.length; i++) { const c = MADE[i]; if (k.has(c)) rest.push(c); else release(c); }
    MADE.length = from; if (stop && from === 0) MADE = null; else MADE.push(...rest);
  }
  const caches = () => [TOOTH, PAPER_TILE].filter(Boolean);
  const PI = Math.PI, TAU = PI * 2;

  // ---------- 乱数（再現可能） ----------
  let _s = 1;
  const seed = n => { _s = (n >>> 0) || 1; };
  function rand() { _s |= 0; _s = (_s + 0x6D2B79F5) | 0; let t = Math.imul(_s ^ (_s >>> 15), 1 | _s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
  const R = (a = 1, b) => (b === undefined ? rand() * a : a + rand() * (b - a));
  const RI = (a, b) => Math.floor(R(a, b + 1));
  const pick = a => a[Math.floor(rand() * a.length)];
  const gauss = () => { let u = 0, v = 0; while (!u) u = rand(); while (!v) v = rand(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(TAU * v); };

  // ---------- ノイズ ----------
  function hash(i, j) { let h = (Math.imul(i, 374761393) + Math.imul(j, 668265263)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
  function noise2(x, y) {
    const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
    const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  }
  function noiseP(x, y, P) { // 周期Pで継ぎ目なし
    const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, m = v => ((v % P) + P) % P;
    const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    const a = hash(m(xi), m(yi)), b = hash(m(xi + 1), m(yi)), c = hash(m(xi), m(yi + 1)), d = hash(m(xi + 1), m(yi + 1));
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  }
  function fbm(x, y, o = 4) { let s = 0, a = 0.5, f = 1, n = 0; for (let i = 0; i < o; i++) { s += a * noise2(x * f, y * f); n += a; a *= 0.5; f *= 2.03; } return s / n; }

  // ---------- 色 ----------
  const _hc = {};
  function hex(c) {
    if (_hc[c]) return _hc[c];
    let s = c.replace('#', ''); if (s.length === 3) s = s.split('').map(x => x + x).join('');
    const v = [parseInt(s.slice(0, 2), 16), parseInt(s.slice(2, 4), 16), parseInt(s.slice(4, 6), 16)];
    _hc[c] = v; return v;
  }
  const toHex = (r, g, b) => '#' + [r, g, b].map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
  const rgba = (c, a) => { const [r, g, b] = hex(c); return `rgba(${r},${g},${b},${a})`; };
  const mix = (c1, c2, t) => { const a = hex(c1), b = hex(c2); return toHex(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t); };
  const vary = (c, amt = 14) => { const [r, g, b] = hex(c); const k = R(-amt, amt); return toHex(r + k + R(-amt / 2, amt / 2), g + k + R(-amt / 2, amt / 2), b + k + R(-amt / 2, amt / 2)); };
  function gradAt(stops, t) { // stops: [[t,color],...]
    if (t <= stops[0][0]) return stops[0][1];
    for (let i = 1; i < stops.length; i++) if (t <= stops[i][0]) { const a = stops[i - 1], b = stops[i]; return mix(a[1], b[1], (t - a[0]) / (b[0] - a[0])); }
    return stops[stops.length - 1][1];
  }

  // ---------- 紙と紙の目 ----------
  let TOOTH = null, PAPER_TILE = null;
  function tooth() {
    if (TOOTH) return TOOTH;
    const S = 256, c = mk(S, S), x = c.getContext('2d'), im = x.createImageData(S, S), d = im.data;
    for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
      // タイル可能: 周期ノイズ
      const n = noiseP(i / 1.6, j / 1.6, S / 1.6 | 0) * 0.5 + noiseP(i / 4, j / 4, S / 4) * 0.35 + noiseP(i / 16, j / 16, S / 16) * 0.15 + rand() * 0.08;
      const a = Math.max(0, Math.min(1, (n - 0.6) * 4.5));
      const k = (j * S + i) * 4; d[k] = d[k + 1] = d[k + 2] = 0; d[k + 3] = a * 255;
    }
    x.putImageData(im, 0, 0); TOOTH = c; return c;
  }
  function paperTile(base = '#f3e8d3') {
    if (PAPER_TILE && PAPER_TILE._base === base) return PAPER_TILE;
    const S = 512, c = mk(S, S), x = c.getContext('2d'), im = x.createImageData(S, S), d = im.data, [r, g, b] = hex(base);
    for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
      const n = ((noiseP(i / 64, j / 64, 8) * 0.6 + noiseP(i / 32, j / 32, 16) * 0.4) - 0.5) * 16 + (noiseP(i / 2, j / 2, 256) - 0.5) * 14 + (rand() - 0.5) * 9;
      const k = (j * S + i) * 4; d[k] = r + n; d[k + 1] = g + n; d[k + 2] = b + n * 1.1; d[k + 3] = 255;
    }
    x.putImageData(im, 0, 0);
    // 繊維
    x.lineCap = 'round';
    for (let i = 0; i < 260; i++) {
      const px = R(S), py = R(S), a = R(TAU), l = R(4, 18);
      x.strokeStyle = rand() < 0.5 ? 'rgba(120,90,60,0.07)' : 'rgba(255,255,255,0.12)'; x.lineWidth = R(0.4, 1);
      const bx = R(-3, 3), by = R(-3, 3);
      for (const [ox, oy] of [[0, 0], [-S, 0], [0, -S], [-S, -S]]) { x.beginPath(); x.moveTo(px + ox, py + oy); x.quadraticCurveTo(px + ox + Math.cos(a) * l / 2 + bx, py + oy + Math.sin(a) * l / 2 + by, px + ox + Math.cos(a) * l, py + oy + Math.sin(a) * l); x.stroke(); }
    }
    c._base = base; PAPER_TILE = c; return c;
  }
  function paper(ctx, w, h, base) {
    ctx.save(); ctx.fillStyle = ctx.createPattern(paperTile(base), 'repeat'); ctx.fillRect(0, 0, w, h); ctx.restore();
  }
  // パステルなどを紙の目で削る（凹部に粉がのらない表現）
  function grainOut(ctx, w, h, amount = 0.5) {
    ctx.save(); ctx.globalCompositeOperation = 'destination-out'; ctx.globalAlpha = amount;
    const p = ctx.createPattern(tooth(), 'repeat'); ctx.translate(-RI(0, 255), -RI(0, 255)); ctx.fillStyle = p; ctx.fillRect(0, 0, w + 256, h + 256); ctx.restore();
  }
  function layer(w, h) { const c = mk(w, h); return { c, x: c.getContext('2d'), w, h }; }
  function blur(src, f = 8) {
    const w = src.width, h = src.height; let cur = src, cw = w, ch = h; const steps = [];
    while (cw / 2 >= w / f) { cw = Math.max(1, Math.round(cw / 2)); ch = Math.max(1, Math.round(ch / 2)); const n = mk(cw, ch), nx = n.getContext('2d'); nx.imageSmoothingQuality = 'high'; nx.drawImage(cur, 0, 0, cw, ch); steps.push(cur); cur = n; }
    while (cw < w) { const nw = Math.min(w, cw * 2), nh = Math.min(h, ch * 2); const n = mk(nw, nh), nx = n.getContext('2d'); nx.imageSmoothingQuality = 'high'; nx.drawImage(cur, 0, 0, nw, nh); cur = n; cw = nw; ch = nh; }
    return cur;
  }

  // ---------- 線のユーティリティ ----------
  // Catmull-Romで滑らかに標本化。返り値: [x,y,nx,ny]
  function smooth(pts, closed = false, step = 2) {
    const n = pts.length; if (n < 2) return pts.map(p => [p[0], p[1], 0, 0]);
    const out = []; const P = i => closed ? pts[(i + n) % n] : pts[Math.max(0, Math.min(n - 1, i))];
    const segs = closed ? n : n - 1;
    for (let i = 0; i < segs; i++) {
      const p0 = P(i - 1), p1 = P(i), p2 = P(i + 1), p3 = P(i + 2);
      const L = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]); const k = Math.max(1, Math.ceil(L / step));
      for (let s = 0; s < k; s++) {
        const t = s / k, t2 = t * t, t3 = t2 * t;
        const x = 0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3);
        const y = 0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3);
        out.push([x, y, 0, 0]);
      }
    }
    if (!closed) { const l = pts[n - 1]; out.push([l[0], l[1], 0, 0]); } else out.push([out[0][0], out[0][1], 0, 0]);
    for (let i = 0; i < out.length; i++) {
      const a = out[Math.max(0, i - 1)], b = out[Math.min(out.length - 1, i + 1)];
      let dx = b[0] - a[0], dy = b[1] - a[1]; const l = Math.hypot(dx, dy) || 1; out[i][2] = -dy / l; out[i][3] = dx / l;
    }
    return out;
  }
  function pathOf(ctx, pts, closed = true) {
    const S = smooth(pts, closed, 3); ctx.moveTo(S[0][0], S[0][1]); for (let i = 1; i < S.length; i++) ctx.lineTo(S[i][0], S[i][1]); if (closed) ctx.closePath();
  }

  // ---------- 画材1: 2B鉛筆 ----------
  function pencil(ctx, pts, o = {}) {
    const color = o.color || '#2a1f38', w = o.w ?? 1.5, alpha = o.alpha ?? 0.85, wob = o.wob ?? 1, passes = o.passes ?? 2,
      closed = !!o.closed, grain = o.grain ?? 0.35, taper = o.taper ?? 0.22, comp = o.comp;
    const P = smooth(pts, closed, 1.7); if (P.length < 2) return;
    ctx.save(); if (comp) ctx.globalCompositeOperation = comp; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = color;
    for (let p = 0; p < passes; p++) {
      const off = R(1000), fr = R(0.04, 0.09), drift = p === 0 ? 0 : R(0.3, 0.9) * wob;
      const Q = P.map((pt, i) => { const n = (noise2(i * fr + off, p * 9.3) - 0.5) * 2 * wob + drift; return [pt[0] + pt[2] * n + R(-0.18, 0.18), pt[1] + pt[3] * n + R(-0.18, 0.18)]; });
      // 端は少しはみ出す/足りない（人の手）
      let i = closed ? 0 : RI(0, 2), end = closed ? Q.length - 1 : Q.length - 1 - RI(0, 2);
      while (i < end) {
        const j = Math.min(end, i + RI(3, 8)), t = i / (Q.length - 1);
        const pr = closed ? 1 : Math.min(1, Math.min(t, 1 - t) / taper + 0.3);
        ctx.globalAlpha = Math.max(0, alpha * pr * (1 - grain * rand()) * (p ? 0.6 : 1));
        ctx.lineWidth = Math.max(0.3, w * (0.55 + 0.55 * pr) * R(0.8, 1.12) * (p ? 0.8 : 1));
        ctx.beginPath(); ctx.moveTo(Q[i][0], Q[i][1]); for (let k = i + 1; k <= j; k++) ctx.lineTo(Q[k][0], Q[k][1]); ctx.stroke();
        i = j;
      }
    }
    ctx.restore();
  }
  // ---------- 画材4: 白コンテ（かすれた明部） ----------
  function conte(ctx, pts, o = {}) {
    pencil(ctx, pts, { color: o.color || '#fffaf0', w: o.w ?? 2.4, alpha: o.alpha ?? 0.8, wob: o.wob ?? 0.8, passes: o.passes ?? 1, grain: o.grain ?? 0.75, taper: o.taper ?? 0.3, closed: o.closed, comp: o.comp });
  }
  // ---------- 画材5: ひかり色鉛筆（架空：紙に光を足す） ----------
  function hikari(ctx, pts, o = {}) {
    pencil(ctx, pts, { color: o.color || '#ffe7a8', w: o.w ?? 2, alpha: o.alpha ?? 0.7, wob: o.wob ?? 0.7, passes: o.passes ?? 2, grain: o.grain ?? 0.45, taper: o.taper ?? 0.3, closed: o.closed, comp: 'lighter' });
  }

  // ---------- 画材2: 色鉛筆（ハッチング塗り） ----------
  // pathFn(ctx) で形を作る（clip）。bounds=[x0,y0,x1,y1]
  function hatch(ctx, pathFn, o = {}) {
    const color = o.color || '#c0506a', ang = o.angle ?? -0.95, gap = o.gap ?? 3, w = o.w ?? 1.1, alpha = o.alpha ?? 0.55,
      len = o.len || [12, 34], b = o.bounds, jit = o.jitter ?? 0.6, curve = o.curve ?? 1.4, vr = o.vary ?? 10, cross = o.cross;
    ctx.save();
    if (pathFn) { ctx.beginPath(); pathFn(ctx); ctx.clip(o.rule || 'nonzero'); }
    if (o.comp) ctx.globalCompositeOperation = o.comp;
    ctx.lineCap = 'round';
    const run = (a) => {
      const cx = (b[0] + b[2]) / 2, cy = (b[1] + b[3]) / 2, rad = Math.hypot(b[2] - b[0], b[3] - b[1]) / 2 + 4;
      const ca = Math.cos(a), sa = Math.sin(a);
      const cols = [color, vary(color, vr), vary(color, vr), vary(color, vr * 1.5)];
      for (let v = -rad; v <= rad; v += gap * R(0.75, 1.25)) {
        let u = -rad - R(len[1]);
        while (u < rad) {
          const L = R(len[0], len[1]), v2 = v + R(-jit, jit) * 2;
          const x1 = cx + ca * u - sa * v, y1 = cy + sa * u + ca * v, x2 = cx + ca * (u + L) - sa * v2, y2 = cy + sa * (u + L) + ca * v2;
          const bend = R(-curve, curve);
          ctx.strokeStyle = cols[RI(0, 3)]; ctx.globalAlpha = alpha * R(0.45, 1); ctx.lineWidth = w * R(0.65, 1.35);
          ctx.beginPath(); ctx.moveTo(x1, y1); ctx.quadraticCurveTo((x1 + x2) / 2 - sa * bend, (y1 + y2) / 2 + ca * bend, x2, y2); ctx.stroke();
          u += L * R(0.7, 1.02);
        }
      }
    };
    run(ang); if (cross) run(ang + cross);
    ctx.restore();
  }

  // ---------- 画材3: ソフトパステル ----------
  // 太く柔らかいストロークを大量に。layerにまとめてから紙目で削るのが基本
  function pastelStrokes(ctx, b, o = {}) {
    const color = o.color, n = o.n ?? 200, w = o.w || [8, 22], alpha = o.alpha ?? 0.08, ang = o.angle ?? 0, angJ = o.angJ ?? 0.25,
      len = o.len || [30, 120], colorFn = o.colorFn;
    ctx.save(); ctx.lineCap = 'round'; if (o.comp) ctx.globalCompositeOperation = o.comp;
    for (let i = 0; i < n; i++) {
      const x = R(b[0], b[2]), y = R(b[1], b[3]), a = ang + R(-angJ, angJ), L = R(len[0], len[1]);
      const c = colorFn ? colorFn(x, y) : color; if (!c) continue;
      ctx.strokeStyle = vary(c, o.vary ?? 6); ctx.globalAlpha = alpha * R(0.5, 1.2); ctx.lineWidth = R(w[0], w[1]);
      const dx = Math.cos(a) * L / 2, dy = Math.sin(a) * L / 2, bend = R(-L / 8, L / 8);
      ctx.beginPath(); ctx.moveTo(x - dx, y - dy); ctx.quadraticCurveTo(x - Math.sin(a) * bend, y + Math.cos(a) * bend, x + dx, y + dy); ctx.stroke();
    }
    ctx.restore();
  }
  // やわらかい光の塊（パステルの粉）
  function glow(ctx, x, y, r, color, alpha = 0.5, comp) {
    ctx.save(); if (comp) ctx.globalCompositeOperation = comp;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, rgba(color, alpha)); g.addColorStop(0.45, rgba(color, alpha * 0.45)); g.addColorStop(1, rgba(color, 0));
    ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2); ctx.restore();
  }
  function dust(ctx, x, y, r, color, n = 80, alpha = 0.35, comp) {
    ctx.save(); if (comp) ctx.globalCompositeOperation = comp; ctx.fillStyle = color;
    for (let i = 0; i < n; i++) { const a = R(TAU), d = Math.pow(rand(), 0.6) * r; ctx.globalAlpha = alpha * R(0.3, 1) * (1 - d / r * 0.7); const s = R(0.6, 2.2); ctx.fillRect(x + Math.cos(a) * d, y + Math.sin(a) * d, s, s * R(0.5, 1.4)); }
    ctx.restore();
  }

  // ---------- 90年代アニメのキラ ----------
  function sparkle(ctx, x, y, r, color = '#fffdf2', o = {}) {
    const rot = o.rot ?? R(-0.2, 0.2);
    for (let k = 0; k < 4; k++) {
      const a = rot + k * PI / 2, L = r * (k % 2 ? 0.62 : 1);
      hikari(ctx, [[x, y], [x + Math.cos(a) * L * 0.5 + R(-0.5, 0.5), y + Math.sin(a) * L * 0.5], [x + Math.cos(a) * L, y + Math.sin(a) * L]], { color, w: Math.max(0.8, r / 9), alpha: o.alpha ?? 0.85, passes: 1, taper: 0.5, grain: 0.2, wob: 0.3 });
    }
    glow(ctx, x, y, r * 0.55, color, o.ga ?? 0.55, 'lighter');
  }

  // ---------- 形のパーツ ----------
  function ellipse(cx, cy, rx, ry, rot = 0, n = 26, wob = 0) {
    const pts = [], c = Math.cos(rot), s = Math.sin(rot), off = R(100);
    for (let i = 0; i < n; i++) { const a = i / n * TAU, k = 1 + (wob ? (noise2(Math.cos(a) * 1.3 + off, Math.sin(a) * 1.3) - 0.5) * wob : 0); const x = Math.cos(a) * rx * k, y = Math.sin(a) * ry * k; pts.push([cx + x * c - y * s, cy + x * s + y * c]); }
    return pts;
  }
  function capsule(x1, y1, x2, y2, r1, r2, n = 7) {
    const a = Math.atan2(y2 - y1, x2 - x1), pts = [];
    for (let i = 0; i <= n; i++) { const t = a + PI / 2 + i / n * PI; pts.push([x1 + Math.cos(t) * r1, y1 + Math.sin(t) * r1]); }
    for (let i = 0; i <= n; i++) { const t = a - PI / 2 + i / n * PI; pts.push([x2 + Math.cos(t) * r2, y2 + Math.sin(t) * r2]); }
    return pts;
  }
  function leaf(x, y, len, wid, ang, n = 6) { // 根元(x,y)から ang 方向へ
    const ca = Math.cos(ang), sa = Math.sin(ang), pts = [];
    for (let i = 0; i <= n; i++) { const t = i / n, ww = Math.sin(t * PI) * wid * (1 - t * 0.25); pts.push([x + ca * len * t - sa * ww, y + sa * len * t + ca * ww]); }
    for (let i = n - 1; i >= 1; i--) { const t = i / n, ww = Math.sin(t * PI) * wid * (1 - t * 0.25); pts.push([x + ca * len * t + sa * ww, y + sa * len * t - ca * ww]); }
    return pts;
  }
  function bbox(pts, pad = 0) { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (const p of pts) { if (p[0] < a) a = p[0]; if (p[1] < b) b = p[1]; if (p[0] > c) c = p[0]; if (p[1] > d) d = p[1]; } return [a - pad, b - pad, c + pad, d + pad]; }
  const tf = (pts, ox, oy, k, flip = 1) => pts.map(p => [ox + p[0] * k * flip, oy + p[1] * k]);

  // ---------- セル塗りのパーツ（色鉛筆＋鉛筆＋コンテ） ----------
  // part: {pts, fill, shade, hi, line, noLine, hair, hatchAng}
  // light: [lx,ly] 光の方向（光源へ向かう単位ベクトル）
  function cel(ctx, part, k, light = [-0.6, -0.8], sty = {}) {
    const pts = part.pts, b = bbox(pts, 2), size = Math.max(b[2] - b[0], b[3] - b[1]);
    const path = c => pathOf(c, pts, true);
    const backlit = sty.backlit;
    const fill = backlit ? (part.bfill || sty.bfill || '#3a2456') : part.fill;
    const shade = backlit ? mix(fill, '#140b22', 0.45) : (part.shade || mix(part.fill, '#2b1d48', 0.42));
    // 下地（薄い面塗り）
    ctx.save(); ctx.beginPath(); path(ctx); ctx.globalAlpha = sty.baseA ?? 0.68; ctx.fillStyle = fill; ctx.fill(); ctx.restore();
    // 色鉛筆の重ね
    const gap = Math.max(1.6, Math.min(3.2, size / 14)), L = [size * 0.18 + 3, size * 0.5 + 6];
    hatch(ctx, path, { color: fill, angle: part.hatchAng ?? (sty.hatchAng ?? -0.9) + R(-0.15, 0.15), gap, w: Math.max(0.7, k * 0.9), alpha: 0.5, len: L, bounds: b, vary: 12 });
    // セル影（光と反対側）
    const so = size * (part.shadeAmt ?? 0.2), ox = light[0] * so, oy = light[1] * so;
    ctx.save(); ctx.beginPath(); path(ctx); ctx.clip();
    ctx.beginPath(); ctx.rect(b[0] - 50, b[1] - 50, b[2] - b[0] + 100, b[3] - b[1] + 100); pathOf(ctx, pts.map(p => [p[0] + ox, p[1] + oy]), true); ctx.clip('evenodd');
    ctx.globalAlpha = backlit ? 0.9 : 0.5; ctx.fillStyle = shade; ctx.fillRect(b[0] - 5, b[1] - 5, b[2] - b[0] + 10, b[3] - b[1] + 10);
    ctx.restore();
    hatch(ctx, c => { path(c); }, { color: shade, angle: 0.75, gap: gap * 1.1, w: Math.max(0.6, k * 0.85), alpha: 0.34, len: L, bounds: b, vary: 8 });
    // 影側にもう一度、影色の斜線（セル影の境目を色鉛筆で）
    ctx.save(); ctx.beginPath(); path(ctx); ctx.clip(); ctx.beginPath(); ctx.rect(b[0] - 50, b[1] - 50, b[2] - b[0] + 100, b[3] - b[1] + 100); pathOf(ctx, pts.map(p => [p[0] + ox, p[1] + oy]), true); ctx.clip('evenodd');
    hatch(ctx, null, { color: shade, angle: -0.4, gap: gap * 0.9, w: Math.max(0.6, k * 0.9), alpha: 0.5, len: L, bounds: b, vary: 10 }); ctx.restore();
    // ハイライト（光側の小さな面）
    if (!backlit && part.hi !== false) {
      const ho = size * 0.16;
      ctx.save(); ctx.beginPath(); path(ctx); ctx.clip(); ctx.beginPath(); pathOf(ctx, pts.map(p => [p[0] - light[0] * ho * 0.4 + light[0] * size * 0.05, p[1] - light[1] * ho * 0.4 + light[1] * size * 0.05]).map((p, i, A) => { const cx = (b[0] + b[2]) / 2, cy = (b[1] + b[3]) / 2; return [cx + (p[0] - cx) * 0.72 + light[0] * size * 0.12, cy + (p[1] - cy) * 0.72 + light[1] * size * 0.12]; }), true); ctx.clip();
      ctx.globalAlpha = 0.33; ctx.fillStyle = part.hi || mix(fill, '#fff6e0', 0.55); ctx.fillRect(b[0], b[1], b[2] - b[0], b[3] - b[1]); ctx.restore();
    }
  }
  function outline(ctx, part, k, light, sty = {}) {
    if (part.noLine) return;
    const lw = (sty.lineW ?? 1.25) * Math.max(0.7, Math.min(1.6, k)) * (part.lineMul ?? 1);
    pencil(ctx, part.pts, { closed: true, color: part.line || sty.line || '#2a1838', w: lw, alpha: 0.85, wob: Math.max(0.4, k * 0.55), passes: sty.passes ?? 2, grain: 0.3 });
    // リムライト：光に向いた輪郭だけを白コンテ/ひかりでなぞる
    if (sty.rim) {
      const S = smooth(part.pts, true, 2); let run = [];
      const flush = () => { if (run.length > 3) (sty.backlit ? hikari : conte)(ctx, run, { color: sty.rim, w: Math.max(1, k * (sty.backlit ? 1.6 : 1.1)), alpha: sty.backlit ? 0.9 : 0.55, passes: 1 }); run = []; };
      for (const p of S) { const d = -(p[2] * light[0] + p[3] * light[1]); if (d > (sty.rimTh ?? 0.35)) run.push([p[0] - p[2] * 0.8, p[1] - p[3] * 0.8]); else flush(); }
      flush();
    }
  }
  function eye(ctx, x, y, r, o = {}) {
    ctx.save();
    if (o.white !== false) { ctx.beginPath(); ctx.ellipse(x, y, r, r * (o.ry ?? 1.15), 0, 0, TAU); ctx.fillStyle = '#fffaf0'; ctx.globalAlpha = 0.95; ctx.fill(); }
    ctx.beginPath(); ctx.ellipse(x + r * 0.15, y + r * 0.05, r * 0.68, r * 0.82, 0, 0, TAU); ctx.fillStyle = o.iris || '#2a1838'; ctx.globalAlpha = 1; ctx.fill();
    if (o.iris2) { ctx.beginPath(); ctx.ellipse(x + r * 0.15, y + r * 0.35, r * 0.5, r * 0.38, 0, 0, TAU); ctx.fillStyle = o.iris2; ctx.globalAlpha = 0.8; ctx.fill(); }
    ctx.globalAlpha = 1; ctx.fillStyle = '#fffef6';
    ctx.beginPath(); ctx.ellipse(x - r * 0.12, y - r * 0.32, r * 0.3, r * 0.26, -0.4, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(x + r * 0.38, y + r * 0.38, r * 0.13, 0, TAU); ctx.fill();
    ctx.restore();
    pencil(ctx, ellipse(x, y, r, r * (o.ry ?? 1.15), 0, 14), { closed: true, w: Math.max(0.8, r * 0.22), alpha: 0.9, passes: 1, wob: 0.25 });
  }

  // ---------- シルエット（合成した形の外周だけを光らせる） ----------
  function silhouette(src, o = {}) {
    const w = src.width, h = src.height, L = layer(w, h), x = L.x, col = o.color || '#ffd27a', r = o.r ?? 2.5;
    // 光の縁
    x.save(); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; x.drawImage(src, Math.cos(a) * r, Math.sin(a) * r); } x.globalCompositeOperation = 'source-in'; x.fillStyle = col; x.fillRect(0, 0, w, h); x.restore();
    x.save(); x.globalCompositeOperation = 'destination-out'; x.drawImage(src, 0, 0); x.restore();
    const out = layer(w, h);
    if (o.glow !== false) { out.x.globalAlpha = o.glowA ?? 0.8; out.x.globalCompositeOperation = 'lighter'; out.x.drawImage(blur(L.c, 8), 0, 0); out.x.drawImage(blur(L.c, 4), 0, 0); out.x.globalCompositeOperation = 'source-over'; out.x.globalAlpha = 1; }
    // 中身（うすい光の塗り＋ハッチ）
    if (o.fillA) { const F = layer(w, h); F.x.drawImage(src, 0, 0); F.x.globalCompositeOperation = 'source-in'; F.x.fillStyle = rgba(o.fill || col, o.fillA); F.x.fillRect(0, 0, w, h); F.x.globalCompositeOperation = 'source-atop'; hatch(F.x, null, { color: o.fill || col, gap: 4, w: 1.4, alpha: 0.35, bounds: [0, 0, w, h], len: [20, 60] }); out.x.drawImage(F.c, 0, 0); }
    out.x.drawImage(L.c, 0, 0);
    grainOut(out.x, w, h, o.grain ?? 0.35);
    return out.c;
  }

  // ---------- 手書き文字 ----------
  let FONT = '"Klee One", "Hiragino Maru Gothic ProN", "Yu Gothic", "Noto Sans CJK JP", sans-serif';
  const setFont = f => { FONT = f; };
  function font(px, weight = 600) { return `${weight} ${px}px ${FONT}`; }
  // 鉛筆で書いたような文字（数回なぞる）
  function write(ctx, text, x, y, px, o = {}) {
    ctx.save(); ctx.font = font(px, o.weight ?? 600); ctx.textAlign = o.align || 'left'; ctx.textBaseline = o.base || 'alphabetic';
    const col = o.color || '#2a1838', passes = o.passes ?? 2, ga = ctx.globalAlpha;
    if (o.halo) { ctx.globalAlpha = 0.85 * ga; ctx.strokeStyle = o.halo; ctx.lineWidth = px * (o.haloW ?? 0.22); ctx.lineJoin = 'round'; ctx.strokeText(text, x, y); }
    for (let p = 0; p < passes; p++) { ctx.globalAlpha = ga * (o.alpha ?? 0.92) * (p ? 0.45 : 1); ctx.fillStyle = col; ctx.fillText(text, x + (p ? R(-0.7, 0.7) : 0), y + (p ? R(-0.7, 0.7) : 0)); }
    ctx.restore();
  }
  function wrap(ctx, text, maxW, px, weight = 600) {
    ctx.save(); ctx.font = font(px, weight); const lines = [];
    for (const para of text.split('\n')) { let cur = ''; for (const ch of para) { if (ctx.measureText(cur + ch).width > maxW && cur) { if ('、。」』）！？ー'.includes(ch)) { cur += ch; lines.push(cur); cur = ''; continue; } lines.push(cur); cur = ch; } else cur += ch; } lines.push(cur); }
    ctx.restore(); return lines;
  }

  return { setFactory, mk, track, sweep, collect, release, PI, TAU, seed, rand, R, RI, pick, gauss, noise2, fbm, hex, rgba, mix, vary, gradAt,
    tooth, paper, paperTile, silhouette, noiseP, grainOut, layer, blur, smooth, pathOf, pencil, conte, hikari, hatch, pastelStrokes, glow, dust,
    sparkle, ellipse, capsule, leaf, bbox, tf, cel, outline, eye, setFont, font, write, wrap };
})();
if (typeof module !== 'undefined') module.exports = AT;
