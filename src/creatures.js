// =====================================================================
//  CREATURES — 道連れになる生き物たち（すべて手描きパーツの組み合わせ）
//  単位系: 100 ≒ 体の大きさ。右向き。原点は足もと（泳ぐ/飛ぶものは中心）
// =====================================================================
const SP = (() => {
  const { ellipse: E, capsule: CAP, leaf: LF, PI, TAU, R } = AT;
  const C = {
    line: '#2a1838', teal: '#3fb6a8', tealD: '#2a7f8e', pink: '#ff6f9f', peach: '#ffb38a', gold: '#ffd25e',
    emu: '#6d4c3d', emuD: '#46302b', emuSkin: '#8a9cc4', leg: '#5d6a8a',
    coel: '#3f6aa6', coelD: '#263f6e', oran: '#d8692c', oranD: '#8e3a1e', face: '#d89a74',
    black: '#2b2533', cream: '#f4ecdc', red: '#e2343f', rab: '#9c8572', rabD: '#655246',
    octo: '#e45a40', octoD: '#9c2b3c', seed: '#8a5a36', leafG: '#5fb35a', leafD: '#2f7a4a',
  };

  function ik(hx, hy, fx, fy, l1, l2, bend = 1) {
    let dx = fx - hx, dy = fy - hy, d = Math.hypot(dx, dy); const md = l1 + l2 - 0.5; if (d > md) { fx = hx + dx / d * md; fy = hy + dy / d * md; dx = fx - hx; dy = fy - hy; d = md; }
    const a = Math.atan2(dy, dx), c = Math.acos(Math.max(-1, Math.min(1, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d))));
    return [[hx + Math.cos(a - c * bend) * l1, hy + Math.sin(a - c * bend) * l1], [fx, fy]];
  }
  // 走る脚（太もも＋すね＋足指）
  function leg(ph, hx, hy, l1, l2, stride, lift, fill, o = {}) {
    const a = ph * TAU, fx = hx + Math.cos(a) * stride + (o.fwd || 0), fy = (o.ground ?? 0) - Math.max(0, Math.sin(a)) * lift;
    const [kn, ft] = ik(hx, hy, fx, fy, l1, l2, o.bend ?? -1);
    const P = [{ pts: CAP(hx, hy, kn[0], kn[1], o.r1 ?? 6, o.r2 ?? 4), fill }, { pts: CAP(kn[0], kn[1], ft[0], ft[1], o.r2 ?? 4, o.r3 ?? 3), fill }];
    const toes = o.toes ?? 2; for (let i = 0; i < toes; i++) P.push({ pts: CAP(ft[0], ft[1], ft[0] + (o.toeL ?? 9) * Math.cos(-0.25 + i * 0.35), ft[1] + 1 + i * 1.2, 2.2, 1.4), fill: o.toeFill || fill, lineMul: 0.7, hi: false });
    return P;
  }
  // 中心線から太さを持たせた管（タコの腕・首など）
  function tube(cl, w0, w1) {
    const L = [], Rr = [];
    for (let i = 0; i < cl.length; i++) {
      const a = cl[Math.max(0, i - 1)], b = cl[Math.min(cl.length - 1, i + 1)]; let dx = b[0] - a[0], dy = b[1] - a[1]; const l = Math.hypot(dx, dy) || 1;
      const w = w0 + (w1 - w0) * (i / (cl.length - 1)); L.push([cl[i][0] - dy / l * w, cl[i][1] + dx / l * w]); Rr.push([cl[i][0] + dy / l * w, cl[i][1] - dx / l * w]);
    }
    return L.concat(Rr.reverse());
  }

  // ---------------- 生き物の定義 ----------------
  const DEF = {};

  // 小さな羽毛恐竜（主人公・ステージ0）
  DEF.dino = {
    box: [-78, -112, 62, 6], pal: { body: C.teal, d: C.tealD, f1: C.pink, f2: C.peach, f3: C.gold },
    fn(ph, p) {
      const P = [], s = Math.sin(ph * TAU), by = -50 - Math.abs(Math.cos(ph * TAU)) * 3;
      P.push(...leg(ph + 0.5, 4, by + 8, 22, 27, 13, 9, p.d, { toes: 2 }));
      P.push({ pts: CAP(-10, by - 2, -66, by - 18 + s * 4, 11, 2.5), fill: p.body });
      for (let i = 0; i < 5; i++) { const t = (i + 1) / 5, x = -16 - t * 50, y = by - 4 - t * 12 + s * 4 * t; P.push({ pts: LF(x, y, 13 + 5 * t, 4.4, PI + 0.4 + 0.15 * s, 5), fill: i % 2 ? p.f1 : p.f2, lineMul: 0.6 }); }
      P.push({ pts: E(0, by, 26, 17.5, -0.18, 28), fill: p.body });
      P.push({ pts: E(6, by + 7, 15, 7, -0.1, 18), fill: p.f3, noLine: true, hi: false });
      P.push({ pts: CAP(13, by - 6, 24, by - 28, 9.5, 7.5), fill: p.body });
      P.push({ pts: E(30, by - 34, 13.5, 11, 0.05, 22), fill: p.body });
      P.push({ pts: CAP(34, by - 32, 51, by - 28.5, 7.5, 4.5), fill: p.body });
      for (let i = 0; i < 3; i++) P.push({ pts: LF(21 + i * 5, by - 42, 11 + i * 2, 3.2, -2.25 - i * 0.28 + s * 0.12, 4), fill: i === 1 ? p.f3 : p.f1, lineMul: 0.6 });
      const wa = -0.5 + s * 0.6;
      for (let i = 0; i < 3; i++) P.push({ pts: LF(13 - i * 3, by + 1, 15, 3.6, PI * 0.72 + wa * 0.35 + i * 0.16, 4), fill: [p.f1, p.f3, p.f2][i], lineMul: 0.6 });
      P.push({ pts: CAP(10, by - 4, 18 + Math.cos(wa) * 5, by + 9, 4.5, 3.2), fill: p.body });
      P.push(...leg(ph, 4, by + 8, 22, 27, 13, 9, p.body, { toes: 2 }));
      return { parts: P, eyes: [[33, by - 37, 4.8, { iris: C.line, iris2: '#3fb6c8' }]], lines: [[[39, by - 28.5], [45, by - 27.2], [50, by - 28.6]]], dots: [[48, by - 32, 0.9]] };
    }
  };

  DEF.emu = {
    box: [-62, -158, 66, 6], pal: { body: C.emu, d: C.emuD, skin: C.emuSkin, leg: C.leg },
    fn(ph, p) {
      const P = [], s = Math.sin(ph * TAU), by = -84 - Math.abs(Math.cos(ph * TAU)) * 4;
      P.push(...leg(ph + 0.5, 6, by + 14, 34, 42, 24, 14, mixd(p.leg), { r1: 6, r2: 3.6, r3: 3, toes: 3, toeL: 10, bend: -1 }));
      for (let i = 0; i < 4; i++) P.push({ pts: LF(-24 - i * 4, by - 2 + i * 6, 22, 7, PI - 0.4 + i * 0.25 + s * 0.08, 5), fill: p.d, lineMul: 0.6, hi: false });
      P.push({ pts: E(0, by, 35, 27, -0.12, 32, 0.2), fill: p.body, hair: true });
      P.push({ pts: tube([[22, by - 14], [28, by - 30], [32, by - 46 + s], [35, by - 58 + s * 2]], 7, 4.2), fill: p.skin });
      P.push({ pts: E(39, by - 61 + s * 2, 9, 7.2, 0.05, 18), fill: p.d });
      P.push({ pts: CAP(44, by - 60 + s * 2, 56, by - 57.5 + s * 2, 3.8, 1.8), fill: '#3b3036', lineMul: 0.8 });
      P.push(...leg(ph, 6, by + 14, 34, 42, 24, 14, p.leg, { r1: 6, r2: 3.6, r3: 3, toes: 3, toeL: 10, bend: -1 }));
      return { parts: P, eyes: [[41, by - 63 + s * 2, 2.8, { iris: '#7a3a1a', ry: 1 }]] };
    }
  };
  function mixd(c) { return AT.mix(c, '#20152e', 0.3); }

  DEF.coela = {
    box: [-74, -40, 66, 40], swim: true, pal: { body: C.coel, d: C.coelD },
    fn(ph, p) {
      const P = [], s = Math.sin(ph * TAU), c = Math.cos(ph * TAU);
      const sway = t => s * 5 * Math.pow(1 - t, 2);
      const top = [], bot = [];
      for (let i = 0; i <= 16; i++) { const t = i / 16, x = -50 + t * 102, h = Math.pow(Math.sin(PI * Math.min(1, t * 1.04)), 0.62); top.push([x, -20 * h - 1 + sway(t)]); bot.push([x, 17 * h + 1 + sway(t)]); }
      const body = top.concat(bot.reverse());
      const tx = -50, ty = sway(0);
      // 三つ葉の尾びれ
      P.push({ pts: LF(tx + 4, ty - 4, 24, 8, PI + 0.5 + s * 0.15, 5), fill: p.d });
      P.push({ pts: LF(tx + 4, ty + 4, 24, 8, PI - 0.5 + s * 0.15, 5), fill: p.d });
      // 第一背びれ
      P.push({ pts: LF(-2, -18 + sway(0.45), 18, 6, -PI / 2 - 0.9, 5), fill: p.d });
      // 第二背びれ・しりびれ（肉質のひれ）
      P.push({ pts: LF(-28, -14 + sway(0.2), 16, 6, PI + 0.75 + c * 0.2, 5), fill: p.d });
      P.push({ pts: LF(-28, 13 + sway(0.2), 16, 6, PI - 0.75 - c * 0.2, 5), fill: p.d });
      P.push({ pts: body, fill: p.body });
      P.push({ pts: LF(tx - 2, ty, 13, 3.5, PI + s * 0.1, 4), fill: p.body, lineMul: 0.7 });
      // 胸びれ・腹びれ（後ろへ流れる肉質のひれ）
      P.push({ pts: LF(18, 8, 20, 6.5, PI * 0.82 + c * 0.25, 5), fill: p.d });
      P.push({ pts: LF(-6, 15, 16, 5.5, PI * 0.86 - c * 0.2, 5), fill: p.d });
      const spots = []; for (let i = 0; i < 16; i++) { const x = R(-40, 36), h = Math.pow(Math.sin(PI * (x + 50) / 102), 0.62); spots.push([x, R(-15, 12) * h + sway((x + 50) / 102), R(1, 2.3)]); }
      return { parts: P, eyes: [[38, -5 + sway(0.86), 5.4, { iris: '#18223a', iris2: '#d9d27a' }]], lines: [[[30, -14], [25, 0], [29, 13]], [[44, 6], [50, 4]]], spots };
    }
  };

  DEF.oran = {
    box: [-62, -104, 66, 6], pal: { body: C.oran, d: C.oranD, face: C.face },
    fn(ph, p) {
      const P = [], s = Math.sin(ph * TAU), bob = -Math.abs(Math.cos(ph * TAU)) * 3;
      const armP = (q, dk) => { const a = q * TAU; const [el, hd] = ik(20, -62 + bob, 36 + Math.cos(a) * 14, -Math.max(0, Math.sin(a)) * 8, 30, 34, 1); return [{ pts: CAP(20, -62 + bob, el[0], el[1], 9, 7), fill: dk, hair: true }, { pts: CAP(el[0], el[1], hd[0], hd[1], 7, 6.5), fill: dk, hair: true }, { pts: E(hd[0] + 2, hd[1] - 2, 6, 4.5, 0, 12), fill: AT.mix(dk, C.face, 0.4), lineMul: 0.7 }]; };
      const legP = (q, dk) => { const a = q * TAU; const [kn, ft] = ik(-26, -44 + bob, -24 + Math.cos(a) * 11, -Math.max(0, Math.sin(a)) * 7, 22, 24, -1); return [{ pts: CAP(-26, -44 + bob, kn[0], kn[1], 10, 7), fill: dk, hair: true }, { pts: CAP(kn[0], kn[1], ft[0], ft[1], 7, 5), fill: dk }, { pts: E(ft[0] + 3, ft[1] - 2, 7, 4, 0, 12), fill: AT.mix(dk, C.face, 0.4), lineMul: 0.7 }]; };
      const dk = mixd(p.body);
      P.push(...armP(ph + 0.5, dk), ...legP(ph, dk));
      P.push({ pts: E(-6, -56 + bob, 33, 24, -0.22, 30, 0.22), fill: p.body, hair: true });
      P.push({ pts: E(28, -74 + bob, 15.5, 15, 0, 22, 0.15), fill: p.body, hair: true });
      P.push({ pts: E(36, -70 + bob, 10.5, 11.5, 0.15, 20), fill: p.face });
      P.push({ pts: E(41, -63 + bob, 7, 5.5, 0.2, 14), fill: AT.mix(p.face, '#fff0e0', 0.25), lineMul: 0.8 });
      P.push(...legP(ph + 0.5, p.body), ...armP(ph, p.body));
      return { parts: P, eyes: [[39, -75 + bob, 2.8, { iris: '#2a1410', ry: 1 }]], lines: [[[38, -61 + bob], [42, -60 + bob], [45, -61.5 + bob]]] };
    }
  };

  DEF.pecker = {
    box: [-46, -46, 46, 40], fly: true, pal: { b: C.black, w: C.cream, r: C.red },
    fn(ph, p) {
      const P = [], f = Math.sin(ph * TAU);
      const wing = (amt, dark) => LF(-2, -6, 36, 11, -PI / 2 - 0.55 + amt, 6);
      P.push({ pts: wing(f * 1.0 - 0.15), fill: mixd(p.b), lineMul: 0.8 });
      P.push({ pts: LF(-12, 0, 22, 6, PI + 0.12, 5), fill: p.b });
      P.push({ pts: E(0, 0, 18, 10, -0.08, 22), fill: p.b });
      P.push({ pts: E(3, 4, 13, 6, -0.05, 16), fill: p.w, noLine: true });
      P.push({ pts: E(-11, 5, 5, 3.6, 0, 10), fill: p.r, lineMul: 0.6 });
      P.push({ pts: E(16, -7, 9.5, 8.5, 0, 18), fill: p.b });
      P.push({ pts: E(18, -4, 5.5, 3.6, 0.1, 12), fill: p.w, lineMul: 0.6 });
      P.push({ pts: E(10, -10, 4, 3.4, 0, 10), fill: p.r, lineMul: 0.6 });
      P.push({ pts: CAP(23, -7, 38, -5.5, 2.7, 0.9), fill: '#6a6470', lineMul: 0.8 });
      P.push({ pts: wing(f * 1.15 + 0.1), fill: p.b, wingDots: true });
      return { parts: P, eyes: [[19, -9, 2.5, { iris: C.line, ry: 1 }]] };
    }
  };

  DEF.rabbit = {
    box: [-34, -78, 36, 6], pal: { b: C.rab, d: C.rabD, w: C.cream },
    fn(ph, p) {
      const P = [], a = ph * TAU, hop = Math.max(0, Math.sin(a)), by = -18 - hop * 14, tl = Math.cos(a) * 0.22;
      P.push({ pts: CAP(10, by - 18, 2 - hop * 3, by - 46 + hop * 2, 4.6, 3.4), fill: p.d });
      P.push({ pts: E(-10, by + 8 + (1 - hop) * 3, 13, 8, tl + 0.2, 16), fill: p.b });
      P.push({ pts: CAP(-6, by + 12, -18 - hop * 8, by + 18 + hop * 4, 4, 3), fill: p.d });
      P.push({ pts: E(0, by, 22, 15, tl - 0.12, 26, 0.08), fill: p.b });
      P.push({ pts: E(-21, by - 5, 6, 5.5, 0, 12, 0.2), fill: p.w, lineMul: 0.6 });
      P.push({ pts: CAP(12, by + 7, 15 + hop * 9, by + 19 + hop * 1, 4, 3), fill: p.b });
      P.push({ pts: E(18, by - 12, 11.5, 10, 0.25, 20), fill: p.b });
      P.push({ pts: CAP(14, by - 18, 9 - hop * 4, by - 47 + hop * 2, 4.8, 3.8), fill: p.b });
      return { parts: P, eyes: [[22, by - 14, 3, { iris: C.line, ry: 1.1 }]], dots: [[29, by - 10, 1.4, '#e88a9a']] };
    }
  };

  DEF.octo = {
    box: [-76, -40, 44, 40], swim: true, pal: { b: C.octo, d: C.octoD },
    fn(ph, p) {
      const P = [], s = ph * TAU;
      for (let i = 0; i < 8; i++) {
        const far = i % 2 === 0, base = -10 + i * 3.2, cl = [];
        for (let j = 0; j <= 9; j++) { const t = j / 9; cl.push([4 - t * (62 + (i % 3) * 6), base * (1 - t * 0.2) + Math.sin(s * 1 + t * 5 + i) * 9 * t + (i - 3.5) * 2.2 * t]); }
        P.push({ pts: tube(cl, 5.2, 0.8), fill: far ? mixd(p.b) : p.b, lineMul: 0.75, suckers: !far ? cl : null, hi: false });
      }
      P.push({ pts: E(16, -4, 21, 15, 0.12 + Math.sin(s) * 0.05, 26, 0.12), fill: p.b });
      const spots = []; for (let i = 0; i < 8; i++) spots.push([R(4, 30), R(-14, 6), R(1, 2.2)]);
      return { parts: P, eyes: [[13, 2, 4, { iris: C.line, ry: 0.9 }]], spots, spotCol: '#f6b78f' };
    }
  };

  DEF.seed = {
    box: [-34, -64, 36, 22], pal: {},
    fn(ph, p) {
      const P = [], s = Math.sin(ph * TAU);
      P.push({ pts: E(0, 6, 15, 9, 0.15, 20, 0.1), fill: C.seed });
      P.push({ pts: tube([[3, -2], [4 + s, -16], [2 + s * 2, -30]], 2.6, 2), fill: C.leafD, lineMul: 0.8 });
      P.push({ pts: LF(2 + s * 2, -30, 28, 6, -0.6 + s * 0.15, 6), fill: C.leafG });
      P.push({ pts: LF(2 + s * 2, -30, 24, 5.5, -2.5 - s * 0.15, 6), fill: C.leafG });
      P.push({ pts: LF(2 + s * 2, -30, 22, 5, -1.6 + s * 0.2, 6), fill: AT.mix(C.leafG, '#e8ff9a', 0.3) });
      return { parts: P, eyes: [[6, 4, 2.4, { iris: C.line, ry: 1 }]], lines: [[[-9, 8], [0, 10], [9, 8]]] };
    }
  };

  DEF.fenix = { // 救出カプセル「フェニックス」（白・青・赤）と不死鳥の翼
    box: [-70, -84, 70, 84], fly: true, pal: {},
    fn(ph, p) {
      const P = [], f = Math.sin(ph * TAU);
      for (const sgn of [-1, 1]) for (let i = 0; i < 4; i++) P.push({ pts: LF(sgn * 8, -10 + i * 9, 58 - i * 10, 10, PI / 2 - sgn * (PI / 2 + 0.5 - i * 0.2 + f * 0.28), 6), fill: [C.gold, C.peach, C.pink, '#fff0b0'][i], glowWing: true, lineMul: 0.6, hi: false });
      P.push({ pts: CAP(0, -40, 0, 44, 16, 16), fill: '#f2efe6' });
      P.push({ pts: [[-16, -10], [16, -10], [16, 2], [-16, 2]], fill: '#2f55b0', lineMul: 0.7, hi: false });
      P.push({ pts: [[-16, 14], [16, 14], [16, 26], [-16, 26]], fill: '#d8343e', lineMul: 0.7, hi: false });
      P.push({ pts: E(0, -50, 10, 8, 0, 14), fill: '#c9c3b6' });
      P.push({ pts: [[-5, -34], [5, -34], [5, -18], [-5, -18]], fill: '#3a3550', lineMul: 0.7, hi: false });
      P.push({ pts: CAP(0, 44, 0, 58, 6, 4), fill: '#8a8a96', lineMul: 0.8 });
      return { parts: P, eyes: [] };
    }
  };

  DEF.lamp = { // 33の灯り（ひとりにひとつ）
    box: [-26, -26, 26, 26], fly: true, pal: { b: '#c8964a' },
    fn(ph, p) {
      const P = [], f = Math.sin(ph * TAU * 2) * 0.5;
      P.push({ pts: E(0, 0, 13, 12, 0, 18), fill: p.b, lampGlow: 34 + f * 4 });
      P.push({ pts: E(3, -1, 8.5, 8.5, 0, 16), fill: '#fff2c0', lineMul: 0.7, hi: false });
      P.push({ pts: CAP(-12, -2, -18, -6, 3, 2.5), fill: '#6a5a4a', lineMul: 0.7 });
      return { parts: P, eyes: [] };
    }
  };

  DEF.fish = {
    box: [-40, -22, 34, 22], swim: true, pal: { b: '#e8c34a', d: '#b8722a', s: '#2f2a40' },
    fn(ph, p) {
      const P = [], s = Math.sin(ph * TAU), sw = t => s * 3 * (1 - t) * (1 - t);
      const top = [], bot = []; for (let i = 0; i <= 10; i++) { const t = i / 10, x = -24 + t * 50, h = Math.pow(Math.sin(PI * t), 0.75); top.push([x, -12 * h + sw(t)]); bot.push([x, 10 * h + sw(t)]); }
      P.push({ pts: LF(-22, sw(0), 15, 8, PI + s * 0.25, 5), fill: p.d });
      P.push({ pts: LF(-2, -10, 12, 4, -PI / 2 - 0.7, 4), fill: p.d, lineMul: 0.7 });
      P.push({ pts: top.concat(bot.reverse()), fill: p.b });
      P.push({ pts: LF(4, 3, 10, 3.5, PI * 0.8 + s * 0.3, 4), fill: p.d, lineMul: 0.6 });
      return { parts: P, eyes: [[16, -2, 3.2, { iris: p.s, ry: 1 }]], stripes: p.stripe ? [[0, -9, 0, 8], [-10, -8, -10, 7]] : null, stripeCol: p.s };
    }
  };

  DEF.crab = {
    box: [-34, -40, 34, 6], pal: { b: '#e0603a', d: '#9a2f2f' },
    fn(ph, p) {
      const P = [], s = Math.sin(ph * TAU), by = -16 - Math.abs(Math.cos(ph * TAU)) * 2;
      for (let i = 0; i < 3; i++) { const x = -10 + i * 8, a = ph * TAU + i; P.push({ pts: CAP(x, by + 4, x - 6 + Math.cos(a) * 3, -1 - Math.max(0, Math.sin(a)) * 3, 2.2, 1.4), fill: p.d, lineMul: 0.7, hi: false }); }
      P.push({ pts: E(0, by, 19, 12, 0, 22, 0.1), fill: p.b });
      P.push({ pts: CAP(10, by - 6, 18, by - 18 + s * 2, 2.6, 2.2), fill: p.b }, { pts: E(22, by - 22 + s * 2, 8, 6, -0.4 + s * 0.2, 14), fill: p.b });
      P.push({ pts: CAP(-10, by - 6, -16, by - 18 - s * 2, 2.6, 2.2), fill: p.b }, { pts: E(-19, by - 22 - s * 2, 7, 5.5, 0.4, 14), fill: p.b });
      return { parts: P, eyes: [[5, by - 13, 2.6, { iris: C.line, ry: 1 }], [-3, by - 13, 2.6, { iris: C.line, ry: 1 }]] };
    }
  };

  DEF.flamingo = {
    box: [-40, -120, 46, 6], pal: { b: '#ff8fa8', d: '#d85d82' },
    fn(ph, p) {
      const P = [], s = Math.sin(ph * TAU), by = -66 - Math.abs(Math.cos(ph * TAU)) * 3;
      P.push(...leg(ph + 0.5, 2, by + 10, 26, 32, 16, 12, p.d, { r1: 2.8, r2: 2.2, r3: 2, toes: 2, toeL: 7 }));
      P.push({ pts: LF(-18, by - 2, 18, 6, PI + 0.3, 5), fill: p.d });
      P.push({ pts: E(0, by, 22, 14, -0.15, 24, 0.1), fill: p.b });
      P.push({ pts: tube([[14, by - 6], [24, by - 22], [16, by - 36], [20, by - 48 + s]], 4, 3.2), fill: p.b });
      P.push({ pts: E(24, by - 50 + s, 6.5, 5.5, 0, 14), fill: p.b });
      P.push({ pts: CAP(28, by - 50 + s, 34, by - 42 + s, 3, 1.6), fill: '#2b2533', lineMul: 0.7 });
      P.push(...leg(ph, 2, by + 10, 26, 32, 16, 12, p.b, { r1: 2.8, r2: 2.2, r3: 2, toes: 2, toeL: 7 }));
      return { parts: P, eyes: [[25, by - 52 + s, 1.9, { iris: '#c84a2a', ry: 1 }]] };
    }
  };

  DEF.trex = { // 蹂躙モードの「内なる恐竜」
    box: [-150, -170, 120, 8], pal: { b: '#ffcf7a' },
    fn(ph, p) {
      const P = [], s = Math.sin(ph * TAU), by = -92 - Math.abs(Math.cos(ph * TAU)) * 5;
      P.push(...leg(ph + 0.5, 0, by + 18, 44, 52, 30, 20, p.b, { r1: 18, r2: 9, r3: 6, toes: 3, toeL: 16 }));
      P.push({ pts: tube([[-20, by - 4], [-70, by - 8 + s * 4], [-140, by + 4 + s * 8]], 22, 3), fill: p.b });
      P.push({ pts: E(0, by, 46, 32, -0.2, 30, 0.08), fill: p.b });
      P.push({ pts: tube([[28, by - 16], [44, by - 40]], 18, 16), fill: p.b });
      P.push({ pts: E(64, by - 54, 34, 22, 0.12, 26, 0.06), fill: p.b });
      P.push({ pts: CAP(70, by - 40, 98, by - 34 + Math.max(0, s) * 6, 12, 8), fill: p.b });
      P.push({ pts: CAP(30, by - 2, 40, by + 12, 4, 3), fill: p.b });
      P.push(...leg(ph, 0, by + 18, 44, 52, 30, 20, p.b, { r1: 18, r2: 9, r3: 6, toes: 3, toeL: 16 }));
      return { parts: P, eyes: [[72, by - 62, 6, { iris: '#2a1838' }]] };
    }
  };

  // ---------------- 描画 ----------------
  const DEFAULT_LIGHT = [-0.6, -0.8];
  function draw(ctx, type, ph, ox, oy, k, o = {}) {
    const def = DEF[type], g = def.fn(ph, Object.assign({}, def.pal, o.pal || {}));
    const light = o.light || DEFAULT_LIGHT, sty = Object.assign({ rim: '#fff4d8' }, o.sty || {});
    const flip = o.flip ? -1 : 1;
    const T = pts => pts.map(q => [ox + q[0] * k * flip, oy + q[1] * k]);
    const mr = sty.backlit ? 0 : (sty.misreg ?? 1.3) * Math.max(0.6, k), mx = R(-mr, mr), my = R(-mr, mr);
    for (const part of g.parts) {
      const pp = Object.assign({}, part, { pts: T(part.pts) });
      const fp = Object.assign({}, pp, { pts: pp.pts.map(q => [q[0] + mx, q[1] + my]) });
      if (sty.ghost) { // ひかりのシルエット
        ctx.save(); ctx.beginPath(); AT.pathOf(ctx, pp.pts, true); ctx.fillStyle = AT.rgba(sty.ghost, 0.18); ctx.fill(); ctx.restore();
        AT.hikari(ctx, pp.pts, { closed: true, color: sty.ghost, w: Math.max(1.4, k * 2.2), alpha: 0.5, passes: 1 });
        continue;
      }
      if (part.glowWing && !sty.backlit) { AT.glow(ctx, pp.pts[3][0], pp.pts[3][1], 26 * k, part.fill, 0.5, 'lighter'); }
      if (part.lampGlow) { const c0 = AT.bbox(pp.pts); AT.glow(ctx, (c0[0] + c0[2]) / 2 + 3 * k, (c0[1] + c0[3]) / 2, part.lampGlow * k, '#ffc060', 0.75, 'lighter'); }
      AT.cel(ctx, fp, k, light, sty);
      if (part.hair) hair(ctx, fp, k, sty.backlit ? '#140b22' : (part.shade || AT.mix(part.fill, '#2b1d48', 0.5)));
      if (part.wingDots && !sty.backlit) for (let i = 0; i < 5; i++) { const q = pp.pts[2 + i]; if (q) AT.dust(ctx, q[0], q[1], 2.2 * k, '#f4ecdc', 10, 0.9); }
      if (part.suckers && !sty.backlit) { const cl = T(part.suckers); for (let j = 1; j < cl.length - 2; j++) { ctx.beginPath(); ctx.arc(cl[j][0], cl[j][1] + 2.5 * k, Math.max(0.8, (3 - j * 0.25) * k * 0.6), 0, TAU); ctx.fillStyle = '#ffd0b0'; ctx.globalAlpha = 0.8; ctx.fill(); ctx.globalAlpha = 1; } }
      AT.outline(ctx, pp, k, light, sty);
    }
    if (sty.ghost) return;
    if (g.spots && !sty.backlit) for (const s of g.spots) { const q = T([[s[0], s[1]]])[0]; ctx.beginPath(); ctx.ellipse(q[0], q[1], s[2] * k, s[2] * k * 0.8, R(PI), 0, TAU); ctx.fillStyle = g.spotCol || '#e8f0ff'; ctx.globalAlpha = 0.75; ctx.fill(); ctx.globalAlpha = 1; }
    if (g.stripes && !sty.backlit) for (const s of g.stripes) AT.pencil(ctx, T([[s[0], s[1]], [s[2], s[3]]]), { color: g.stripeCol, w: 2.2 * k, alpha: 0.8, passes: 1 });
    if (g.lines) for (const l of g.lines) AT.pencil(ctx, T(l), { w: Math.max(0.8, k * 1.1), alpha: 0.8, passes: 1, wob: 0.3 });
    if (g.dots) for (const d of g.dots) { const q = T([[d[0], d[1]]])[0]; ctx.beginPath(); ctx.arc(q[0], q[1], d[2] * k, 0, TAU); ctx.fillStyle = d[3] || C.line; ctx.fill(); }
    if (!sty.backlit || sty.eyes) for (const e of g.eyes) { const q = T([[e[0], e[1]]])[0]; AT.eye(ctx, q[0], q[1], e[2] * k, e[3]); }
    else for (const e of g.eyes) { const q = T([[e[0], e[1]]])[0]; AT.glow(ctx, q[0], q[1], e[2] * k * 1.6, '#fff2c0', 0.8, 'lighter'); }
  }
  function hair(ctx, pp, k, col) {
    const b = AT.bbox(pp.pts); ctx.save(); ctx.beginPath(); AT.pathOf(ctx, pp.pts, true); ctx.clip();
    const n = Math.floor((b[2] - b[0]) * (b[3] - b[1]) / (40 * k * k) + 6);
    for (let i = 0; i < n; i++) { const x = R(b[0], b[2]), y = R(b[1], b[3]), l = R(4, 10) * k; AT.pencil(ctx, [[x, y], [x - l * 0.4, y + l * 0.5], [x - l * 0.55 + R(-1, 1), y + l]], { color: col, w: Math.max(0.6, k * 0.8), alpha: 0.45, passes: 1, wob: 0.4 }); }
    ctx.restore();
  }
  // スプライト化（アニメの“線のゆらぎ”用に毎回少し違う線になる）
  function sprite(type, ph, k, o = {}) {
    const def = DEF[type], m = Math.ceil(10 + 6 * k + (o.pad || 0)), b = def.box;
    const w = (b[2] - b[0]) * k + m * 2, h = (b[3] - b[1]) * k + m * 2, L = AT.layer(w, h);
    const ax = o.flip ? m + b[2] * k : m - b[0] * k, ay = m - b[1] * k;
    if (o.ghost) { // 合成シルエットを光の縁で
      const S = AT.layer(w, h); solid(S.x, type, ph, ax, ay, k, o);
      return { c: AT.silhouette(S.c, { color: o.ghost, r: Math.max(2, k * 2.2), fillA: o.fillA ?? 0.22, glowA: o.glowA }), ax, ay, w, h };
    }
    draw(L.x, type, ph, ax, ay, k, o);
    AT.grainOut(L.x, w, h, o.grain ?? 0.16);
    return { c: L.c, ax, ay, w, h };
  }
  function solid(ctx, type, ph, ox, oy, k, o = {}) {
    const def = DEF[type], g = def.fn(ph, Object.assign({}, def.pal, o.pal || {})), flip = o.flip ? -1 : 1;
    ctx.fillStyle = o.solid || '#000';
    for (const part of g.parts) { ctx.beginPath(); AT.pathOf(ctx, part.pts.map(q => [ox + q[0] * k * flip, oy + q[1] * k]), true); ctx.fill(); }
  }
  return { DEF, C, draw, sprite, solid, tube, ik };
})();
if (typeof module !== 'undefined') module.exports = SP;
