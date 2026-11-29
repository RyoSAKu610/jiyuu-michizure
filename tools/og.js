const { createCanvas, AT, save, load } = require('./env');
global.localStorage = { getItem() { return null }, setItem() { } }; global.document = { fonts: null, getElementById() { return null } }; global.window = global;
load('src/creatures.js', 'src/world.js', 'src/title.js', 'src/stages.js', 'src/story.js', 'src/game.js');
const G = GAME._test;
(async () => {
  await G.buildCommon(); const A = G.A;
  // Xカード 1200×630
  const c = createCanvas(1200, 630), x = c.getContext('2d');
  x.drawImage(A.title, 0, 30, 1600, 840, 0, 0, 1200, 630);
  const g = x.createLinearGradient(0, 0, 0, 260); g.addColorStop(0, 'rgba(30,14,48,0.55)'); g.addColorStop(1, 'rgba(30,14,48,0)'); x.fillStyle = g; x.fillRect(0, 0, 1200, 260);
  const w = A.words.title, s = 0.72; x.drawImage(w, 600 - w.width * s / 2, 18, w.width * s, w.height * s);
  AT.write(x, 'エミューが軍隊に勝った（実話）から始まる、道連れ脱出劇', 600, 18 + w.height * s + 22, 30, { align: 'center', color: '#fff6e6', halo: '#2a1440', haloW: 0.3, passes: 1 });
  AT.write(x, '絵も文字も、ぜんぶJavaScriptで手描き', 1180, 612, 22, { align: 'right', color: '#fff6e6', halo: '#2a1440', haloW: 0.3, passes: 1 });
  require('fs').mkdirSync('public', { recursive: true }); require('fs').writeFileSync('public/og.jpg', c.toBuffer('image/jpeg', 88)); console.log('wrote public/og.jpg');
  // ファビコン
  AT.seed(5); const sp = SP.sprite('dino', 0.25, 0.62); const f = createCanvas(128, 128), fx = f.getContext('2d');
  fx.fillStyle = '#fbf3e2'; fx.beginPath(); fx.arc(64, 64, 62, 0, Math.PI * 2); fx.fill(); const k = 112 / Math.max(sp.w, sp.h); fx.drawImage(sp.c, 64 - sp.w * k / 2, 64 - sp.h * k / 2 + 4, sp.w * k, sp.h * k); save(f, 'public/favicon.png');
})();
