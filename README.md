# 自由への道連れ

**エミューが軍隊に勝った（実話）から始まる、道連れ脱出劇。**

![タイトル画](docs/title.jpg)

捕らわれた恐竜、エミュー、シーラカンス、オランウータン……。自由を奪われたものたちが、仲間を「道連れ」にしながら、歴史の実話をもとにした8つの脱出劇を駆けぬけるブラウザゲームです。

絵も文字も、画像ファイルを1枚も使わず、Canvas 2DのJavaScriptだけで鉛筆とパステルの手描き風に描いています。

▶ **遊ぶ：** https://jiyuu-michizure.vercel.app （PC・スマホのブラウザで、そのまま遊べます）

*A browser game where caged creatures drag each other along to freedom through eight true escape stories — from the 1932 Emu War to an octopus that slipped down a drainpipe to the sea. Every stroke is hand-drawn in JavaScript. Game text is in Japanese.*

## 8つの実話

| | いつ | どこ | ステージ | 主役 |
| --- | --- | --- | --- | --- |
| 1 | 約6600万年前 | ユカタン半島（いまのメキシコ） | 最初の脱出 | 小さな恐竜 |
| 2 | 1932年11月〜12月 | 西オーストラリア州・小麦地帯 | エミュー戦争 | エミュー |
| 3 | 1938年12月 | 南アフリカ・イーストロンドン沖 | 生きていた化石 | シーラカンス |
| 4 | 1985年 夏 | アメリカ・サンディエゴ動物園 | 毛深いフーディーニ | オランウータン |
| 5 | 1989年11月9日 | ドイツ・ベルリン | 壁のキツツキ | キツツキ |
| 6 | 2010年8月〜10月 | チリ・サンホセ鉱山 | 33の灯り | 救出カプセル「フェニックス」 |
| 7 | 2016年（報道） | ニュージーランド・ネーピア 国立水族館 | インキー、海へ | タコ |
| 8 | 2005年 | イスラエル・アラバ砂漠 | 2000年の眠り | ナツメヤシの種 |

各ステージのクリア後に、もとになった出来事の解説カードが出ます。ステージの合間には、一度どん底に落ちてから立ち上がる物語が入ります。

<p>
  <img src="docs/play.jpg" width="49%" alt="プレイ画面">
  <img src="docs/story.jpg" width="49%" alt="物語の場面">
</p>

## 遊び方

| | PC | スマホ |
| --- | --- | --- |
| 移動 | 矢印キー / WASD / マウスを押したまま | 画面をドラッグ |
| 蹂躙（ゲージがたまったら） | SPACE | 右下の丸いボタン |
| 一時停止 | P | — |

- 檻にぶつかると、中の生き物が仲間になって行列に加わります。仲間が多いほど強くなり、最後の門を壊せます。
- 難易度は「やさしい・ふつう・むずかしい」の3段階で、タイトル画面で切り替えます。「むずかしい」では、罠が先頭を狙ってきます。
- ステージごと・難易度ごとに、S〜Cのランクとベストタイムが残ります。
- スマホは横向きがおすすめです。

## 絵の描き方

5つの画材を関数として作り、背景もキャラクターもその組み合わせだけで描いています。

| 画材 | 使いどころ |
| --- | --- |
| 2B鉛筆 | 輪郭線、下描き |
| 色鉛筆 | 面の塗り、セル影 |
| ソフトパステル | 空、光、ぼかし |
| 白コンテ | かすれたハイライト |
| ひかり色鉛筆（架空） | 逆光の縁、きらめき |

- 線は一筆で引かず、ノイズで揺らしながら短い区間ごとに太さと濃さを変えて描きます。
- 塗りは線から少しずらし、塗り絵のような「人が塗った」ぎこちなさを出しています。
- 生き物は歩きの6コマを別々の乱数シードで描き、アニメの「線のゆらぎ」を出しています。
- 絵は起動時にまとめて描いておき、プレイ中は置くだけなので60fpsで動きます。

## 開発

必要なもの：Node.js 18以上、Python 3（`pip install fonttools brotli`）。PVを作るときだけ ffmpeg と `numpy scipy` も使います。

```bash
npm install                 # @napi-rs/canvas（Node上で同じ描画コードを動かすため）
python3 tools/build.py      # src/ を1ファイルにまとめて public/index.html を作る
node tools/smoke.js         # できたHTMLをNodeの中で動かして、画面が進むか確かめる
node tools/sim.js           # ボットに全ステージを自動プレイさせる（DIFF=hard なども可）
node tools/title.js         # タイトル画を docs/title.jpg に書き出す（引数 2 で3200x1800）
node tools/og.js            # SNS用カード public/og.jpg とファビコンを作る
bash tools/pv.sh            # PV3本（日本語・英語字幕・縦型）を out/ に書き出す
```

`public/index.html` はフォント込みの1ファイルで、そのまま開いても遊べます。公開URLを変えるときは `SITE_URL=https://example.com python3 tools/build.py` で作り直してください（SNSカードの画像URLに使います）。

BGMは `public/bgm/` に置いたMP3を自動で鳴らします。ファイル名は [public/bgm/README.md](public/bgm/README.md) を見てください。

```
src/       ゲーム本体（画材・生き物・背景・タイトル画・ステージ・物語・ゲーム進行）
tools/     まとめ・確認・PV書き出しのスクリプト
public/    公開するファイル（Vercelはここを配信）
fonts/     Klee One（SIL Open Font License 1.1）
docs/      このREADMEの画像
```

## クレジット

- フォント：[Klee One](https://github.com/fontworks-fonts/Klee)（Fontworks / The Klee Project Authors、SIL Open Font License 1.1。全文は [fonts/OFL.txt](fonts/OFL.txt)）。ゲームには使う文字だけに絞って埋め込んでいます。
- PVの音楽と効果音は、すべて `tools/music.py` で数式から合成しています。
