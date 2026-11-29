// =====================================================================
//  TITLE — 一枚の絵。「自由への道連れ」
//  画材: 2B鉛筆 / 色鉛筆 / ソフトパステル / 白コンテ / ひかり色鉛筆(架空)
//  左から右へ、午後→夕方→夜。地平線の太陽へ向かう、解放された生き物の行列。
// =====================================================================
const TITLE = (() => {
  const { R, RI, PI, TAU, pick, mix, rgba, vary, gradAt, pencil, conte, hikari, hatch, pastelStrokes, glow, dust, sparkle, ellipse: E, leaf: LF, pathOf, grainOut, blur } = AT;
  const W = 1600, H = 900, SUN = [1010, 600], HOR = 602;
  const ss = (a, b, t) => { t = Math.max(0, Math.min(1, (t - a) / (b - a))); return t * t * (3 - 2 * t); };

  // ---- 空の色場：横に時間が流れる（午後 → 夕暮れ → 夜） ----
  const DAY = [[0, '#ff9e6e'], [0.22, '#ffb87a'], [0.46, '#ffcfa6'], [0.6, '#ffe6c4'], [0.68, '#fff3dc']];
  const DUSK = [[0, '#55298a'], [0.25, '#b8356e'], [0.45, '#ff7f86'], [0.58, '#ffbe9c'], [0.68, '#ffe9c8']];
  const NIGHT = [[0, '#0b0930'], [0.22, '#18165a'], [0.42, '#3e2878'], [0.56, '#9a4488'], [0.66, '#ff9c88']];
  function skyCol(px, py) {
    const v = Math.max(0, Math.min(0.68, py / H)), t = Math.max(0, Math.min(1, px / W * 1.05 + (0.62 - py / H) * 0.32 - 0.05));
    let c = t < 0.5 ? mix(gradAt(DAY, v), gradAt(DUSK, v), ss(0, 0.5, t)) : mix(gradAt(DUSK, v), gradAt(NIGHT, v), ss(0.5, 1, t));
    const d = Math.hypot(px - SUN[0], (py - SUN[1]) * 1.6); c = mix(c, '#fff0c8', Math.max(0, 1 - d / 520) * 0.55);
    return c;
  }
  const crestPts = []; for (let xx = -20; xx <= 960; xx += 16) { const t = (xx + 20) / 980, y = 702 - 98 * (1 - Math.pow(1 - t, 1.6)) - (AT.fbm(xx * 0.012, 7.7, 3) - 0.5) * 22 * (1 - t) - Math.sin(xx * 0.018) * 5 * (1 - t); crestPts.push([xx, y]); }
  crestPts[crestPts.length - 1] = [960, 604];
  function crestY(px) { for (let i = 1; i < crestPts.length; i++) if (px <= crestPts[i][0]) { const a = crestPts[i - 1], b = crestPts[i], t = (px - a[0]) / (b[0] - a[0]); return a[1] + (b[1] - a[1]) * t; } return crestPts[crestPts.length - 1][1]; }
  const shoreK = [[960, 604], [920, 626], [872, 650], [842, 684], [850, 722], [874, 748], [850, 784], [790, 820], [742, 858], [706, 912]];
  const shore = AT.smooth(shoreK, false, 14).map(p => [p[0] + (AT.noise2(p[1] * 0.05, 1.7) - 0.5) * 10, p[1]]);

  // ---- 逆光の生き物（シルエット＋太陽側だけ光る縁） ----
  function backlit(x, type, ph, cx, cy, k, o = {}) {
    const def = SP.DEF[type], b = def.box, m = 16, w = (b[2] - b[0]) * k + m * 2, h = (b[3] - b[1]) * k + m * 2;
    const flip = !!o.flip, ox = flip ? m + b[2] * k : m - b[0] * k, oy = m - b[1] * k;
    const L = WD.lay(w, h);
    SP.draw(L.x, type, ph, ox, oy, k, { flip, light: [0.9, 0.2], pal: o.pal, sty: { backlit: true, bfill: o.fill || '#3b2558', rim: null, line: '#170c26', lineW: 1.05, misreg: 0 } });
    grainOut(L.x, w, h, 0.12);
    const S = WD.lay(w, h); SP.solid(S.x, type, ph, ox, oy, k, { flip, pal: o.pal });
    let lx = SUN[0] - cx, ly = SUN[1] - (cy - h * 0.3); const dd = Math.hypot(lx, ly) || 1; lx /= dd; ly /= dd;
    const rw = o.rimW ?? Math.max(1.4, k * 2.6), Rm = WD.lay(w, h);
    Rm.x.drawImage(S.c, 0, 0, w, h); Rm.x.globalCompositeOperation = 'destination-out'; Rm.x.drawImage(S.c, -lx * rw, -ly * rw, w, h);
    Rm.x.globalCompositeOperation = 'source-in'; Rm.x.fillStyle = o.rimCol || '#ffd98e'; Rm.x.fillRect(0, 0, w, h);
    x.save(); x.translate(cx, cy); if (o.rot) x.rotate(o.rot);
    WD.put(x, L.c, -ox, -oy);
    x.globalCompositeOperation = 'lighter'; x.globalAlpha = o.glowA ?? 0.9; WD.put(x, blur(Rm.c, 6), -ox, -oy); WD.put(x, blur(Rm.c, 3), -ox, -oy); x.globalAlpha = 1; WD.put(x, Rm.c, -ox, -oy);
    x.restore();
  }
  function flower(x, cx, cy, r, col, o = {}) {
    const n = o.n || 5, rot = R(TAU);
    for (let i = 0; i < n; i++) { const a = rot + i / n * TAU, p = E(cx + Math.cos(a) * r * 0.62, cy + Math.sin(a) * r * 0.62 * (o.squash ?? 0.8), r * 0.55, r * 0.36, a, 10); x.save(); x.beginPath(); pathOf(x, p, true); x.fillStyle = vary(col, 14); x.globalAlpha = 0.92; x.fill(); x.restore(); if (r > 4) pencil(x, p, { closed: true, w: 0.7, alpha: 0.6, passes: 1, wob: 0.3, color: mix(col, '#2a1838', 0.6) }); }
    x.beginPath(); x.arc(cx, cy, r * 0.28, 0, TAU); x.fillStyle = o.center || '#ffd25e'; x.fill();
    if (o.lit) conte(x, [[cx - r * 0.5, cy - r * 0.6], [cx + r * 0.1, cy - r * 0.8]], { w: Math.max(1, r * 0.25), alpha: 0.7, color: '#fff6d8' });
  }
  function blade(x, bx, by, h, lean, col, rim, maxW = 9) {
    const tip = [bx + lean, by - h], mid = [bx + lean * 0.4 + R(-3, 3), by - h * 0.55], w = Math.min(maxW, Math.max(1.2, h * R(0.035, 0.06)));
    const p = [[bx - w, by], [mid[0] - w * 0.7, mid[1]], tip, [mid[0] + w * 0.7, mid[1]], [bx + w, by]];
    x.save(); x.beginPath(); pathOf(x, p, true); x.fillStyle = vary(col, 10); x.globalAlpha = 0.95; x.fill(); x.restore();
    if (rim) hikari(x, [[bx + w * 0.6, by - h * 0.15], [mid[0] + w * 0.6, mid[1]], tip], { color: rim, w: Math.max(0.8, w * 0.45), alpha: 0.55, passes: 1 });
  }

  function render(x, S = 1, onStep) {
    const step = async m => { if (onStep) await onStep(m); };
    return (async () => {
      WD.setScale(S); x.save(); x.scale(S, S);
      AT.seed(20261124);
      AT.paper(x, W, H, '#f6ead6');
      await step('空をパステルで');
      // ---------------- 1. 空 ----------------
      {
        const L = WD.lay(W, H);
        for (let y = 0; y < H; y += 3) for (let xx = 0; xx < W; xx += 8) { L.x.fillStyle = skyCol(xx, y); L.x.fillRect(xx, y, 9, 4); }
        pastelStrokes(L.x, [-60, -20, W + 60, 660], { n: 5200, w: [10, 30], alpha: 0.13, len: [90, 280], angle: -0.04, angJ: 0.1, colorFn: (px, py) => vary(skyCol(px, py + R(-20, 20)), 10) });
        const bl = blur(L.c, 8); L.x.globalAlpha = 0.6; L.x.drawImage(bl, 0, 0, W, H); L.x.globalAlpha = 1;
        pastelStrokes(L.x, [-60, -20, W + 60, 660], { n: 2600, w: [3, 9], alpha: 0.15, len: [40, 150], angle: -0.06, angJ: 0.08, colorFn: (px, py) => vary(skyCol(px, py), 18) });
        grainOut(L.x, W, H, 0.15); WD.put(x, L.c, 0, 0);
      }
      await step('星と月を白コンテで');
      // ---------------- 2. 夜の側：星・月・流れ星 ----------------
      for (let i = 0; i < 520; i++) {
        const px = W * (0.42 + 0.58 * Math.sqrt(R(1))), py = R(0, 470) * Math.pow(R(1), 0.6), nt = ss(0.45, 0.95, px / W + (0.6 - py / H) * 0.3);
        if (R(1) > nt) continue; x.globalAlpha = R(0.35, 0.95) * nt; x.fillStyle = pick(['#fffaf0', '#ffe9c8', '#d8e4ff', '#ffd8f0']); const s = R(0.7, 2.3); x.fillRect(px, py, s, s);
      }
      x.globalAlpha = 1;
      for (let i = 0; i < 16; i++) { const px = R(980, 1590), py = R(10, 300); sparkle(x, px, py, R(5, 13), pick(['#fffaf0', '#e8f0ff']), { rot: 0, ga: 0.35 }); }
      { // 三日月
        const mx = 1452, my = 118, r = 36; glow(x, mx, my, 150, '#fff0c8', 0.3, 'lighter');
        const L = WD.lay(W, H); L.x.beginPath(); L.x.arc(mx, my, r, 0, TAU); L.x.fillStyle = '#fff4d0'; L.x.fill(); L.x.globalCompositeOperation = 'destination-out'; L.x.beginPath(); L.x.arc(mx + 15, my - 9, r * 0.92, 0, TAU); L.x.fill(); L.x.globalCompositeOperation = 'source-atop'; hatch(L.x, null, { color: '#ffd890', bounds: [mx - r, my - r, mx + r, my + r], gap: 2, alpha: 0.5, len: [6, 18] }); grainOut(L.x, W, H, 0.2); WD.put(x, L.c, 0, 0);
        const arcPts = []; for (let a = 0.75; a <= 4.4; a += 0.2) arcPts.push([mx + Math.cos(a + 0.6) * r, my + Math.sin(a + 0.6) * r]); pencil(x, arcPts, { w: 1.1, alpha: 0.5, passes: 1, color: '#8a6a4a' });
      }
      hikari(x, [[1338, 52], [1262, 96], [1190, 132]], { color: '#fff6e0', w: 2.2, alpha: 0.9, passes: 2, taper: 0.5 }); glow(x, 1190, 132, 18, '#ffffff', 0.7, 'lighter');
      await step('衝撃波の輪');
      // ---------------- 3. 光の筋と衝撃波 ----------------
      WD.rays(x, SUN[0], SUN[1], 46, 1300, '#ffd9a0', { a0: PI + 0.08, spread: PI - 0.16, a: 0.13 });
      for (const [rr, a] of [[150, 0.5], [250, 0.36], [380, 0.22]]) {
        let ang = PI + 0.12; while (ang < TAU - 0.12) { const len = R(0.06, 0.22), pts = []; for (let t = 0; t <= 1; t += 0.1) { const q = ang + len * t; pts.push([SUN[0] + Math.cos(q) * rr, SUN[1] + Math.sin(q) * rr * 0.94]); } (R(1) < 0.5 ? hikari : conte)(x, pts, { color: '#fff3d6', w: R(1.2, 2.6), alpha: a, passes: 1 }); ang += len + R(0.04, 0.16); }
      }
      await step('雲を描く');
      // ---------------- 5. 入道雲（左：午後の金、右：夜の菫） ----------------
      WD.cumulus(x, 1340, 540, 640, 300, { light: [-0.92, 0.38], tall: 0.35, pal: { light: '#ffd6c6', mid: '#d79bbd', shadow: '#5d3d8c', deep: '#2f2163', rim: '#ffdca0' }, glow: 0.25 });
      WD.cumulus(x, 310, 578, 660, 340, { light: [0.93, 0.36], tall: 0.5, lean: 8, shadeD: 0.16, shA: 0.4, pal: { light: '#fff3dc', mid: '#ffcaa8', shadow: '#b4609a', deep: '#6a3482', rim: '#fff2b8' }, glow: 0.18 });
      // ---- 雲の首長竜：右の雲に寝そべって、行列を見おろしている ----
      {
        const C = [];
        for (let i = 0; i <= 10; i++) { const t = i / 10, a = PI * (1 - t); C.push([1340 + Math.cos(a) * 120, 330 - Math.sin(a) * 70 + R(-6, 6), R(48, 64)]); }
        for (let i = 0; i < 6; i++) C.push([1300 + R(-90, 120), 330 + R(-30, 20), R(50, 70)]);
        for (let i = 0; i <= 8; i++) { const t = i / 8; C.push([1460 + t * 140, 340 + t * 70 + Math.sin(t * 3) * 10, 46 - t * 24]); }
        const neck = [[1255, 300], [1215, 250], [1178, 206], [1150, 172], [1128, 150]];
        for (let i = 0; i < neck.length - 1; i++) for (let t = 0; t < 1; t += 0.34) { const p0 = neck[i], p1 = neck[i + 1]; C.push([p0[0] + (p1[0] - p0[0]) * t + R(-3, 3), p0[1] + (p1[1] - p0[1]) * t, 40 - (i + t) * 4.2]); }
        C.push([1104, 140, 31], [1084, 156, 21], [1066, 162, 15], [1118, 124, 18]);
        WD.puffs(x, C, null, { light: '#ffe8dc', mid: '#e2a8c6', shadow: '#6a4496', deep: '#3a2a70', rim: '#ffe0a2' }, [-0.74, 0.67], { h: 260, shadeD: 0.2, glow: 0.3 });
        // にっこり閉じた目・ほお・口
        pencil(x, [[1090, 138], [1098, 131], [1107, 137]], { w: 2.2, color: '#4a2a6a', passes: 2 }); glow(x, 1094, 152, 13, '#ff8fb0', 0.5);
        pencil(x, [[1058, 166], [1068, 170], [1080, 167]], { w: 1.6, color: '#4a2a6a', passes: 1 });
        sparkle(x, 1060, 108, 16, '#fffaf0', { rot: 0 }); sparkle(x, 1150, 96, 9, '#fffaf0', { rot: 0 });
      }
      for (const [cx, cy, w, h, a] of [[640, 596, 300, 70, 0.9], [790, 598, 160, 40, 0.8], [1210, 600, 220, 48, 0.85], [1530, 600, 180, 46, 0.8]]) WD.cumulus(x, cx, cy, w, h, { tall: 0, n: 7, alpha: a, light: [(SUN[0] - cx) > 0 ? 0.95 : -0.95, -0.3], pal: { light: '#ffe8d0', mid: '#ffb8a0', shadow: '#b8608e', deep: '#7a3a7a', rim: '#fff0c0' } });
      await step('太陽と光');
      // ---------------- 6. 太陽・フレア ----------------
      glow(x, SUN[0], SUN[1], 560, '#ff9a60', 0.32, 'lighter'); glow(x, SUN[0], SUN[1], 260, '#ffd890', 0.55, 'lighter'); glow(x, SUN[0], SUN[1], 110, '#fff6dc', 0.9, 'lighter');
      { const L = WD.lay(W, H); L.x.beginPath(); L.x.arc(SUN[0], SUN[1], 58, 0, TAU); L.x.fillStyle = '#fffaea'; L.x.fill(); L.x.globalCompositeOperation = 'source-atop'; pastelStrokes(L.x, [SUN[0] - 60, SUN[1] - 60, SUN[0] + 60, SUN[1] + 60], { n: 90, w: [4, 10], alpha: 0.25, len: [20, 50], color: '#fff0b0' }); grainOut(L.x, W, H, 0.1); WD.put(x, L.c, 0, 0); }
      // 横に伸びるアナモルフィックな光（90年代のフィルムの癖）
      for (let i = 0; i < 4; i++) hikari(x, [[SUN[0] - 620 + R(-40, 40), SUN[1] + R(-2, 2)], [SUN[0], SUN[1] + R(-1, 1)], [SUN[0] + 620 + R(-40, 40), SUN[1] + R(-2, 2)]], { color: '#ffe8c0', w: R(1.5, 3.5), alpha: 0.35, passes: 1, taper: 0.5 });
      sparkle(x, SUN[0], SUN[1] - 4, 120, '#fffdf2', { rot: 0, ga: 0.5 });
      // レンズフレア（太陽から左上へ）
      { const vx = (520 - SUN[0]), vy = (230 - SUN[1]);
        for (const [t, r, col] of [[0.22, 16, '#9fe8ff'], [0.38, 34, '#ffb0e0'], [0.52, 12, '#fff0a0'], [0.7, 58, '#a0c8ff'], [0.86, 22, '#ffc0a0'], [1.08, 80, '#d0a0ff']]) {
          const fx = SUN[0] + vx * t, fy = SUN[1] + vy * t, pts = []; for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + 0.26; pts.push([fx + Math.cos(a) * r, fy + Math.sin(a) * r]); }
          x.save(); x.globalCompositeOperation = 'lighter'; x.beginPath(); pathOf(x, pts, true); x.fillStyle = rgba(col, 0.045); x.fill(); x.restore(); hikari(x, pts.concat([pts[0]]), { color: col, w: 1.1, alpha: 0.16, passes: 1 });
        } }
      await step('遠い山並み');
      // ---------------- 7. 山並み（太陽の所だけ開けている） ----------------
      const mtn = (y0, amp, fr, off, open) => { const p = []; for (let xx = -10; xx <= W + 10; xx += 8) { const gap = ss(80, open, Math.abs(xx - SUN[0])); p.push([xx, y0 - (AT.fbm(xx * fr + off, off, 4) * amp + amp * 0.2) * gap]); } return p; };
      WD.ridge(x, mtn(HOR, 130, 0.0035, 11, 420), H, '#b0709e', { hatch: '#9a5a92', ha: 0.3, rim: '#ffe0b0', rimA: 0.55, grad: ['#ffc0a0', '#6a3a7a', 0.35] });
      WD.ridge(x, mtn(HOR, 80, 0.006, 37, 330), H, '#7c4280', { hatch: '#5e2e6e', ha: 0.35, rim: '#ffd09a', rimA: 0.65, grad: ['#ff9a8a', '#3a2056', 0.4] });
      // 地平線の光の帯
      for (let i = 0; i < 10; i++) hikari(x, [[SUN[0] - R(150, 420), HOR - R(0, 3)], [SUN[0] + R(150, 420), HOR - R(0, 3)]], { color: '#fff0c8', w: R(1, 3), alpha: 0.45, passes: 1 });
      await step('鳥の群れ');
      // ---------------- 8. 鳥の群れ（太陽から渦を巻いて飛び立つ） ----------------
      for (let i = 0; i < 260; i++) {
        const t = Math.pow(i / 260, 0.85), a = PI * 1.02 + t * PI * 0.62 + R(-0.12, 0.12) + Math.sin(t * 9) * 0.08, rr = 90 + t * 980 + R(-40, 40);
        const bx = SUN[0] + Math.cos(a) * rr, by = SUN[1] + Math.sin(a) * rr * 0.62 - t * 60; if (by < 8 || bx < 10 || bx > W - 10) continue;
        const s = 2.4 + t * 9 + R(-1, 2), flap = R(-0.4, 0.5), near = Math.max(0, 1 - Math.hypot(bx - SUN[0], by - SUN[1]) / 500);
        const col = mix('#2a1838', '#6a3a5a', near * 0.8);
        pencil(x, [[bx - s, by - s * (0.35 + flap)], [bx - s * 0.45, by - s * 0.1], [bx, by + s * 0.12]], { w: Math.max(0.8, s * 0.2), color: col, alpha: 0.9, passes: 1, wob: 0.2 });
        pencil(x, [[bx, by + s * 0.12], [bx + s * 0.45, by - s * 0.1], [bx + s, by - s * (0.35 + flap)]], { w: Math.max(0.8, s * 0.2), color: col, alpha: 0.9, passes: 1, wob: 0.2 });
        if (near > 0.1) hikari(x, [[bx - s * 0.6, by - s * 0.3], [bx, by]], { color: '#ffe0a0', w: 1, alpha: near, passes: 1 });
      }
      await step('湖');
      // ---------------- 9. 湖（右下）：空と太陽を映す ----------------
      {
        const lake = shore.concat([[W + 10, 910], [W + 10, HOR]]);
        const L = WD.lay(W, H); L.x.beginPath(); pathOf(L.x, lake, true); L.x.clip();
        for (let y = HOR; y < H; y += 3) for (let xx = 600; xx < W; xx += 10) { const ry = HOR - (y - HOR) * 0.55; L.x.fillStyle = mix(skyCol(xx, Math.max(0, ry)), '#1a1040', ss(HOR, H + 80, y) * 0.6); L.x.fillRect(xx, y, 11, 4); }
        pastelStrokes(L.x, [600, HOR, W, H], { n: 1500, w: [2, 7], alpha: 0.2, len: [30, 160], angle: 0, angJ: 0.02, colorFn: (px, py) => vary(mix(skyCol(px, Math.max(0, HOR - (py - HOR) * 0.55)), '#1a1040', ss(HOR, H, py) * 0.6), 14) });
        // 太陽の光の道
        for (let i = 0; i < 160; i++) { const t = Math.pow(R(1), 1.4), y = HOR + 4 + t * (H - HOR), wd = 20 + t * 260, cx = SUN[0] + R(-wd, wd) * Math.pow(R(1), 0.7) + t * 60, l = R(10, 50) * (0.4 + t); hikari(L.x, [[cx - l, y], [cx + l, y + R(-1, 1)]], { color: pick(['#fff4d0', '#ffd890', '#ffb880']), w: R(1, 3) * (0.5 + t), alpha: R(0.4, 0.9) * (1 - t * 0.5), passes: 1 }); }
        // 夜側の星の映り込み
        for (let i = 0; i < 80; i++) { const px = R(1250, W), py = R(HOR + 10, H); L.x.globalAlpha = R(0.2, 0.6); L.x.fillStyle = '#fff6e0'; L.x.fillRect(px, py, R(2, 8), 1.2); }
        L.x.globalAlpha = 1;
        for (let i = 0; i < 70; i++) { const y = R(HOR + 6, H), xx = R(620, W), l = R(20, 90) * (0.4 + (y - HOR) / 300); pencil(L.x, [[xx, y], [xx + l * 0.5, y + R(-1.5, 1.5)], [xx + l, y]], { w: 1, alpha: 0.25, passes: 1, color: '#1e1240' }); }
        grainOut(L.x, W, H, 0.14); WD.put(x, L.c, 0, 0);
      }
      await step('丘と行列');
      // ---------------- 10. 丘（左の大地） ----------------
      {
        const hill = crestPts.concat(shore.slice(1)).concat([[-20, 910]]);
        const L = WD.lay(W, H); L.x.beginPath(); pathOf(L.x, hill, true); L.x.fillStyle = '#35234e'; L.x.fill();
        L.x.globalCompositeOperation = 'source-atop';
        const g = L.x.createLinearGradient(0, 600, 0, 900); g.addColorStop(0, '#6a3a6e'); g.addColorStop(0.35, '#3b2a5a'); g.addColorStop(1, '#1c1430'); L.x.fillStyle = g; L.x.fillRect(0, 590, W, 320);
        const g2 = L.x.createRadialGradient(SUN[0], SUN[1], 30, SUN[0], SUN[1], 700); g2.addColorStop(0, 'rgba(255,170,120,0.55)'); g2.addColorStop(1, 'rgba(255,170,120,0)'); L.x.fillStyle = g2; L.x.fillRect(0, 590, W, 320);
        hatch(L.x, null, { color: '#24183e', bounds: [0, 590, 1000, 910], gap: 3.4, alpha: 0.28, angle: -1.15, len: [6, 18], vary: 14, jitter: 1.5 });
        hatch(L.x, null, { color: '#5a3a6a', bounds: [0, 590, 1000, 910], gap: 4.4, alpha: 0.18, angle: 0.7, len: [5, 14], vary: 14, jitter: 1.5 });
        for (let i = 0; i < 40; i++) { const px = R(0, 900), py = R(crestY(px) + 20, 900); AT.pastelStrokes(L.x, [px - 60, py - 10, px + 60, py + 10], { n: 8, w: [8, 20], alpha: 0.08, len: [40, 120], color: pick(['#7a4a7a', '#2a1a40', '#9a5a7a']) }); }
        // 草の流れ（丘の斜面）
        for (let i = 0; i < 900; i++) { const px = R(-10, 960), cy = crestY(px), py = R(cy + 4, 910), t = (py - cy) / 300, s = 3 + t * 16; pencil(L.x, [[px, py], [px + s * 0.3, py - s * 0.6], [px + s * 0.7, py - s]], { w: 0.8 + t * 1.4, color: pick(['#24183e', '#4a2e62', '#2e2048']), alpha: 0.5, passes: 1, wob: 0.3 }); }
        L.x.globalCompositeOperation = 'source-over';
        grainOut(L.x, W, H, 0.14); WD.put(x, L.c, 0, 0);
        hikari(x, crestPts.map(p => [p[0], p[1] + 1.2]), { color: '#ffd28e', w: 2.6, alpha: 0.8, passes: 2 });
        x.save(); x.globalCompositeOperation = 'lighter'; x.globalAlpha = 0.5; const rl = WD.lay(W, H); hikari(rl.x, crestPts.map(p => [p[0], p[1] + 2]), { color: '#ffb070', w: 8, alpha: 0.6, passes: 1 }); WD.put(x, blur(rl.c, 8), 0, 0); x.restore();
      }
      { // 稜線の一本木と岩、浜の光
        const tx = 250, ty = crestY(250) + 2, L = WD.lay(W, H), tr = [[tx, ty], [tx - 4, ty - 50], [tx + 6, ty - 92], [tx + 2, ty - 120]];
        L.x.beginPath(); AT.pathOf(L.x, SP.tube(tr, 6, 2.5), true); L.x.fillStyle = '#24163a'; L.x.fill();
        for (const [bx2, by2, ex, ey] of [[tx + 3, ty - 80, tx + 52, ty - 112], [tx, ty - 96, tx - 40, ty - 124], [tx + 4, ty - 110, tx + 20, ty - 140]]) { L.x.beginPath(); AT.pathOf(L.x, SP.tube([[bx2, by2], [(bx2 + ex) / 2, (by2 + ey) / 2 + 4], [ex, ey]], 3, 1.2), true); L.x.fill(); }
        for (const [cx3, cy3, rw3] of [[tx + 52, ty - 116, 40], [tx - 42, ty - 128, 34], [tx + 16, ty - 146, 44], [tx + 70, ty - 128, 24]]) for (let i = 0; i < 9; i++) { L.x.beginPath(); L.x.ellipse(cx3 + R(-rw3, rw3) * 0.8, cy3 + R(-8, 6), R(10, 20), R(5, 10), R(-0.2, 0.2), 0, TAU); L.x.fillStyle = pick(['#2a1a40', '#24163a', '#322050']); L.x.fill(); }
        for (const [rx, rw, rh] of [[118, 34, 16], [700, 26, 12], [742, 18, 9]]) { L.x.beginPath(); AT.pathOf(L.x, WD.rockPts(rx, crestY(rx) + 4, rw, rh), true); L.x.fillStyle = '#24163a'; L.x.fill(); }
        grainOut(L.x, W, H, 0.12); WD.put(x, L.c, 0, 0);
        const sil = WD.lay(W, H); sil.x.drawImage(L.c, 0, 0, W, H); sil.x.globalCompositeOperation = 'destination-out'; sil.x.drawImage(L.c, -3, 2, W, H); sil.x.globalCompositeOperation = 'source-in'; sil.x.fillStyle = '#ffd28e'; sil.x.fillRect(0, 0, W, H);
        x.save(); x.globalCompositeOperation = 'lighter'; x.globalAlpha = 0.5; WD.put(x, blur(sil.c, 4), 0, 0); x.globalAlpha = 0.85; WD.put(x, sil.c, 0, 0); x.restore();
        hikari(x, shore.map(p => [p[0] + 2, p[1]]), { color: '#ffd8a8', w: 1.4, alpha: 0.4, passes: 1 });
        for (let i = 0; i < 10; i++) { const p = shore[RI(1, shore.length - 2)]; hikari(x, [[p[0] + 6, p[1] + 3], [p[0] + R(30, 70), p[1] + 3 + R(-1, 1)]], { color: '#fff0d0', w: 1.4, alpha: 0.5, passes: 1 }); }
      }
      // 行列が通った跡に咲く花（ナツメヤシの種の物語）と砂ぼこり
      for (let i = 0; i < 120; i++) { const px = R(80, 900), py = crestY(px) + R(2, 16 + (900 - px) * 0.03); flower(x, px, py, R(1.6, 3.6) * (1 + (900 - px) / 900), pick(['#ff5a6a', '#ffd25e', '#5a8aff', '#fff4e8', '#ff9ac0']), { n: 5 }); }
      for (let i = 0; i < 26; i++) { const px = R(380, 900), py = crestY(px) - R(0, 12); glow(x, px, py, R(14, 40), '#ffc890', 0.22, 'lighter'); dust(x, px, py, R(10, 30), '#ffe0b0', 30, 0.4, 'lighter'); }
      // ---------------- 11. 行列（遠い順に） ----------------
      // 33の灯り（ふわふわと行列についていく）
      for (let i = 0; i < 33; i++) { const t = i / 32, px = 280 + t * 640 + R(-20, 20), py = crestY(px) - 70 - Math.sin(t * 9) * 26 - R(0, 60) * (1 - t); glow(x, px, py, R(14, 22), '#ffb85a', 0.5, 'lighter'); glow(x, px, py, R(3, 5), '#fff6d8', 0.95, 'lighter'); }
      backlit(x, 'pecker', 0.2, 968, 506, 0.5); backlit(x, 'pecker', 0.65, 884, 446, 0.56); backlit(x, 'pecker', 0.4, 806, 494, 0.62);
      backlit(x, 'dino', 0.35, 918, crestY(918) - 24, 0.58, { rimW: 1.8 });
      backlit(x, 'emu', 0.15, 856, crestY(856) + 2, 0.62);
      backlit(x, 'emu', 0.6, 790, crestY(790) + 3, 0.7);
      backlit(x, 'rabbit', 0.3, 724, crestY(724) + 3, 0.72); backlit(x, 'rabbit', 0.75, 682, crestY(682) + 4, 0.75);
      backlit(x, 'flamingo', 0.45, 636, crestY(636) + 4, 0.66);
      backlit(x, 'oran', 0.25, 552, crestY(552) + 6, 1.02);
      backlit(x, 'octo', 0.3, 548, crestY(552) - 92, 0.56, { rot: -0.15 });
      backlit(x, 'crab', 0.5, 458, crestY(458) + 5, 0.7);
      backlit(x, 'dino', 0.8, 396, crestY(396) + 6, 0.78, { pal: { body: '#ff8fa0' } });
      backlit(x, 'rabbit', 0.1, 330, crestY(330) + 7, 0.8);
      await step('跳ねるシーラカンス');
      // シーラカンス：湖から跳ねる（4億年ぶんの跳躍）
      for (let i = 0; i < 3; i++) { const r = 30 + i * 28; pencil(x, E(1170, 812, r, r * 0.22, 0, 30), { closed: true, w: 1.4, color: '#ffe8c0', alpha: 0.55 - i * 0.12, passes: 1, comp: 'lighter' }); }
      for (let i = 0; i < 40; i++) { const a = R(-PI * 0.95, -PI * 0.05), r = R(20, 90); const px = 1170 + Math.cos(a) * r, py = 806 + Math.sin(a) * r * 1.2; x.beginPath(); x.ellipse(px, py, R(1.5, 4), R(2, 5), a, 0, TAU); x.fillStyle = 'rgba(255,240,210,0.85)'; x.fill(); }
      hikari(x, [[1120, 800], [1140, 740], [1175, 700], [1220, 690]], { color: '#fff0d0', w: 2, alpha: 0.6, passes: 1 });
      backlit(x, 'coela', 0.2, 1236, 700, 1.3, { rot: -0.32, rimCol: '#ffe2a0' });
      await step('手前の草と、こわれた檻');
      // ---------------- 12. 手前：壊れた檻と鎖、花 ----------------
      {
        const L = WD.lay(W, H), cx = 330, cy = 878;
        // 横倒しの鳥かご（扉は開いたまま）
        const ring = E(cx, cy - 70, 110, 70, -0.12, 40); pencil(L.x, ring.slice(0, 22), { w: 3, color: '#170c26', passes: 2 });
        for (let i = 0; i < 9; i++) { const a = PI + 0.15 + i * 0.32, bx = cx + Math.cos(a) * 110, by = cy - 70 + Math.sin(a) * 70; const bend = i === 4 ? 26 : i === 5 ? -20 : R(-3, 3); pencil(L.x, [[bx, by], [cx + (bx - cx) * 0.5 + bend, cy - 20 + R(-4, 4)], [cx + (bx - cx) * 0.95, cy + 4]], { w: 2.6, color: '#170c26', passes: 2 }); }
        pencil(L.x, [[cx - 115, cy], [cx + 115, cy + 6]], { w: 5, color: '#170c26', passes: 2 });
        const door = [[cx + 96, cy - 40], [cx + 170, cy - 90], [cx + 196, cy - 50], [cx + 124, cy - 4]]; pencil(L.x, door, { closed: true, w: 2.6, color: '#170c26', passes: 2 }); for (let i = 1; i < 4; i++) pencil(L.x, [[door[0][0] + (door[3][0] - door[0][0]) * i / 4, door[0][1] + (door[3][1] - door[0][1]) * i / 4], [door[1][0] + (door[2][0] - door[1][0]) * i / 4, door[1][1] + (door[2][1] - door[1][1]) * i / 4]], { w: 2, color: '#170c26', passes: 1 });
        // 切れた鎖
        let px = cx - 140, py = cy - 30; for (let i = 0; i < 9; i++) { const a = 0.9 + Math.sin(i) * 0.3, lx = px - Math.cos(a) * 18, ly = py + Math.sin(a) * 12; if (i !== 6) pencil(L.x, E((px + lx) / 2, (py + ly) / 2, 11, 6, -a + (i % 2 ? 0 : 0.4), 16), { closed: true, w: 2.8, color: '#170c26', passes: 2 }); else { hikari(L.x, [[px, py], [lx, ly]], { color: '#fff0b0', w: 3 }); sparkle(L.x, (px + lx) / 2, (py + ly) / 2, 16, '#fffaf0', { rot: 0 }); } px = lx; py = ly; }
        // 檻に巻きつく蔓と花
        const vine = []; for (let t = 0; t <= 1; t += 0.05) vine.push([cx - 100 + t * 220, cy - 30 - Math.sin(t * PI) * 90 + Math.sin(t * 14) * 10]); pencil(L.x, vine, { w: 2.2, color: '#2e5a3a', passes: 2 });
        for (let i = 0; i < vine.length; i += 2) { const [vx, vy] = vine[i]; const lf = LF(vx, vy, R(12, 20), 5, R(TAU), 5); L.x.save(); L.x.beginPath(); pathOf(L.x, lf, true); L.x.fillStyle = vary('#3f7a4a', 12); L.x.fill(); L.x.restore(); }
        WD.put(x, L.c, 0, 0);
        for (let i = 0; i < 9; i++) { const v = vine[RI(2, vine.length - 2)]; flower(x, v[0] + R(-8, 8), v[1] + R(-8, 8), R(6, 11), pick(['#ff4a5a', '#ffd25e', '#4a7aff', '#fff4e8']), { lit: true }); }
        // リム
        hikari(x, ring.slice(4, 14).map(p => [p[0] + 2, p[1]]), { color: '#ffd28e', w: 1.8, alpha: 0.7 });
      }
      // 手前の大きなエミュー（いちばん近い道連れ）
      backlit(x, 'emu', 0.55, 150, 905, 1.6, { glowA: 1 });
      // 手前の草むら（全幅）
      for (let i = 0; i < 520; i++) { const bx = R(-20, W + 20), by = 905 + R(-6, 10), h = R(30, 120) * (bx > 900 ? 0.8 : 1) * (bx < 260 ? 0.55 : 1), lean = R(-10, 40); blade(x, bx, by, h, lean, pick(['#1a1030', '#221438', '#2a1a40', '#16202e']), bx > 500 ? '#ffc890' : '#ffb880'); }
      for (let i = 0; i < 60; i++) { const bx = R(0, 700), by = R(840, 900); flower(x, bx, by, R(5, 12), pick(['#ff4a5a', '#ffd25e', '#4a7aff', '#fff4e8', '#ff9ac0']), { lit: R(1) < 0.6 }); }
      // 湖の葦
      for (let i = 0; i < 46; i++) { const bx = R(1400, W + 10), by = 905; blade(x, bx, by, R(110, 220), R(-26, 6), '#1a1030', '#ffcf9a', 3.2); if (R(1) < 0.4) { const ty = by - R(120, 200); x.beginPath(); x.ellipse(bx - 4, ty, 4, 16, 0.1, 0, TAU); x.fillStyle = '#2a1a20'; x.fill(); } }
      await step('花びらと光の粒');
      // ---------------- 13. 舞う花びら・光の粒 ----------------
      for (let i = 0; i < 80; i++) {
        const t = R(1), px = R(-20, 1300), py = R(380, 880) - px * 0.18, s = R(2.4, 6) * (py / 600 + 0.3), a = R(TAU), col = pick(['#ffb0c8', '#ffd0a0', '#ffe6f0', '#ff8fa8', '#ffd25e', '#9fc0ff']);
        const p = E(px, py, s, s * 0.55, a, 10); x.save(); x.beginPath(); pathOf(x, p, true); x.fillStyle = col; x.globalAlpha = 0.85; x.fill(); x.restore(); if (s > 5) pencil(x, p, { closed: true, w: 0.7, alpha: 0.35, passes: 1, wob: 0.2 });
      }
      for (let i = 0; i < 110; i++) { const px = R(W), py = R(H), near = Math.max(0, 1 - Math.hypot(px - SUN[0], py - SUN[1]) / 900); glow(x, px, py, R(2, 6), pick(['#fff4d0', '#ffd8f0', '#d8f0ff']), 0.18 + near * 0.45, 'lighter'); }
      for (let i = 0; i < 22; i++) sparkle(x, R(60, W - 60), R(60, 860), R(6, 16), '#fffaf0', { rot: 0, ga: 0.3 });
      await step('仕上げ');
      // ---------------- 14. 仕上げ：にじみ・周辺減光・紙 ----------------
      {
        const src = x.canvas; const bl = blur(src, 16);
        x.save(); x.setTransform(1, 0, 0, 1, 0, 0); x.globalCompositeOperation = 'screen'; x.globalAlpha = 0.22; x.drawImage(bl, 0, 0); x.restore();
        const g = x.createRadialGradient(W * 0.6, H * 0.6, 260, W * 0.55, H * 0.55, 1050); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(40,16,70,0.55)'); x.save(); x.globalCompositeOperation = 'multiply'; x.fillStyle = g; x.fillRect(0, 0, W, H); x.restore();
        const L = WD.lay(W, H); AT.paper(L.x, W, H, '#f6ead6'); x.save(); x.globalCompositeOperation = 'multiply'; x.globalAlpha = 0.22; WD.put(x, L.c, 0, 0); x.restore();
        x.save(); grainOut(x, W, H, 0.05); x.restore();
      }
      x.restore(); WD.setScale(1);
      return x.canvas;
    })();
  }
  return { render, SUN, crestY };
})();
if (typeof module !== 'undefined') module.exports = TITLE;
