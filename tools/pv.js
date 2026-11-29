// PV「自由への道連れ」— 場面ごとに描いて ffmpeg へ（ヘッドレスChromeは使わない）
// 使い方: node pv.js preview 9.5 25 31 …   /  node pv.js render
const fs = require('fs'), { spawn } = require('child_process');
const { createCanvas, AT, save, load } = require('./env');
const { loadImage } = require('@napi-rs/canvas');
const LANG = process.env.PV_LANG || 'ja', FMT = process.env.PV_FMT || 'h', VERT = FMT === 'v';
global.localStorage = { _d: {}, getItem(k) { return this._d[k] || null }, setItem(k, v) { this._d[k] = v } };
global.document = { fonts: null, getElementById() { return null } }; global.window = global;
load('src/creatures.js', 'src/world.js', 'src/title.js', 'src/stages.js', 'src/story.js', 'src/game.js');
const G = GAME._test, W = 1600, H = 900, FPS = 30;
const cv = createCanvas(W, H), ctx = cv.getContext('2d'); G.ctx = ctx; G.setPV(true);
const OUT = 'out/' + (VERT ? (LANG === 'en' ? 'pv_v_en' : 'pv_v') : (LANG === 'en' ? 'pv_en' : 'pv')); fs.mkdirSync(OUT, { recursive: true });
const VW = 1080, VH = 1920, vcv = createCanvas(VW, VH), vctx = vcv.getContext('2d');
const EN = {
  'いまから、6600万年まえ。': '66 million years ago.',
  '小さくて、羽毛のある連中だけが――': 'Only the small, feathered ones—',
  '1932年　西オーストラリア': '1932 · Western Australia', 'エミュー、軍隊に勝つ。': 'Emus defeat an army.',
  '1938年　南アフリカ沖': '1938 · Off South Africa', '絶滅したはずの魚、網にかかる。': 'A “long-extinct” fish turns up in a net.',
  '1985年　サンディエゴ動物園': '1985 · San Diego Zoo', 'オランウータン、脱走3回。': 'An orangutan escapes. Three times.',
  '1989年11月9日　ベルリン': 'Nov 9, 1989 · Berlin', '壁が、開いた。': 'The Wall opened.',
  '2016年　ニュージーランド': '2016 · New Zealand', 'タコ、排水管から海へ。': 'An octopus takes the drainpipe to the sea.',
  '道連れが増えるほど、強くなる。': 'The more you drag along, the stronger you get.',
  'ゲージがたまったら――': 'Fill the gauge, and—',
  '「道連れは、多いほうがいい。」': '“The more company, the better.”',
  'もしも、捕らわれたものたちが本気を出したら。': 'What if everything ever caged fought back?',
  'もしも恐竜が、困難を乗り越えていたら？': 'What if the dinosaurs had made it through?',
  '8つの実話 × ひとつの物語': '8 true stories × 1 tale',
  '絵も文字も、ぜんぶJavaScriptで手描き。': 'Every stroke and letter, hand-drawn in JavaScript.',
  'ブラウザで、いますぐ遊べる。': 'Play it now in your browser.',
};
const SUB = { // 物語の英語字幕 [話者, 本文]
  '0:6': ['', 'It wasn’t the sun.'],
  'fall:2': ['???', 'Grrr. More. Let’s break more.'],
  'fall:6': ['King of Locks', 'So no one ever goes missing again— I’ll lock everything away.'],
  'fall:10': ['', 'The ground split open.'],
  'fall:11': ['', 'Pii fell.'],
  '5:2': ['', 'In the dark, there were lights. One, two… thirty-three in all.'],
  'finale:9': ['', 'Looking up, there were birds. Woodpeckers, pigeons, flamingos, emus.'],
  'finale:11': ['Muu', 'In every era, I was flying right beside you. You never noticed, did you?'],
};
const tr = s => LANG === 'en' ? (EN[s] ?? s) : s;
let OV = []; // 縦型: 文字は後でまとめて配置
let Tg = 0; // ゲーム内の時刻（線のゆらぎ・文字送り用）

// ---------------- 文字 ----------------
function fitPx(c, text, px, maxW) { c.save(); c.font = AT.font(px); const w = c.measureText(text).width; c.restore(); return w > maxW ? px * maxW / w : px; }
function cap(text, x, y, size, t, o = {}) {
  if (t < 0) return; text = tr(text);
  if (VERT) { OV.push({ k: 'cap', text, size, t, o, y }); return; }
  drawCap(ctx, text, x, y, fitPx(ctx, text, size, o.maxW || 1460), t, o);
}
function drawCap(c, text, x, y, size, t, o = {}) { if (t < 0) return; const fin = Math.min(1, t / (o.fade ?? 0.3)), fout = o.out != null ? Math.max(0, Math.min(1, (o.out - t) / 0.3)) : 1;
  c.save(); c.globalAlpha = fin * fout; AT.write(c, text, x, y + (1 - fin) * 16, size, { align: o.align || 'center', color: o.color || '#fff6e6', halo: o.halo || '#24123a', haloW: o.haloW ?? 0.28, passes: 1 }); c.restore();
}
let WORDS = {};
function word(key, t, x, y, o = {}) { if (t < 0) return; if (VERT && !o.direct) { OV.push({ k: 'word', key, t, o }); return; } const w = WORDS[key], pop = o.pop === false ? 1 : 1 + Math.max(0, 0.25 - t) * 2.4, a = Math.min(1, t / 0.12) * (o.out != null ? Math.max(0, Math.min(1, (o.out - t) / 0.3)) : 1), s = (o.s || 1) * pop; ctx.save(); ctx.globalAlpha = a; ctx.translate(x, y); ctx.rotate(o.rot ?? -0.04); ctx.drawImage(w, -w.width * s / 2, -w.height * s / 2, w.width * s, w.height * s); ctx.restore(); }
let STAMP = null;
function stamp(t, x, y) { if (t < 0) return; if (VERT) { OV.push({ k: 'stamp', t }); return; } const s = 1 + Math.max(0, 0.18 - t) * 4, a = Math.min(1, t / 0.06); ctx.save(); ctx.globalAlpha = a * 0.92; ctx.translate(x, y); ctx.rotate(-0.16); ctx.drawImage(STAMP, -STAMP.width * s / 2, -STAMP.height * s / 2, STAMP.width * s, STAMP.height * s); ctx.restore(); }
function makeStamp() { const L = AT.layer(190, 190), x = L.x; AT.pencil(x, AT.ellipse(95, 95, 78, 78, 0, 40), { closed: true, w: 6, color: '#e0303e', passes: 2 }); AT.pencil(x, AT.ellipse(95, 95, 64, 64, 0, 40), { closed: true, w: 2.4, color: '#e0303e', passes: 1 }); x.font = AT.font(58); x.fillStyle = '#e0303e'; x.textAlign = 'center'; x.textBaseline = 'middle'; if (LANG === 'en') { x.font = AT.font(46); x.fillText('TRUE', 95, 76); x.font = AT.font(38); x.fillText('STORY', 95, 120); } else x.fillText('実話', 95, 98); AT.grainOut(x, 190, 190, 0.45); return L.c; }
function fadeRect(col, a) { if (a <= 0) return; ctx.save(); ctx.globalAlpha = Math.min(1, a); ctx.fillStyle = col; ctx.fillRect(0, 0, W, H); ctx.restore(); }
function letterbox(a = 1) { if (VERT) return; ctx.save(); ctx.globalAlpha = a; ctx.fillStyle = '#0a0612'; ctx.fillRect(0, 0, W, 56); ctx.fillRect(0, H - 56, W, 56); ctx.restore(); }

// ---------------- 自動で遊ぶ ----------------
function bot(o = {}) {
  const s = G.S, L = s.L, st = s.st, vert = s.vert, inp = G.input; inp.keys = {}; inp.pdown = false;
  let tx = vert ? 800 : (o.homeX || 560), ty = vert ? 640 : (st.band[0] + st.band[1]) / 2;
  const ahead = s.ents.filter(e => (e.kind === 'cage' || e.kind === 'stray' || e.kind === 'item') && (vert ? (e.y < L.y + 40 && e.y > -50) : (e.x > L.x - 40 && e.x < 1450)));
  ahead.sort((a, b) => Math.hypot(a.x - L.x, a.y - L.y) - Math.hypot(b.x - L.x, b.y - L.y));
  if (ahead[0]) { tx = vert ? ahead[0].x : Math.min(1150, ahead[0].x); ty = vert ? Math.max(st.bandY[0], ahead[0].y + 40) : ahead[0].y; }
  for (const e of s.ents) if ((e.kind === 'obst' || e.kind === 'padlock' || e.kind === 'truck') && s.ramp <= 0) { const need = e.power || 3; if (1 + s.members.length < need && !vert && e.x > L.x && e.x - L.x < 380 && Math.abs(e.y - L.y) < 90) ty = e.y > (st.band[0] + st.band[1]) / 2 ? st.band[0] : st.band[1]; }
  if (Math.abs(tx - L.x) > 12) inp.keys[tx > L.x ? 'ArrowRight' : 'ArrowLeft'] = true; if (Math.abs(ty - L.y) > 12) inp.keys[ty > L.y ? 'ArrowDown' : 'ArrowUp'] = true;
}
async function prepPlay(i, warm, o = {}) {
  await G.buildStage(i); G.stageIdx = i; AT.seed(4242 + i); G.startStage(i); const s = G.S;
  for (let t = 0; t < warm; t += 1 / FPS) { bot(o); if (o.noRampWarm) s.gauge = Math.min(s.gauge, 90); G.update(1 / FPS); Tg += 1 / FPS; }
  if (o.minMembers) { const c = s.st.comp; while (s.members.length < o.minMembers) { const v = s.members.length % c.length, last = s.members[s.members.length - 1] || s.L; s.members.push({ v, x: last.x - 50, y: last.y, ph: Math.random(), k: c[v].k, inv: 0, fly: c[v].fly || 0, swimY: c[v].swimY || 0 }); } }
}
function stepPlay(o = {}) { bot(o); if (o.press) G.input.pressed.Space = true; G.update(1 / FPS); Tg += 1 / FPS; G.setT(Tg); G.renderPlay(); }
function storyAt(key, line, t, o = {}) {
  if (!G.story || G.story.key !== key) G.startStory(key, () => { });
  const st = G.story; st.i = line; st.start = -100; st.t0 = Tg - t + (o.textDelay || 0); st.ts = Tg - t - (o.fxLead || 0); G.setT(Tg); G.renderStory();
  const sub = LANG === 'en' && SUB[key + ':' + line];
  if (sub) { const [who, txt] = sub, a = Math.max(0, Math.min(1, (t - (o.textDelay || 0) - 0.35) / 0.3)); if (a > 0) { const x0 = who ? 392 : 212, full = (who ? who + ': ' : '') + txt, px = fitPx(ctx, full, 27, 1420 - x0); ctx.save(); ctx.globalAlpha = a; AT.write(ctx, full, x0, 826, px, { color: '#7a4a86', passes: 1, alpha: 1 }); ctx.restore(); } }
}

// ---------------- 絵コンテ（秒は120BPMの小節に合わせる） ----------------
const SC = [];
const scene = (name, dur, prep, draw) => SC.push({ name, dur, prep, draw });
let titleZoom = (img, s, cx, cy) => { ctx.save(); ctx.translate(W / 2, H / 2); ctx.scale(s, s); ctx.translate(-cx, -cy); ctx.drawImage(img, 0, 0); ctx.restore(); };

// 0–3 6600万年前
scene('01_intro', 3, async () => { await G.buildStage(0); }, (t) => {
  titleZoom(G.A.st.bg, 1.12 - t * 0.03, 880, 420); letterbox();
  cap('いまから、6600万年まえ。', W / 2, 470, 58, t - 0.5); fadeRect('#000', 1 - t / 1.2);
});
// 3–6 隕石
scene('02_meteor', 3, null, (t) => { storyAt(0, 6, t, { textDelay: 0.3 }); letterbox(); });
// 6–8 衝撃 → 一言
scene('03_impact', 2, null, (t) => {
  ctx.fillStyle = '#140a20'; ctx.fillRect(0, 0, W, H); fadeRect('#fff4e0', 1 - t / 0.7);
  cap('小さくて、羽毛のある連中だけが――', W / 2, 470, 54, t - 0.45);
});
// 8–10 走った
scene('04_run', 2, async () => { await prepPlay(0, 7); }, (t) => { stepPlay(); word('ran', t - 0.05, W / 2, 330); });
// 10–20 実話モンタージュ
const MONT = [[1, '1932年　西オーストラリア', 'エミュー、軍隊に勝つ。', 12], [2, '1938年　南アフリカ沖', '絶滅したはずの魚、網にかかる。', 11], [3, '1985年　サンディエゴ動物園', 'オランウータン、脱走3回。', 12], [4, '1989年11月9日　ベルリン', '壁が、開いた。', 12], [6, '2016年　ニュージーランド', 'タコ、排水管から海へ。', 11]];
MONT.forEach(([i, yr, main, warm], k) => scene(`05_m${k}`, 2, async () => { await prepPlay(i, warm); }, (t) => {
  stepPlay(); cap(yr, W / 2, 228, 30, t - 0.05, { color: '#ffe8b0' }); cap(main, W / 2, 300, 60, t - 0.12, { maxW: 1080 }); const mt = tr(main), mpx = fitPx(ctx, mt, 60, 1080); ctx.save(); ctx.font = AT.font(mpx); const tw = ctx.measureText(mt).width; ctx.restore(); stamp(t - 0.5, Math.min(W - 110, W / 2 + tw / 2 + 95), 262);
}));
// 20–22 道連れが増えるほど
scene('06_parade', 2, async () => { await prepPlay(1, 20, { minMembers: 16 }); }, (t) => { stepPlay(); cap('道連れが増えるほど、強くなる。', W / 2, 300, 60, t - 0.05); });
// 22–24 ゲージ → 24–28 蹂躙
scene('07_gauge', 2, async () => { await prepPlay(0, 16, { minMembers: 12, noRampWarm: true }); }, (t) => { G.S.gauge = Math.min(99, 84 + t * 8); stepPlay(); cap('ゲージがたまったら――', W / 2, 300, 60, t - 0.05); });
scene('08_ramp', 4, null, (t, f) => { if (f === 0) G.S.gauge = 100; stepPlay({ press: f === 0 }); if (LANG === 'en') cap('RAMPAGE!', W / 2, 812, 40, t - 0.35, { out: 3.6 }); else if (VERT) OV.push({ k: 'gword', w: G.A.words.ramp, t: t - 0.15 }); });
// 28–38 転落
scene('09_fall_ghost', 2.5, async () => { await G.buildStage(4); }, (t) => { storyAt('fall', 2, t, { textDelay: 0.25 }); fadeRect('#000', 1 - t / 0.4); letterbox(); });
scene('10_fall_locks', 2.5, null, (t) => { storyAt('fall', 6, t, { textDelay: 0.1 }); letterbox(); });
scene('11_fall_crack', 1.5, null, (t) => { storyAt('fall', 10, t); letterbox(); });
scene('12_fall_down', 2, null, (t) => { storyAt('fall', 11, t, { textDelay: 0.2 }); letterbox(); });
scene('13_lamps', 1.5, null, (t) => { storyAt(5, 2, t, { fxLead: 1.0 }); letterbox(); });
// 38–44 再会
scene('14_birds', 3, async () => { await G.buildStage(7); }, (t) => { storyAt('finale', 9, t, { textDelay: 0.2 }); fadeRect('#000', 1 - t / 0.35); letterbox(); });
scene('15_muu', 3, null, (t) => { storyAt('finale', 11, t, { textDelay: 0.1 }); letterbox(); });
// 44–49 タイトル画
scene('16_title', 5, null, (t) => {
  const k = Math.min(1, t / 3.2), e = k * k * (3 - 2 * k), s = 2.1 - e * 1.1, cx = 1240 - e * 440, cy = 300 + e * 150;
  titleZoom(G.A.title, s, cx, cy); fadeRect('#fff4e0', 1 - t / 0.5);
  cap('「道連れは、多いほうがいい。」', W / 2, 820, 48, t - 0.6, { out: 3.0 });
  if (t > 3.2) { word('title', t - 3.2, W / 2, 250, { s: 1.05, rot: -0.03 }); if (LANG === 'en') cap('DRAGGED ALONG TO FREEDOM', W / 2, 378, 34, t - 3.5, { color: '#ffe8b0' }); cap('もしも、捕らわれたものたちが本気を出したら。', W / 2, LANG === 'en' ? 432 : 360, 32, t - 3.6); }
});
// 49–53 エンドカード
scene('17_end', 4, null, (t) => {
  ctx.drawImage(G.A.title, 0, 0); fadeRect('#140a20', 0.55); word('title', 9, W / 2, 230, { s: 1.05, pop: false, rot: -0.03 });
  if (LANG === 'en') cap('DRAGGED ALONG TO FREEDOM', W / 2, 330, 34, 9, { color: '#ffe8b0' });
  cap('もしも恐竜が、困難を乗り越えていたら？', W / 2, 400, 42, 9);
  cap('8つの実話 × ひとつの物語', W / 2, 500, 46, t - 0.2, { color: '#ffe8b0' });
  cap('絵も文字も、ぜんぶJavaScriptで手描き。', W / 2, 590, 32, t - 0.6);
  cap('ブラウザで、いますぐ遊べる。', W / 2, 660, 32, t - 1.0);
  if (LANG === 'en') cap('(game text in Japanese)', W / 2, 712, 24, t - 1.2, { color: '#d8c8e8' });
  fadeRect('#000', (t - 3.3) / 0.7);
});

// ---------------- 縦型（9:16） ----------------
const FY = 640, FH = VW * 9 / 16;
let V_BG = null, V_ED = null, TITLE2X = null;
async function prepVert() {
  TITLE2X = await loadImage(fs.readFileSync('out/title_2x.png')); // 先に node tools/title.js 2
  V_BG = createCanvas(VW, VH); const b = V_BG.getContext('2d');
  b.drawImage(TITLE2X, 2180 - 506, 0, 1012, 1800, 0, 0, VW, VH); b.fillStyle = 'rgba(20,10,32,0.62)'; b.fillRect(0, 0, VW, VH);
  const L = AT.layer(VW, VH), x = L.x; AT.seed(77);
  for (const yy of [FY - 3, FY + FH + 3]) { const pts = []; for (let k = 0; k <= 24; k++) pts.push([k * VW / 24, yy + AT.R(-1.5, 1.5)]); AT.pencil(x, pts, { w: 3.2, color: '#fbf3e2', passes: 2 }); }
  AT.grainOut(x, VW, VH, 0.35); V_ED = L.c;
}
function vLogo(y, maxW, a = 1, s0 = 1) { const w = G.A.words.title, s = Math.min(1, maxW / w.width) * s0; vctx.save(); vctx.globalAlpha = a; vctx.translate(VW / 2, y); vctx.rotate(-0.03); vctx.drawImage(w, -w.width * s / 2, -w.height * s / 2, w.width * s, w.height * s); vctx.restore(); }
function vcap(text, y, px, t, o = {}) { text = tr(text); drawCap(vctx, text, VW / 2, y, fitPx(vctx, text, px, o.maxW || 980), t, o); }
function vCompose() {
  vctx.drawImage(V_BG, 0, 0); vctx.drawImage(cv, 0, FY, VW, FH); vctx.drawImage(V_ED, 0, 0);
  vLogo(1350, 900); vcap('8つの実話 × ひとつの物語', 1468, 38, 9, { color: '#ffe8b0' });
  const caps = OV.filter(e => e.k === 'cap').map(e => ({ ...e, px: fitPx(vctx, e.text, e.size * 1.3, 980) }));
  const tot = caps.reduce((a, e) => a + e.px * 1.45, 0); let y = 410 - tot / 2, mainY = 0, mainW = 0;
  for (const e of caps) { y += e.px * 1.45; drawCap(vctx, e.text, VW / 2, y - e.px * 0.3, e.px, e.t, e.o); if (e.size >= 50) { mainY = y - e.px * 0.3; vctx.save(); vctx.font = AT.font(e.px); mainW = vctx.measureText(e.text).width; vctx.restore(); } }
  for (const e of OV) if (e.k === 'gword' && e.t >= 0) { const w = e.w, s = (1 + Math.max(0, 0.25 - e.t) * 2.4) * Math.min(1, 900 / w.width), a = Math.min(1, e.t / 0.12); vctx.save(); vctx.globalAlpha = a; vctx.translate(VW / 2, 420); vctx.rotate(-0.05); vctx.drawImage(w, -w.width * s / 2, -w.height * s / 2, w.width * s, w.height * s); vctx.restore(); }
  for (const e of OV) if (e.k === 'stamp' && e.t >= 0) { const s = (1 + Math.max(0, 0.18 - e.t) * 4) * 0.8, a = Math.min(1, e.t / 0.06); vctx.save(); vctx.globalAlpha = a * 0.92; vctx.translate(Math.min(VW - 105, VW / 2 + mainW / 2 - 40), mainY + 70); vctx.rotate(-0.16); vctx.drawImage(STAMP, -STAMP.width * s / 2, -STAMP.height * s / 2, STAMP.width * s, STAMP.height * s); vctx.restore(); }
}
function vPaint(t, dark) { // タイトル画を縦に切り抜いて、寄りから引きへ
  const k = Math.min(1, t / 3.2), e = k * k * (3 - 2 * k), z = 1.6 - e * 0.6, cw = 1012.5 / z, ch = 1800 / z;
  const cx = 2300 - e * 120, cy = Math.max(ch / 2, 560 + e * 340);
  vctx.drawImage(TITLE2X, cx - cw / 2, cy - ch / 2, cw, ch, 0, 0, VW, VH);
}
const VDRAW = {
  '16_title': (t) => {
    vPaint(t); vctx.save(); vctx.globalAlpha = Math.max(0, Math.min(1, 1 - t / 0.5)); vctx.fillStyle = '#fff4e0'; vctx.fillRect(0, 0, VW, VH); vctx.restore();
    vcap('「道連れは、多いほうがいい。」', 1420, 62, t - 0.6, { out: 3.0 });
    if (t > 3.2) { const tt = t - 3.2, pop = 1 + Math.max(0, 0.25 - tt) * 2.4; vLogo(330, 960, Math.min(1, tt / 0.12), pop); if (LANG === 'en') vcap('DRAGGED ALONG TO FREEDOM', 450, 40, tt - 0.3, { color: '#ffe8b0' }); vcap('もしも、捕らわれたものたちが本気を出したら。', LANG === 'en' ? 515 : 450, 40, tt - 0.4); }
  },
  '17_end': (t) => {
    vPaint(9); vctx.save(); vctx.fillStyle = 'rgba(20,10,32,0.6)'; vctx.fillRect(0, 0, VW, VH); vctx.restore();
    vLogo(470, 960);
    let y = LANG === 'en' ? 600 : 610; if (LANG === 'en') { vcap('DRAGGED ALONG TO FREEDOM', y, 40, 9, { color: '#ffe8b0' }); y += 80; }
    vcap('もしも恐竜が、困難を乗り越えていたら？', y, 50, 9);
    vcap('8つの実話 × ひとつの物語', y + 130, 66, t - 0.2, { color: '#ffe8b0' });
    vcap('絵も文字も、ぜんぶJavaScriptで手描き。', y + 240, 42, t - 0.6);
    vcap('ブラウザで、いますぐ遊べる。', y + 310, 42, t - 1.0);
    if (LANG === 'en') vcap('(game text in Japanese)', y + 372, 30, t - 1.2, { color: '#d8c8e8' });
    vctx.save(); vctx.globalAlpha = Math.max(0, Math.min(1, (t - 3.3) / 0.7)); vctx.fillStyle = '#000'; vctx.fillRect(0, 0, VW, VH); vctx.restore();
  },
};
const VLIST = ['05_m0', '05_m1', '05_m2', '05_m3', '05_m4', '06_parade', '07_gauge', '08_ramp', '16_title', '17_end'];

// ---------------- 実行 ----------------
async function prepAll() { if (VERT) await prepVert(); await G.buildCommon(); STAMP = makeStamp(); WORDS.ran = G.bigWord(LANG === 'en' ? 'RAN.' : '走った。', 170, '#fff3dc', '#3fb6a8'); WORDS.title = G.A.words.title; }
function encoder(file) {
  const p = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', VERT ? `${VW}x${VH}` : `${W}x${H}`, '-r', String(FPS), '-i', '-', '-vf', VERT ? 'format=yuv420p' : 'scale=1920:1080:flags=lanczos,format=yuv420p', '-c:v', 'libx264', '-crf', '18', '-preset', 'veryfast', '-pix_fmt', 'yuv420p', '-r', String(FPS), file]);
  p.stderr.on('data', d => process.stderr.write(d)); return p;
}
function frame(s, f) { const t = f / FPS; OV = []; if (VERT && VDRAW[s.name]) { if (s.name === '16_title') { Tg += 1 / FPS; } VDRAW[s.name](t, f); return; } s.draw(t, f); if (VERT) vCompose(); }
const write = (p, buf) => new Promise(r => { if (!p.stdin.write(buf)) p.stdin.once('drain', r); else r(); });
(async () => {
  const mode = process.argv[2] || 'preview';
  await prepAll();
  let t0 = 0; const marks = mode === 'preview' ? process.argv.slice(3).map(Number) : [];
  const list = []; let acc = 0; for (const s of (VERT ? SC.filter(s => VLIST.includes(s.name)) : SC)) { s.start = acc; acc += s.dur; list.push(s); } console.log('total', acc.toFixed(2), 's');
  for (const s of list) {
    if (s.prep) await s.prep();
    const n = Math.round(s.dur * FPS);
    if (mode === 'preview') {
      const want = marks.filter(m => m >= s.start - 1e-6 && m < s.start + s.dur);
      for (let f = 0; f < n; f++) { frame(s, f); const tt = s.start + f / FPS; for (const m of want) if (Math.abs(tt - m) < 0.5 / FPS) save(VERT ? vcv : cv, `${OUT}_${m.toFixed(1)}.png`); }
      continue;
    }
    const tmp = `${OUT}/${s.name}.tmp.mp4`, fin = `${OUT}/${s.name}.mp4`, enc = encoder(tmp);
    const done = new Promise(r => enc.on('close', r));
    for (let f = 0; f < n; f++) { frame(s, f); await write(enc, Buffer.from(VERT ? vctx.getImageData(0, 0, VW, VH).data.buffer : ctx.getImageData(0, 0, W, H).data.buffer)); }
    enc.stdin.end(); const code = await done; if (code === 0) fs.renameSync(tmp, fin); else { console.error('encode failed', s.name); process.exit(1); }
    console.log('scene', s.name, n, 'frames');
  }
  if (mode === 'render') fs.writeFileSync(`${OUT}/list.txt`, list.map(s => `file '${s.name}.mp4'`).join('\n') + '\n');
})().catch(e => { console.error(e); process.exit(1); });
