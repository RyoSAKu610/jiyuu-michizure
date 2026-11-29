// =====================================================================
//  GAME — 自由への道連れ
// =====================================================================
const GAME = (() => {
  const W = 1600, H = 900;
  const { R, RI, PI, TAU, pick, mix, rgba } = AT;
  let cv, ctx, last = 0, T = 0;
  let mode = 'boot', stageIdx = 0, S = null, loadMsg = '紙を用意しています', loadP = 0;
  let save = loadSave(), buttons = [], hover = null, PV = false;
  const A = { st: null, stI: -1 };
  const input = { keys: {}, pressed: {}, pdown: false, px: 800, py: 450, touch: false };
  const nextFrame = () => new Promise(r => setTimeout(r, 0));

  // ---------------- 難易度 ----------------
  const DIFF = {
    easy: { label: 'やさしい', hazard: 0.75, hearts: 4, power: -1, speed: 0.92, gate: 0.8, cage: 0.9, aim: 0, chase: 50, leaderHit: false },
    normal: { label: 'ふつう', hazard: 1.15, hearts: 3, power: 0, speed: 1.0, gate: 1.0, cage: 1.0, aim: 0.35, chase: 75, leaderHit: false },
    hard: { label: 'むずかしい', hazard: 1.55, hearts: 3, power: 1, speed: 1.12, gate: 1.3, cage: 1.12, aim: 0.7, chase: 115, leaderHit: true },
  };
  const DIFF_ORDER = ['easy', 'normal', 'hard'];
  // ---------------- 保存 ----------------
  function loadSave() { let v = null; try { v = JSON.parse(localStorage.getItem('jiyuu-michizure-v1') || 'null'); } catch (e) { } v = v && v.cleared ? v : { cleared: [], best: {}, total: 0 }; v.diff = v.diff || 'normal'; v.rec = v.rec || {}; return v; }
  function storeSave() { try { localStorage.setItem('jiyuu-michizure-v1', JSON.stringify(save)); } catch (e) { } }

  // ---------------- 音（WebAudioで合成） ----------------
  // ---------------- 効果音 ----------------
  // assets/sfx/*.mp3 を本体に埋めこんであり、Web Audio で鳴らす。読めなかった音だけ、数式で作った音で代わりに鳴らす。
  const SFX = (() => {
    let ac = null, muted = false, decoded = false, live = 0;
    const META = (window.AUDIO_META && window.AUDIO_META.sfx) || {}, DATA = window.SFX_DATA || {}, buf = {}, last = {};
    const GAP = { pop: 0.05, crunch: 0.06, hit: 0.07, gate: 0.2, hurt: 0.25, item: 0.3, roar: 0.8, clear: 1, click: 0.05, zap: 0.08 }; // 同じ音を続けて鳴らす最短の間
    const VARY = { pop: 0.06, crunch: 0.05, hit: 0.05, gate: 0.04, zap: 0.05 }; // 何度も鳴る音は、高さを少しずつ変える
    function decode(a) {
      if (decoded) return; decoded = true;
      for (const k in DATA) {
        try {
          const bin = atob(DATA[k]), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
          const pr = a.decodeAudioData(u.buffer, b => { buf[k] = b; }, () => { }); if (pr && pr.catch) pr.catch(() => { });
        } catch (e) { }
      }
    }
    const get = () => { if (!ac) { try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { } } if (ac) { if (ac.state === 'suspended') ac.resume(); decode(ac); } return ac; };
    function sample(k, vol = 1) { // 鳴らせたら（または鳴らさなくてよいなら）true
      const a = get(); if (!a || !buf[k]) return false; if (muted) return true;
      const now = a.currentTime; if (now - (last[k] ?? -9) < (GAP[k] || 0.05) || live > 14) return true; last[k] = now;
      try {
        const s = a.createBufferSource(), g = a.createGain(); s.buffer = buf[k];
        if (VARY[k]) s.playbackRate.value = 1 + (Math.random() * 2 - 1) * VARY[k];
        g.gain.value = vol * (META[k] ? META[k].gain : 0.8); s.connect(g); g.connect(a.destination);
        live++; s.onended = () => { live--; }; s.start(); return true;
      } catch (e) { return false; }
    }
    function tone(f0, f1, dur, type = 'sine', vol = 0.12, delay = 0) { const a = get(); if (!a || muted) return; const t0 = a.currentTime + delay, o = a.createOscillator(), g = a.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t0); o.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t0 + dur); g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(vol, t0 + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur); o.connect(g); g.connect(a.destination); o.start(t0); o.stop(t0 + dur + 0.02); }
    function noise(dur, vol = 0.2, fc = 1200, delay = 0) { const a = get(); if (!a || muted) return; const t0 = a.currentTime + delay, n = Math.floor(a.sampleRate * dur), b = a.createBuffer(1, n, a.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 2); const s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain(); s.buffer = b; f.type = 'lowpass'; f.frequency.value = fc; g.gain.value = vol; s.connect(f); f.connect(g); g.connect(a.destination); s.start(t0); }
    return {
      get, toggle() { muted = !muted; return muted; }, get muted() { return muted; }, loaded: () => Object.keys(buf),
      pop() { if (!sample('pop')) { tone(660, 1320, 0.13, 'triangle', 0.1); tone(990, 1480, 0.1, 'sine', 0.05, 0.05); } },
      crunch() { if (!sample('crunch')) { noise(0.28, 0.32, 900); tone(140, 60, 0.2, 'square', 0.06); } },
      hit() { if (!sample('hit')) { tone(260, 90, 0.22, 'square', 0.07); noise(0.1, 0.1, 500); } },
      hurt() { if (!sample('hurt')) { tone(330, 110, 0.4, 'sawtooth', 0.08); } },
      item() { if (!sample('item')) { [880, 1108, 1318].forEach((f, i) => tone(f, f * 1.01, 0.18, 'triangle', 0.07, i * 0.06)); } },
      roar() { if (!sample('roar')) { tone(180, 60, 0.9, 'sawtooth', 0.12); noise(0.8, 0.25, 600); tone(90, 45, 1, 'square', 0.07); } },
      clear() { if (!sample('clear')) { [523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, f, 0.35, 'triangle', 0.08, i * 0.09)); } },
      click() { if (!sample('click')) { tone(520, 700, 0.06, 'triangle', 0.06); } },
      zap() { if (!sample('zap')) { tone(1200, 300, 0.15, 'square', 0.05); } },
      gate() { if (!sample('gate')) { tone(260, 90, 0.22, 'square', 0.07); noise(0.1, 0.1, 500); } },
      stomp() { noise(0.18, 0.22, 300); tone(90, 40, 0.18, 'sine', 0.15); },
    };
  })();

  // ---------------- BGM（public/bgm/*.mp3） ----------------
  // 2台のプレーヤーで曲をつなぎ、音量は Web Audio のゲインで変える（iPhoneは audio.volume が効かないため）。
  // 最初のタップの中で2台とも一度再生しておくと、iPhoneでも後から自由に曲を切り替えられる。
  // 曲の終わりの数秒前から、もう1台で頭から鳴らして重ねるので、ループのつなぎ目で音がとぎれない。
  // 曲ごとの音量とつなぎ目の位置は tools/audio.py が測って AUDIO_META に入れている。
  const BGM = (() => {
    const files = { title: 'bgm/title.mp3', run: 'bgm/run.mp3', rampage: 'bgm/rampage.mp3', fall: 'bgm/fall.mp3', michi: 'bgm/michi.mp3', ending: 'bgm/ending.mp3', gameover: 'bgm/gameover.mp3' };
    const ONCE = { gameover: true }; // くり返さない曲
    const SILENT = 'data:audio/wav;base64,UklGRrQBAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YZABAACAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICA';
    const META = (window.AUDIO_META && window.AUDIO_META.bgm) || {};
    const master = 0.55, bad = {}, pos = {}, decks = [];
    let want = null, duck = 1, primed = false, hidden = false, cur = null;
    const src = k => (window.BGM_SRC && window.BGM_SRC[k]) || files[k];
    const gainOf = k => (META[k] && META[k].gain) || 1;
    function deck() {
      const a = new Audio(), d = { a, key: null, v: 0, g: null, fin: 0.9, fout: 1.3, done: false, out: false };
      a.loop = false; a.preload = 'auto';
      a.addEventListener('error', () => { if (d.key) bad[d.key] = true; });
      a.addEventListener('ended', () => { d.done = true; });
      const ac = SFX.get();
      if (ac && ac.createMediaElementSource) { try { const n = ac.createMediaElementSource(a), g = ac.createGain(); g.gain.value = 0; n.connect(g); g.connect(ac.destination); d.g = g; } catch (e) { d.g = null; } }
      if (!d.g) a.volume = 0;
      return d;
    }
    function vol(d, v) { d.v = Math.max(0, Math.min(2, v)); if (d.g) d.g.gain.value = d.v; else d.a.volume = Math.min(1, d.v); }
    function play(d) { if (!d.a.paused) return; try { const pr = d.a.play(); if (pr && pr.catch) pr.catch(() => { }); } catch (e) { } }
    function stop(d) { if (d.a.paused) return; if (d.key && !d.out && d.key !== 'rampage' && !ONCE[d.key]) pos[d.key] = d.a.currentTime; d.a.pause(); }
    function load(d, k, at) {
      stop(d); d.key = k; d.done = false; d.out = false; d.fin = 0.9; d.fout = 1.3; d.a.src = src(k);
      const p = at !== undefined ? at : (k === 'rampage' || ONCE[k]) ? 0 : pos[k] || 0;
      if (p) d.a.addEventListener('loadedmetadata', function f() { d.a.removeEventListener('loadedmetadata', f); try { d.a.currentTime = d.a.duration ? p % d.a.duration : p; } catch (e) { } });
    }
    function unlock() { // タップ／キー入力の中で呼ばれる
      if (primed) return; primed = true;
      try { decks.push(deck(), deck()); } catch (e) { decks.length = 0; return; } // 音を出せない環境では何もしない
      if (want && !bad[want]) { load(decks[0], want); cur = decks[0]; } else decks[0].a.src = SILENT;
      decks[1].a.src = SILENT;
      for (const d of decks) play(d);
    }
    function tick(dt) {
      if (!primed || decks.length < 2) return;
      const base = SFX.muted || hidden ? 0 : master * duck;
      if (!want || bad[want]) cur = null;
      else if (!cur || cur.key !== want) { // 曲を切り替える（さっきまで鳴っていた曲なら、その続きから）
        const back = decks.find(d => d !== cur && d.key === want && !d.done && !d.out);
        if (back) cur = back;
        else { const nx = cur ? decks.find(d => d !== cur) : (decks[0].v <= decks[1].v ? decks[0] : decks[1]); load(nx, want); cur = nx; }
        cur.fin = 0.9; for (const d of decks) if (d !== cur) d.fout = 1.3;
      }
      if (cur && !ONCE[cur.key] && !cur.a.paused) { // ループのつなぎ目
        const m = META[cur.key] || {}, dur = cur.a.duration;
        if (dur && isFinite(dur)) {
          const end = Math.min(m.end || dur, dur), xf = Math.min(m.xf || 2, end * 0.25);
          if (cur.a.currentTime >= end - xf) {
            const nx = decks.find(d => d !== cur);
            cur.out = true; cur.fout = Math.max(0.05, cur.v / xf);
            load(nx, cur.key, m.start || 0); nx.fin = Math.max(0.05, base * gainOf(cur.key) / xf);
            cur = nx;
          }
        }
      }
      for (const d of decks) {
        const t = d === cur ? base * gainOf(d.key) : 0, step = dt * (t > d.v ? d.fin : d.fout);
        vol(d, d.v + Math.max(-step, Math.min(step, t - d.v)));
        if (t > 0) { if (!(d.done && ONCE[d.key])) play(d); } else if (d.v < 0.005) stop(d);
      }
    }
    if (document.addEventListener) document.addEventListener('visibilitychange', () => {
      hidden = document.hidden;
      if (hidden) for (const d of decks) { vol(d, 0); stop(d); }
      else { const ac = SFX.get(); if (ac && ac.state !== 'running') { try { ac.resume(); } catch (e) { } } }
    });
    return { set(k, d = 1) { want = k; duck = d; }, tick, unlock, state: () => decks.map(d => ({ key: d.key, v: +d.v.toFixed(3), paused: d.a.paused, t: +d.a.currentTime.toFixed(2), cur: d === cur, out: d.out })), bad, seek(t) { if (cur) cur.a.currentTime = t; } };
  })();
  function bgmFor() {
    if (mode === 'title' || mode === 'select' || mode === 'notes') return ['title', 1];
    if (mode === 'epilogue') return ['ending', 1];
    if (mode === 'story' && story) { const k = story.key; return [k === 'finale' ? 'ending' : (k === 'fall' || k === 5) ? 'fall' : (k === 6 || k === 7) ? 'michi' : 'title', 0.8]; }
    const i = S ? S.i : stageIdx, base = i === 5 ? 'fall' : i >= 6 ? 'michi' : 'run';
    if (mode === 'play') return S && S.phase === 'clear' ? [base, 0.4] : [S && S.ramp > 0 ? 'rampage' : base, 1];
    if (mode === 'over') return ['gameover', 1];
    if (mode === 'intro') return [base, 0.7];
    if (mode === 'pause' || mode === 'card') return [base, 0.45];
    return [null, 1];
  }

  // =====================================================================
  //  素材づくり（共通）
  // =====================================================================
  const spr = WD.spr;
  function itemSprite(kind) {
    const k = 1;
    return spr(90, 90, 45, 45, x => {
      AT.glow(x, 0, 0, 40, '#fff2c0', 0.5, 'lighter');
      if (kind === 'feather') { WD.fillShape(x, AT.leaf(-16, 20, 44, 10, -1.1, 8), '#ff8fb0', { shade: '#c0507a' }); AT.pencil(x, [[-18, 24], [10, -16]], { w: 1.4, passes: 1 }); }
      else if (kind === 'wheat') { for (let i = 0; i < 3; i++) { AT.pencil(x, [[-6 + i * 6, 26], [-4 + i * 6, -6]], { w: 1.5, color: '#a8782a', passes: 1 }); WD.fillShape(x, AT.leaf(-4 + i * 6, -4, 22, 5, -PI / 2 - 0.2 + i * 0.2, 6), '#f0c25a', { lw: 0.9 }); } }
      else if (kind === 'bubble') { AT.pencil(x, AT.ellipse(0, 0, 22, 22, 0, 22), { closed: true, w: 2, color: '#bff4ff' }); AT.glow(x, 0, 0, 22, '#9fe8ff', 0.4, 'lighter'); AT.conte(x, [[-10, -8], [-4, -15]], { w: 3 }); }
      else if (kind === 'crowbar') { WD.fillShape(x, AT.capsule(-22, 22, 16, -18, 4, 4), '#d8343e', { lw: 1.3 }); WD.fillShape(x, AT.capsule(16, -18, 26, -12, 4, 3), '#d8343e', { lw: 1.2 }); AT.conte(x, [[-14, 12], [8, -10]], { w: 2 }); }
      else if (kind === 'hammer') { WD.fillShape(x, AT.capsule(-16, 24, 8, -6, 4, 4), '#a8704a', { lw: 1.2 }); WD.fillShape(x, WD.rect(-6, -26, 34, 16, 1), '#8a8a96', { shade: '#4a4a5a', lw: 1.3 }); }
      else if (kind === 'paloma') { WD.fillShape(x, AT.capsule(0, -26, 0, 26, 9, 9), '#e8e4d8', { shade: '#8a8a96', lw: 1.3 }); WD.fillShape(x, AT.leaf(4, -8, 22, 7, -0.5, 6), '#fffaf0', { lw: 1 }); WD.fillShape(x, AT.leaf(-4, -8, 22, 7, PI + 0.5, 6), '#fffaf0', { lw: 1 }); }
      else { const p = [[0, -26], [16, 4], [12, 16], [0, 22], [-12, 16], [-16, 4]]; x.save(); x.beginPath(); AT.pathOf(x, p, true); x.fillStyle = 'rgba(120,210,255,0.75)'; x.fill(); x.restore(); AT.pencil(x, p, { closed: true, w: 1.6, color: '#1d4a6a' }); AT.conte(x, [[-6, -2], [-4, 10]], { w: 3 }); }
      AT.sparkle(x, 22, -22, 10, '#fffaf0', { rot: 0 });
    }, 0.12);
  }
  function bigWord(text, px, fill, line, o = {}) {
    const m = AT.layer(10, 10).x; m.font = AT.font(px, 600); const w = Math.ceil(m.measureText(text).width) + px * 0.8, h = Math.ceil(px * 1.6);
    const L = AT.layer(w, h), x = L.x; x.font = AT.font(px, 600); x.textBaseline = 'middle'; x.textAlign = 'center';
    x.lineJoin = 'round'; x.strokeStyle = o.outer || '#2a1838'; x.lineWidth = px * 0.3; x.strokeText(text, w / 2, h / 2 + 2);
    x.strokeStyle = line; x.lineWidth = px * 0.17; x.strokeText(text, w / 2, h / 2);
    const F = AT.layer(w, h); F.x.font = x.font; F.x.textBaseline = 'middle'; F.x.textAlign = 'center'; F.x.fillStyle = fill; F.x.fillText(text, w / 2, h / 2);
    F.x.globalCompositeOperation = 'source-atop'; AT.hatch(F.x, null, { color: mix(fill, '#2a1838', 0.25), bounds: [0, 0, w, h], gap: 3, alpha: 0.45, len: [10, 26] });
    const g = F.x.createLinearGradient(0, h * 0.2, 0, h * 0.8); g.addColorStop(0, rgba('#ffffff', 0.35)); g.addColorStop(0.5, rgba('#ffffff', 0)); F.x.fillStyle = g; F.x.fillRect(0, 0, w, h);
    x.drawImage(F.c, 0, 0); AT.grainOut(x, w, h, 0.18);
    return L.c;
  }
  function paperTag(w, h, col = '#fbf3e2', o = {}) {
    return spr(w + 24, h + 24, 12, 12, x => {
      const p = []; for (let i = 0; i <= 10; i++) p.push([i / 10 * w + R(-1.5, 1.5), R(-2, 2)]); for (let i = 0; i <= 5; i++) p.push([w + R(-2, 2), i / 5 * h]); for (let i = 10; i >= 0; i--) p.push([i / 10 * w + R(-1.5, 1.5), h + R(-2, 2)]); for (let i = 5; i >= 0; i--) p.push([R(-2, 2), i / 5 * h]);
      x.save(); x.shadowColor = 'rgba(20,10,30,0.35)'; x.shadowBlur = 10; x.shadowOffsetY = 4; x.beginPath(); x.moveTo(p[0][0], p[0][1]); for (const q of p) x.lineTo(q[0], q[1]); x.closePath(); x.fillStyle = col; x.globalAlpha = o.alpha ?? 0.96; x.fill(); x.restore();
      AT.hatch(x, c => { c.moveTo(p[0][0], p[0][1]); for (const q of p) c.lineTo(q[0], q[1]); c.closePath(); }, { color: mix(col, '#c8a888', 0.35), bounds: [0, 0, w, h], gap: 5, alpha: 0.12, len: [20, 60] });
      AT.pencil(x, p, { closed: true, w: 1.2, alpha: 0.5, passes: 1 });
      if (o.tape) { x.save(); x.translate(w / 2, -4); x.rotate(R(-0.08, 0.08)); x.fillStyle = 'rgba(255,220,150,0.55)'; x.fillRect(-46, -12, 92, 24); x.restore(); }
    }, 0.1);
  }
  function heart(full) { return spr(48, 44, 24, 22, x => { const p = []; for (let a = 0; a < TAU; a += 0.2) { const hx = 16 * Math.pow(Math.sin(a), 3), hy = -(13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)); p.push([hx, hy]); } if (full) WD.fillShape(x, p, '#ff4f6a', { shade: '#b02848', lw: 1.6 }); else AT.pencil(x, p, { closed: true, w: 1.6, alpha: 0.6, color: '#fff0e0' }); if (full) AT.conte(x, [[-9, -6], [-5, -9]], { w: 3 }); }, 0.1); }
  function speedLines(seed) { AT.seed(seed); const L = AT.layer(W, H); for (let i = 0; i < 70; i++) { const y = R(H), x0 = R(-200, W * 0.6), l = R(200, 700); AT.hikari(L.x, [[x0, y], [x0 + l, y + R(-3, 3)]], { color: pick(['#fff4d8', '#ffd8f0', '#d8f0ff']), w: R(1.5, 5), alpha: R(0.25, 0.6), passes: 1, taper: 0.5 }); } return L.c; }
  function partSprites() {
    const P = {};
    P.spark = [0, 1, 2].map(i => spr(60, 60, 30, 30, x => AT.sparkle(x, 0, 0, 24, pick(['#fffaf0', '#ffe8a0', '#d8f4ff']), { rot: 0 }), 0));
    P.dust = [0, 1, 2].map(i => spr(80, 80, 40, 40, x => { AT.glow(x, 0, 0, 30, '#fff0d8', 0.4); AT.dust(x, 0, 0, 30, '#fff4e0', 60, 0.6); }, 0.3));
    P.petal = ['#ff8fb0', '#ffd25e', '#8fb8ff', '#ff5a6a', '#fff4e8'].map(c => spr(24, 24, 12, 12, x => { const p = AT.ellipse(0, 0, 8, 4.5, 0, 12); x.save(); x.beginPath(); AT.pathOf(x, p, true); x.fillStyle = c; x.fill(); x.restore(); AT.pencil(x, p, { closed: true, w: 0.7, alpha: 0.5, passes: 1 }); }, 0));
    P.glowDot = spr(40, 40, 20, 20, x => AT.glow(x, 0, 0, 18, '#ffd890', 0.9, 'lighter'), 0);
    P.aura = spr(200, 200, 100, 100, x => { AT.glow(x, 0, 0, 96, '#ffcf70', 0.55, 'lighter'); AT.glow(x, 0, 0, 50, '#fff4d0', 0.5, 'lighter'); }, 0.2);
    return P;
  }
  function chipSprites(cols) { return cols.map(c => spr(40, 40, 20, 20, x => WD.fillShape(x, WD.rockPts(0, 6, R(7, 13), R(7, 12), 7), c, { lw: 1, shade: mix(c, '#1a0e2a', 0.5) }), 0.1)); }

  function buildStoryAssets() {
    AT.seed(808);
    const P = {};
    P.pii = SP.sprite('dino', 0.25, 1.05); P.muu = SP.sprite('dino', 0.25, 1.05, { pal: { body: '#ff8fa0', d: '#c0506a', f1: '#ffd25e', f2: '#fff0b0' } });
    P.emu = SP.sprite('emu', 0.2, 0.62); P.jii = SP.sprite('coela', 0.2, 1.05); P.ken = SP.sprite('oran', 0.2, 0.9); P.mimi = SP.sprite('rabbit', 0.2, 1.35);
    P.inky = SP.sprite('octo', 0.2, 1.05); P.blotchy = SP.sprite('octo', 0.6, 0.95, { pal: { b: '#b07060', d: '#6a3a3a' } }); P.meto = SP.sprite('seed', 0.2, 1.7);
    P.mama = spr(300, 230, 150, 215, x => { const L = AT.layer(300, 230); const hd = WD.sauropod(L.x, 150, 215, 1.25, '#f6cfe0', { flip: 1 }); L.x.globalCompositeOperation = 'source-atop'; AT.hatch(L.x, null, { color: '#d898c0', bounds: [0, 0, 300, 230], gap: 3, alpha: 0.5 }); AT.pastelStrokes(L.x, [0, 0, 300, 230], { n: 60, w: [6, 14], alpha: 0.2, color: '#fff0f4' }); L.x.globalCompositeOperation = 'source-over'; x.drawImage(AT.silhouette(L.c, { color: '#ffe0a8', r: 2, glowA: 0.5 }), -150, -215); x.drawImage(L.c, -150, -215); const ex = hd[0] - 150 + 2, ey = hd[1] - 215 - 2; AT.pencil(x, [[ex - 6, ey + 1], [ex, ey - 4], [ex + 6, ey + 1]], { w: 2, color: '#6a3a7a', passes: 2 }); AT.glow(x, ex + 2, ey + 9, 10, '#ff8fb0', 0.5); }, 0.1);
    P.kagi = spr(140, 170, 70, 160, x => { const pl = WD.ENEMY.padlock(1.3); x.drawImage(pl.c, -pl.ax, -pl.ay); const cy = -132; const cr = [[-26, cy], [-30, cy - 26], [-14, cy - 12], [0, cy - 32], [14, cy - 12], [30, cy - 26], [26, cy]]; WD.fillShape(x, cr, '#ffd25e', { shade: '#b8862a', lw: 1.4 }); AT.glow(x, 0, cy - 16, 40, '#ff4a6a', 0.3, 'lighter'); }, 0.1);
    A.portraits = P;
    A.ghostDark = [0, 1, 2].map(i => { AT.seed(900 + i); return SP.sprite('trex', i / 3, 2.3, { ghost: '#ff4a6a', fillA: 0.28, glowA: 0.9 }); });
    A.mamaGhost = (() => { const L = AT.layer(820, 520); WD.sauropod(L.x, 400, 500, 2.9, '#000', { flip: 0 }); const c = AT.silhouette(L.c, { color: '#ffc8e8', r: 5, fillA: 0.2, fill: '#ffe0f0', glowA: 0.8 }); return { c, ax: 400, ay: 500, w: 820, h: 520 }; })();
    A.words.michi = bigWord('みちづれ！', 140, '#fff0f6', '#3fb6c8');
    A.crack = (() => { const L = AT.layer(W, H); for (let i = 0; i < 9; i++) { let x0 = W / 2 + R(-60, 60), y0 = H / 2 + R(-40, 40); const a0 = i / 9 * TAU + R(-0.2, 0.2), pts = [[x0, y0]]; for (let j = 0; j < 9; j++) { x0 += Math.cos(a0 + R(-0.5, 0.5)) * R(40, 110); y0 += Math.sin(a0 + R(-0.5, 0.5)) * R(40, 110); pts.push([x0, y0]); } AT.pencil(L.x, pts, { w: 5, color: '#100818', passes: 2 }); AT.conte(L.x, pts.map(p => [p[0] + 3, p[1] + 2]), { w: 2, alpha: 0.6 }); } return L.c; })();
    A.birdV = [0, 1, 2].map(i => spr(60, 40, 30, 20, x => { const s = 18 + i * 4, f = R(-0.3, 0.3); AT.pencil(x, [[-s, -s * (0.4 + f)], [-s * 0.45, -s * 0.1], [0, s * 0.15]], { w: 2.4, passes: 1 }); AT.pencil(x, [[0, s * 0.15], [s * 0.45, -s * 0.1], [s, -s * (0.4 + f)]], { w: 2.4, passes: 1 }); }, 0));
  }
  async function buildCommon() {
    AT.track();
    loadMsg = '画材をならべています'; loadP = 0.02; await nextFrame();
    try { if (document.fonts) await Promise.race([document.fonts.load('600 40px "Klee One"'), new Promise(r => setTimeout(r, 2500))]); } catch (e) { }
    AT.seed(7);
    A.paperOv = WD.overlay();
    A.parts = partSprites();
    A.hearts = [heart(false), heart(true)]; A.words = {};
    A.words = A.words || {}; Object.assign(A.words, {
      ramp: bigWord('蹂躙！', 150, '#ffd25e', '#ff4f8a'), free: bigWord('解放！', 160, '#fff4d8', '#3fb6c8'), caught: bigWord('つかまった…', 110, '#c8c0e8', '#5a3a8a'),
      title: bigWord('自由への道連れ', 118, '#fff3dc', '#ff6f9f', { outer: '#2a1440' }),
    });
    A.speed = [speedLines(11), speedLines(12)];
    loadMsg = '内なる恐竜を呼んでいます'; loadP = 0.08; await nextFrame();
    A.trex = []; for (let i = 0; i < 6; i++) { AT.seed(300 + i); A.trex.push(SP.sprite('trex', i / 6, 2.3, { ghost: '#ffd27a', fillA: 0.16, glowA: 0.7 })); }
    A.items = {}; for (const k of ['feather', 'wheat', 'bubble', 'crowbar', 'hammer', 'paloma', 'drop']) A.items[k] = itemSprite(k);
    loadMsg = '物語の登場人物を描いています'; loadP = 0.1; await nextFrame();
    buildStoryAssets();
    A.icons = STAGES.map((st, i) => { AT.seed(40 + i); return SP.sprite(st.leader.t, 0.25, st.leader.t === 'fenix' ? 0.5 : 0.62); });
    A.hanamaru = spr(150, 150, 75, 75, x => { const p = []; for (let a = 0; a < TAU * 2.4; a += 0.1) { const r = 8 + a * 3.2; p.push([Math.cos(a - 1) * r, Math.sin(a - 1) * r * 0.86]); } AT.pencil(x, p, { w: 3.2, color: '#e8344a', passes: 2 }); const pts = []; for (let i = 0; i <= 160; i++) { const a = i / 160 * TAU, r = 50 + Math.abs(Math.sin(a * 3.5)) * 16; pts.push([Math.cos(a) * r, Math.sin(a) * r * 0.86]); } AT.pencil(x, pts, { w: 3, color: '#e8344a', passes: 1 }); }, 0.1);
    A.rankStamp = {}; for (const r of ['S', 'A', 'B', 'C']) A.rankStamp[r] = (() => { const L = AT.layer(170, 170), x = L.x, col = r === 'S' ? '#e0303e' : r === 'A' ? '#d8602a' : r === 'B' ? '#3f6aa6' : '#6a5a7a'; AT.pencil(x, AT.ellipse(85, 85, 70, 70, 0, 40), { closed: true, w: 6, color: col, passes: 2 }); x.font = AT.font(96); x.fillStyle = col; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(r, 85, 92); AT.grainOut(x, 170, 170, 0.4); return L.c; })();
    A.tags = { menu: paperTag(860, 96, '#fbf3e2'), card: paperTag(1180, 700, '#fbf3e2', { tape: true }), intro: paperTag(900, 470, '#fbf3e2', { tape: true }), small: paperTag(360, 150, '#fbf3e2', { tape: true }), plate: paperTag(520, 64, '#fbf3e2'), btn: paperTag(220, 64, '#fff6e6'), btnHi: paperTag(220, 64, '#ffe2c0'), story: paperTag(1300, 210, '#fbf3e2'), name: paperTag(240, 48, '#ffe8c8'), skip: paperTag(170, 48, '#fff6e6') };
    loadMsg = 'タイトル画を描いています'; loadP = 0.12; await nextFrame();
    A.title = AT.layer(W, H).c; const tx = A.title.getContext('2d');
    AT.sweep(0, A, false); const tMark = AT.track();
    const steps = 14; let n = 0;
    await TITLE.render(tx, 1, async m => { AT.sweep(tMark, new Set([A.title]), false); loadMsg = 'タイトル画：' + m; loadP = 0.12 + (++n / steps) * 0.8; await nextFrame(); });
    AT.sweep(0, A); loadP = 1;
  }

  // =====================================================================
  //  ステージ素材
  // =====================================================================
  function anim(t, k, pal, n = 6, seed = 1) { const out = []; for (let i = 0; i < n; i++) { AT.seed(seed * 131 + i * 17); out.push(SP.sprite(t, i / n, k, { pal })); } return out; }
  const OBST_COLS = { boulder: ['#5a4a62', '#7a5a6a', '#ff7a3a'], fence: ['#8a6a4a', '#5a5a66'], netwall: ['#d8d0b8', '#8a6a4a'], bars: ['#7a7a8a', '#5a5a6a'], wall: ['#c9c2b6', '#ff4f8a', '#3fc8e8', '#ffd84a'], rockwall: ['#7a5038', '#e8c45a'], glass: ['#bfe8ff', '#8fd0ff'], rubble: ['#c8a07a', '#7a4a3a'] };
  async function buildStage(i) {
    if (A.stI === i) return;
    if (A.st) { const old = A.st; A.st = null; const common = AT.collect(A); for (const c of AT.collect(old)) if (!common.has(c)) AT.release(c); }
    A.st = null; A.stI = -1; AT.track();
    const st = STAGES[i], a = {};
    loadMsg = `${st.year}　${st.title}：背景を描いています`; loadP = 0.05; await nextFrame();
    AT.seed(1000 + i * 77); a.bg = AT.layer(W, H).c; { const x = a.bg.getContext('2d'); AT.paper(x, W, H); WD.BG[st.bg](x); }
    loadMsg = `${st.year}　${st.title}：生き物を描いています`; loadP = 0.4; await nextFrame();
    a.leader = anim(st.leader.t, st.leader.k, st.leader.pal, 6, i + 1);
    a.comp = st.comp.map((c, j) => anim(c.t, c.k, c.pal, 6, i * 10 + j + 3));
    a.cages = st.comp.map((c, j) => [0, 1].map(v => { AT.seed(i * 50 + j * 5 + v); const inner = SP.sprite(c.t, 0.1, c.k * 0.9, { pal: c.pal }); return WD.cage(st.cage, inner, 1); }));
    loadMsg = `${st.year}　${st.title}：障害物を描いています`; loadP = 0.65; await nextFrame();
    a.obst = [0, 1, 2].map(v => { AT.seed(i * 70 + v); return WD.OBST[st.obst.kind](1); });
    a.chips = chipSprites(OBST_COLS[st.obst.kind] || ['#7a6a7a']);
    a.hz = {};
    for (const h of st.hazards) {
      AT.seed(i * 90 + h.kind.length);
      if (h.kind === 'truck') { a.hz.truck = [WD.ENEMY.truck(0.9), WD.ENEMY.truck(0.9)]; a.hz.bullet = WD.ENEMY.bullet(1); }
      else if (h.kind === 'beam') { }
      else a.hz[h.kind] = [0, 1].map(() => WD.ENEMY[h.kind](h.kind === 'hook' ? 1 : 1));
    }
    if (st.hazards.some(h => h.kind === 'meteor')) a.hz.meteor = [WD.ENEMY.meteor(1), WD.ENEMY.meteor(1)];
    a.gate = [0, 1].map(v => { AT.seed(i * 33 + v); return WD.GATE[st.gate](1); });
    loadMsg = `${st.year}　${st.title}：小道具を描いています`; loadP = 0.82; await nextFrame();
    a.props = {}; for (const layerName of ['far', 'mid', 'fg']) { a.props[layerName] = []; for (const [nm, k, col] of st.props[layerName]) for (let v = 0; v < 3; v++) { AT.seed(i * 200 + v * 7 + nm.length); const sp = WD.PROPS[nm](k, col); if (layerName === 'far') { const L = AT.layer(sp.w, sp.h); L.x.drawImage(sp.c, 0, 0); L.x.globalCompositeOperation = 'source-atop'; L.x.fillStyle = rgba(st.haze || '#c8d0e8', 0.38); L.x.fillRect(0, 0, sp.w, sp.h); sp.c = L.c; }
        if (layerName === 'fg') { const L = AT.layer(sp.w, sp.h); L.x.drawImage(sp.c, 0, 0); L.x.globalCompositeOperation = 'source-atop'; L.x.fillStyle = rgba(col || '#140c22', 0.82); L.x.fillRect(0, 0, sp.w, sp.h); sp.c = L.c; } a.props[layerName].push(sp); } }
    a.item = A.items[st.item.kind];
    a.plate = (() => { const L = AT.layer(560, 90); L.x.drawImage(A.tags.plate.c, 0, 0); AT.write(L.x, `STAGE ${i + 1}　${st.year}`, 26, 40, 20, { color: '#6a4a7a' }); AT.write(L.x, st.title, 26, 68, 26, {}); return L.c; })();
    loadP = 1; A.st = a; A.stI = i; AT.sweep(0, A);
  }

  // =====================================================================
  //  プレイ
  // =====================================================================
  function band() { return S.st.band; }
  function depthScale(y) { const st = S.st; if (st.swim || S.vert) return 1; return 0.84 + 0.26 * (y - st.band[0]) / (st.band[1] - st.band[0]); }
  function spawnPos(m = 140) { const st = S.st; return S.vert ? { x: R(st.band[0], st.band[1]), y: -m } : { x: W + m, y: R(st.band[0], st.band[1]) }; }
  function adv(e, d) { if (S.vert) e.y += d; else e.x -= d; }
  function gone(e, m = 320) { return S.vert ? e.y > H + m : e.x < -m; }

  function startStage(i) {
    const st = STAGES[i], vert = st.axis === 'y', D = DIFF[save.diff] || DIFF.normal;
    S = {
      st, i, vert, D, diff: save.diff, dist: 0, scroll: st.speed * D.speed, cagesMade: 0, hurt: 0,
      L: { x: vert ? 800 : 360, y: vert ? 700 : (st.band[0] + st.band[1]) / 2, vx: 0, vy: 0, ph: 0, inv: 1.5, stun: 0 },
      members: [], trail: [], ents: [], parts: [], pops: [], props: [],
      hearts: D.hearts, gauge: 0, ramp: 0, freed: 0, smashed: 0, lost: 0, trample: 0,
      timers: { cage: 1.0, obst: R(...st.obst.every) * 0.8, item: R(8, 12), prop: 0 }, gate: null, phase: 'run', clearT: 0, shake: 0, stompT: 0, flash: 0, time: 0, msgT: 0, goal: st.goal || 0, cagesLeft: st.goal ? st.goal + 5 : 999,
    };
    st.hazards.forEach((h, j) => S.timers['h' + j] = (R(...h.every) + 1.5) / D.hazard);
    // 画面を小道具で満たしておく
    for (let k = 0; k < 40; k++) spawnProp(true);
    mode = 'play';
  }
  function spawnProp(initial) {
    const a = A.st, lay = pick(['far', 'mid', 'mid', 'mid', 'fg', 'fg']); const list = a.props[lay]; if (!list.length) return;
    const sp = pick(list), st = S.st, f = { far: 0.35, mid: 0.75, fg: 1.35 }[lay];
    let x, y;
    if (S.vert) { x = R(-50, W + 50); y = initial ? R(-100, H) : -sp.h; }
    else { x = initial ? R(-100, W + 100) : W + sp.w; y = lay === 'far' ? st.band[0] - R(10, 60) + (st.swim ? R(0, 500) : 0) : lay === 'mid' ? R(st.band[0] - 20, st.band[1]) : H + R(20, 60); if (st.swim && lay === 'mid') y = H - R(0, 40); if (st.swim && lay === 'fg') y = H + 30; if (st.id === 'berlin' && lay === 'mid') y = st.band[0] - R(0, 10); }
    S.props.push({ sp, x, y, f, lay });
  }
  function pop(text, x, y, o = {}) { S.pops.push({ text, x, y, vy: o.vy ?? -50, life: o.life ?? 1.3, max: o.life ?? 1.3, size: o.size || 30, color: o.color || '#fff6e0', halo: o.halo || '#2a1838' }); }
  function burst(kind, x, y, n, o = {}) {
    const list = kind === 'chip' ? A.st.chips : A.parts[kind];
    for (let i = 0; i < n; i++) { const a = o.dir != null ? o.dir + R(-o.spread ?? -1, o.spread ?? 1) : R(TAU), v = R(o.v0 ?? 80, o.v1 ?? 380); S.parts.push({ sp: Array.isArray(list) ? pick(list) : list, x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - (o.up ?? 120), g: o.g ?? 700, life: R(0.5, 1) * (o.life ?? 1), max: 1, rot: R(TAU), vr: R(-8, 8), sc: R(0.6, 1.2) * (o.sc ?? 1), comp: o.comp }); }
  }
  const ONO = ['バキッ！', 'ドゴォ！', 'メリメリッ', 'ガシャーン！', 'ズドン！'];

  function addMember(v, x, y) { const c = S.st.comp[v]; S.members.push({ v, x, y, ph: R(1), k: c.k, inv: 0.8, fly: c.fly || 0, swimY: c.swimY || 0 }); }
  function knock(i, why) {
    const m = S.members.splice(i, 1)[0]; if (!m) return;
    S.ents.push({ kind: 'stray', v: m.v, x: m.x, y: m.y, vx: S.vert ? R(-200, 200) : R(-260, -60), vy: S.vert ? R(80, 200) : R(-220, -80), t: 0, ph: m.ph, y0: m.y });
    SFX.hit(); S.shake = Math.max(S.shake, 5); pop(why || 'はぐれた！', m.x, m.y - 60, { size: 24, color: '#cfe8ff' });
  }
  function hurtLeader(why) {
    const L = S.L; if (L.inv > 0 || S.ramp > 0 || S.phase !== 'run') return;
    if (S.members.length) { knock(S.members.length - 1, why); S.hurt++; L.inv = 0.7; if (!S.D.leaderHit) return; }
    S.hearts--; if (!S.members.length) S.hurt++; L.inv = 1.8; SFX.hurt(); S.shake = 12; pop('いたっ！', L.x, L.y - 90, { size: 30, color: '#ffb0b0' });
    if (S.hearts <= 0) { mode = 'over'; S.overT = 0; }
  }
  const power = () => 1 + S.members.length;

  function update(dt) {
    if (!A.st || A.stI !== S.i) return;
    const st = S.st, L = S.L; S.time += dt;
    if (S.phase === 'clear') return updateClear(dt);
    // ---- 入力 ----
    let ix = 0, iy = 0; const k = input.keys;
    if (k.ArrowRight || k.KeyD) ix += 1; if (k.ArrowLeft || k.KeyA) ix -= 1; if (k.ArrowDown || k.KeyS) iy += 1; if (k.ArrowUp || k.KeyW) iy -= 1;
    if (input.pdown) { const dx = input.px - L.x, dy = input.py - (L.y - 40); const d = Math.hypot(dx, dy); if (d > 10) { ix = dx / d * Math.min(1, d / 90); iy = dy / d * Math.min(1, d / 90); } }
    if (st.noRamp) S.gauge = 0;
    if ((input.pressed.Space || input.pressed.rampBtn) && S.gauge >= 100 && S.ramp <= 0) startRamp();
    const acc = 3200, max = S.ramp > 0 ? 640 : 520;
    if (L.stun > 0) { L.stun -= dt; ix *= 0.2; iy *= 0.2; }
    L.vx += ix * acc * dt; L.vy += iy * acc * dt; const damp = Math.pow(0.0008, dt); L.vx *= damp; L.vy *= damp;
    const sp = Math.hypot(L.vx, L.vy); if (sp > max) { L.vx *= max / sp; L.vy *= max / sp; }
    L.x += L.vx * dt; L.y += L.vy * dt;
    if (S.vert) { const minY = S.gate ? Math.min(st.bandY[0], S.gate.y + 330 + 20) : st.bandY[0]; L.x = Math.max(st.band[0], Math.min(st.band[1], L.x)); L.y = Math.max(minY, Math.min(st.bandY[1], L.y)); }
    else { L.x = Math.max(90, Math.min(W * 0.8, L.x)); L.y = Math.max(st.band[0], Math.min(st.band[1], L.y)); }
    L.inv = Math.max(0, L.inv - dt); L.ph += dt * (1.6 + sp / 380 + S.scroll / 300);
    // ---- スクロール速度 ----
    let target = st.speed * S.D.speed * (S.ramp > 0 ? 1.55 : 1); if (S.gate && S.gate.stopped) target = 0;
    S.scroll += (target - S.scroll) * Math.min(1, dt * 3); const d = S.scroll * dt; S.dist += d;
    // ---- 蹂躙 ----
    if (S.ramp > 0) { S.ramp -= dt; S.stompT -= dt; if (S.stompT <= 0) { S.stompT = 0.42; S.shake = Math.max(S.shake, 7); SFX.stomp(); burst('dust', S.vert ? L.x : L.x - 200, S.vert ? L.y + 220 : L.y + 10, 5, { v0: 40, v1: 160, g: 100, up: 30, life: 0.8 }); } }
    // ---- 軌跡と道連れ ----
    for (const p of S.trail) { if (S.vert) p[1] += d; else p[0] -= d; }
    const lt = S.trail[S.trail.length - 1]; if (!lt || Math.hypot(L.x - lt[0], L.y - lt[1]) > 3) S.trail.push([L.x, L.y]);
    placeMembers(dt);
    // ---- 小道具 ----
    S.timers.prop -= dt; if (S.timers.prop <= 0) { S.timers.prop = R(0.12, 0.35) * 260 / Math.max(60, S.scroll + 1); if (S.scroll > 20) spawnProp(false); }
    for (const p of S.props) adv(p, d * p.f); S.props = S.props.filter(p => !gone(p, p.sp.w + 200));
    // ---- 出現 ----
    const prog = S.dist / st.length;
    if (!S.gate) {
      S.timers.cage -= dt; if (S.timers.cage <= 0 && S.cagesLeft > 0) { S.timers.cage = (st.goal ? R(0.55, 0.9) : R(1.2, 2.2)) / S.D.cage; spawnCage(); }
      S.timers.obst -= dt; if (S.timers.obst <= 0 && prog > 0.05) { S.timers.obst = R(...st.obst.every); spawnObst(); }
      st.hazards.forEach((h, j) => { S.timers['h' + j] -= dt; if (S.timers['h' + j] <= 0 && prog >= h.from) { S.timers['h' + j] = R(...h.every) * (1 - prog * 0.25) / S.D.hazard; spawnHazard(h.kind); } });
      S.timers.item -= dt; if (S.timers.item <= 0) { S.timers.item = R(9, 13); const p = spawnPos(); S.ents.push({ kind: 'item', x: p.x, y: S.vert ? p.y : Math.min(p.y, st.band[1] - 20), t: R(9) }); }
      if (S.dist >= st.length) spawnGate();
    }
    updateEnts(dt, d);
    if (S.gate) updateGate(dt, d);
    if (S.gate && S.gate.stopped) S.gauge = Math.min(100, S.gauge + dt * 6);
    // ---- 粒子・文字 ----
    for (const p of S.parts) { p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; adv(p, d); p.rot += p.vr * dt; p.life -= dt; }
    S.parts = S.parts.filter(p => p.life > 0);
    for (const p of S.pops) { p.y += p.vy * dt; p.vy *= Math.pow(0.4, dt); p.life -= dt; } S.pops = S.pops.filter(p => p.life > 0);
    S.shake *= Math.pow(0.0006, dt); S.flash = Math.max(0, S.flash - dt * 2); if (S.rampWordT > 0) S.rampWordT -= dt;
    input.pressed = {};
  }
  function placeMembers(dt) {
    const L = S.L, tr = S.trail, ms = S.members; let need = 0;
    const gaps = ms.map((m, i) => (i === 0 ? 58 * S.st.leader.k + 26 : 0) + 64 * m.k);
    let gi = 0, acc = 0, target = gaps[0] || 0;
    for (let i = tr.length - 1; i > 0 && gi < ms.length; i--) {
      const a = tr[i], b = tr[i - 1], seg = Math.hypot(a[0] - b[0], a[1] - b[1]);
      while (gi < ms.length && acc + seg >= target) { const t = (target - acc) / (seg || 1); ms[gi].tx = a[0] + (b[0] - a[0]) * t; ms[gi].ty = a[1] + (b[1] - a[1]) * t; gi++; if (gi < ms.length) target += gaps[gi]; }
      acc += seg;
    }
    // 軌跡が足りない分は後ろに一直線
    for (; gi < ms.length; gi++) { const pv = gi ? ms[gi - 1] : { tx: L.x, ty: L.y }; ms[gi].tx = (pv.tx ?? L.x) + (S.vert ? 0 : -gaps[gi]); ms[gi].ty = (pv.ty ?? L.y) + (S.vert ? gaps[gi] : 0); }
    for (const m of ms) { const r = Math.min(1, dt * 9); m.x += (m.tx - m.x) * r; m.y += (m.ty - m.y) * r; m.ph += dt * (1.8 + S.scroll / 280); m.inv = Math.max(0, m.inv - dt); }
    // 不要な軌跡を捨てる
    const keep = gaps.reduce((s, g) => s + g, 0) + 300; let len = 0, cut = 0; for (let i = tr.length - 1; i > 0; i--) { len += Math.hypot(tr[i][0] - tr[i - 1][0], tr[i][1] - tr[i - 1][1]); if (len > keep) { cut = i - 1; break; } } if (cut > 0) tr.splice(0, cut);
  }
  function startRamp() { S.rampWord = S.st.michi ? A.words.michi : A.words.ramp; S.ramp = 7.5; S.gauge = 0; S.stompT = 0; SFX.roar(); S.shake = 16; S.flash = 0.6; S.rampWordT = 1.4; for (const m of S.members) burst('spark', m.x, m.y - 30, 2, { g: 0, up: 0, v0: 40, v1: 120 }); }

  function spawnCage() {
    const st = S.st, p = spawnPos(); const v = RI(0, st.comp.length - 1);
    if (!S.vert && !st.swim) p.y = R(st.band[0] + 10, st.band[1]);
    S.ents.push({ kind: 'cage', x: p.x, y: p.y, v, var: RI(0, 1) }); S.cagesLeft--; S.cagesMade++;
  }
  function spawnObst() { const p = spawnPos(); S.ents.push({ kind: 'obst', x: p.x, y: p.y, var: RI(0, 2), power: Math.max(2, S.st.obst.power + S.D.power + (S.dist / S.st.length > 0.6 ? 1 : 0)), cool: 0 }); }
  function spawnHazard(kind) {
    const st = S.st, p = spawnPos(), b = st.band, L = S.L, aim = R(1) < S.D.aim, cl = (v, a, z) => Math.max(a, Math.min(z, v));
    switch (kind) {
      case 'meteor': { const tx = aim ? cl(L.x + R(40, 260), 300, W - 140) : R(520, W - 140), ty = aim ? cl(L.y + R(-30, 30), b[0] + 10, b[1]) : R(b[0] + 10, b[1]); S.ents.push({ kind, tx, ty, t: 0, dur: 1.35, var: RI(0, 1) }); break; }
      case 'truck': S.ents.push({ kind, x: W + 200, y: aim ? cl(L.y, b[0] + 30, b[1]) : R(b[0] + 30, b[1]), fireT: 1.0, var: RI(0, 1), power: 7, hp: 1 }); break;
      case 'hook': S.ents.push({ kind, x: p.x, base: aim ? cl(L.y, b[0] + 80, b[1] - 100) : R(b[0] + 80, b[1] - 100), amp: R(60, 140), ph: R(TAU), var: RI(0, 1) }); break;
      case 'sweepnet': S.ents.push({ kind, x: W + 120, y: R(b[0] + 100, b[1] - 100), ph: R(TAU), caught: 0, var: RI(0, 1) }); break;
      case 'padlock': S.ents.push({ kind, x: p.x, y: S.vert ? p.y : R(b[0] + 20, b[1]), ph: R(TAU), var: RI(0, 1), power: 3 }); break;
      case 'zap': S.ents.push({ kind, x: W + 80, y: R(b[0] + 70, b[1] - 40), ph: R(TAU), var: RI(0, 1) }); break;
      case 'beam': S.ents.push({ kind, x: W + R(60, 300), ang: R(-0.6, 0.6), sp: R(0.5, 0.9) * (R(1) < 0.5 ? -1 : 1), expo: 0 }); break;
      case 'rockfall': S.ents.push({ kind, x: aim ? L.x + R(-40, 40) : R(st.band[0] - 60, st.band[1] + 60), y: -80, vy: R(260, 420), rot: R(TAU), var: RI(0, 1) }); break;
      case 'handnet': S.ents.push({ kind, x: aim ? cl(L.x + R(60, 240), 300, W - 120) : R(420, W - 120), ny: -120, t: 0, ty: aim ? cl(L.y, b[0] + 40, b[1] - 10) : R(b[0] + 40, b[1] - 10), var: RI(0, 1) }); break;
      case 'gust': S.ents.push({ kind, x: W + 100, y: aim ? cl(L.y, b[0] + 10, b[1]) : R(b[0] + 10, b[1]), ph: R(TAU), var: RI(0, 1) }); break;
    }
  }
  function spawnGate() {
    const st = S.st; const hp = st.gateHP * S.D.gate; S.gate = S.vert ? { y: -440, hp, max: hp, stopped: false, bonk: 0 } : { x: W + 80, hp, max: hp, stopped: false, bonk: 0 };
    pop(st.gateName + 'が見えてきた！', W / 2, 200, { size: 38, life: 2.4, vy: -10 });
  }
  const near = (a, b, r) => Math.hypot(a.x - b.x, (a.y - b.y) * (S.st.swim || S.vert ? 1 : 1.4)) < r;
  function hitMembers(px, py, r, cb, maxN = 99) { let n = 0; for (let i = S.members.length - 1; i >= 0 && n < maxN; i--) { const m = S.members[i]; if (m.inv > 0) continue; if (Math.hypot(m.x - px, (m.y - py) * 1.2) < r) { cb(i); n++; } } return n; }

  function updateEnts(dt, d) {
    const L = S.L, st = S.st, ramp = S.ramp > 0;
    for (const e of S.ents) {
      if (e.dead) continue;
      switch (e.kind) {
        case 'cage': adv(e, d);
          if (near(L, e, 62) || (ramp && S.members.some(m => near(m, e, 56)))) { e.dead = true; addMember(e.v, e.x, e.y); S.freed++; S.gauge = Math.min(100, S.gauge + (S.goal ? 6 : 9)); SFX.pop(); burst('spark', e.x, e.y - 40, 8, { g: 200 }); burst('petal', e.x, e.y - 30, 6, { g: 300 }); pop(`+1 ${st.compName}`, e.x, e.y - 90, { size: 28, color: '#fff2b0' }); if (S.goal) pop(`${countGoal()} / ${S.goal}`, e.x, e.y - 130, { size: 24, color: '#ffe0a0' }); }
          break;
        case 'item': adv(e, d); e.t += dt; if (near(L, e, 60)) { e.dead = true; S.gauge = Math.min(100, S.gauge + 34); if (st.item.kind === 'paloma' && S.hearts < 3) S.hearts++; SFX.item(); burst('spark', e.x, e.y, 10, { g: 0, up: 0 }); pop(st.item.name + '！', e.x, e.y - 60, { size: 26, color: '#ffe8a0' }); } break;
        case 'obst': adv(e, d); e.cool = Math.max(0, e.cool - dt);
          { const hw = S.vert ? 190 : 48, hd = S.vert ? 50 : 44; const hitL = Math.abs(L.x - e.x) < hw + 30 && Math.abs(L.y - e.y) < hd;
            if (hitL || (ramp && S.members.some(m => Math.abs(m.x - e.x) < hw && Math.abs(m.y - e.y) < hd))) {
              if (ramp || power() >= e.power) smash(e, e.x, e.y - (S.vert ? 0 : 120));
              else if (hitL && e.cool <= 0) { e.cool = 0.6; if (S.vert) { L.y = e.y + hd + 4; L.vy = 380; } else { L.x = e.x - hw - 34; L.vx = -420; } L.stun = 0.35; S.shake = 8; SFX.hit(); pop(`仲間が足りない！（あと${e.power - power()}）`, L.x, L.y - 110, { size: 24, color: '#ffd0d0' }); if (S.members.length) knock(S.members.length - 1, 'ぶつかった！'); }
            } }
          break;
        case 'stray': e.t += dt; adv(e, d); e.x += e.vx * dt; e.y += e.vy * dt; e.vx *= Math.pow(0.2, dt); if (!S.vert && !st.swim) { e.vy += 900 * dt; const gy = Math.max(st.band[0], Math.min(st.band[1], e.y0)); if (e.y > gy) { e.y = gy; e.vy = -Math.abs(e.vy) * 0.3; } } else e.vy *= Math.pow(0.2, dt); e.ph += dt * 3;
          if (e.t > 0.4 && near(L, e, 64)) { e.dead = true; addMember(e.v, e.x, e.y); SFX.pop(); pop('おかえり！', e.x, e.y - 70, { size: 24, color: '#d0ffd8' }); }
          if (e.t > 6) { e.dead = true; S.lost++; }
          break;
        case 'meteor': e.tx -= S.vert ? 0 : d; e.t += dt;
          if (e.t >= e.dur && !e.boom) { e.boom = true; e.dead = true; S.shake = Math.max(S.shake, 12); SFX.crunch(); burst('chip', e.tx, e.ty - 10, 14, { v1: 460, up: 260 }); burst('dust', e.tx, e.ty - 20, 8, { g: -40, v1: 200 }); if (!ramp) { if (Math.hypot(L.x - e.tx, (L.y - e.ty) * 1.4) < 80) hurtLeader('ドーン！'); hitMembers(e.tx, e.ty, 80, i => knock(i, 'ドーン！'), 3); } S.ents.push({ kind: 'crater', x: e.tx, y: e.ty, t: 0 }); }
          break;
        case 'crater': adv(e, d); e.t += dt; break;
        case 'truck': e.x -= d + 70 * dt; e.fireT -= dt;
          if (e.fireT <= 0 && e.x < W - 40 && e.x > 200) { e.fireT = R(0.9, 1.4); if (R(1) < 0.3) { pop('弾づまり！', e.x - 80, e.y - 170, { size: 24, color: '#e8f0ff' }); } else { S.ents.push({ kind: 'bullet', x: e.x - 150 * 0.9, y: e.y - 105 * 0.9, vx: -760, gy: e.y }); SFX.zap(); } }
          if (Math.abs(L.x - e.x) < 130 && Math.abs(L.y - e.y) < 46) { if (ramp || power() >= e.power) { smash(e, e.x, e.y - 80, true); pop('トラックを蹴散らした！', e.x, e.y - 160, { size: 26 }); } else if (!e.cool || e.cool <= 0) { e.cool = 0.8; L.x = e.x - 170; L.vx = -420; L.stun = 0.35; hurtLeader('ぶつかった！'); } }
          e.cool = Math.max(0, (e.cool || 0) - dt);
          if (ramp && S.members.some(m => Math.abs(m.x - e.x) < 120 && Math.abs(m.y - e.y) < 50)) smash(e, e.x, e.y - 80, true);
          break;
        case 'bullet': e.x += e.vx * dt;
          if (!ramp) { if (Math.abs(L.x - e.x) < 34 && Math.abs(L.y - 60 - e.y) < 60 && Math.abs(L.y - e.gy) < 46) { e.dead = true; hurtLeader('バン！'); } else if (hitMembers(e.x, e.gy, 34, i => knock(i, 'バン！'), 1)) e.dead = true; }
          break;
        case 'hook': adv(e, d); e.ph += dt * 1.5; e.y = e.base + Math.sin(e.ph) * e.amp;
          if (ramp) { if (near(L, e, 60) || S.members.some(m => near(m, e, 40))) { e.dead = true; burst('spark', e.x, e.y, 8); S.trample++; } }
          else { if (near(L, e, 36)) hurtLeader('ひっかかった！'); hitMembers(e.x, e.y, 34, i => knock(i, 'ひっかかった！'), 1); }
          break;
        case 'sweepnet': e.x -= d + 170 * dt; e.ph += dt * 2; e.y += Math.sin(e.ph) * 90 * dt;
          if (ramp) { if (near(L, e, 90) || S.members.some(m => near(m, e, 70))) { e.dead = true; burst('chip', e.x, e.y, 10); pop(pick(ONO), e.x, e.y - 80, { size: 34 }); S.trample++; } }
          else if (e.caught < 2) { if (near(L, e, 60)) { hurtLeader('網だ！'); e.caught++; } e.caught += hitMembers(e.x, e.y, 70, i => knock(i, '網だ！'), 2 - e.caught); }
          break;
        case 'padlock': adv(e, d); if (!S.vert) e.x -= 40 * dt; else e.y += 40 * dt; e.ph += dt * 8; { const dy = L.y - e.y; e.y += Math.sign(dy) * Math.min(Math.abs(dy), S.D.chase * dt); }
          if (near(L, e, 58)) { if (ramp || power() >= e.power) { e.dead = true; S.trample++; S.gauge = Math.min(100, S.gauge + 5); SFX.crunch(); burst('chip', e.x, e.y - 40, 8); burst('spark', e.x, e.y - 40, 6); pop('カチャン！', e.x, e.y - 100, { size: 28 }); } else hurtLeader('かまれた！'); }
          else if (!ramp) hitMembers(e.x, e.y, 40, i => knock(i, 'かまれた！'), 1); else if (S.members.some(m => near(m, e, 44))) { e.dead = true; S.trample++; burst('chip', e.x, e.y - 40, 8); }
          break;
        case 'zap': adv(e, d); e.ph += dt; e.on = (e.ph % 2.4) < 1.4;
          if (e.on) { if (Math.abs(L.x - e.x) < 34 && Math.abs(L.y - e.y) < 46) { if (ramp) { e.dead = true; smashFx(e.x, e.y - 120); } else { L.x = e.x - 70; L.vx = -380; hurtLeader('ビリッ！'); SFX.zap(); } } if (!ramp) hitMembers(e.x, e.y, 36, i => knock(i, 'ビリッ！'), 1); }
          break;
        case 'beam': adv(e, d); e.ang += e.sp * dt; if (Math.abs(e.ang) > 0.7) e.sp *= -1;
          { const inBeam = (px, py) => { const a = Math.atan2(px - e.x, py + 60); return Math.abs(a - e.ang) < 0.11; };
            if (!ramp) { let any = false; for (const m of S.members) if (inBeam(m.x, m.y)) any = true; if (inBeam(L.x, L.y) && !S.members.length) any = true; e.expo = any ? e.expo + dt : Math.max(0, e.expo - dt); if (e.expo > 0.65) { e.expo = 0; let idx = -1; for (let i = S.members.length - 1; i >= 0; i--) if (inBeam(S.members[i].x, S.members[i].y)) { idx = i; break; } if (idx >= 0) knock(idx, '見つかった！'); else hurtLeader('見つかった！'); } } }
          break;
        case 'rockfall': e.y += (e.vy + d / dt * 0) * dt + d; e.rot += dt * 3;
          if (ramp) { if (near(L, e, 70) || S.members.some(m => near(m, e, 40))) { e.dead = true; burst('chip', e.x, e.y, 8); S.trample++; } }
          else { if (near(L, e, 40)) { e.dead = true; hurtLeader('ゴツン！'); burst('chip', e.x, e.y, 6); } else if (hitMembers(e.x, e.y, 34, i => knock(i, 'ゴツン！'), 1)) { e.dead = true; burst('chip', e.x, e.y, 6); } }
          break;
        case 'handnet': adv(e, d); e.t += dt;
          { const down = 0.9, hold = 0.5; if (e.t < down) e.ny = -120 + (e.ty - 40 + 120) * Math.sin(e.t / down * PI / 2); else if (e.t < down + hold) e.ny = e.ty - 40; else e.ny -= 900 * dt;
            const active = e.t > down * 0.7 && e.t < down + hold;
            if (active) { if (ramp) { if (near(L, { x: e.x, y: e.ny + 40 }, 90)) { e.dead = true; burst('chip', e.x, e.ny, 10); pop(pick(ONO), e.x, e.ny - 40, { size: 32 }); S.trample++; } } else if (!e.caught) { if (near(L, { x: e.x, y: e.ny + 40 }, 60)) { hurtLeader('すくわれた！'); e.caught = 1; } if (hitMembers(e.x, e.ny + 40, 64, i => knock(i, 'すくわれた！'), 1)) e.caught = 1; } }
            if (e.ny < -600) e.dead = true; }
          break;
        case 'gust': e.x -= d + 230 * dt; e.ph += dt * 5; e.y += Math.sin(e.ph * 0.6) * 60 * dt;
          if (ramp) { if (near(L, e, 70)) { e.dead = true; burst('dust', e.x, e.y, 6); } }
          else { if (near(L, e, 46)) { L.vx -= 300; L.vy += R(-200, 200); } hitMembers(e.x, e.y - 20, 44, i => knock(i, '吹きとばされた！'), 1); }
          break;
      }
      if (e.kind !== 'meteor' && gone(e)) e.dead = true;
    }
    S.ents = S.ents.filter(e => !e.dead);
  }
  function countGoal() { return S.members.length + S.ents.filter(e => e.kind === 'stray').length; }
  function smashFx(x, y) { S.shake = Math.max(S.shake, 9); SFX.crunch(); burst('chip', x, y, 16, { v1: 520, up: 280 }); burst('dust', x, y + 40, 6, { g: -30, v1: 160 }); pop(pick(ONO), x, y - 40, { size: 40, color: '#ffe8a0' }); }
  function smash(e, x, y, big) { e.dead = true; S.smashed++; S.gauge = Math.min(100, S.gauge + 5); smashFx(x, y); if (big) burst('chip', x, y, 14, { v1: 600, up: 400 }); }

  function updateGate(dt, d) {
    const g = S.gate, L = S.L;
    if (!g.stopped) { if (S.vert) { g.y += d; if (g.y >= -120) { g.y = -120; g.stopped = true; } } else { g.x -= d; if (g.x <= W - 330) { g.x = W - 330; g.stopped = true; } } }
    g.bonk = Math.max(0, g.bonk - dt);
    const face = S.vert ? g.y + 330 : g.x + 40, touching = S.vert ? L.y - 50 < face : L.x + 50 > face;
    if (touching) {
      if (S.vert) { L.y = Math.max(L.y, face + 50); } else { L.x = Math.min(L.x, face - 50); }
      const dps = (8 + S.members.length * 1.3) * (S.ramp > 0 ? 3 : 1); g.hp -= dps * dt;
      if (g.bonk <= 0) { g.bonk = 0.22; S.shake = Math.max(S.shake, 5); burst('chip', S.vert ? L.x : face, S.vert ? face : L.y - 80, 4, { v1: 300 }); if (R(1) < 0.4) pop(pick(ONO), S.vert ? L.x : face - 40, S.vert ? face + 40 : L.y - 140, { size: 30 }); SFX.gate(); }
      if (g.hp <= 0) gateBreak();
    }
  }
  function gateBreak() {
    const g = S.gate; S.phase = 'clear'; S.clearT = 0; S.flash = 1; S.shake = 20; SFX.crunch(); SFX.clear();
    for (let i = 0; i < 6; i++) burst('chip', S.vert ? R(200, 1400) : g.x + R(0, 200), S.vert ? g.y + R(200, 320) : R(200, 860), 12, { v1: 700, up: 400 });
    burst('spark', W / 2, H / 2, 40, { v1: 700, g: 100 }); burst('petal', W / 2, H / 2, 40, { v1: 600, g: 200 });
    g.broken = true;
  }
  function updateClear(dt) {
    S.clearT += dt; const L = S.L, d = 0;
    if (S.vert) { L.y -= 520 * dt; } else { L.x += 560 * dt; }
    L.ph += dt * 3;
    const lt = S.trail[S.trail.length - 1]; if (!lt || Math.hypot(L.x - lt[0], L.y - lt[1]) > 3) S.trail.push([L.x, L.y]);
    placeMembers(dt);
    for (const p of S.parts) { p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt; p.life -= dt; } S.parts = S.parts.filter(p => p.life > 0);
    for (const p of S.pops) { p.y += p.vy * dt; p.life -= dt; } S.pops = S.pops.filter(p => p.life > 0);
    S.shake *= Math.pow(0.0006, dt); S.flash = Math.max(0, S.flash - dt * 0.8);
    if (S.clearT > 3.2) finishStage();
  }
  const RANKS = ['C', 'B', 'A', 'S'];
  function rankOf(n, made, hurt, goal) {
    const ratio = goal ? n / goal : n / Math.max(1, made);
    let r = ratio >= 0.75 ? 3 : ratio >= 0.55 ? 2 : ratio >= 0.35 ? 1 : 0;
    if (hurt > 4 && r === 3) r = 2;
    return RANKS[r];
  }
  function finishStage() {
    const st = S.st, n = S.members.length;
    const rank = rankOf(n, S.cagesMade, S.hurt, st.goal);
    S.result = { n, freed: S.freed, smashed: S.smashed, trample: S.trample, time: S.time, rank, diff: S.diff };
    if (!save.cleared.includes(st.id)) save.cleared.push(st.id);
    const rec = save.rec[st.id] = save.rec[st.id] || {}; const key = S.diff;
    const prev = rec[key] || {}; S.result.prev = Object.assign({}, prev);
    rec[key] = { n: Math.max(prev.n || 0, n), time: Math.min(prev.time || 1e9, S.time), rank: RANKS[Math.max(RANKS.indexOf(prev.rank || 'C'), RANKS.indexOf(rank))] };
    S.result.newTime = !prev.time || S.time < prev.time; S.result.newN = n > (prev.n || 0);
    save.best[st.id] = Math.max(save.best[st.id] || 0, n); save.total = Object.values(save.best).reduce((a, b) => a + b, 0); storeSave();
    mode = 'card'; S.cardT = 0;
  }

  // =====================================================================
  //  描画
  // =====================================================================
  function drawSp(sp, x, y, s = 1, alpha = 1) { if (!sp || !sp.c || !sp.c.width) return; if (alpha !== 1) ctx.globalAlpha = alpha; ctx.drawImage(sp.c, x - sp.ax * s, y - sp.ay * s, sp.w * s, sp.h * s); if (alpha !== 1) ctx.globalAlpha = 1; }
  const frameOf = (frames, ph) => frames[Math.floor((((ph % 1) + 1) % 1) * frames.length) % frames.length];
  const boil = (n = 2) => Math.floor(T * 6) % n;

  function renderPlay() {
    if (!A.st || !S || A.stI !== S.i) return;
    const st = S.st, a = A.st, L = S.L;
    ctx.save(); if (S.shake > 0.3) ctx.translate(R(-S.shake, S.shake), R(-S.shake, S.shake));
    ctx.drawImage(a.bg, 0, 0);
    if (S.ramp > 0) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.12 + Math.sin(T * 20) * 0.04; ctx.fillStyle = '#ff9a6a'; ctx.fillRect(0, 0, W, H); ctx.restore(); }
    for (const p of S.props) if (p.lay === 'far') drawSp(p.sp, p.x, p.y, 0.8);
    for (const p of S.props) if (p.lay === 'mid') drawSp(p.sp, p.x, p.y);
    // 蹂躙：内なる恐竜
    if (S.ramp > 0) { const f = st.michi ? A.mamaGhost : frameOf(A.trex, T * 1.6), gx = S.vert ? L.x - 120 : L.x - (st.michi ? 300 : 330), gy = (S.vert ? L.y + 300 : L.y + 20) + (st.michi ? Math.sin(T * 4) * 8 : 0); ctx.save(); ctx.globalAlpha = Math.min(1, S.ramp) * 0.85; ctx.globalCompositeOperation = 'lighter'; if (S.vert) { ctx.translate(gx, gy); ctx.rotate(-PI / 2); drawSp(f, 0, 0, 0.8); } else drawSp(f, gx, gy, 0.95); ctx.restore(); }
    // 影
    const shadow = (x, y, w) => { if (st.swim || S.vert) return; ctx.save(); ctx.globalAlpha = 0.22; ctx.fillStyle = '#1a0e2a'; ctx.beginPath(); ctx.ellipse(x, y + 4, w, w * 0.25, 0, 0, TAU); ctx.fill(); ctx.restore(); };
    // 奥行き順に
    const list = [];
    for (const e of S.ents) list.push({ y: e.kind === 'beam' ? -1e4 : (e.kind === 'meteor' ? e.ty : e.kind === 'crater' ? -1e3 + e.y : e.kind === 'handnet' ? 2000 : e.y), e });
    S.members.forEach((m, i) => list.push({ y: m.y, m, i }));
    list.push({ y: L.y, leader: true });
    list.sort((p, q) => p.y - q.y);
    for (const it of list) {
      if (it.leader) { drawLeader(); continue; }
      if (it.m) { const m = it.m, c = st.comp[m.v], s = depthScale(m.y); shadow(m.x, m.y, 22 * m.k * s * 1.6); if (S.ramp > 0) drawSp(A.parts.aura, m.x, m.y - 40 * m.k - (m.fly || 0), 0.6 * m.k * 1.6); const blink = m.inv > 0 && Math.floor(T * 14) % 2; drawSp(frameOf(a.comp[m.v], m.ph), m.x, m.y - (m.fly || 0) + (m.swimY || 0) + (m.fly ? Math.sin(m.ph * TAU) * 4 : 0), s, blink ? 0.5 : 1); continue; }
      drawEnt(it.e);
    }
    // 門
    if (S.gate) { const g = S.gate, sp = a.gate[boil()]; if (!g.broken) { if (S.vert) drawSp(sp, 0, g.y); else drawSp(sp, g.x, H + 30); } }
    // 粒子
    for (const p of S.parts) { const sp = p.sp; ctx.save(); ctx.globalAlpha = Math.max(0, Math.min(1, p.life / 0.4)); if (p.comp) ctx.globalCompositeOperation = p.comp; ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.drawImage(sp.c, -sp.ax * p.sc, -sp.ay * p.sc, sp.w * p.sc, sp.h * p.sc); ctx.restore(); }
    for (const p of S.props) if (p.lay === 'fg') drawSp(p.sp, p.x, p.y);
    if (S.ramp > 0) { ctx.save(); ctx.globalAlpha = 0.55; ctx.globalCompositeOperation = 'lighter'; if (S.vert) { ctx.translate(W / 2, H / 2); ctx.rotate(PI / 2); ctx.drawImage(A.speed[Math.floor(T * 12) % 2], -W / 2, -H / 2); } else ctx.drawImage(A.speed[Math.floor(T * 12) % 2], 0, 0); ctx.restore(); }
    // 文字
    for (const p of S.pops) { ctx.save(); ctx.globalAlpha = Math.min(1, p.life / 0.4); AT.write(ctx, p.text, p.x, p.y, p.size, { align: 'center', color: p.color, halo: p.halo, haloW: 0.28, passes: 1 }); ctx.restore(); }
    ctx.restore();
    if (S.flash > 0) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = Math.min(1, S.flash); ctx.fillStyle = '#fff0d0'; ctx.fillRect(0, 0, W, H); ctx.restore(); }
    if (S.rampWordT > 0) { const w = S.rampWord || A.words.ramp, s = 1 + Math.max(0, S.rampWordT - 1) * 1.2; ctx.save(); ctx.globalAlpha = Math.min(1, S.rampWordT * 2); ctx.translate(W / 2, 330); ctx.rotate(-0.06); ctx.drawImage(w, -w.width * s / 2, -w.height * s / 2, w.width * s, w.height * s); ctx.restore(); }
    if (S.phase === 'clear') { const w = A.words.free, s = Math.min(1, S.clearT * 3) * (1 + Math.max(0, 0.3 - S.clearT)); ctx.save(); ctx.translate(W / 2, 360); ctx.rotate(-0.04); ctx.drawImage(w, -w.width * s / 2, -w.height * s / 2, w.width * s, w.height * s); ctx.restore(); }
    paperOverlay();
    drawHUD();
  }
  function drawLeader() {
    const st = S.st, a = A.st, L = S.L, s = depthScale(L.y), lk = st.leader;
    if (!S.vert && !st.swim) { ctx.save(); ctx.globalAlpha = 0.25; ctx.fillStyle = '#1a0e2a'; ctx.beginPath(); ctx.ellipse(L.x, L.y + 4, 40 * lk.k * s, 10 * lk.k * s, 0, 0, TAU); ctx.fill(); ctx.restore(); }
    if (S.ramp > 0) drawSp(A.parts.aura, L.x, L.y - 50 * lk.k - (lk.fly || 0), 1.1);
    const blink = L.inv > 0 && S.ramp <= 0 && Math.floor(T * 14) % 2;
    drawSp(frameOf(a.leader, L.ph), L.x, L.y - (lk.fly || 0) + (lk.swimY || 0) + (lk.fly ? Math.sin(L.ph * TAU) * 5 : 0), s, blink ? 0.45 : 1);
  }
  function drawEnt(e) {
    const a = A.st, st = S.st, b = boil();
    switch (e.kind) {
      case 'cage': { const s = depthScale(e.y); if (!S.vert && !st.swim) { ctx.save(); ctx.globalAlpha = 0.2; ctx.fillStyle = '#1a0e2a'; ctx.beginPath(); ctx.ellipse(e.x, e.y + 4, 50 * s, 12 * s, 0, 0, TAU); ctx.fill(); ctx.restore(); } drawSp(a.cages[e.v][(e.var + b) % 2], e.x, e.y + (st.swim || S.vert ? 40 : 0), s); if (Math.floor(T * 2 + e.x * 0.01) % 3 === 0) drawSp(A.parts.spark[0], e.x + 30, e.y - 90, 0.45); break; }
      case 'item': { const bob = Math.sin(T * 3 + e.t) * 8; drawSp(e.kind && a.item, e.x, e.y - 60 + bob, 1); break; }
      case 'obst': { const s = depthScale(e.y); drawSp(a.obst[(e.var + b) % 3], e.x, e.y + (S.vert ? 0 : 4), S.vert ? 1 : s); if (!S.vert) { ctx.save(); const ok = S.ramp > 0 || power() >= e.power; AT.write(ctx, ok ? '突破OK' : `必要 ${e.power}`, e.x, e.y + 34, 20, { align: 'center', color: ok ? '#d8ffd0' : '#ffd0d0', halo: '#2a1838', haloW: 0.3, passes: 1 }); ctx.restore(); } else { AT.write(ctx, (S.ramp > 0 || power() >= e.power) ? '突破OK' : `必要 ${e.power}`, e.x, e.y + 70, 20, { align: 'center', color: (S.ramp > 0 || power() >= e.power) ? '#d8ffd0' : '#ffd0d0', halo: '#2a1838', haloW: 0.3, passes: 1 }); } break; }
      case 'stray': { const c = S.st.comp[e.v]; if (e.t > 3.5 && Math.floor(T * 10) % 2) break; drawSp(frameOf(a.comp[e.v], e.ph), e.x, e.y - (c.fly || 0) + (c.swimY || 0), depthScale(e.y) * 0.95, 0.8); AT.write(ctx, '？', e.x + 26, e.y - 80 * c.k, 26, { align: 'center', color: '#fff2c0', halo: '#2a1838', haloW: 0.3, passes: 1 }); break; }
      case 'meteor': { const t = e.t / e.dur; ctx.save(); ctx.globalAlpha = 0.25 + t * 0.4; ctx.fillStyle = '#1a0412'; ctx.beginPath(); ctx.ellipse(e.tx, e.ty + 4, 30 + t * 60, (30 + t * 60) * 0.28, 0, 0, TAU); ctx.fill(); ctx.strokeStyle = '#ff7a3a'; ctx.lineWidth = 2; ctx.globalAlpha = 0.6; ctx.stroke(); ctx.restore(); const mx = e.tx + 420 * (1 - t * t), my = -140 + (e.ty + 140) * t * t; ctx.save(); ctx.globalCompositeOperation = 'lighter'; for (let i = 1; i < 6; i++) drawSp(A.parts.glowDot, mx + i * 26, my - i * 28, 1.6 - i * 0.2, 0.5); ctx.restore(); drawSp(a.hz.meteor[e.var], mx, my, 1); break; }
      case 'crater': { ctx.save(); ctx.globalAlpha = Math.max(0, 0.5 - e.t * 0.1); ctx.fillStyle = '#1a0412'; ctx.beginPath(); ctx.ellipse(e.x, e.y + 4, 70, 18, 0, 0, TAU); ctx.fill(); ctx.restore(); break; }
      case 'truck': drawSp(a.hz.truck[(e.var + b) % 2], e.x, e.y, depthScale(e.y)); break;
      case 'bullet': drawSp(a.hz.bullet, e.x, e.y, 1.2); break;
      case 'hook': drawSp(a.hz.hook[(e.var + b) % 2], e.x, e.y, 1); break;
      case 'sweepnet': { ctx.save(); ctx.translate(e.x, e.y); ctx.rotate(Math.sin(e.ph) * 0.2); drawSp(a.hz.sweepnet[(e.var + b) % 2], 0, 0, 1); ctx.restore(); break; }
      case 'padlock': drawSp(a.hz.padlock[(e.var + b) % 2], e.x, e.y + Math.abs(Math.sin(e.ph)) * -6, depthScale(e.y) * 0.9); break;
      case 'zap': { drawSp(a.hz.zap[(e.var + b) % 2], e.x, e.y + 4, depthScale(e.y) * 0.8, e.on ? 1 : 0.35); break; }
      case 'beam': { const len = 1100, x0 = e.x, y0 = -60, a1 = e.ang - 0.11, a2 = e.ang + 0.11; ctx.save(); ctx.globalCompositeOperation = 'lighter'; const g = ctx.createLinearGradient(x0, y0, x0 + Math.sin(e.ang) * len, y0 + Math.cos(e.ang) * len); g.addColorStop(0, 'rgba(255,240,200,0.5)'); g.addColorStop(1, `rgba(255,230,170,${0.12 + e.expo * 0.3})`); ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x0 + Math.sin(a1) * len, y0 + Math.cos(a1) * len); ctx.lineTo(x0 + Math.sin(a2) * len, y0 + Math.cos(a2) * len); ctx.closePath(); ctx.fill(); ctx.restore(); break; }
      case 'rockfall': { ctx.save(); ctx.translate(e.x, e.y); ctx.rotate(e.rot); drawSp(a.hz.rockfall[e.var], 0, 0, 1); ctx.restore(); break; }
      case 'handnet': drawSp(a.hz.handnet[(e.var + b) % 2], e.x, e.ny, 1); break;
      case 'gust': { ctx.save(); ctx.translate(e.x, e.y - 30); ctx.rotate(-e.ph * 0.5); drawSp(a.hz.gust[(e.var + b) % 2], 0, 0, 1); ctx.restore(); break; }
    }
  }
  function paperOverlay() { ctx.save(); ctx.globalCompositeOperation = 'multiply'; ctx.globalAlpha = 0.24; ctx.drawImage(A.paperOv, 0, 0); ctx.restore(); }
  function drawHUD() {
    const st = S.st, a = A.st;
    ctx.drawImage(a.plate, 14, 10);
    // 進み具合
    const x0 = 610, x1 = 1080, y = 46, p = Math.min(1, S.dist / st.length);
    AT.write(ctx, '自由まで', x0 - 12, y + 7, 18, { align: 'right', color: '#fff4e0', halo: '#2a1838', haloW: 0.3, passes: 1 });
    ctx.save(); ctx.strokeStyle = 'rgba(255,244,224,0.85)'; ctx.lineWidth = 3; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x1, y); ctx.stroke(); ctx.strokeStyle = 'rgba(42,24,56,0.6)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(x0, y + 2); ctx.lineTo(x1, y + 3); ctx.stroke(); ctx.fillStyle = '#ffd25e'; ctx.fillRect(x0, y - 2, (x1 - x0) * p, 4); ctx.restore();
    drawSp(A.icons[S.i], x0 + (x1 - x0) * p, y + 16, 0.6);
    if (S.gate) { const g = S.gate; ctx.save(); ctx.fillStyle = 'rgba(42,24,56,0.55)'; ctx.fillRect(x0, y + 22, x1 - x0, 12); ctx.fillStyle = '#ff6f9f'; ctx.fillRect(x0, y + 22, (x1 - x0) * Math.max(0, g.hp / g.max), 12); ctx.restore(); AT.write(ctx, st.gateName, (x0 + x1) / 2, y + 60, 18, { align: 'center', color: '#fff4e0', halo: '#2a1838', haloW: 0.3, passes: 1 }); }
    // 道連れ数とハート
    const label = S.goal ? `灯り ${Math.min(S.goal, S.members.length)} / ${S.goal}` : `道連れ ×${S.members.length}`;
    AT.write(ctx, label, W - 30, 50, 34, { align: 'right', color: '#fff4e0', halo: '#2a1838', haloW: 0.3, passes: 1 });
    AT.write(ctx, `ちから ${power()}`, W - 30, 84, 20, { align: 'right', color: '#ffe0a0', halo: '#2a1838', haloW: 0.3, passes: 1 });
    for (let i = 0; i < 3; i++) drawSp(A.hearts[i < S.hearts ? 1 : 0], W - 300 - i * 46, 44, 0.9);
    // 蹂躙ゲージ
    const gx = 40, gy = H - 58, gw = 420, gh = 26, full = S.gauge >= 100;
    ctx.save(); ctx.fillStyle = 'rgba(42,24,56,0.55)'; ctx.fillRect(gx, gy, gw, gh);
    const gg = ctx.createLinearGradient(gx, 0, gx + gw, 0); gg.addColorStop(0, '#ff6f9f'); gg.addColorStop(0.6, '#ffb36a'); gg.addColorStop(1, '#ffe27a'); ctx.fillStyle = gg; const fw = S.ramp > 0 ? gw * S.ramp / 7.5 : gw * S.gauge / 100; ctx.fillRect(gx, gy, fw, gh);
    ctx.globalCompositeOperation = 'source-atop'; ctx.restore();
    AT.pencil(ctx, [[gx - 2, gy - 2], [gx + gw + 2, gy - 1], [gx + gw + 1, gy + gh + 2], [gx - 1, gy + gh + 1]], { closed: true, w: 1.6, color: '#fff4e0', passes: 1, wob: 0.3 });
    const rn = st.michi ? 'みちづれ' : '蹂躙';
    AT.write(ctx, st.noRamp ? 'ちからは、もうない。灯りのそばにいよう。' : S.ramp > 0 ? rn + '中！' : rn + 'ゲージ', gx, gy - 10, 20, { color: '#fff4e0', halo: '#2a1838', haloW: 0.3, passes: 1 });
    if (full && S.ramp <= 0 && Math.floor(T * 3) % 2 === 0) AT.write(ctx, input.touch ? `右下をタップで${rn}！` : `SPACEで${rn}！`, gx + gw + 20, gy + 22, 28, { color: '#ffe27a', halo: '#2a1838', haloW: 0.3, passes: 1 });
    if (input.touch) { buttons.push({ x: W - 200, y: H - 200, w: 180, h: 180, id: 'ramp' }); ctx.save(); ctx.globalAlpha = full ? 0.95 : 0.4; ctx.fillStyle = full ? 'rgba(255,111,159,0.6)' : 'rgba(42,24,56,0.5)'; ctx.beginPath(); ctx.arc(W - 110, H - 110, 80, 0, TAU); ctx.fill(); ctx.restore(); AT.write(ctx, st.michi ? 'みちづれ' : '蹂躙', W - 110, H - 98, st.michi ? 26 : 36, { align: 'center', color: '#fff4e0', halo: '#2a1838', haloW: 0.3, passes: 1 }); }
    // 音
    if (!PV) {
      if (input.touch) btn('pausebtn', 'ひと休み', W - 196, 104, 170, 52, { size: 22 }); // スマホ用（キーボードは P）
      else { AT.write(ctx, SFX.muted ? '音：OFF (M)' : '音：ON (M)', W - 30, H - 20, 16, { align: 'right', color: 'rgba(255,244,224,0.7)', halo: '#2a1838', haloW: 0.3, passes: 1 }); buttons.push({ x: W - 170, y: H - 46, w: 160, h: 40, id: 'snd' }); }
    }
  }

  // ---------- 画面いろいろ ----------
  function btn(id, label, x, y, w = 220, h = 64, o = {}) {
    const hi = hover === id; const tag = hi ? A.tags.btnHi : A.tags.btn;
    ctx.drawImage(tag.c, x - 12, y - 12, w + 24, h + 24);
    AT.write(ctx, label, x + w / 2, y + h / 2 + 11, o.size || 28, { align: 'center', color: hi ? '#b02848' : '#2a1838', passes: 1 });
    buttons.push({ x, y, w, h, id });
  }
  function renderLoading() {
    ctx.fillStyle = '#efe4cf'; ctx.fillRect(0, 0, W, H); if (A.paperOv) paperOverlay();
    ctx.save(); ctx.font = AT.font(40); ctx.fillStyle = '#2a1838'; ctx.textAlign = 'center'; ctx.fillText('下描き中…', W / 2, H / 2 - 30); ctx.font = AT.font(24); ctx.fillStyle = '#6a4a7a'; ctx.fillText(loadMsg, W / 2, H / 2 + 20);
    ctx.strokeStyle = '#2a1838'; ctx.lineWidth = 2; ctx.strokeRect(W / 2 - 260, H / 2 + 60, 520, 16); ctx.fillStyle = '#ff6f9f'; ctx.fillRect(W / 2 - 258, H / 2 + 62, 516 * loadP, 12);
    // 鉛筆がくるくる
    const a = T * 3; ctx.translate(W / 2 + Math.cos(a) * 40, H / 2 + 140 + Math.sin(a) * 14); ctx.rotate(-0.6); ctx.fillStyle = '#ffd25e'; ctx.fillRect(-60, -7, 100, 14); ctx.fillStyle = '#e8b89a'; ctx.beginPath(); ctx.moveTo(40, -7); ctx.lineTo(62, 0); ctx.lineTo(40, 7); ctx.fill(); ctx.fillStyle = '#2a1838'; ctx.beginPath(); ctx.moveTo(55, -2.5); ctx.lineTo(62, 0); ctx.lineTo(55, 2.5); ctx.fill(); ctx.fillStyle = '#ff8fb0'; ctx.fillRect(-70, -7, 12, 14);
    ctx.restore();
  }
  const titleFx = []; function titleParticles(dt) { if (titleFx.length < 40 && R(1) < dt * 18) titleFx.push({ x: R(-50, 900), y: R(500, 900), vx: R(40, 120), vy: R(-60, -20), r: R(TAU), vr: R(-3, 3), sp: pick(A.parts.petal), life: R(4, 8) }); for (const p of titleFx) { p.x += p.vx * dt; p.y += p.vy * dt + Math.sin(T * 2 + p.r) * 0.3; p.r += p.vr * dt; p.life -= dt; } for (let i = titleFx.length - 1; i >= 0; i--) if (titleFx[i].life <= 0) titleFx.splice(i, 1); }
  function renderTitle() {
    ctx.drawImage(A.title, 0, 0);
    for (const p of titleFx) { ctx.save(); ctx.globalAlpha = Math.min(1, p.life) * 0.9; ctx.translate(p.x, p.y); ctx.rotate(p.r); ctx.drawImage(p.sp.c, -p.sp.ax, -p.sp.ay); ctx.restore(); }
    for (let i = 0; i < 6; i++) { const ph = (T * 0.6 + i * 0.37) % 1; if (ph < 0.3) { const x = 1050 + ((i * 197) % 520), y = 40 + ((i * 89) % 260); ctx.save(); ctx.globalAlpha = Math.sin(ph / 0.3 * PI); drawSp(A.parts.spark[i % 3], x, y, 0.5); ctx.restore(); } }
    const intro = Math.min(1, T / 1.2);
    ctx.save(); ctx.globalAlpha = intro; const w = A.words.title; ctx.drawImage(w, 60, 26);
    AT.write(ctx, 'もしも、捕らわれたものたちが本気を出したら。', 96, 26 + w.height + 6, 28, { color: '#fff6e6', halo: '#3a1a4a', haloW: 0.3, passes: 1 });
    ctx.restore();
    ctx.drawImage(A.tags.menu.c, 370 - 12, 772 - 12);
    btn('start', save.cleared.length ? 'つづきから' : 'はじめる', 392, 788, 190, 64); btn('select', 'ステージ', 596, 788, 190, 64); btn('notes', '画材メモ', 800, 788, 190, 64); btn('shot', 'この絵を保存', 1004, 788, 210, 64, { size: 26 });
    btn('diff', 'むずかしさ：' + DIFF[save.diff].label, 1240, 788, 300, 64, { size: 26 });
    btn('snd', SFX.muted ? '音：OFF' : '音：ON', W - 186, 22, 160, 52, { size: 22 });
    AT.write(ctx, '絵も文字も、JavaScriptで描いています', W - 24, H - 16, 16, { align: 'right', color: 'rgba(255,246,230,0.8)', halo: '#2a1838', haloW: 0.25, passes: 1 });
  }
  function renderSelect() {
    ctx.drawImage(A.title, 0, 0); ctx.save(); ctx.fillStyle = 'rgba(30,16,46,0.55)'; ctx.fillRect(0, 0, W, H); ctx.restore();
    AT.write(ctx, 'ステージをえらぶ', W / 2, 92, 52, { align: 'center', color: '#fff4e0', halo: '#2a1838', haloW: 0.25 });
    AT.write(ctx, `むずかしさ：${DIFF[save.diff].label}（タイトルで切りかえ）`, W / 2, 132, 20, { align: 'center', color: '#ffe8b0', halo: '#2a1838', haloW: 0.3, passes: 1 });
    STAGES.forEach((st, i) => {
      const col = i % 4, row = Math.floor(i / 4), x = 110 + col * 350, y = 150 + row * 320, w = 320, h = 290, hi = hover === 's' + i;
      ctx.drawImage(A.tags.small.c, x - 12, y - 12, w + 24, h + 24);
      if (hi) { ctx.save(); ctx.globalAlpha = 0.25; ctx.fillStyle = '#ffb36a'; ctx.fillRect(x, y, w, h); ctx.restore(); }
      AT.write(ctx, `STAGE ${i + 1}`, x + 22, y + 40, 20, { color: '#8a5a7a', passes: 1 });
      AT.write(ctx, st.year, x + 22, y + 72, 22, { color: '#6a4a7a', passes: 1 });
      AT.write(ctx, st.title, x + 22, y + 112, 32, { passes: 1 });
      const ic = A.icons[i]; drawSp(ic, x + w / 2, y + 250 - (st.leader.t === 'fenix' ? 30 : 0), st.leader.t === 'fenix' ? 1.1 : 1.3);
      AT.write(ctx, st.place, x + 22, y + 140, 15, { color: '#6a5a6a', passes: 1 });
      if (save.cleared.includes(st.id)) { drawSp(A.hanamaru, x + w - 70, y + 70, 0.9); const rc = (save.rec[st.id] || {})[save.diff]; if (rc) { ctx.drawImage(A.rankStamp[rc.rank], x + w - 92, y + h - 128, 80, 80); AT.write(ctx, `最高 ${rc.n}　最速 ${rc.time.toFixed(1)}秒`, x + 22, y + h - 18, 17, { color: '#b02848', passes: 1 }); } else AT.write(ctx, `最高 ${save.best[st.id] || 0}`, x + w - 24, y + h - 18, 18, { align: 'right', color: '#b02848', passes: 1 }); }
      buttons.push({ x, y, w, h, id: 's' + i });
    });
    btn('back', 'もどる', W / 2 - 110, 806, 220, 60);
  }
  function renderNotes() {
    ctx.drawImage(A.title, 0, 0); ctx.save(); ctx.fillStyle = 'rgba(30,16,46,0.5)'; ctx.fillRect(0, 0, W, H); ctx.restore();
    ctx.drawImage(A.tags.card.c, 210 - 12, 80 - 12);
    AT.write(ctx, '画材メモ', 260, 150, 44);
    TOOLS_NOTE.forEach((t, i) => AT.write(ctx, '・' + t, 280, 210 + i * 44, 26, { passes: 1 }));
    const sw = [['勝ちどきの桃', '#ff6f9f'], ['誕生日の杏', '#ffb36a'], ['夜ふかしの群青', '#1e1a5e'], ['ぽっかりの白金', '#fff1c2'], ['ひみつの青緑', '#3fb6a8'], ['逆光の菫', '#3b2558']];
    sw.forEach(([n, c], i) => { const x = 290 + (i % 3) * 330, y = 470 + Math.floor(i / 3) * 90; AT.hatch(ctx, k => k.ellipse(x + 30, y, 30, 22, 0, 0, TAU), { color: c, bounds: [x, y - 24, x + 60, y + 24], gap: 2, alpha: 0.9 }); AT.write(ctx, n, x + 74, y + 9, 24, { passes: 1 }); });
    AT.write(ctx, '史実パートは公開されている記録にもとづき、「もしも」と「恐竜メモ」のおふざけは創作です。', 280, 680, 20, { color: '#6a4a7a', passes: 1 });
    AT.write(ctx, '人は描いていません。困難の中にいた人々は、壁や灯りとして描いています。', 280, 712, 20, { color: '#6a4a7a', passes: 1 });
    btn('back', 'もどる', W / 2 - 110, 806, 220, 60);
  }
  function renderIntro() {
    const st = STAGES[stageIdx];
    ctx.drawImage(A.st.bg, 0, 0); ctx.save(); ctx.fillStyle = 'rgba(30,16,46,0.35)'; ctx.fillRect(0, 0, W, H); ctx.restore(); paperOverlay();
    const x = 350, y = 150; ctx.drawImage(A.tags.intro.c, x - 12, y - 12);
    AT.write(ctx, `STAGE ${stageIdx + 1}　${st.year}　${st.place}　［${DIFF[save.diff].label}］`, x + 50, y + 60, 24, { color: '#8a5a7a' });
    AT.write(ctx, st.title, x + 50, y + 128, 60);
    st.intro.split('\n').forEach((l, i) => AT.write(ctx, l, x + 50, y + 200 + i * 44, 30, { passes: 1 }));
    AT.wrap(ctx, '▶ ' + st.hint, 800, 21).forEach((l, i) => AT.write(ctx, l, x + 50, y + 352 + i * 30, 21, { color: '#6a4a7a', passes: 1 }));
    AT.write(ctx, input.touch ? 'ドラッグで移動・右下ボタンで蹂躙' : '移動：矢印キー / WASD / マウスを押したまま　蹂躙：SPACE　一時停止：P', x + 50, y + 440, 18, { color: '#8a7a8a', passes: 1 });
    drawSp(A.icons[stageIdx], x + 780, y + 140, 1.6);
    btn('go', 'スタート', W / 2 - 120, 650, 240, 70, { size: 32 });
    btn('back', 'タイトル', 40, 810, 200, 56, { size: 24 });
  }
  function renderCard() {
    const st = STAGES[stageIdx], r = S.result;
    ctx.drawImage(A.st.bg, 0, 0); ctx.save(); ctx.fillStyle = 'rgba(30,16,46,0.45)'; ctx.fillRect(0, 0, W, H); ctx.restore();
    const x = 210, y = 70; ctx.drawImage(A.tags.card.c, x - 12, y - 12);
    AT.write(ctx, `史実カード　STAGE ${stageIdx + 1}`, x + 50, y + 54, 22, { color: '#8a5a7a' });
    AT.write(ctx, `${st.year}　${st.title}`, x + 50, y + 106, 42);
    let yy = y + 160;
    AT.write(ctx, '史実', x + 50, yy, 24, { color: '#b02848' }); yy += 36;
    for (const f of st.card.fact) for (const l of AT.wrap(ctx, '・' + f, 1060, 20)) { AT.write(ctx, l, x + 60, yy, 20, { passes: 1 }); yy += 30; }
    yy += 12; AT.write(ctx, 'もしも', x + 50, yy, 24, { color: '#2f7a8e' }); yy += 36;
    for (const l of AT.wrap(ctx, st.card.what, 1060, 20)) { AT.write(ctx, l, x + 60, yy, 20, { passes: 1 }); yy += 30; }
    yy += 12; for (const l of AT.wrap(ctx, st.card.dino, 1060, 20)) { AT.write(ctx, l, x + 60, yy, 20, { color: '#6a4a7a', passes: 1 }); yy += 30; }
    const goalLine = st.goal ? `灯り ${Math.min(st.goal, r.n)} / ${st.goal}${r.n >= st.goal ? '　――史実と同じく、全員です。' : '　――史実では、33人全員が地上に戻った。'}` : `いっしょに逃げた道連れ ×${r.n}　（解放 ${r.freed}・破壊 ${r.smashed}・蹴散らし ${r.trample}）`;
    AT.write(ctx, goalLine, x + 50, y + 636, 22, { color: '#b02848', passes: 1 });
    drawSp(A.hanamaru, x + 1080, y + 90, 1);
    { const rs = A.rankStamp[r.rank]; ctx.save(); ctx.translate(x + 1060, y + 600); ctx.rotate(-0.14); ctx.drawImage(rs, -rs.width / 2, -rs.height / 2); ctx.restore(); AT.write(ctx, `ランク（${DIFF[r.diff].label}）`, x + 1060, y + 500, 18, { align: 'center', color: '#8a5a7a', passes: 1 }); }
    AT.write(ctx, `タイム ${r.time.toFixed(1)}秒${r.newTime ? '　最速！' : r.prev.time ? `（最速 ${r.prev.time.toFixed(1)}秒）` : ''}${r.newN && r.prev.n ? '　道連れ最高記録！' : ''}`, x + 50, y + 676, 20, { color: '#6a4a7a', passes: 1 });
    btn('next', stageIdx < STAGES.length - 1 ? '次の時代へ' : 'エピローグへ', W / 2 + 160, 800, 260, 64);
    btn('retry', 'もう一回', W / 2 - 140, 800, 200, 64); btn('back', 'タイトル', W / 2 - 400, 800, 200, 64);
  }
  function renderOver() {
    renderPlayFrozen();
    ctx.save(); ctx.fillStyle = 'rgba(20,10,40,0.55)'; ctx.fillRect(0, 0, W, H); ctx.restore();
    const w = A.words.caught; ctx.drawImage(w, W / 2 - w.width / 2, 250);
    AT.write(ctx, '…でも、あきらめなかったものだけが、歴史に残っている。', W / 2, 470, 26, { align: 'center', color: '#fff4e0', halo: '#2a1838', haloW: 0.3 });
    btn('retry', 'もう一回', W / 2 - 230, 560, 220, 64); btn('back', 'タイトル', W / 2 + 10, 560, 220, 64);
  }
  let frozen = null; function renderPlayFrozen() { if (frozen) ctx.drawImage(frozen, 0, 0); }
  function renderPause() { renderPlayFrozen(); ctx.save(); ctx.fillStyle = 'rgba(20,10,40,0.5)'; ctx.fillRect(0, 0, W, H); ctx.restore(); AT.write(ctx, 'ひと休み', W / 2, 360, 64, { align: 'center', color: '#fff4e0', halo: '#2a1838', haloW: 0.25 }); btn('resume', 'つづける', W / 2 - 230, 450, 220, 64); btn('back', 'タイトル', W / 2 + 10, 450, 220, 64); btn('snd', SFX.muted ? '音：OFF' : '音：ON', W / 2 - 110, 548, 220, 60, { size: 24 }); }
  function renderEpilogue() {
    ctx.drawImage(A.title, 0, 0); ctx.save(); ctx.fillStyle = 'rgba(30,16,46,0.35)'; ctx.fillRect(0, 0, W, H); ctx.restore();
    const x = 210, y = 90; ctx.drawImage(A.tags.card.c, x - 12, y - 12, 1204, 640);
    AT.write(ctx, 'エピローグ', x + 50, y + 56, 22, { color: '#8a5a7a' }); AT.write(ctx, EPILOGUE.title, x + 50, y + 116, 50);
    let yy = y + 190; for (const ln of EPILOGUE.lines) { for (const l of AT.wrap(ctx, ln, 1060, 24)) { AT.write(ctx, l, x + 60, yy, 24, { passes: 1 }); yy += 38; } yy += 14; }
    AT.write(ctx, `あなたが道連れにした仲間（各ステージ最高の合計）：${save.total}`, x + 60, y + 580, 24, { color: '#b02848', passes: 1 });
    btn('back', 'タイトルへ', W / 2 - 120, 790, 240, 64);
  }

  // ---------- 物語 ----------
  let story = null;
  const WHO = { 'ピィ': ['pii', '#3fb6a8'], 'ムゥ': ['muu', '#ff6f9f'], 'おおかあさん': ['mama', '#c070a8'], 'エミューのおやぶん': ['emu', '#8a5a3a'], 'ジイ': ['jii', '#3f6aa6'], 'ケン': ['ken', '#d8692c'], 'ミミ': ['mimi', '#8a7a6a'], 'インキー': ['inky', '#e45a40'], 'ブロッチー': ['blotchy', '#9a5a4a'], 'メトシェラ': ['meto', '#4f9a4a'], 'カギの王': ['kagi', '#c02848'], '？？？': ['kagi', '#c02848'] };
  function startStory(key, next) { const sc = STORY[key]; if (!sc) { next(); return; } story = { key, sc, i: 0, t0: T, ts: T, start: T, next }; mode = 'story'; }
  function storyShown() { const ln = story.sc.lines[story.i]; return Math.min(ln[1].length, Math.floor((T - story.t0) * 30)); }
  function storyAdvance() { const ln = story.sc.lines[story.i]; if (storyShown() < ln[1].length) { story.t0 = -1e5; return; } story.i++; story.t0 = T; story.ts = T; if (story.i >= story.sc.lines.length) storyEnd(); }
  function storyEnd() { const n = story.next; story = null; n(); }
  function renderStory() {
    const sc = story.sc, ln = sc.lines[story.i], fx = ln[2], ft = T - story.ts;
    let bg = sc.bg; for (let j = 0; j <= story.i; j++) { const f = sc.lines[j][2]; if (f === 'fall' || f === 'dark' || f === 'lamps') bg = 'dark'; if (f === 'cloud') bg = 'title'; }
    ctx.save(); if (fx === 'crack' || fx === 'meteor' || (fx === 'ghost' && ft < 0.6)) ctx.translate(R(-6, 6), R(-6, 6));
    if (bg === 'title') ctx.drawImage(A.title, 0, 0);
    else if (bg === 'dark') { const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#120a1e'); g.addColorStop(1, '#05030a'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); }
    else { ctx.drawImage(A.st ? A.st.bg : A.title, 0, 0); ctx.fillStyle = 'rgba(30,16,46,0.28)'; ctx.fillRect(0, 0, W, H); }
    if (fx === 'meteor') { const k = Math.min(1, ft / 1.2); ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.5 + k * 0.5; drawSp(A.parts.aura, 1250 - k * 200, 120 + k * 120, 1.5 + k * 2); ctx.globalAlpha = Math.max(0, 0.7 - ft) ; ctx.fillStyle = '#fff4d8'; ctx.fillRect(0, 0, W, H); ctx.restore(); }
    if (fx === 'light') { ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.35 + Math.sin(T * 2) * 0.08; drawSp(A.parts.aura, W / 2, 380, 6); ctx.restore(); }
    if (fx === 'ghost' || fx === 'shrink') { const f = A.ghostDark[Math.floor(T * 5) % 3], k = fx === 'shrink' ? Math.max(0.05, 1 - ft / 2.2) : Math.min(1.15, 0.6 + ft * 0.8); ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = fx === 'shrink' ? k : 0.9; drawSp(f, W / 2 + 120 * k, 580 - (1 - k) * 200, k); ctx.restore(); if (fx === 'shrink') drawSp(A.portraits.pii, W / 2, 600, 1); }
    if (fx === 'locks') { for (let k = 0; k < 26; k++) { const x = (k * 137) % 1500 + 50, y = ((ft * 340 + k * 97) % 1150) - 180; ctx.save(); ctx.translate(x, y); ctx.rotate(Math.sin(T * 2 + k) * 0.4); drawSp(A.portraits.kagi, 0, 0, 0.35 + (k % 3) * 0.1); ctx.restore(); } }
    if (fx === 'crack') { ctx.save(); ctx.globalAlpha = Math.min(1, ft * 3); ctx.drawImage(A.crack, 0, 0); ctx.restore(); }
    if (fx === 'fall') { ctx.save(); ctx.globalAlpha = 0.5; ctx.translate(W / 2, H / 2); ctx.rotate(PI / 2); ctx.drawImage(A.speed[Math.floor(T * 12) % 2], -W / 2, -H / 2); ctx.restore(); ctx.save(); ctx.translate(W / 2 + Math.sin(T * 3) * 30, 360 + Math.sin(T * 5) * 10); ctx.rotate(Math.sin(T * 2) * 0.6 + T); drawSp(A.portraits.pii, 0, 0, 0.8); ctx.restore(); for (let k = 0; k < 8; k++) { const y = H - ((ft * 900 + k * 260) % (H + 200)); drawSp(A.st && A.st.chips ? A.st.chips[k % A.st.chips.length] : A.parts.dust[0], (k * 211) % W, y, 1.6); } }
    if (fx === 'lamps') { const n = Math.min(33, Math.floor(ft * 14) + (story.i > sc.lines.findIndex(l => l[2] === 'lamps') ? 33 : 0)); for (let k = 0; k < n; k++) { const a = k * 2.39996, r = 30 + Math.sqrt(k) * 46, x = W / 2 + Math.cos(a) * r * 1.6, y = 330 + Math.sin(a) * r * 0.75; ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.7 + Math.sin(T * 3 + k) * 0.2; drawSp(A.parts.glowDot, x, y, 1.5); drawSp(A.parts.aura, x, y, 0.22); ctx.restore(); } }
    if (fx === 'birds') { for (let k = 0; k < 46; k++) { const x = ((ft * (120 + (k % 5) * 30) + k * 173) % (W + 300)) - 150, y = 90 + (k * 53) % 420 + Math.sin(T * 2 + k) * 10; drawSp(A.birdV[k % 3], x, y, 0.7 + (k % 4) * 0.25); } drawSp(A.portraits.muu, 1180 + Math.sin(T * 1.5) * 20, 330 + Math.sin(T * 2.2) * 14, 1.1); }
    ctx.restore();
    paperOverlay();
    // 章タイトル
    const it = T - story.start; if (it < 3) { ctx.save(); ctx.globalAlpha = Math.min(1, it * 2, (3 - it) * 1.5); AT.write(ctx, sc.title, W / 2, 200, 64, { align: 'center', color: '#fff4e0', halo: '#2a1838', haloW: 0.25 }); ctx.restore(); }
    else AT.write(ctx, sc.title, 30, 44, 22, { color: '#fff4e0', halo: '#2a1838', haloW: 0.3, passes: 1 });
    // テキストボックス
    if (ln[1]) {
      const bx = 150, by = 650; ctx.drawImage(A.tags.story.c, bx - 12, by - 12);
      const who = WHO[ln[0]], hasP = who && A.portraits[who[0]];
      if (ln[0]) { ctx.drawImage(A.tags.name.c, bx + 20 - 12, by - 40 - 12); AT.write(ctx, ln[0], bx + 140, by - 6, 24, { align: 'center', color: who ? who[1] : '#2a1838', passes: 1 }); }
      if (hasP) { const p = A.portraits[who[0]], sc2 = Math.min(1, 150 / Math.max(p.w, p.h)) * 1.15; drawSp(p, bx + 110, by + 190 - (p.h - p.ay) * sc2, sc2); }
      const tx = bx + (hasP ? 240 : 60), shown = ln[1].slice(0, storyShown());
      shown.split('\n').forEach((l, k) => AT.write(ctx, l, tx, by + 74 + k * 52, 34, { passes: 1, color: '#2a1838' }));
      if (storyShown() >= ln[1].length && Math.floor(T * 2.5) % 2 === 0) AT.write(ctx, '▼', bx + 1260, by + 186, 24, { align: 'center', color: '#b02848', passes: 1 });
    }
    if (!PV) ctx.drawImage(A.tags.skip.c, W - 210 - 12, 18 - 12); if (!PV) AT.write(ctx, 'スキップ ▶▶', W - 125, 52, 22, { align: 'center', passes: 1 }); buttons.push({ x: W - 210, y: 18, w: 170, h: 48, id: 'skip' });
  }

  // ---------- 遷移 ----------
  async function goStage(i, o = {}) { stageIdx = i; mode = 'loading'; await buildStage(i); const run = () => startStory(i, () => { mode = 'intro'; }); if (i === 5 && !o.skipFall) startStory('fall', run); else run(); }
  function act(id) {
    SFX.get(); SFX.click();
    if (id === 'snd') { SFX.toggle(); return; }
    if (id === 'pausebtn') { if (mode === 'play') { frozen = AT.layer(W, H).c; frozen.getContext('2d').drawImage(cv, 0, 0); mode = 'pause'; } return; }
    if (mode === 'title') { if (id === 'diff') { save.diff = DIFF_ORDER[(DIFF_ORDER.indexOf(save.diff) + 1) % 3]; storeSave(); return; } if (id === 'start') { const nx = STAGES.findIndex(s => !save.cleared.includes(s.id)); goStage(nx < 0 ? 0 : nx); } else if (id === 'select') mode = 'select'; else if (id === 'notes') mode = 'notes'; else if (id === 'shot') saveShot(); return; }
    if (mode === 'select') { if (id === 'back') mode = 'title'; else if (id && id[0] === 's') goStage(+id.slice(1)); return; }
    if (mode === 'notes') { if (id === 'back') mode = 'title'; return; }
    if (mode === 'intro') { if (id === 'go') startStage(stageIdx); else if (id === 'back') mode = 'title'; return; }
    if (mode === 'story') { if (id === 'skip') storyEnd(); else storyAdvance(); return; }
    if (mode === 'card') { if (id === 'next') { if (stageIdx === 4) startStory('fall', () => goStage(5, { skipFall: true })); else if (stageIdx < STAGES.length - 1) goStage(stageIdx + 1); else startStory('finale', () => { mode = 'epilogue'; }); } else if (id === 'retry') startStage(stageIdx); else if (id === 'back') mode = 'title'; return; }
    if (mode === 'over') { if (id === 'retry') startStage(stageIdx); else if (id === 'back') mode = 'title'; return; }
    if (mode === 'pause') { if (id === 'resume') mode = 'play'; else if (id === 'back') mode = 'title'; return; }
    if (mode === 'epilogue') { if (id === 'back') mode = 'title'; return; }
    if (mode === 'play' && id === 'ramp') input.pressed.rampBtn = true;
  }
  async function saveShot() {
    const prev = mode; mode = 'loading'; loadMsg = 'この絵を2倍の大きさで描き直しています'; loadP = 0;
    await nextFrame();
    const c = AT.layer(W * 2, H * 2).c; let n = 0; const m0 = AT.track();
    await TITLE.render(c.getContext('2d'), 2, async m => { AT.sweep(m0, new Set([c]), false); loadMsg = '2倍で描き直し中：' + m; loadP = ++n / 14; await nextFrame(); });
    const url = c.toDataURL('image/png'); AT.release(c); AT.sweep(0, A); const box = document.getElementById('shot'); box.querySelector('img').src = url; box.hidden = false;
    mode = prev;
  }

  // ---------- 入力 ----------
  function toCanvas(e) { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * W, (e.clientY - r.top) / r.height * H]; }
  function hitBtn(x, y) { for (let i = buttons.length - 1; i >= 0; i--) { const b = buttons[i]; if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) return b.id; } return null; }
  function bindInput() {
    addEventListener('keydown', e => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
      if (!input.keys[e.code]) input.pressed[e.code] = true; input.keys[e.code] = true; input.touch = false; SFX.get(); BGM.unlock();
      if (e.code === 'KeyM') SFX.toggle();
      if (mode === 'play' && (e.code === 'KeyP' || e.code === 'Escape')) { frozen = AT.layer(W, H).c; frozen.getContext('2d').drawImage(cv, 0, 0); mode = 'pause'; return; }
      if (mode === 'story') { if (e.code === 'Escape') act('skip'); else if (e.code === 'Enter' || e.code === 'Space') act('next'); return; }
      if (e.code === 'Enter' || (e.code === 'Space' && mode !== 'play')) {
        const def = { title: 'start', intro: 'go', card: 'next', over: 'retry', pause: 'resume', epilogue: 'back', notes: 'back', select: 'back' }[mode]; if (def) act(def);
      }
    });
    addEventListener('keyup', e => { input.keys[e.code] = false; });
    cv.addEventListener('pointerdown', e => {
      e.preventDefault(); const [x, y] = toCanvas(e); input.px = x; input.py = y; if (e.pointerType === 'touch') input.touch = true; SFX.get(); BGM.unlock();
      const id = hitBtn(x, y); if (id) { act(id); return; }
      if (mode === 'story') { act('next'); return; }
      if (mode === 'play') { input.pdown = true; try { cv.setPointerCapture(e.pointerId); } catch (er) { } }
    });
    cv.addEventListener('pointermove', e => { const [x, y] = toCanvas(e); input.px = x; input.py = y; hover = hitBtn(x, y); cv.style.cursor = hover ? 'pointer' : 'default'; });
    const up = () => { input.pdown = false; }; cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
    document.getElementById('shot').addEventListener('click', e => { if (e.target.dataset.close != null || e.target.id === 'shot') document.getElementById('shot').hidden = true; });
  }

  // ---------- ループ ----------
  function loop(now) {
    const dt = Math.min(0.05, (now - (last || now)) / 1000); last = now; T += dt;
    buttons = [];
    if (mode !== 'loading' && mode !== 'boot') { const [k, d] = bgmFor(); if (k) BGM.set(k, d); }
    try { BGM.tick(dt); } catch (e) { }
    try {
      if (mode === 'boot' || mode === 'loading') renderLoading();
      else if (mode === 'title') { titleParticles(dt); renderTitle(); }
      else if (mode === 'story') renderStory();
      else if (mode === 'select') renderSelect();
      else if (mode === 'notes') renderNotes();
      else if (mode === 'intro') renderIntro();
      else if (mode === 'play') { update(dt); if (mode === 'play') renderPlay(); else { frozen = AT.layer(W, H).c; renderPlay(); frozen.getContext('2d').drawImage(cv, 0, 0); } }
      else if (mode === 'card') renderCard();
      else if (mode === 'over') renderOver();
      else if (mode === 'pause') renderPause();
      else if (mode === 'epilogue') renderEpilogue();
    } catch (err) { console.error(err); }
    requestAnimationFrame(loop);
  }
  async function boot() {
    cv = document.getElementById('cv'); ctx = cv.getContext('2d'); bindInput(); requestAnimationFrame(loop);
    await buildCommon(); mode = 'title'; T = 0;
  }
  // テスト用（node）
  const _test = { BGM, sfxLoaded: () => SFX.loaded(), get S() { return S; }, A, startStage, update, buildCommon, buildStage, set ctx(v) { ctx = v; }, renderPlay, renderTitle, renderIntro, renderCard, renderSelect, setMode(m) { mode = m; }, get mode() { return mode; }, set stageIdx(v) { stageIdx = v; }, input, finishStage, startStory, renderStory, act, get story() { return story; }, setT(v) { T = v; }, setPV(v) { PV = v; }, bigWord, get A() { return A; } };
  return { boot, _test };
})();
if (typeof module !== 'undefined') module.exports = GAME;
