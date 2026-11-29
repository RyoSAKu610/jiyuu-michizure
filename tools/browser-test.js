// クラウド側Chromiumで実ブラウザ検証（ユーザーのPCは使わない）
// 使い方: npm i -D playwright && npx playwright install chromium && node tools/browser-test.js
// （CHROME_PATH を指定すると、そのChrome/Chromiumで動かす）
const { chromium } = require('playwright');
const path = require('path'), fs = require('fs');
const url = 'file://' + path.resolve('dist/index.html');
const instrument = () => {
  // キャンバスの総ピクセルを数える（iPhoneのキャンバス上限の見積もり用）
  window.__cv = { made: 0, px: 0, peakLive: 0, live: 0 };
  const reg = new FinalizationRegistry(p => { window.__cv.live -= p; });
  const orig = Document.prototype.createElement;
  Document.prototype.createElement = function (tag, ...a) { const el = orig.call(this, tag, ...a); if (String(tag).toLowerCase() === 'canvas') { window.__cv.made++; } return el; };
  for (const prop of ['width', 'height']) {
    const d = Object.getOwnPropertyDescriptor(HTMLCanvasElement.prototype, prop);
    Object.defineProperty(HTMLCanvasElement.prototype, prop, { get: d.get, set(v) { const before = (this.width * this.height) || 0; d.set.call(this, v); const after = this.width * this.height; const diff = after - before; window.__cv.live += diff; window.__cv.px += Math.max(0, diff); window.__cv.peakLive = Math.max(window.__cv.peakLive, window.__cv.live); if (!this.__reg) { this.__reg = 1; reg.register(this, 0); } } });
  }
  window.__errors = [];
  addEventListener('error', e => window.__errors.push(String(e.message)));
};
const retained = () => { const seen = new Set(); let px = 0, n = 0; const walk = o => { if (!o || typeof o !== 'object' || seen.has(o)) return; seen.add(o); if (o instanceof HTMLCanvasElement) { px += o.width * o.height; n++; return; } for (const k in o) { try { walk(o[k]); } catch (e) { } } }; walk(GAME._test.A); return { n, mb: Math.round(px * 4 / 1048576) }; };
(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args: ['--enable-precise-memory-info'] });
  const out = {};
  // ---- デスクトップ ----
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage(); const logs = [];
  page.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') logs.push(m.type() + ': ' + m.text()); });
  page.on('pageerror', e => logs.push('pageerror: ' + e.message));
  await page.addInitScript(instrument);
  page.on('console', m => { if (m.type() === 'log') console.log('page:', m.text()); });
  const t0 = Date.now(); await page.goto(url);
  await page.waitForFunction(() => typeof GAME !== 'undefined' && GAME._test.mode === 'title', null, { timeout: 120000, polling: 100 }).catch(() => {});
  out.titleReadyMs = Date.now() - t0;
  out.afterTitle = await page.evaluate(retained); out.cvTitle = await page.evaluate(() => ({ made: __cv.made, allocMB: Math.round(__cv.px * 4 / 1048576), peakLiveMB: Math.round(__cv.peakLive * 4 / 1048576) }));
  await page.waitForTimeout(1500); await page.screenshot({ path: 'out/bt_title.png' });
  // 開始 → 物語 → スキップ → 説明 → プレイ
  const t1 = Date.now(); await page.keyboard.press('Enter');
  await page.waitForFunction(() => GAME._test.mode === 'story', null, { timeout: 60000, polling: 50 });
  out.stage1ReadyMs = Date.now() - t1;
  await page.screenshot({ path: 'out/bt_story.png' });
  await page.keyboard.press('Escape'); await page.waitForTimeout(200); await page.keyboard.press('Enter');
  await page.waitForFunction(() => GAME._test.mode === 'play', null, { timeout: 10000 });
  // 5秒間プレイしてフレームレートを測る
  const fps = page.evaluate(() => new Promise(r => { let n = 0, s = performance.now(), worst = 0, last = s; const f = now => { n++; worst = Math.max(worst, now - last); last = now; if (now - s < 5000) requestAnimationFrame(f); else r({ fps: Math.round(n / ((now - s) / 1000)), worstFrameMs: Math.round(worst) }); }; requestAnimationFrame(f); }));
  for (let i = 0; i < 10; i++) { await page.keyboard.down(i % 2 ? 'ArrowUp' : 'ArrowDown'); await page.keyboard.down('ArrowRight'); await page.waitForTimeout(450); await page.keyboard.up(i % 2 ? 'ArrowUp' : 'ArrowDown'); await page.keyboard.up('ArrowRight'); }
  out.play = await fps; await page.screenshot({ path: 'out/bt_play.png' });
  out.afterStage = await page.evaluate(retained); out.cvStage = await page.evaluate(() => ({ made: __cv.made, allocMB: Math.round(__cv.px * 4 / 1048576), peakLiveMB: Math.round(__cv.peakLive * 4 / 1048576) }));
  // 各ステージの準備時間
  out.stageBuildMs = await page.evaluate(async () => { const r = []; for (let i = 0; i < 8; i++) { const t = performance.now(); await GAME._test.buildStage(i); r.push(Math.round(performance.now() - t)); } return r; });
  out.cvAll = await page.evaluate(() => ({ made: __cv.made, allocMB: Math.round(__cv.px * 4 / 1048576), peakLiveMB: Math.round(__cv.peakLive * 4 / 1048576) }));
  out.heapMB = await page.evaluate(() => performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : null);
  out.errors = logs.concat(await page.evaluate(() => window.__errors));
  await ctx.close(); console.log('DESKTOP', JSON.stringify(out));
  // ---- スマホ（iPhone相当の画面・タッチ） ----
  const m = await browser.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1' });
  const mp = await m.newPage(); const mlogs = []; mp.on('pageerror', e => mlogs.push(e.message));
  const mt0 = Date.now(); await mp.goto(url);
  for (let k = 0; k < 60; k++) { const st = await mp.evaluate(() => typeof GAME !== 'undefined' ? GAME._test.mode : 'nogame'); if (st === 'title') break; if (k % 5 === 0) console.log('mobile wait', Math.round((Date.now() - mt0) / 1000) + 's', st, await mp.evaluate(() => document.title)); await mp.waitForTimeout(3000); }
  out.mobileTitleMs = Date.now() - mt0;
  const box = await mp.locator('canvas').boundingBox(); out.mobileCanvas = box;
  const tap = async (x, y) => mp.touchscreen.tap(box.x + x / 1600 * box.width, box.y + y / 900 * box.height);
  await tap(487, 820); // 「はじめる」
  await mp.waitForFunction(() => GAME._test.mode === 'story', null, { timeout: 60000 });
  await tap(1450, 42); await mp.waitForTimeout(300); // スキップ
  out.mobileAfterSkip = await mp.evaluate(() => GAME._test.mode);
  await tap(800, 685); await mp.waitForTimeout(300); // スタート
  out.mobileAfterStart = await mp.evaluate(() => GAME._test.mode);
  // ドラッグで移動
  const L0 = await mp.evaluate(() => ({ x: GAME._test.S.L.x, y: GAME._test.S.L.y }));
  await mp.evaluate(({ bx, by, bw, bh }) => { const c = document.querySelector('canvas'); const ev = (t, x, y) => c.dispatchEvent(new PointerEvent(t, { pointerId: 1, pointerType: 'touch', clientX: bx + x / 1600 * bw, clientY: by + y / 900 * bh, bubbles: true })); ev('pointerdown', 900, 640); setTimeout(() => ev('pointermove', 1100, 820), 100); setTimeout(() => ev('pointerup', 1100, 820), 1500); }, { bx: box.x, by: box.y, bw: box.width, bh: box.height });
  await mp.waitForTimeout(1800);
  const L1 = await mp.evaluate(() => ({ x: GAME._test.S.L.x, y: GAME._test.S.L.y, touch: GAME._test.input.touch }));
  out.mobileDrag = { from: L0, to: L1 }; await mp.screenshot({ path: 'out/bt_mobile.png' });
  out.mobileErrors = mlogs;
  await browser.close();
  console.log(JSON.stringify(out, null, 1));
})().catch(e => { console.error(e); process.exit(1); });
