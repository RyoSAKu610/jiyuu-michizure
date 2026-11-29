// =====================================================================
//  WORLD — 背景画・小道具・障害物・敵・檻（ぜんぶ手描きの画材で）
// =====================================================================
const WD = (() => {
  const { R, RI, PI, TAU, pick, mix, rgba, vary, gradAt, layer, pencil, conte, hikari, hatch, pastelStrokes, glow, dust, sparkle, ellipse: E, capsule: CAP, leaf: LF, pathOf, grainOut, blur, fbm, noise2 } = AT;
  const W = 1600, H = 900;
  const INK = '#2a1838';
  // 解像度スケール（書き出し用に2倍でも描ける）
  let SC = 1;
  const setScale = v => { SC = v; };
  function lay(w, h) { const L = AT.layer(Math.ceil(w * SC), Math.ceil(h * SC)); L.x.scale(SC, SC); L.w = w; L.h = h; return L; }
  function put(x, img, dx, dy) { x.drawImage(img, dx, dy, img.width / SC, img.height / SC); }

  // ---------- 汎用：スプライト化 ----------
  function spr(w, h, ax, ay, fn, grain = 0.2) {
    const L = lay(w, h); L.x.save(); L.x.translate(ax, ay); fn(L.x); L.x.restore(); if (grain) grainOut(L.x, w, h, grain);
    return { c: L.c, ax, ay, w, h };
  }
  function fillShape(x, pts, col, o = {}) { // 色鉛筆で塗って鉛筆で縁取る
    const b = AT.bbox(pts, 2);
    x.save(); x.beginPath(); pathOf(x, pts, true); x.globalAlpha = o.baseA ?? 0.72; x.fillStyle = col; x.fill(); x.restore();
    hatch(x, c => pathOf(c, pts, true), { color: col, angle: o.ang ?? -0.9, gap: o.gap ?? 2.6, w: o.w ?? 1.1, alpha: 0.5, bounds: b, len: o.len || [10, 30] });
    if (o.shade) { const so = o.so ?? 0.18, s = Math.max(b[2] - b[0], b[3] - b[1]) * so, lx = o.light ? o.light[0] : -0.6, ly = o.light ? o.light[1] : -0.8;
      x.save(); x.beginPath(); pathOf(x, pts, true); x.clip(); x.beginPath(); x.rect(b[0] - 60, b[1] - 60, b[2] - b[0] + 120, b[3] - b[1] + 120); pathOf(x, pts.map(p => [p[0] + lx * s, p[1] + ly * s]), true); x.clip('evenodd');
      x.globalAlpha = 0.55; x.fillStyle = o.shade; x.fillRect(b[0], b[1], b[2] - b[0], b[3] - b[1]); x.globalAlpha = 1; hatch(x, null, { color: o.shade, angle: 0.7, gap: 2.4, w: 1, alpha: 0.5, bounds: b }); x.restore(); }
    if (o.line !== false) pencil(x, pts, { closed: true, w: o.lw ?? 1.4, color: o.line || INK, alpha: o.la ?? 0.85, wob: o.wob ?? 0.8 });
  }
  const poly = (...a) => { const p = []; for (let i = 0; i < a.length; i += 2) p.push([a[i], a[i + 1]]); return p; };
  const rect = (x0, y0, w, h, j = 0) => [[x0 + R(-j, j), y0 + R(-j, j)], [x0 + w + R(-j, j), y0 + R(-j, j)], [x0 + w + R(-j, j), y0 + h + R(-j, j)], [x0 + R(-j, j), y0 + h + R(-j, j)]];
  function rockPts(cx, cy, rw, rh, n = 9) { const p = []; for (let i = 0; i < n; i++) { const a = PI + i / (n - 1) * PI, k = R(0.8, 1.1); p.push([cx + Math.cos(a) * rw * k, cy + Math.sin(a) * rh * k]); } p.push([cx + rw * 0.9, cy + R(-2, 2)], [cx - rw * 0.9, cy + R(-2, 2)]); return p; }

  // ---------- 汎用：空・雲・山・地面・光 ----------
  function sky(x, stops, o = {}) {
    const w = o.w || W, h = o.h || H, L = lay(w, h);
    for (let y = 0; y < h; y += 4) { L.x.fillStyle = gradAt(stops, y / h); L.x.fillRect(0, y, w, 5); }
    pastelStrokes(L.x, [-40, -20, w + 40, h + 20], { n: o.n ?? 2600, w: [10, 30], alpha: 0.13, len: [80, 260], angle: o.angle ?? 0, angJ: 0.12, colorFn: (px, py) => vary(gradAt(stops, Math.max(0, Math.min(1, (py + R(-30, 30)) / h))), 10) });
    const b = blur(L.c, 8); L.x.globalAlpha = 0.55; put(L.x, b, 0, 0); L.x.globalAlpha = 1;
    pastelStrokes(L.x, [-40, -20, w + 40, h + 20], { n: (o.n ?? 2600) * 0.4, w: [3, 9], alpha: 0.16, len: [40, 140], angle: (o.angle ?? 0) + 0.04, angJ: 0.1, colorFn: (px, py) => vary(gradAt(stops, Math.max(0, Math.min(1, py / h))), 16) });
    grainOut(L.x, w, h, o.grain ?? 0.16); put(x, L.c, 0, 0);
  }
  // 90年代アニメ風の入道雲：ひとつひとつの“もこ”にセル影、外周にひかりの縁、うすい下描き
  function cumulus(x, cx, cy, w, h, o = {}) {
    const pal = Object.assign({ light: '#fff3e8', mid: '#f4cfd0', shadow: '#9a7bc0', deep: '#6a5a9e', rim: '#ffe6a8' }, o.pal || {});
    const lt = o.light || [-0.5, -0.85], C0 = [], n = o.n || Math.round(w / 46) + 5;
    for (let i = 0; i < n; i++) { const t = i / (n - 1), env = h * Math.pow(Math.sin(PI * (0.06 + 0.88 * t)), 0.8), r = R(0.3, 0.42) * env + h * 0.07; C0.push([cx + (t - 0.5) * w * (0.72 + 0.28 * env / h), cy - env + r * 0.95, r]); }
    for (let i = 0; i < n; i++) { const t = R(0.15, 0.85), env = h * Math.pow(Math.sin(PI * t), 0.8); C0.push([cx + (t - 0.5) * w * 0.8, cy - env * 0.5, env * 0.48]); }
    const tall = o.tall ?? 0.6; for (let i = 0; i < Math.round(tall * 6); i++) { const r = h * R(0.22, 0.32) * (1 - i * 0.1); C0.push([cx + R(-w * 0.14, w * 0.14) + (o.lean || 0) * i, cy - h * 0.95 - i * h * 0.24 * tall, r]); }
    const circles = C0.slice();
    for (const [a, b, r] of C0) if (b - r < cy - h * 0.25) for (let j = 0; j < 3; j++) { const ang = R(-PI * 0.95, -PI * 0.05), r2 = r * R(0.28, 0.46); circles.push([a + Math.cos(ang) * (r - r2 * 0.45), b + Math.sin(ang) * (r - r2 * 0.45), r2]); }
    return puffs(x, circles, cy, pal, lt, Object.assign({ h }, o));
  }
  // もこもこの集まりを描く（雲・雲の生き物）
  function puffs(x, circles, cy, pal, lt, o = {}) {
    circles.sort((p, q) => (p[1] - p[2] * 0.3) - (q[1] - q[2] * 0.3));
    let bx0 = 1e9, by0 = 1e9, bx1 = -1e9, by1 = -1e9; for (const [a, b, r] of circles) { bx0 = Math.min(bx0, a - r); by0 = Math.min(by0, b - r); bx1 = Math.max(bx1, a + r); by1 = Math.max(by1, b + r); }
    const flat = cy != null; if (!flat) cy = by1; const h = o.h || (cy - by0);
    const pad = 40, ox = bx0 - pad, oy = by0 - pad, lw = bx1 - bx0 + pad * 2, lh = cy - by0 + pad * 2, base = cy - oy;
    const disc = (c, a, b, r, dx = 0, dy = 0) => { c.moveTo(a - ox + dx + r, b - oy + dy); c.arc(a - ox + dx, b - oy + dy, r, 0, TAU); };
    const S = lay(lw, lh); S.x.beginPath(); for (const [a, b, r] of circles) disc(S.x, a, b, r); S.x.fill(); S.x.globalCompositeOperation = 'destination-out'; S.x.fillRect(0, base, lw, lh);
    const C = lay(lw, lh), cx2 = C.x;
    // まず全体を影色 → もこごとに光の当たるレンズ形を重ねる（奥から手前へ）
    put(cx2, S.c, 0, 0); cx2.globalCompositeOperation = 'source-in'; cx2.fillStyle = pal.shadow; cx2.fillRect(0, 0, lw, lh); cx2.globalCompositeOperation = 'source-over';
    for (const [a, b, r] of circles) {
      const tt = Math.max(0, Math.min(1, (b - (cy - h * 1.3)) / (h * 1.4)));
      cx2.save(); cx2.beginPath(); cx2.rect(0, 0, lw, base); cx2.clip();
      cx2.beginPath(); disc(cx2, a, b, r); cx2.clip(); cx2.beginPath(); disc(cx2, a, b, r * 0.97, lt[0] * r * 0.3, lt[1] * r * 0.3); cx2.fillStyle = mix(pal.light, pal.mid, tt); cx2.fill();
      cx2.restore();
    }
    cx2.globalCompositeOperation = 'source-atop';
    pastelStrokes(cx2, [0, 0, lw, base], { n: lw * lh / 420, w: [5, 14], alpha: 0.1, len: [20, 60], angJ: 1.4, colorFn: () => pick([pal.light, pal.mid, pal.light]) });
    // 雲全体の影側
    const Sh = lay(lw, lh); put(Sh.x, S.c, 0, 0); Sh.x.globalCompositeOperation = 'destination-out'; Sh.x.beginPath(); const d = h * (o.shadeD ?? 0.24); for (const [a, b, r] of circles) disc(Sh.x, a, b, r, lt[0] * d, lt[1] * d); Sh.x.fill();
    Sh.x.globalCompositeOperation = 'source-in'; Sh.x.fillStyle = pal.shadow; Sh.x.fillRect(0, 0, lw, lh); Sh.x.globalCompositeOperation = 'source-atop'; hatch(Sh.x, null, { color: pal.deep, angle: -0.6, gap: 3.2, w: 1.3, alpha: 0.3, bounds: [0, 0, lw, lh], len: [16, 44] });
    cx2.globalAlpha = o.shA ?? 0.62; put(cx2, Sh.c, 0, 0); cx2.globalAlpha = 1;
    // 底のたいらな影（波うつ境目）
    cx2.save(); cx2.beginPath(); cx2.moveTo(0, lh); for (let xx = 0; xx <= lw; xx += 14) cx2.lineTo(xx, base - h * (flat ? 0.09 : 0.03) + Math.sin(xx * 0.05 + R(6)) * h * 0.03 + R(-2, 2)); cx2.lineTo(lw, lh); cx2.closePath(); cx2.fillStyle = pal.deep; cx2.globalAlpha = 0.55; cx2.fill(); cx2.restore();
    cx2.globalCompositeOperation = 'source-over';
    // 縁の光と下描き
    for (let i = 0; i < circles.length; i++) {
      const [a, b, r] = circles[i]; let run = [], sk = [];
      for (let s2 = 0; s2 <= 40; s2++) {
        const ang = s2 / 40 * TAU, px = a + Math.cos(ang) * r, py = b + Math.sin(ang) * r; let inside = py > cy - 1;
        for (let j = 0; j < circles.length && !inside; j++) if (j !== i && Math.hypot(px - circles[j][0], py - circles[j][1]) < circles[j][2] * 0.985) inside = true;
        const facing = Math.cos(ang) * lt[0] + Math.sin(ang) * lt[1];
        if (!inside) sk.push([px - ox, py - oy]); else { if (sk.length > 2) pencil(cx2, sk, { w: 1, alpha: 0.16, passes: 1, color: pal.deep }); sk = []; }
        if (!inside && facing > 0.05) run.push([px - ox - Math.cos(ang) * 2.2, py - oy - Math.sin(ang) * 2.2]); else { if (run.length > 2) hikari(cx2, run, { color: pal.rim, w: o.rimW ?? 2.6, alpha: 0.7, passes: 2 }); run = []; }
      }
      if (run.length > 2) hikari(cx2, run, { color: pal.rim, w: o.rimW ?? 2.6, alpha: 0.7, passes: 2 });
      if (sk.length > 2) pencil(cx2, sk, { w: 1, alpha: 0.16, passes: 1, color: pal.deep });
    }
    grainOut(cx2, lw, lh, 0.14);
    if (o.glow) { x.save(); x.globalCompositeOperation = 'lighter'; x.globalAlpha = o.glow; put(x, blur(C.c, 8), ox, oy); x.restore(); }
    x.save(); x.globalAlpha = o.alpha ?? 1; put(x, C.c, ox, oy); x.restore();
    return circles;
  }
  function ridgeLine(x0, x1, y0, amp, freq, step = 8, seedOff = R(100), sharp = 0) {
    const p = []; for (let xx = x0; xx <= x1 + step; xx += step) { let n = fbm(xx * freq + seedOff, seedOff, 4); if (sharp) n = 1 - Math.abs(n * 2 - 1) * sharp + n * (1 - sharp); p.push([xx, y0 - n * amp]); } return p;
  }
  function ridge(x, pts, bottom, col, o = {}) {
    const poly = pts.concat([[pts[pts.length - 1][0], bottom], [pts[0][0], bottom]]);
    const L = lay(W, H); L.x.beginPath(); pathOf(L.x, poly, true); L.x.fillStyle = col; L.x.globalAlpha = o.baseA ?? 0.9; L.x.fill(); L.x.globalAlpha = 1;
    L.x.globalCompositeOperation = 'source-atop';
    if (o.grad) { const g = L.x.createLinearGradient(0, Math.min(...pts.map(p => p[1])), 0, bottom); g.addColorStop(0, rgba(o.grad[0], 0)); g.addColorStop(1, rgba(o.grad[1], o.grad[2] ?? 0.6)); L.x.fillStyle = g; L.x.fillRect(0, 0, W, H); }
    hatch(L.x, null, { color: o.hatch || col, angle: o.ang ?? -1.05, gap: o.gap ?? 3.2, w: o.hw ?? 1.2, alpha: o.ha ?? 0.4, bounds: [0, Math.min(...pts.map(p => p[1])) - 5, W, bottom], len: [14, 46], vary: 14 });
    L.x.globalCompositeOperation = 'source-over';
    if (o.rim) hikari(L.x, pts.map(p => [p[0], p[1] + 1.5]), { color: o.rim, w: o.rimW ?? 2, alpha: o.rimA ?? 0.6, passes: 1 });
    if (o.line) pencil(L.x, pts, { w: 1.2, alpha: o.line, passes: 1, color: o.lineC || INK });
    grainOut(L.x, W, H, 0.16); put(x, L.c, 0, 0);
  }
  function groundBand(x, y0, y1, stops, o = {}) {
    const L = lay(W, H);
    for (let y = y0; y < y1; y += 3) { L.x.fillStyle = gradAt(stops, (y - y0) / (y1 - y0)); L.x.fillRect(0, y, W, 4); }
    L.x.save(); L.x.beginPath(); L.x.rect(0, y0, W, y1 - y0); L.x.clip();
    // 遠近のある横ストローク（手前ほど太く長く）
    for (let i = 0; i < (o.n ?? 2600); i++) { const t = Math.pow(R(1), 0.9), y = y0 + t * (y1 - y0), sc = 0.3 + t * 1.8; L.x.strokeStyle = vary(gradAt(stops, t), 22); L.x.globalAlpha = R(0.1, 0.28); L.x.lineWidth = R(1.5, 6) * sc; L.x.lineCap = 'round'; const xx = R(-50, W + 50), l = R(16, 80) * sc; L.x.beginPath(); L.x.moveTo(xx, y); L.x.quadraticCurveTo(xx + l / 2, y + R(-2, 2) * sc, xx + l, y + R(-2, 2) * sc); L.x.stroke(); }
    // 色鉛筆のむら（パッチ状のハッチ）
    for (let i = 0; i < (o.patches ?? 26); i++) { const t = R(0.05, 1), py = y0 + t * (y1 - y0), px = R(W), rw = R(60, 200) * (0.5 + t), rh = R(8, 26) * (0.5 + t), col = vary(gradAt(stops, Math.min(1, t + R(-0.1, 0.2))), 20); hatch(L.x, c => c.ellipse(px, py, rw, rh, 0, 0, TAU), { color: col, bounds: [px - rw, py - rh, px + rw, py + rh], gap: 2.6, alpha: 0.35, angle: R(-0.4, 0.4) - 0.1 + (R(1) < 0.5 ? PI / 2.3 : 0), len: [10, 30] }); }
    // 消失点へ向かう畝
    if (o.rows) for (let i = -o.rows; i <= o.rows; i++) { const vx = W * 0.6, x1 = vx + i * 160; pencil(L.x, [[vx + i * 6, y0 + 2], [x1, y1 + 10]], { w: 1.4, alpha: 0.18, passes: 1, color: o.rowCol || '#5a3a2a' }); }
    // 小石・草（手前ほど大きい）
    for (let i = 0; i < (o.marks ?? 160); i++) { const t = Math.pow(R(1), 0.7), y = y0 + t * (y1 - y0), sc = 0.4 + t * 1.4, xx = R(W); if (R(1) < 0.5) { L.x.beginPath(); L.x.ellipse(xx, y, R(2, 5) * sc, R(1.2, 3) * sc, 0, 0, TAU); L.x.fillStyle = mix(gradAt(stops, t), '#1a1028', 0.45); L.x.globalAlpha = 0.6; L.x.fill(); L.x.globalAlpha = 1; conte(L.x, [[xx - 2 * sc, y - 1.5 * sc], [xx + 1 * sc, y - 2.4 * sc]], { w: 1.2 * sc, alpha: 0.4 }); } else pencil(L.x, [[xx, y], [xx + R(-3, 3), y - R(5, 12) * sc]], { w: 1.1 * sc, passes: 1, alpha: 0.45, color: mix(gradAt(stops, t), '#1a1028', 0.5) }); }
    L.x.restore();
    // 手前を少し暗く・地平線に光
    const g = L.x.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.6, 'rgba(0,0,0,0)'); g.addColorStop(1, rgba(o.shadow || '#1a0e2a', 0.35)); L.x.globalCompositeOperation = 'source-atop'; L.x.fillStyle = g; L.x.fillRect(0, y0, W, y1 - y0); L.x.globalCompositeOperation = 'source-over';
    if (o.rim) hikari(L.x, [[0, y0 + 1], [W / 2, y0 + 1.5], [W, y0 + 1]], { color: o.rim, w: 2, alpha: 0.5, passes: 1 });
    grainOut(L.x, W, H, 0.14); put(x, L.c, 0, 0);
  }
  const rand01 = () => R(1);
  function rays(x, cx, cy, n, len, col, o = {}) {
    const L = lay(W, H); L.x.globalCompositeOperation = 'lighter';
    for (let i = 0; i < n; i++) { const a = (o.a0 ?? 0) + R(o.spread ?? TAU), wd = R(0.015, 0.06); L.x.beginPath(); L.x.moveTo(cx, cy); L.x.lineTo(cx + Math.cos(a - wd) * len, cy + Math.sin(a - wd) * len); L.x.lineTo(cx + Math.cos(a + wd) * len, cy + Math.sin(a + wd) * len); L.x.closePath(); const g = L.x.createRadialGradient(cx, cy, 0, cx, cy, len); g.addColorStop(0, rgba(col, o.a ?? 0.16)); g.addColorStop(1, rgba(col, 0)); L.x.fillStyle = g; L.x.fill(); }
    const b = blur(L.c, 4); grainOut(b.getContext('2d'), W, H, 0.4); x.save(); x.globalCompositeOperation = 'lighter'; put(x, b, 0, 0); x.restore();
  }
  function stars(x, n, b, o = {}) {
    for (let i = 0; i < n; i++) { const px = R(b[0], b[2]), py = R(b[1], b[3]); const f = o.fade ? Math.max(0, 1 - (py - b[1]) / (b[3] - b[1])) : 1; x.globalAlpha = R(0.3, 0.9) * f; x.fillStyle = pick(['#fffaf0', '#ffe9c8', '#d8e8ff']); const s = R(0.8, 2.2); x.fillRect(px, py, s, s); }
    x.globalAlpha = 1; for (let i = 0; i < (o.sp ?? 8); i++) sparkle(x, R(b[0], b[2]), R(b[1], b[1] + (b[3] - b[1]) * 0.6), R(5, 12), '#fffaf0', { ga: 0.3 });
  }
  // 遠景のシルエット生き物（恐竜カメオ用）
  function cameo(x, type, cx, cy, k, col, o = {}) {
    const def = SP.DEF[type], b = def.box, m = 10, w = (b[2] - b[0]) * k + m * 2, h = (b[3] - b[1]) * k + m * 2, S = lay(w, h);
    SP.solid(S.x, type, o.ph ?? 0.15, m - b[0] * k, m - b[1] * k, k, { flip: o.flip });
    S.x.globalCompositeOperation = 'source-in'; S.x.fillStyle = col; S.x.fillRect(0, 0, w, h); S.x.globalCompositeOperation = 'source-over';
    if (o.rim) { const sil = AT.silhouette(S.c, { color: o.rim, r: 1.6, glowA: 0.4 }); put(S.x, sil, 0, 0); }
    grainOut(S.x, w, h, 0.25);
    x.save(); x.globalAlpha = o.alpha ?? 1; if (o.soft) { put(x, blur(S.c, 6), cx - (m - b[0] * k), cy - (m - b[1] * k)); x.globalAlpha *= 0.5; } put(x, S.c, cx - (m - b[0] * k), cy - (m - b[1] * k)); x.restore();
  }
  function sweat(x, cx, cy, s) { // アニメの汗マーク
    const p = [[cx, cy - s], [cx + s * 0.55, cy + s * 0.2], [cx, cy + s * 0.6], [cx - s * 0.55, cy + s * 0.2]];
    x.save(); x.beginPath(); pathOf(x, p, true); x.fillStyle = '#8fd8ff'; x.globalAlpha = 0.9; x.fill(); x.restore(); pencil(x, p, { closed: true, w: 1.2, passes: 1, color: '#1d3a6a' }); conte(x, [[cx - s * 0.15, cy - s * 0.2], [cx - s * 0.25, cy + s * 0.15]], { w: 1.4 });
  }
  function sauropod(x, cx, cy, s, col, o = {}) {
    const P = [], f = o.flip ? -1 : 1, T = (a, b) => [cx + a * s * f, cy + b * s];
    const body = E(0, -40, 46, 26, 0, 28).map(p => T(p[0], p[1]));
    const neck = SP.tube([[30, -50], [52, -84], [66, -120], [74, -140]], 10, 6).map(p => T(p[0], p[1]));
    const head = E(80, -142, 11, 7, 0.2, 14).map(p => T(p[0], p[1]));
    const tail = SP.tube([[-36, -44], [-80, -40], [-130, -26]], 13, 2).map(p => T(p[0], p[1]));
    const legs = [[-24, -22], [-10, -20], [18, -20], [30, -22]].map(([a, b]) => CAP(a, b, a + R(-2, 2), 0, 8, 7).map(p => T(p[0], p[1])));
    x.save(); x.fillStyle = col; for (const sh of [tail, body, neck, head, ...legs]) { x.beginPath(); pathOf(x, sh, true); x.fill(); } x.restore();
    if (o.rim) for (const sh of [neck, body, head, tail]) hikari(x, sh.slice(0, Math.ceil(sh.length / 2)), { color: o.rim, w: 1.4, alpha: 0.5, passes: 1 });
    return T(80, -142);
  }

  // =====================================================================
  //  小道具（パララックス用スプライト）
  // =====================================================================
  const PROPS = {
    fern(k = 1, col = '#2f6b4a') { return spr(160 * k, 130 * k, 80 * k, 125 * k, x => { for (let i = 0; i < 7; i++) { const a = -PI / 2 + (i - 3) * 0.32 + R(-0.1, 0.1), L = R(70, 110) * k, pts = []; for (let t = 0; t <= 1; t += 0.1) pts.push([Math.cos(a) * L * t + Math.sin(t * 3) * 6 * k * Math.sign(i - 3), Math.sin(a) * L * t + t * t * 30 * k]); for (let j = 1; j < pts.length - 1; j++) { const [px, py] = pts[j], s = (1 - j / pts.length) * 16 * k; for (const sg of [-1, 1]) fillShape(x, LF(px, py, s, 3 * k, a + sg * 1.1, 4), vary(col, 12), { lw: 0.7, wob: 0.3, gap: 2 }); } pencil(x, pts, { w: 1.2, passes: 1, color: '#1e3a2a' }); } }); },
    cycad(k = 1) { return spr(170 * k, 190 * k, 85 * k, 185 * k, x => { fillShape(x, poly(-12 * k, 0, -10 * k, -70 * k, 10 * k, -72 * k, 12 * k, 0), '#6b4a3a', { shade: '#3a2830', lw: 1.2 }); for (let i = 0; i < 6; i++) hatch(x, c => c.rect(-11 * k, -70 * k + i * 12 * k, 22 * k, 6 * k), { color: '#3a2830', gap: 2, bounds: [-12 * k, -72 * k, 12 * k, 0], alpha: 0.5 }); for (let i = 0; i < 9; i++) { const a = -PI / 2 + (i - 4) * 0.38; fillShape(x, LF(0, -72 * k, R(60, 80) * k, 12 * k, a, 8), vary('#3f8a52', 14), { shade: '#245a3e', lw: 1 }); } }); },
    rock(k = 1, col = '#6a5a6e') { const w = R(60, 120) * k, h = R(30, 60) * k; return spr(w + 30, h + 20, w / 2 + 15, h + 10, x => fillShape(x, rockPts(0, 0, w / 2, h), vary(col, 10), { shade: mix(col, '#1a1030', 0.5), so: 0.25 })); },
    wheat(k = 1) { return spr(90 * k, 110 * k, 45 * k, 105 * k, x => { for (let i = 0; i < 14; i++) { const bx = R(-30, 30) * k, a = -PI / 2 + R(-0.35, 0.35), L = R(60, 95) * k, tx = bx + Math.cos(a) * L, ty = Math.sin(a) * L; pencil(x, [[bx, 0], [(bx + tx) / 2 + R(-3, 3), ty / 2], [tx, ty]], { color: vary('#b88a2a', 16), w: 1.4, passes: 1 }); fillShape(x, LF(tx, ty, 16 * k, 3.4 * k, a, 5), vary('#f0c25a', 14), { lw: 0.8, wob: 0.3, gap: 1.6 }); } }); },
    eucalyptus(k = 1, col = '#5e8a6a') { return spr(260 * k, 340 * k, 130 * k, 335 * k, x => { const tr = [[0, 0], [R(-8, 8) * k, -120 * k], [R(-20, 20) * k, -200 * k], [R(-10, 10) * k, -240 * k]]; fillShape(x, SP.tube(tr, 11 * k, 4 * k), '#e8ddd0', { shade: '#9a8a9a', lw: 1.3 }); for (let i = 0; i < 5; i++) { const bx = R(-90, 90) * k, by = R(-300, -170) * k; fillShape(x, E(bx, by, R(50, 80) * k, R(30, 44) * k, 0, 22, 0.35), vary(col, 12), { shade: mix(col, '#203040', 0.5), lw: 1.1, gap: 2.4 }); } }); },
    windmill(k = 1) { return spr(160 * k, 330 * k, 80 * k, 325 * k, x => { for (const s of [-1, 1]) pencil(x, [[s * 30 * k, 0], [s * 4 * k, -240 * k]], { w: 2, passes: 2 }); for (let i = 1; i < 6; i++) { const y = -i * 40 * k, w = 30 * k * (1 - i / 6.5); pencil(x, [[-w, y], [w, y - 20 * k]], { w: 1, passes: 1, alpha: 0.6 }); } const cy = -250 * k; for (let i = 0; i < 16; i++) { const a = i / 16 * TAU; fillShape(x, poly(Math.cos(a) * 10 * k, cy + Math.sin(a) * 10 * k, Math.cos(a - 0.12) * 62 * k, cy + Math.sin(a - 0.12) * 62 * k, Math.cos(a + 0.08) * 62 * k, cy + Math.sin(a + 0.08) * 62 * k), i % 2 ? '#c9c4b8' : '#9aa0aa', { lw: 0.8, gap: 2 }); } fillShape(x, poly(0, cy, -70 * k, cy - 10 * k, -70 * k, cy + 10 * k), '#c9c4b8', { lw: 1 }); }); },
    kelp(k = 1) { return spr(120 * k, 320 * k, 60 * k, 315 * k, x => { for (let s = 0; s < 3; s++) { const pts = [], ph = R(TAU), hgt = R(180, 300) * k; for (let t = 0; t <= 1; t += 0.08) pts.push([Math.sin(t * 6 + ph) * 14 * k + (s - 1) * 14 * k, -t * hgt]); pencil(x, pts, { w: 2, passes: 1, color: '#173a30' }); for (let j = 1; j < pts.length; j += 1) fillShape(x, LF(pts[j][0], pts[j][1], R(22, 34) * k, 6 * k, -PI / 2 + (j % 2 ? 0.9 : -0.9), 5), vary('#3f8a5a', 16), { lw: 0.8, gap: 2 }); } }); },
    seafan(k = 1) { return spr(160 * k, 160 * k, 80 * k, 155 * k, x => { const br = (x0, y0, a, l, d) => { if (d > 5 || l < 6) return; const x1 = x0 + Math.cos(a) * l, y1 = y0 + Math.sin(a) * l; pencil(x, [[x0, y0], [x1, y1]], { w: Math.max(0.8, 4 - d * 0.6), color: '#d8506a', passes: 1, alpha: 0.9 }); br(x1, y1, a - R(0.2, 0.5), l * 0.75, d + 1); br(x1, y1, a + R(0.2, 0.5), l * 0.75, d + 1); }; br(0, 0, -PI / 2, 40 * k, 0); }); },
    palm(k = 1) { return spr(280 * k, 400 * k, 140 * k, 395 * k, x => { const tr = []; for (let t = 0; t <= 1; t += 0.1) tr.push([Math.sin(t * 2) * 30 * k, -t * 320 * k]); fillShape(x, SP.tube(tr, 10 * k, 7 * k), '#8a6a52', { shade: '#4a3240', lw: 1.3 }); for (let i = 0; i < 18; i++) pencil(x, [[tr[Math.floor(i / 2)][0] - 9 * k, tr[Math.floor(i / 2)][1] - 6 * k], [tr[Math.floor(i / 2)][0] + 9 * k, tr[Math.floor(i / 2)][1] - 2 * k]], { w: 1, passes: 1, alpha: 0.5 }); const top = tr[tr.length - 1]; for (let i = 0; i < 9; i++) { const a = -PI / 2 + (i - 4) * 0.42 + R(-0.1, 0.1), L = R(100, 130) * k, pts = []; for (let t = 0; t <= 1; t += 0.1) pts.push([top[0] + Math.cos(a) * L * t, top[1] + Math.sin(a) * L * t + t * t * 60 * k]); pencil(x, pts, { w: 1.6, passes: 1, color: '#1f4a30' }); for (let j = 1; j < pts.length; j++) for (const sg of [-1, 1]) fillShape(x, LF(pts[j][0], pts[j][1], R(16, 24) * k * (1 - j / 14), 3 * k, a + sg * 1.25 + 0.5, 4), vary('#4f9a5a', 14), { lw: 0.6, wob: 0.2, gap: 1.8, line: '#1f4a30' }); } }); },
    bush(k = 1, col = '#4f8a4e') { return spr(200 * k, 130 * k, 100 * k, 125 * k, x => { for (let i = 0; i < 6; i++) fillShape(x, E(R(-60, 60) * k, R(-70, -30) * k, R(30, 50) * k, R(24, 36) * k, 0, 20, 0.3), vary(col, 12), { shade: mix(col, '#1a2a30', 0.5), lw: 1.1, gap: 2.4 }); }); },
    lamp(k = 1) { return spr(160 * k, 330 * k, 80 * k, 325 * k, x => { glow(x, 30 * k, -280 * k, 90 * k, '#ffb46a', 0.55, 'lighter'); fillShape(x, SP.tube([[0, 0], [0, -270 * k], [10 * k, -285 * k], [30 * k, -284 * k]], 4 * k, 3 * k), '#3a3a50', { lw: 1.1 }); fillShape(x, E(32 * k, -278 * k, 12 * k, 6 * k, 0, 14), '#ffe0a0', { lw: 1 }); }); },
    hedgehog(k = 1) { return spr(120 * k, 100 * k, 60 * k, 95 * k, x => { for (const [a, b, c2, d] of [[-40, 0, 30, -70], [40, 0, -30, -70], [-45, -40, 45, -30]]) fillShape(x, CAP(a * k, b * k, c2 * k, d * k, 5 * k, 5 * k), '#5a5a68', { shade: '#2a2a38', lw: 1.2 }); }); },
    tower(k = 1) { return spr(120 * k, 300 * k, 60 * k, 295 * k, x => { fillShape(x, poly(-14 * k, 0, -10 * k, -220 * k, 10 * k, -220 * k, 14 * k, 0), '#8a8a96', { shade: '#4a4a5a', lw: 1.2 }); fillShape(x, rect(-30 * k, -270 * k, 60 * k, 50 * k, 1), '#9a9aa6', { shade: '#4a4a5a' }); fillShape(x, rect(-24 * k, -260 * k, 48 * k, 16 * k), '#ffe9a0', { lw: 0.8 }); glow(x, 0, -252 * k, 50 * k, '#ffe9a0', 0.4, 'lighter'); }); },
    crystal(k = 1) { return spr(120 * k, 120 * k, 60 * k, 60 * k, x => { for (let i = 0; i < 5; i++) { const a = -PI / 2 + R(-0.9, 0.9), L = R(26, 50) * k, w = R(6, 11) * k, cx = Math.cos(a), sy = Math.sin(a); fillShape(x, poly(-sy * w, cx * w, cx * L - sy * w * 0.6, sy * L + cx * w * 0.6, cx * (L + 10 * k), sy * (L + 10 * k), cx * L + sy * w * 0.6, sy * L - cx * w * 0.6, sy * w, -cx * w), pick(['#5fd0b0', '#9fe8ff', '#e8c45a']), { shade: '#2a5a6a', lw: 1 }); } glow(x, 0, -10 * k, 40 * k, '#9fe8ff', 0.25, 'lighter'); }); },
    beam(k = 1) { return spr(200 * k, 70 * k, 100 * k, 35 * k, x => { fillShape(x, rect(-95 * k, -14 * k, 190 * k, 28 * k, 2), '#8a6040', { shade: '#4a2a2a', lw: 1.3, ang: 0 }); for (let i = 0; i < 6; i++) pencil(x, [[-90 * k + i * 32 * k, -10 * k], [-70 * k + i * 32 * k, 10 * k]], { w: 1, alpha: 0.4, passes: 1 }); }); },
    tank(k = 1) { return spr(260 * k, 220 * k, 130 * k, 215 * k, x => { fillShape(x, rect(-120 * k, -200 * k, 240 * k, 170 * k, 2), '#1c5a7a', { lw: 1.4, ang: 0.2 }); glow(x, 0, -120 * k, 130 * k, '#5fd8ff', 0.35, 'lighter'); for (let i = 0; i < 4; i++) { const fx = R(-90, 80) * k, fy = R(-180, -60) * k; fillShape(x, E(fx, fy, 10 * k, 5 * k, 0, 10), pick(['#ffd25e', '#ff8f6a', '#bfe8ff']), { lw: 0.8 }); } for (let i = 0; i < 8; i++) conte(x, [[R(-110, 110) * k, -195 * k], [R(-110, 110) * k, -40 * k]], { w: 1, alpha: 0.15 }); fillShape(x, rect(-128 * k, -30 * k, 256 * k, 30 * k, 1), '#3a3a4a', { lw: 1.2 }); }); },
    pipe(k = 1) { return spr(240 * k, 60 * k, 120 * k, 30 * k, x => { fillShape(x, rect(-115 * k, -12 * k, 230 * k, 24 * k, 1), '#7a8a96', { shade: '#3a4050', lw: 1.3, ang: 0 }); for (const s of [-1, 1]) fillShape(x, rect(s * 80 * k - 8 * k, -16 * k, 16 * k, 32 * k), '#9aa6b0', { lw: 1 }); conte(x, [[-110 * k, -6 * k], [110 * k, -6 * k]], { w: 2, alpha: 0.5 }); }); },
    puddle(k = 1) { return spr(220 * k, 50 * k, 110 * k, 25 * k, x => { x.save(); x.beginPath(); pathOf(x, E(0, 0, 100 * k, 14 * k, 0, 22, 0.3), true); x.fillStyle = 'rgba(140,220,255,0.35)'; x.fill(); x.restore(); conte(x, [[-60 * k, -4 * k], [20 * k, -6 * k]], { w: 2, alpha: 0.5 }); }); },
    acacia(k = 1) { return spr(300 * k, 240 * k, 150 * k, 235 * k, x => { fillShape(x, SP.tube([[0, 0], [R(-10, 10) * k, -90 * k], [-40 * k, -150 * k]], 8 * k, 4 * k), '#5a4038', { lw: 1.2 }); pencil(x, [[0, -90 * k], [50 * k, -150 * k]], { w: 5 * k, passes: 1 }); fillShape(x, E(0, -165 * k, 130 * k, 28 * k, 0, 30, 0.4), '#5f8a4a', { shade: '#2f4a3a', lw: 1.1 }); }); },
    shard(k = 1) { return spr(90 * k, 60 * k, 45 * k, 50 * k, x => fillShape(x, poly(-30 * k, 0, -26 * k, -22 * k, 0, -34 * k, 26 * k, -20 * k, 30 * k, 0), '#c8784a', { shade: '#7a3a2a', lw: 1.2 })); },
    duneGrass(k = 1) { return spr(100 * k, 80 * k, 50 * k, 75 * k, x => { for (let i = 0; i < 9; i++) { const a = -PI / 2 + R(-0.6, 0.6), L = R(30, 65) * k; pencil(x, [[R(-6, 6) * k, 0], [Math.cos(a) * L * 0.5, Math.sin(a) * L * 0.5], [Math.cos(a) * L + R(-4, 4) * k, Math.sin(a) * L]], { w: 1.4, color: vary('#7a8a4a', 20), passes: 1 }); } }); },
    grass(k = 1, col = '#3a6a4a') { return spr(120 * k, 90 * k, 60 * k, 85 * k, x => { for (let i = 0; i < 16; i++) { const a = -PI / 2 + R(-0.5, 0.5), L = R(30, 80) * k, b = R(-40, 40) * k; fillShape(x, LF(b, 0, L, 3.2 * k, a, 4), vary(col, 16), { lw: 0.7, wob: 0.3, gap: 1.8 }); } }); },
    smoke(k = 1) { return spr(260 * k, 200 * k, 130 * k, 100 * k, x => { for (let i = 0; i < 9; i++) { const px = R(-90, 90) * k, py = R(-60, 60) * k; x.save(); x.beginPath(); x.arc(px, py, R(30, 60) * k, 0, TAU); x.fillStyle = 'rgba(60,40,70,0.35)'; x.fill(); x.restore(); } }, 0.4); },
    bubble(k = 1) { return spr(40 * k, 40 * k, 20 * k, 20 * k, x => { pencil(x, E(0, 0, 12 * k, 12 * k, 0, 16), { closed: true, w: 1.2, color: '#d8f6ff', passes: 1 }); conte(x, [[-6 * k, -4 * k], [-3 * k, -8 * k]], { w: 2 }); }, 0.1); },
    bldg(k = 1) { const w = R(90, 180) * k, h = R(120, 260) * k; return spr(w + 20, h + 20, w / 2 + 10, h + 10, x => { fillShape(x, rect(-w / 2, -h, w, h, 1.5), vary('#2a2850', 8), { lw: 1.1, la: 0.5 }); for (let yy = -h + 14; yy < -14; yy += 22 * k) for (let xx = -w / 2 + 10; xx < w / 2 - 14; xx += 20 * k) if (R(1) < 0.45) { x.fillStyle = pick(['#ffd88a', '#ffb46a', '#fff1c8']); x.globalAlpha = R(0.6, 1); x.fillRect(xx, yy, 9 * k, 11 * k); } x.globalAlpha = 1; }); },
  };

  // =====================================================================
  //  障害物・檻・敵・ゲート
  // =====================================================================
  function graffiti(x, b) { for (let i = 0; i < 9; i++) { const pts = []; let px = R(b[0], b[2]), py = R(b[1], b[3]); for (let j = 0; j < 6; j++) { px += R(-30, 30); py += R(-18, 18); pts.push([Math.max(b[0], Math.min(b[2], px)), Math.max(b[1], Math.min(b[3], py))]); } pencil(x, pts, { color: pick(['#ff4f8a', '#3fc8e8', '#ffd84a', '#7ae05a', '#b060ff', '#ff7a3a']), w: R(3, 7), alpha: 0.75, passes: 1, grain: 0.5 }); } }
  const OBST = {
    boulder(k = 1) { return spr(170 * k, 140 * k, 85 * k, 132 * k, x => { fillShape(x, rockPts(0, 0, 70 * k, 120 * k, 11), '#5a4a62', { shade: '#2a1a34', so: 0.25 }); for (let i = 0; i < 4; i++) { const sx = R(-40, 40) * k, sy = R(-90, -20) * k; hikari(x, [[sx, sy], [sx + R(-10, 10) * k, sy + 14 * k], [sx + R(-12, 12) * k, sy + 26 * k]], { color: '#ff7a3a', w: 2 }); } }); },
    fence(k = 1) { return spr(70 * k, 260 * k, 35 * k, 250 * k, x => { for (const yy of [0, -80, -150, -220]) { } fillShape(x, rect(-8 * k, -230 * k, 16 * k, 230 * k, 1.5), '#8a6a4a', { shade: '#4a3030', lw: 1.3, ang: 0 }); for (let i = 0; i < 6; i++) { const yy = -30 * k - i * 34 * k; pencil(x, [[-34 * k, yy], [-10 * k, yy + 2 * k], [10 * k, yy - 1 * k], [34 * k, yy + 1 * k]], { w: 1.2, passes: 1, color: '#5a5a66' }); } for (let i = 0; i < 40; i++) { const yy = R(-220, -10) * k; pencil(x, [[-30 * k, yy], [30 * k, yy + R(-30, 30) * k]], { w: 0.7, passes: 1, alpha: 0.35, color: '#6a6a76' }); } }); },
    netwall(k = 1) { return spr(120 * k, 320 * k, 60 * k, 160 * k, x => { for (let i = -4; i <= 4; i++) pencil(x, [[i * 12 * k, -150 * k], [i * 12 * k + R(-4, 4), 0], [i * 12 * k, 150 * k]], { w: 1.3, color: '#d8d0b8', passes: 1 }); for (let j = -12; j <= 12; j++) pencil(x, [[-50 * k, j * 12 * k], [0, j * 12 * k + R(-3, 3)], [50 * k, j * 12 * k]], { w: 1.3, color: '#d8d0b8', passes: 1 }); fillShape(x, rect(-56 * k, -156 * k, 112 * k, 14 * k), '#8a6a4a', { lw: 1.2 }); }); },
    bars(k = 1) { return spr(110 * k, 260 * k, 55 * k, 250 * k, x => { fillShape(x, rect(-50 * k, -240 * k, 100 * k, 16 * k), '#5a5a6a', { lw: 1.2 }); fillShape(x, rect(-50 * k, -16 * k, 100 * k, 16 * k), '#5a5a6a', { lw: 1.2 }); for (let i = 0; i < 5; i++) fillShape(x, rect(-42 * k + i * 20 * k, -226 * k, 7 * k, 212 * k, 0.8), '#7a7a8a', { shade: '#3a3a4a', lw: 1.1, so: 0.4 }); }); },
    wall(k = 1) { return spr(150 * k, 330 * k, 75 * k, 322 * k, x => { const p = poly(-62 * k, 0, -60 * k, -280 * k, -40 * k, -300 * k, 40 * k, -300 * k, 60 * k, -280 * k, 62 * k, 0); fillShape(x, p, '#c9c2b6', { shade: '#7a7088', lw: 1.5, ang: -0.2 }); graffiti(x, [-55 * k, -260 * k, 55 * k, -20 * k]); for (let i = 0; i < 12; i++) dust(x, R(-55, 55) * k, R(-280, -10) * k, 6 * k, '#7a7088', 10, 0.4); }); },
    rockwall(k = 1) { return spr(380 * k, 120 * k, 190 * k, 60 * k, x => { for (let i = 0; i < 6; i++) fillShape(x, E(-150 * k + i * 60 * k, R(-8, 8) * k, R(38, 48) * k, R(34, 46) * k, R(-0.4, 0.4), 12, 0.3), vary('#7a5038', 12), { shade: '#3a2420', so: 0.3 }); for (let i = 0; i < 3; i++) dust(x, R(-140, 140) * k, R(-20, 20) * k, 10 * k, '#e8c45a', 14, 0.9); }); },
    glass(k = 1) { return spr(70 * k, 260 * k, 35 * k, 250 * k, x => { x.save(); x.beginPath(); x.rect(-22 * k, -240 * k, 44 * k, 240 * k); x.fillStyle = 'rgba(160,230,255,0.22)'; x.fill(); x.restore(); pencil(x, rect(-22 * k, -240 * k, 44 * k, 240 * k), { closed: true, w: 1.5, color: '#1d4a6a' }); for (let i = 0; i < 3; i++) conte(x, [[-14 * k + i * 8 * k, -220 * k], [-4 * k + i * 8 * k, -150 * k]], { w: 2.4, alpha: 0.6 }); }); },
    rubble(k = 1) { return spr(200 * k, 180 * k, 100 * k, 172 * k, x => { for (let i = 0; i < 8; i++) fillShape(x, rockPts(R(-60, 60) * k, -R(0, 90) * k, R(26, 40) * k, R(22, 36) * k, 8), vary('#c8a07a', 14), { shade: '#7a4a3a', so: 0.3 }); }); },
  };
  // 檻（中に生き物を描き込んでから格子を重ねる）
  function cage(kind, inner, k = 1) {
    const iw = inner.w, ih = inner.h, w = Math.max(iw + 30, 110 * k), h = ih + 30;
    return spr(w + 20, h + 30, (w + 20) / 2, h + 20, x => {
      const x0 = -w / 2, y0 = -h, ix = -inner.ax + (inner.ax - iw / 2) + 0, img = inner.c;
      if (kind === 'amber') { x.save(); x.beginPath(); pathOf(x, E(0, -h / 2, w / 2, h / 2, 0, 24, 0.12), true); x.fillStyle = 'rgba(255,170,40,0.55)'; x.fill(); x.clip(); x.globalAlpha = 0.85; put(x, img, -iw / 2, -ih - 12); x.restore(); glow(x, -w * 0.15, -h * 0.65, w * 0.4, '#ffe08a', 0.5, 'lighter'); pencil(x, E(0, -h / 2, w / 2, h / 2, 0, 24, 0.12), { closed: true, w: 2, color: '#7a3a10' }); conte(x, [[-w * 0.3, -h * 0.7], [-w * 0.15, -h * 0.85]], { w: 3 }); return; }
      if (kind === 'jar') { const jp = poly(-w * 0.32, 0, -w * 0.45, -h * 0.45, -w * 0.25, -h * 0.85, -w * 0.18, -h, w * 0.18, -h, w * 0.25, -h * 0.85, w * 0.45, -h * 0.45, w * 0.32, 0); fillShape(x, jp, '#c8784a', { shade: '#7a3a2a', lw: 1.5 }); for (let i = 0; i < 3; i++) pencil(x, [[-w * 0.4, -h * (0.3 + i * 0.12)], [w * 0.4, -h * (0.3 + i * 0.12) + R(-2, 2)]], { w: 1, alpha: 0.5, passes: 1 }); put(x, img, -iw / 2, -h - ih * 0.55); return; }
      if (kind === 'pocket') { fillShape(x, rockPts(0, 0, w * 0.55, h, 11), '#6a4434', { shade: '#2a1814', so: 0.25 }); glow(x, 0, -h * 0.45, w * 0.45, '#ffcf7a', 0.6, 'lighter'); put(x, img, -iw / 2, -h * 0.45 - ih / 2); for (let i = 0; i < 4; i++) pencil(x, [[R(-w * 0.4, w * 0.4), -R(0, h)], [R(-w * 0.4, w * 0.4), -R(0, h)]], { w: 1, alpha: 0.6, passes: 1 }); return; }
      put(x, img, -iw / 2, -ih - 8);
      if (kind === 'net') { for (let i = -5; i <= 5; i++) pencil(x, [[i * w / 10, -h], [i * w / 12, -h / 2], [i * w / 16, 0]], { w: 1.2, color: '#e8e0c8', passes: 1 }); for (let j = 0; j < 8; j++) pencil(x, [[-w / 2 + j * 3, -h + j * h / 8], [w / 2 - j * 3, -h + j * h / 8 + R(-3, 3)]], { w: 1.2, color: '#e8e0c8', passes: 1 }); pencil(x, [[-6, -h - 14], [0, -h], [6, -h - 14]], { w: 2, color: '#8a6a4a' }); return; }
      if (kind === 'wire') { for (let i = 0; i < 5; i++) { const pts = []; for (let a = 0; a <= TAU + 0.1; a += 0.4) pts.push([Math.cos(a) * w * 0.5 + R(-4, 4), -h * 0.45 + Math.sin(a) * h * 0.2 + i * 10 - 20 + R(-3, 3)]); pencil(x, pts, { w: 1.3, color: '#5a5a66', passes: 1 }); for (let j = 0; j < 6; j++) { const p = pick(pts); pencil(x, [[p[0] - 4, p[1] - 4], [p[0] + 4, p[1] + 4]], { w: 1, passes: 1 }); } } return; }
      if (kind === 'bowl') { x.save(); x.beginPath(); x.rect(x0, y0 + 10, w, h - 10); x.fillStyle = 'rgba(120,210,255,0.28)'; x.fill(); x.restore(); pencil(x, rect(x0, y0 + 10, w, h - 10), { closed: true, w: 1.6, color: '#1d4a6a' }); conte(x, [[x0 + 8, y0 + 20], [x0 + 8, -10]], { w: 2.5, alpha: 0.6 }); return; }
      // cage
      fillShape(x, rect(x0, -10, w, 10), '#5a4a5a', { lw: 1.2 }); fillShape(x, rect(x0 + 4, y0, w - 8, 9), '#5a4a5a', { lw: 1.2 });
      for (let i = 0; i <= 5; i++) pencil(x, [[x0 + 8 + i * (w - 16) / 5, y0 + 6], [x0 + 8 + i * (w - 16) / 5 + R(-1, 1), -8]], { w: 2.2, color: '#4a4a5a', passes: 2 });
      fillShape(x, E(0, -10, 9, 8, 0, 12), '#e8b84a', { lw: 1.1 });
    });
  }
  const ENEMY = {
    meteor(k = 1) { return spr(160 * k, 160 * k, 80 * k, 80 * k, x => { glow(x, 0, 0, 70 * k, '#ff7a3a', 0.7, 'lighter'); fillShape(x, E(0, 0, 30 * k, 26 * k, 0.3, 14, 0.4), '#4a3040', { shade: '#1a0a20', so: 0.3 }); for (let i = 0; i < 5; i++) hikari(x, [[R(-20, 20) * k, R(-18, 18) * k], [R(-20, 20) * k, R(-18, 18) * k]], { color: '#ffb05a', w: 2 }); }); },
    truck(k = 1) { return spr(280 * k, 170 * k, 140 * k, 160 * k, x => {
      fillShape(x, poly(-120 * k, -30 * k, -120 * k, -80 * k, 30 * k, -80 * k, 30 * k, -30 * k), '#6a7a5a', { shade: '#3a4a3a', lw: 1.5 });
      fillShape(x, poly(30 * k, -30 * k, 30 * k, -110 * k, 80 * k, -110 * k, 100 * k, -70 * k, 118 * k, -62 * k, 118 * k, -30 * k), '#7a8a6a', { shade: '#3a4a3a', lw: 1.5 });
      fillShape(x, rect(42 * k, -100 * k, 34 * k, 26 * k), '#bfe0f0', { lw: 1.2 }); fillShape(x, rect(-110 * k, -34 * k, 228 * k, 12 * k), '#3a3a40', { lw: 1.1 });
      for (const wx of [-80, 80]) { fillShape(x, E(wx * k, -16 * k, 22 * k, 22 * k, 0, 18), '#2a2a30', { lw: 1.4 }); fillShape(x, E(wx * k, -16 * k, 8 * k, 8 * k, 0, 12), '#8a8a90', { lw: 1 }); }
      // ルイス機関銃（誰も持っていない）
      fillShape(x, rect(-60 * k, -104 * k, 12 * k, 26 * k), '#3a3a40', { lw: 1 }); fillShape(x, CAP(-110 * k, -112 * k, -40 * k, -108 * k, 7 * k, 6 * k), '#4a4a52', { lw: 1.2 }); fillShape(x, E(-70 * k, -124 * k, 14 * k, 5 * k, 0, 12), '#2a2a30', { lw: 1 }); fillShape(x, CAP(-150 * k, -113 * k, -110 * k, -112 * k, 2.5 * k, 2.5 * k), '#2a2a30', { lw: 1 });
    }); },
    bullet(k = 1) { return spr(40 * k, 14 * k, 20 * k, 7 * k, x => { hikari(x, [[-16 * k, 0], [16 * k, 0]], { color: '#ffe08a', w: 3, passes: 1 }); }, 0); },
    hook(k = 1) { return spr(60 * k, 420 * k, 30 * k, 410 * k, x => { pencil(x, [[0, -410 * k], [R(-3, 3), -200 * k], [0, -30 * k]], { w: 1, color: '#e8e0c8', passes: 1 }); pencil(x, [[0, -30 * k], [0, 0], [10 * k, 8 * k], [16 * k, -4 * k], [12 * k, -10 * k]], { w: 3, color: '#9aa0aa', passes: 2 }); conte(x, [[-1 * k, -20 * k], [-1 * k, -4 * k]], { w: 1.5 }); }); },
    sweepnet(k = 1) { return spr(200 * k, 200 * k, 100 * k, 100 * k, x => { const r = 80 * k; for (let i = -6; i <= 6; i++) pencil(x, [[i * r / 6, -Math.sqrt(Math.max(0, r * r - (i * r / 6) ** 2))], [i * r / 6, Math.sqrt(Math.max(0, r * r - (i * r / 6) ** 2))]], { w: 1.1, color: '#e8e0c8', passes: 1 }); for (let i = -6; i <= 6; i++) pencil(x, [[-Math.sqrt(Math.max(0, r * r - (i * r / 6) ** 2)), i * r / 6], [Math.sqrt(Math.max(0, r * r - (i * r / 6) ** 2)), i * r / 6]], { w: 1.1, color: '#e8e0c8', passes: 1 }); pencil(x, E(0, 0, r, r, 0, 30), { closed: true, w: 3, color: '#8a6a4a' }); for (let i = 0; i < 6; i++) fillShape(x, E(Math.cos(i) * r, Math.sin(i) * r, 6 * k, 6 * k, 0, 10), '#e8b84a', { lw: 1 }); }); },
    padlock(k = 1) { return spr(90 * k, 110 * k, 45 * k, 104 * k, x => {
      pencil(x, [[-18 * k, -50 * k], [-18 * k, -74 * k], [0, -90 * k], [18 * k, -74 * k], [18 * k, -50 * k]], { w: 5 * k, color: '#9aa0aa', passes: 1 }); pencil(x, [[-18 * k, -50 * k], [-18 * k, -74 * k], [0, -90 * k], [18 * k, -74 * k], [18 * k, -50 * k]], { w: 1.4, passes: 1 });
      for (const s of [-1, 1]) fillShape(x, CAP(s * 10 * k, -18 * k, s * 14 * k, 0, 4 * k, 3.5 * k), '#2a2a30', { lw: 1 });
      fillShape(x, poly(-28 * k, -54 * k, 28 * k, -54 * k, 30 * k, -16 * k, -30 * k, -16 * k), '#d8a83a', { shade: '#8a5a2a', lw: 1.5 });
      fillShape(x, E(0, -32 * k, 4 * k, 6 * k, 0, 10), '#2a1838', { lw: 0.8 });
      // 怒り眉の目
      for (const s of [-1, 1]) { x.beginPath(); x.ellipse(s * 13 * k, -42 * k, 4 * k, 4.5 * k, 0, 0, TAU); x.fillStyle = '#fffaf0'; x.fill(); x.beginPath(); x.arc(s * 13 * k + 1, -41 * k, 2.2 * k, 0, TAU); x.fillStyle = INK; x.fill(); pencil(x, [[s * 20 * k, -51 * k], [s * 6 * k, -47 * k]], { w: 2, passes: 1 }); }
    }); },
    zap(k = 1) { return spr(80 * k, 260 * k, 40 * k, 250 * k, x => { for (const s of [-1, 1]) fillShape(x, rect(s * 26 * k - 4 * k, -240 * k, 8 * k, 240 * k), '#5a5a6a', { lw: 1 }); for (let i = 0; i < 4; i++) { const y = -40 * k - i * 55 * k, pts = []; for (let t = 0; t <= 10; t++) pts.push([-26 * k + t * 5.2 * k, y + (t % 2 ? -8 : 8) * k]); hikari(x, pts, { color: '#9fe8ff', w: 2.4 }); } glow(x, 0, -130 * k, 70 * k, '#9fe8ff', 0.35, 'lighter'); }); },
    rockfall(k = 1) { return spr(90 * k, 90 * k, 45 * k, 45 * k, x => fillShape(x, E(0, 0, 30 * k, 26 * k, R(TAU), 10, 0.45), '#7a5038', { shade: '#2a1814', so: 0.3 })); },
    handnet(k = 1) { return spr(160 * k, 520 * k, 80 * k, 80 * k, x => { pencil(x, [[0, -40 * k], [4 * k, -520 * k]], { w: 6 * k, color: '#8a6a4a', passes: 1 }); pencil(x, [[0, -40 * k], [4 * k, -520 * k]], { w: 1.3, passes: 1 }); const r = 56 * k; pencil(x, E(0, 0, r, r * 0.7, 0, 24), { closed: true, w: 3, color: '#3a3a4a' }); for (let i = -4; i <= 4; i++) pencil(x, [[i * r / 4.5, -r * 0.6], [i * r / 6, r * 0.9]], { w: 1, color: '#d8e8f0', passes: 1 }); for (let j = 0; j < 5; j++) pencil(x, [[-r, -r * 0.4 + j * r * 0.28], [r, -r * 0.4 + j * r * 0.28]], { w: 1, color: '#d8e8f0', passes: 1 }); }); },
    gust(k = 1) { return spr(160 * k, 120 * k, 80 * k, 60 * k, x => { for (let i = 0; i < 3; i++) { const pts = []; for (let a = 0; a < TAU * 1.3; a += 0.3) { const r = (10 + a * 9) * k; pts.push([Math.cos(a + i) * r - 10 * k, Math.sin(a + i) * r * 0.6]); } hikari(x, pts, { color: '#ffb46a', w: 2.6, alpha: 0.7 }); } }, 0.3); },
  };
  // ステージの最後に立ちはだかる“門”
  const GATE = {
    ash(k = 1) { return spr(420, 900, 60, 900, x => { const L = []; for (let i = 0; i < 18; i++) x.save(), x.beginPath(), x.arc(R(0, 300), R(-880, -20), R(60, 140), 0, TAU), x.fillStyle = rgba(pick(['#2a1a34', '#3a2440', '#1e1028']), 0.85), x.fill(), x.restore(); for (let i = 0; i < 14; i++) { const sx = R(20, 280), sy = R(-860, -40); hikari(x, [[sx, sy], [sx + R(-30, 30), sy + R(20, 60)], [sx + R(-40, 40), sy + R(60, 120)]], { color: '#ff7a3a', w: 3 }); } hatch(x, c => c.rect(0, -900, 340, 900), { color: '#140a20', bounds: [0, -900, 340, 0], alpha: 0.35, gap: 4 }); }, 0.3); },
    bigfence(k = 1) { return spr(260, 900, 60, 860, x => { for (let i = 0; i < 4; i++) { const px = 20 + i * 50; fillShape(x, rect(px, -560, 22, 560, 2), '#8a6a4a', { shade: '#4a3030', ang: 0 }); } for (let j = 0; j < 14; j++) pencil(x, [[0, -40 - j * 38], [100, -38 - j * 38 + R(-4, 4)], [200, -40 - j * 38]], { w: 2, color: '#5a5a66', passes: 2 }); for (let i = 0; i < 160; i++) { const yy = R(-540, -20); pencil(x, [[R(0, 200), yy], [R(0, 200), yy + R(-40, 40)]], { w: 0.8, alpha: 0.35, passes: 1, color: '#6a6a76' }); } }); },
    trawl(k = 1) { return spr(360, 900, 60, 900, x => { for (let i = 0; i < 16; i++) pencil(x, [[i * 18, -900], [i * 18 + R(-10, 10), -450], [i * 18 + 40, 0]], { w: 1.6, color: '#e8e0c8', passes: 1 }); for (let j = 0; j < 40; j++) pencil(x, [[0, -900 + j * 23], [300, -900 + j * 23 + R(-8, 8)]], { w: 1.6, color: '#e8e0c8', passes: 1 }); for (let i = 0; i < 10; i++) fillShape(x, E(R(10, 280), R(-880, -20), 9, 9, 0, 10), '#e8b84a', { lw: 1 }); }, 0.2); },
    enclosure(k = 1) { return spr(320, 900, 60, 870, x => { fillShape(x, poly(0, 0, 0, -520, 240, -540, 260, 0), '#b8a898', { shade: '#6a5a6a', ang: -0.2 }); for (let j = 0; j < 12; j++) pencil(x, [[0, -40 - j * 42], [250, -44 - j * 42]], { w: 1, alpha: 0.4, passes: 1 }); for (let i = 0; i < 6; i++) fillShape(x, rect(10 + i * 40, -600, 8, 70), '#5a5a6a', { lw: 1 }); }); },
    bigwall(k = 1) { return spr(340, 900, 60, 870, x => { for (let i = 0; i < 2; i++) { const px = i * 130; fillShape(x, poly(px, 0, px, -520, px + 20, -560, px + 120, -560, px + 130, -520, px + 130, 0), '#d0c8bc', { shade: '#7a7088', ang: -0.2 }); graffiti(x, [px + 10, -520, px + 120, -40]); graffiti(x, [px + 10, -400, px + 120, -100]); } }); },
    rocklid(k = 1) { return spr(1600, 420, 0, 0, x => { for (let i = 0; i < 26; i++) fillShape(x, E(i * 64, R(60, 170), R(60, 90), R(70, 120), R(-0.5, 0.5), 12, 0.35), vary('#6a4434', 14), { shade: '#2a1814', so: 0.25 }); for (let i = 0; i < 30; i++) { const sx = R(0, 1600); hikari(x, [[sx, R(150, 260)], [sx + R(-20, 20), R(250, 330)]], { color: '#ffe9b0', w: 2.5, alpha: 0.6 }); } }); },
    grate(k = 1) { return spr(300, 900, 60, 860, x => { fillShape(x, E(110, -320, 120, 260, 0, 40), '#3a4a5a', { shade: '#1a2030', lw: 2 }); fillShape(x, E(110, -320, 92, 220, 0, 40), '#0e1a2a', { lw: 1.5 }); glow(x, 110, -320, 160, '#5fd8ff', 0.4, 'lighter'); for (let i = -4; i <= 4; i++) fillShape(x, rect(104 + i * 20, -530, 8, 420), '#7a8a96', { lw: 1 }); }); },
    drawer(k = 1) { return spr(340, 900, 60, 870, x => { fillShape(x, rect(0, -620, 260, 620, 2), '#8a5a3a', { shade: '#4a2a22', ang: 0 }); for (let j = 0; j < 3; j++) { fillShape(x, rect(20, -600 + j * 200, 220, 180, 2), '#a8704a', { shade: '#5a3226', ang: 0.1 }); fillShape(x, CAP(90, -510 + j * 200, 170, -510 + j * 200, 9, 9), '#e8c45a', { lw: 1.2 }); } for (let i = 0; i < 30; i++) pencil(x, [[R(10, 250), R(-610, -10)], [R(10, 250), R(-610, -10)]], { w: 0.7, alpha: 0.2, passes: 1 }); }); },
  };

  // =====================================================================
  //  ステージ背景（1600×900、一枚ずつ描き込む）
  // =====================================================================
  const BG = {};
  BG.kpg = x => {
    sky(x, [[0, '#24164a'], [0.28, '#5a2a6e'], [0.5, '#b8325e'], [0.64, '#ff6a3a'], [0.72, '#ffc65a'], [1, '#ffd98a']]);
    stars(x, 140, [0, 0, W, 260], { fade: true, sp: 4 });
    // 迫る隕石（右上）
    const L = lay(W, H); L.x.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 60; i++) { const t = i / 60; L.x.strokeStyle = rgba(gradAt([[0, '#fff6d0'], [0.3, '#ffb85a'], [1, '#ff4a3a']], t), 0.12 * (1 - t)); L.x.lineWidth = 50 * (1 - t) + 6; L.x.lineCap = 'round'; L.x.beginPath(); L.x.moveTo(1230 + R(-4, 4), 150 + R(-4, 4)); L.x.lineTo(1230 + 520 * (0.2 + t), 150 - 300 * (0.2 + t)); L.x.stroke(); }
    pastelStrokes(L.x, [1200, -60, 1700, 200], { n: 260, w: [6, 18], alpha: 0.12, angle: -0.52, angJ: 0.06, len: [60, 200], color: '#ffd08a' });
    grainOut(L.x, W, H, 0.3); put(x, L.c, 0, 0); glow(x, 1230, 150, 120, '#fff4c8', 0.9, 'lighter'); glow(x, 1230, 150, 300, '#ff8a4a', 0.35, 'lighter'); sparkle(x, 1230, 150, 70, '#fffaf0');
    rays(x, 1230, 150, 26, 700, '#ffcf8a', { a: 0.1 });
    // 火山
    ridge(x, [[0, 560], [120, 470], [210, 330], [250, 322], [300, 420], [420, 520], [560, 540]], H, '#3a1e3e', { hatch: '#2a1430', rim: '#ff8a5a', rimA: 0.5 });
    for (let i = 0; i < 9; i++) hikari(x, [[230 + R(-10, 10), 330], [220 + R(-40, 40), 400 + R(0, 60)], [200 + R(-80, 80), 480 + R(0, 50)]], { color: '#ff6a2a', w: 3, alpha: 0.7 });
    for (let i = 0; i < 6; i++) { x.save(); x.globalAlpha = 0.7; put(x, PROPS.smoke(R(0.9, 1.6)).c, 120 + i * 30 + R(-40, 40), 120 - i * 40); x.restore(); }
    ridge(x, ridgeLine(0, W, 520, 70, 0.004), H, '#5a2a4e', { hatch: '#3a1a3e', rim: '#ffb07a', rimA: 0.45, grad: ['#ff6a3a', '#2a1030', 0.3] });
    // 地平線の竜脚類たち（冷や汗）
    for (const [cx, s, f] of [[760, 0.85, 0], [920, 0.6, 1], [1060, 0.72, 0]]) { const hd = sauropod(x, cx, 520, s, '#3a1a3e', { flip: f, rim: '#ffb07a' }); sweat(x, hd[0] + (f ? -22 : 22) * s, hd[1] - 12 * s, 9 * s + 4); }
    groundBand(x, 520, H, [[0, '#6a2e4a'], [0.25, '#4a2440'], [1, '#2a1424']]);
    for (let i = 0; i < 26; i++) { const y = R(560, 880), xx = R(0, W); hikari(x, [[xx, y], [xx + R(20, 70), y + R(-6, 6)], [xx + R(60, 140), y + R(-8, 8)]], { color: '#ff7a3a', w: R(1.5, 3), alpha: 0.5 }); }
  };
  BG.emu = x => {
    sky(x, [[0, '#2f6ad0'], [0.3, '#5fa6e8'], [0.55, '#a8d8f0'], [0.66, '#fff0c8'], [1, '#ffe2a0']]);
    cumulus(x, 380, 330, 560, 300, { pal: { light: '#ffffff', mid: '#f2f0f8', shadow: '#9aa8d8', deep: '#6a78b8', rim: '#fff6d8' } });
    cumulus(x, 1250, 300, 620, 340, { pal: { light: '#ffffff', mid: '#f4f0f6', shadow: '#a0a6d8', deep: '#6a74b0', rim: '#fff6d8' } });
    // 恐竜カメオ：Tレックスの横顔の雲
    cameo(x, 'trex', 820, 250, 0.75, '#f4f6ff', { alpha: 0.5, ph: 0.3, soft: true, rim: '#ffffff' });
    ridge(x, ridgeLine(0, W, 470, 40, 0.003), H, '#7a8ab8', { hatch: '#6a78a8', ha: 0.3 });
    put(x, PROPS.windmill(0.55).c, 1340, 470 - 180);
    // 遠くのフェンス
    for (let i = 0; i < 40; i++) pencil(x, [[i * 42, 486], [i * 42 + 1, 470]], { w: 1.4, passes: 1, alpha: 0.6 });
    pencil(x, [[0, 474], [W, 476]], { w: 1, passes: 1, alpha: 0.5 });
    groundBand(x, 480, 610, [[0, '#f4d27a'], [0.5, '#e8b44a'], [1, '#c8902a']], { n: 1800, rows: 14, rowCol: '#a8702a', marks: 0, rim: '#fff4c8' });
    for (let i = 0; i < 900; i++) { const t = Math.pow(R(1), 0.8), xx = R(W), y = 486 + t * 124, s = 0.4 + t * 1.2; pencil(x, [[xx, y], [xx + R(-3, 3) * s, y - R(6, 18) * s]], { color: vary('#a8782a', 24), w: 1 * s, passes: 1, alpha: 0.55 }); if (R(1) < 0.4) AT.hatch(x, c => c.ellipse(xx, y - 14 * s, 2.4 * s, 5 * s, 0.2, 0, TAU), { color: '#f8d870', bounds: [xx - 4 * s, y - 20 * s, xx + 4 * s, y - 8 * s], gap: 1.4, alpha: 0.8, len: [3, 6] }); }
    groundBand(x, 610, H, [[0, '#e08a52'], [0.4, '#c8643a'], [1, '#8a3a2a']], { marks: 220 });
    for (const off of [-40, 40]) pencil(x, ridgeLine(0, W, 760 + off, 10, 0.004, 14), { w: 3, alpha: 0.2, color: '#6a2a1a', passes: 2 });
  };
  BG.coela = x => {
    sky(x, [[0, '#7ad8e0'], [0.08, '#3fa6c8'], [0.35, '#1d6a9a'], [0.7, '#123a6e'], [1, '#0a1838']], { angle: 0.02 });
    rays(x, 500, -120, 18, 1100, '#bff4ff', { a0: PI * 0.25, spread: PI * 0.5, a: 0.12 });
    // 水面
    for (let i = 0; i < 30; i++) hikari(x, [[R(W), R(8, 40)], [R(W), R(8, 40)]], { color: '#e8ffff', w: 2, alpha: 0.5 });
    // トロール船の影（上）
    const hull = poly(180, 0, 620, 0, 600, 60, 520, 90, 260, 90, 200, 50); x.save(); x.beginPath(); pathOf(x, hull, true); x.fillStyle = 'rgba(10,30,50,0.7)'; x.fill(); x.restore(); pencil(x, hull, { closed: true, w: 1.5, alpha: 0.4 });
    for (let i = 0; i < 4; i++) pencil(x, [[300 + i * 60, 90], [320 + i * 80, 400], [360 + i * 90, 620]], { w: 1, alpha: 0.35, color: '#bfe8f0', passes: 1 });
    // 深みの首長竜カメオ
    const pl = lay(W, H); const body = E(1180, 330, 110, 40, 0.05, 24); pl.x.fillStyle = '#0e2a52'; pl.x.beginPath(); pathOf(pl.x, body, true); pl.x.fill(); pl.x.beginPath(); pathOf(pl.x, SP.tube([[1270, 320], [1330, 270], [1380, 250]], 14, 9), true); pl.x.fill(); pl.x.beginPath(); pathOf(pl.x, E(1392, 246, 20, 12, 0.2, 14), true); pl.x.fill(); for (const [a, b, c2] of [[1120, 360, 0.6], [1230, 362, 0.4]]) { pl.x.beginPath(); pathOf(pl.x, LF(a, b, 60, 14, c2 + 0.9, 6), true); pl.x.fill(); }
    grainOut(pl.x, W, H, 0.3); x.globalAlpha = 0.55; put(x, pl.c, 0, 0); x.globalAlpha = 1; glow(x, 1398, 242, 10, '#d9d27a', 0.9, 'lighter'); hikari(x, [[1402, 254], [1408, 256], [1414, 252]], { color: '#bfe8ff', w: 1.4, passes: 1 });
    // 岩礁
    ridge(x, ridgeLine(0, W, 800, 140, 0.006, 8, R(50), 0.6), H, '#1a2a4a', { hatch: '#0e1a34', rim: '#5fb8d8', rimA: 0.35 });
    for (let i = 0; i < 6; i++) put(x, PROPS.seafan(R(0.6, 1)).c, R(W), R(680, 780));
    for (let i = 0; i < 70; i++) dust(x, R(W), R(H), R(2, 6), '#d8f6ff', 6, 0.4);
  };
  BG.zoo = x => {
    sky(x, [[0, '#5aa6e0'], [0.35, '#a8d0f0'], [0.55, '#ffd8b8'], [0.7, '#ffb8a8'], [1, '#ffd0a0']]);
    cumulus(x, 1180, 290, 520, 260, { pal: { light: '#fff8f0', mid: '#ffe0d8', shadow: '#c098c8', deep: '#9070a8', rim: '#fff0c0' } });
    cumulus(x, 300, 220, 380, 170, { n: 10, pal: { light: '#fff8f0', mid: '#ffe0d8', shadow: '#c098c8', deep: '#9070a8', rim: '#fff0c0' } });
    ridge(x, ridgeLine(0, W, 470, 60, 0.004), H, '#8aa0b8', { ha: 0.3 });
    for (let i = 0; i < 6; i++) put(x, PROPS.eucalyptus(R(0.7, 0.9), '#6a9a7a').c, i * 280 + R(-60, 60), 500 - 300);
    for (let i = 0; i < 4; i++) put(x, PROPS.palm(R(0.8, 1)).c, i * 430 + R(0, 200), 520 - 390);
    // Tレックスの植え込み（カメオ）
    const tb = lay(W, H); SP.solid(tb.x, 'trex', 0.2, 1120, 532, 0.55, {}); tb.x.globalCompositeOperation = 'source-in'; tb.x.fillStyle = '#3f7a4a'; tb.x.fillRect(0, 0, W, H); tb.x.globalCompositeOperation = 'source-atop'; for (let i = 0; i < 300; i++) dust(tb.x, R(1000, 1260), R(420, 540), 8, pick(['#5fa05a', '#2f5a3a']), 6, 0.8); tb.x.globalCompositeOperation = 'source-over'; grainOut(tb.x, W, H, 0.2); put(x, tb.c, 0, 0);
    // 堀と壁
    fillShape(x, poly(0, 520, W, 520, W, 560, 0, 560), '#b8a898', { shade: '#7a6a7a', ang: 0, line: INK });
    groundBand(x, 560, H, [[0, '#7ab85a'], [0.5, '#5a9a4a'], [1, '#3a6a3a']]);
    for (let i = 0; i < 300; i++) { const xx = R(W), y = R(570, H); pencil(x, [[xx, y], [xx + R(-4, 4), y - R(6, 16)]], { color: vary('#2f5a2f', 20), w: 1.1, passes: 1, alpha: 0.5 }); }
  };
  BG.berlin = x => {
    sky(x, [[0, '#0e1236'], [0.35, '#1e2458'], [0.55, '#3a2e6a'], [0.66, '#ff8a6a'], [0.72, '#ffb88a'], [1, '#3a2a40']]);
    stars(x, 220, [0, 0, W, 420], { fade: true, sp: 10 });
    // テレビ塔とプテラノドン
    pencil(x, [[1180, 560], [1182, 180]], { w: 7, passes: 2, color: '#2a2850' }); fillShape(x, E(1181, 230, 30, 30, 0, 24), '#3a3868', { shade: '#1a1838', lw: 1.3 }); pencil(x, [[1181, 200], [1181, 100]], { w: 2, passes: 1 }); glow(x, 1181, 100, 14, '#ff4a4a', 0.9, 'lighter');
    const pt = [[1170, 196], [1190, 188], [1204, 194], [1240, 170], [1214, 198], [1196, 200], [1178, 214], [1160, 210], [1132, 186], [1160, 200]]; x.save(); x.beginPath(); pathOf(x, pt, true); x.fillStyle = '#1a1838'; x.fill(); x.restore(); hikari(x, pt.slice(0, 5), { color: '#ffb88a', w: 1.2, passes: 1 });
    for (let i = 0; i < 16; i++) put(x, PROPS.bldg(R(0.8, 1.2)).c, i * 110 + R(-30, 30) - 40, 560 - 280);
    // 遠くの壁と見張り塔
    fillShape(x, poly(0, 560, W, 560, W, 600, 0, 600), '#9a94a8', { shade: '#5a5070', ang: 0 });
    for (let i = 0; i < 4; i++) put(x, PROPS.tower(0.55).c, 150 + i * 420, 600 - 170);
    groundBand(x, 600, H, [[0, '#4a5048'], [0.5, '#3a4038'], [1, '#22261e']]);
    for (let i = 0; i < 14; i++) glow(x, R(W), R(650, 880), R(60, 120), '#ffb46a', 0.18, 'lighter');
  };
  BG.mine = x => {
    sky(x, [[0, '#3a2420'], [0.5, '#2a1814'], [1, '#1a0e0c']], { n: 1800 });
    for (let i = 0; i < 9; i++) { const pts = ridgeLine(0, W, 60 + i * 100 + R(-20, 20), 40, 0.004, 10); pencil(x, pts, { w: R(2, 5), alpha: 0.35, color: pick(['#6a4434', '#8a5a3a', '#4a2a24']), passes: 2 }); }
    for (let i = 0; i < 14; i++) { const xx = R(W), yy = R(H), pts = []; for (let t = 0; t < 8; t++) pts.push([xx + t * 22 + R(-6, 6), yy + Math.sin(t) * 12]); hikari(x, pts, { color: pick(['#3fc8a0', '#e8c45a', '#5fb0e8']), w: 2.2, alpha: 0.45 }); }
    // 化石の恐竜（カメオ）
    const fx = 1180, fy = 420; for (let i = 0; i < 12; i++) { pencil(x, [[fx - 80 + i * 14, fy - 10 + Math.sin(i * 0.6) * 10], [fx - 80 + i * 14, fy + 18 + Math.sin(i * 0.6) * 10]], { w: 3, color: '#e8d8b8', alpha: 0.6, passes: 1 }); } fillShape(x, E(fx + 110, fy - 30, 40, 24, 0.2, 18), '#e8d8b8', { lw: 1.3, baseA: 0.4 }); x.beginPath(); x.arc(fx + 120, fy - 36, 7, 0, TAU); x.fillStyle = '#2a1814'; x.fill(); pencil(x, [[fx + 110, fy - 14], [fx + 130, fy - 10], [fx + 146, fy - 18]], { w: 2, color: '#2a1814', passes: 1 });
    for (let i = 0; i < 90; i++) dust(x, R(W), R(H), R(2, 5), '#e8c45a', 4, 0.6);
    const g = x.createRadialGradient(W / 2, H / 2, 200, W / 2, H / 2, 900); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(10,4,4,0.6)'); x.fillStyle = g; x.fillRect(0, 0, W, H);
  };
  BG.aqua = x => {
    sky(x, [[0, '#0a1a2a'], [0.5, '#12304a'], [0.62, '#163a54'], [1, '#0e2232']], { n: 2000 });
    for (let i = 0; i < 5; i++) put(x, PROPS.tank(R(1.1, 1.4)).c, i * 340 + R(-30, 30) - 40, 520 - 240);
    // プレシオサウルスの模型（カメオ）
    glow(x, 1380, 200, 150, '#5fd8ff', 0.3, 'lighter'); const pl = SP.tube([[1300, 230], [1360, 210], [1400, 170], [1430, 150]], 22, 8); fillShape(x, pl.concat(), '#2f6a8a', { lw: 1.2, baseA: 0.6 }); fillShape(x, E(1440, 146, 16, 10, 0.2, 14), '#2f6a8a', { lw: 1.2 }); glow(x, 1446, 142, 6, '#fff6c0', 0.9, 'lighter');
    put(x, PROPS.pipe(2.2).c, 600, 120); put(x, PROPS.pipe(1.6).c, 1100, 80);
    groundBand(x, 560, H, [[0, '#2a4050'], [0.5, '#1e3040'], [1, '#121c26']]);
    for (let i = 0; i < 40; i++) { const xx = R(W), y = R(600, H); hikari(x, [[xx, y], [xx + R(40, 140), y + R(-3, 3)]], { color: '#5fd8ff', w: R(1, 2.4), alpha: 0.35 }); }
    for (let r = 0; r < 8; r++) pencil(x, [[0, 600 + r * 40], [W, 600 + r * 40 + R(-4, 4)]], { w: 1, alpha: 0.18, passes: 1, color: '#5fd8ff' });
  };
  BG.desert = x => {
    sky(x, [[0, '#2a2e6a'], [0.25, '#6a4a9a'], [0.45, '#d86a9a'], [0.58, '#ffa88a'], [0.66, '#ffe0a8'], [1, '#ffe8c0']]);
    stars(x, 60, [0, 0, W, 200], { fade: true, sp: 3 });
    glow(x, 1100, 470, 220, '#fff0c0', 0.8, 'lighter'); glow(x, 1100, 470, 60, '#ffffff', 0.9, 'lighter'); rays(x, 1100, 470, 30, 900, '#ffe0a0', { a: 0.12 });
    cumulus(x, 420, 240, 420, 150, { n: 10, tall: 0.3, pal: { light: '#ffe8f0', mid: '#ffc0c8', shadow: '#a06aa8', deep: '#7a4a8a', rim: '#fff0c0' } });
    // 寝そべる竜脚類の形をした山（カメオ）
    const mt = []; for (let xx = 0; xx <= W; xx += 10) { const t = xx / W; let y = 470 - 50 * Math.exp(-((t - 0.25) ** 2) / 0.02) - 90 * Math.exp(-((t - 0.42) ** 2) / 0.006) - 40 * Math.exp(-((t - 0.52) ** 2) / 0.004) - 30 * Math.exp(-((t - 0.8) ** 2) / 0.03) - fbm(xx * 0.01, 3, 3) * 20; mt.push([xx, y]); }
    ridge(x, mt, H, '#b8506a', { hatch: '#8a3a5a', rim: '#ffd0a0', rimA: 0.6, grad: ['#ffa88a', '#5a2a4a', 0.5] });
    put(x, PROPS.acacia(0.8).c, 200, 520 - 190); put(x, PROPS.acacia(0.6).c, 1300, 520 - 140);
    groundBand(x, 520, H, [[0, '#f0b888'], [0.4, '#d8986a'], [1, '#a86a4a']]);
    for (let i = 0; i < 30; i++) { const y = R(540, 880); pencil(x, ridgeLine(R(-100, W), R(-100, W) + 400, y, 6, 0.02, 12), { w: 1.2, alpha: 0.3, passes: 1, color: '#8a5a3a' }); }
  };
  // 全面の紙ざわり＋周辺減光（毎フレーム重ねる）
  function overlay() {
    const L = lay(W, H); AT.paper(L.x, W, H, '#f6ecd8');
    const g = L.x.createRadialGradient(W / 2, H / 2, 300, W / 2, H / 2, 980); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(90,60,110,0.55)'); L.x.fillStyle = g; L.x.fillRect(0, 0, W, H);
    return L.c;
  }
  return { W, H, setScale, lay, put, puffs, spr, fillShape, poly, rect, rockPts, sky, cumulus, ridge, ridgeLine, groundBand, rays, stars, cameo, sweat, sauropod, PROPS, OBST, ENEMY, GATE, cage, BG, overlay, graffiti };
})();
if (typeof module !== 'undefined') module.exports = WD;
