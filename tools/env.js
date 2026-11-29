// node-canvas(Skia) 環境。ヘッドレスChromeは使わない。
// スクリプトはリポジトリの一番上から実行する（src/ を相対パスで読む）
const path = require('path');
const { createCanvas, GlobalFonts } = require('@napi-rs/canvas');
GlobalFonts.registerFromPath(path.join(__dirname, '../fonts/KleeOne-SemiBold.ttf'), 'Klee One');
GlobalFonts.registerFromPath(path.join(__dirname, '../fonts/KleeOne-Regular.ttf'), 'Klee One');
const AT = require('../src/atelier.js');
require('fs').mkdirSync('out', { recursive: true });
AT.setFactory((w, h) => createCanvas(w, h));
global.AT = AT;
const fs = require('fs');
function save(c, p) { fs.writeFileSync(p, c.toBuffer('image/png')); console.log('wrote', p, c.width + 'x' + c.height); }
function load(...files) { for (const f of files) { const src = fs.readFileSync(f, 'utf8'); (0, eval)(src.replace(/^const (\w+) = /m, 'global.$1 = ')); } }
module.exports = { createCanvas, AT, save, load };
