# ゲームを1ファイルのHTMLにまとめる（フォントは使う文字だけに絞って埋め込み）
# 使い方: リポジトリの一番上で  python3 tools/build.py
# 出力: public/index.html（公開用・OGPタグ付き） / dist/index.html（タグなし）
import re, base64, subprocess, pathlib, os, shutil, tempfile
src = ['atelier','creatures','world','title','stages','story','game']
code = '\n'.join(pathlib.Path(f'src/{n}.js').read_text() for n in src)
chars = set(ch for ch in code if ord(ch) > 126)
chars |= set(chr(c) for c in range(32,127)) | set('横向きにすると大きく遊べます右クリックスマホは長押しで画像を保存できますとじる　、。「」『』（）！？ー…―〜・▼▶◀×／')
# 音：大きさとつなぎ目の値（tools/audio.py が作る）と、効果音そのもの（小さいので本体に埋めこむ）
meta_p = pathlib.Path('src/audio_meta.json')
audio_meta = meta_p.read_text() if meta_p.exists() else '{}'
sfx = {f.stem: base64.b64encode(f.read_bytes()).decode() for f in sorted(pathlib.Path('assets/sfx').glob('*.mp3'))}
code = 'window.AUDIO_META = ' + ' '.join(audio_meta.split()) + ';\nwindow.SFX_DATA = {' + ','.join(f'{k}:"{v}"' for k, v in sfx.items()) + '};\n' + code
tmp = pathlib.Path(tempfile.mkdtemp())
(tmp / 'chars.txt').write_text(''.join(sorted(chars)))
subprocess.run(['pyftsubset', 'fonts/KleeOne-SemiBold.ttf', f'--text-file={tmp}/chars.txt', '--flavor=woff2', f'--output-file={tmp}/klee.woff2', '--layout-features=*'], check=True)
font = base64.b64encode((tmp / 'klee.woff2').read_bytes()).decode()
html = f'''<!DOCTYPE html>
<html lang="ja"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,user-scalable=no">
<title>自由への道連れ</title>
<style>
@font-face{{font-family:"Klee One";src:url(data:font/woff2;base64,{font}) format("woff2");font-weight:100 900;font-display:block}}
html,body{{margin:0;height:100%;background:#140a20;overflow:hidden;font-family:"Klee One",sans-serif}}
#wrap{{position:fixed;inset:0;display:flex;align-items:center;justify-content:center}}
canvas{{width:min(100vw,177.78vh);height:min(56.25vw,100vh);display:block;touch-action:none;-webkit-user-select:none;user-select:none}}
#shot{{position:fixed;inset:0;background:rgba(20,10,32,.88);display:flex;align-items:center;justify-content:center;z-index:5}}
#shot[hidden]{{display:none}}
#shot .box{{text-align:center;color:#fff4e0}}
#shot img{{max-width:92vw;max-height:76vh;box-shadow:0 10px 40px rgba(0,0,0,.6)}}
#shot p{{font-size:18px;margin:14px 0}}
#shot a,#shot button{{font:inherit;font-size:18px;color:#2a1838;background:#fbf3e2;border:0;padding:10px 22px;margin:0 8px;border-radius:3px;text-decoration:none;cursor:pointer}}
#rot{{display:none;position:fixed;left:50%;top:10px;transform:translateX(-50%);z-index:4;background:rgba(251,243,226,.92);color:#2a1838;font-size:15px;padding:7px 16px;border-radius:3px;pointer-events:none;white-space:nowrap}}
@media (orientation:portrait) and (pointer:coarse){{#rot{{display:block}}}}
</style>@@META@@</head>
<body>
<div id="rot">横向きにすると大きく遊べます</div>
<div id="wrap"><canvas id="cv" width="1600" height="900"></canvas></div>
<div id="shot" hidden><div class="box"><img alt="自由への道連れ（JavaScriptで描いた絵）"><p>右クリック（スマホは長押し）で画像を保存できます</p><button data-close>とじる</button></div></div>
<script>
{code}
GAME.boot();
</script>
</body></html>'''
pathlib.Path('dist').mkdir(exist_ok=True)
pathlib.Path('dist/index.html').write_text(html.replace('@@META@@',''))
SITE = os.environ.get('SITE_URL','https://ryosaku610.github.io/jiyuu-michizure').rstrip('/')
DESC = '囚われた恐竜、エミュー、シーラカンス、オランウータン……自由を奪われたものたちが、歴史の実話を道連れに檻をぶち破る。手描き風の絵はすべてJavaScriptで描いています。'
meta = f'''
<meta name="description" content="{DESC}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="自由への道連れ">
<meta property="og:title" content="自由への道連れ — エミューが軍隊に勝った（実話）から始まる、道連れ脱出劇">
<meta property="og:description" content="{DESC}">
<meta property="og:url" content="{SITE}/">
<meta property="og:image" content="{SITE}/og.jpg">
<meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">
<meta property="og:locale" content="ja_JP">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="自由への道連れ">
<meta name="twitter:description" content="{DESC}">
<meta name="twitter:image" content="{SITE}/og.jpg">
<link rel="icon" type="image/png" href="favicon.png">
<link rel="apple-touch-icon" href="favicon.png">
<meta name="theme-color" content="#140a20">'''
pathlib.Path('public').mkdir(exist_ok=True)
pathlib.Path('public/index.html').write_text(html.replace('@@META@@',meta))
print('chars', len(chars), 'font KB', len(font)//1024, 'html KB', len(html)//1024)
