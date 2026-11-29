<div align="center">

<img src="docs/title.jpg" alt="自由への道連れ タイトル画" width="100%">

# 自由への道連れ

**エミューが軍隊に勝った（実話）から始まる、道連れ脱出劇。**

### [▶ ブラウザで遊ぶ](https://ryosaku610.github.io/jiyuu-michizure/)

PC・スマホ対応 ／ インストール不要 ／ 無料

</div>

---

## どんなゲーム？

- 捕らわれた恐竜、エミュー、シーラカンス、オランウータン……自由を奪われた生き物たちが主役です。
- 檻にぶつかるたびに仲間が「道連れ」になって行列が伸び、仲間が多いほど強くなります。
- 舞台は、歴史の実話をもとにした8つの脱出劇です。
- 絵も文字も、画像ファイルを1枚も使わず、JavaScriptだけで鉛筆とパステルの手描き風に描いています。

<p align="center">
  <img src="docs/play.jpg" width="49%" alt="プレイ画面（エミュー戦争）">
  <img src="docs/story.jpg" width="49%" alt="物語の場面">
</p>

## 8つの実話

| # | いつ | どこで | ステージ | 主役 |
| :-: | --- | --- | --- | --- |
| 1 | 約6600万年前 | ユカタン半島（いまのメキシコ） | 最初の脱出 | 小さな恐竜 |
| 2 | 1932年 | 西オーストラリア | エミュー戦争 | エミュー |
| 3 | 1938年 | 南アフリカ沖 | 生きていた化石 | シーラカンス |
| 4 | 1985年 | サンディエゴ動物園 | 毛深いフーディーニ | オランウータン |
| 5 | 1989年 | ベルリン | 壁のキツツキ | キツツキ |
| 6 | 2010年 | チリ・サンホセ鉱山 | 33の灯り | 救出カプセル「フェニックス」 |
| 7 | 2016年 | ニュージーランドの水族館 | インキー、海へ | タコ |
| 8 | 2005年 | イスラエル・アラバ砂漠 | 2000年の眠り | ナツメヤシの種 |

ステージをクリアすると、もとになった出来事の解説カードが出ます。ステージの合間には、一度どん底に落ちてから立ち上がる物語が入ります。

## 遊び方

| | PC | スマホ（横向きがおすすめ） |
| --- | --- | --- |
| 移動 | 矢印キー / WASD / マウスを押したまま | 画面をドラッグ |
| 蹂躙（ゲージがたまったら） | SPACE | 右下の丸いボタン |
| 一時停止 | P | 右上の「ひと休み」 |
| 音のオン・オフ | M、または右下の「音」 | タイトル右上・ひと休み画面の「音」ボタン |

- **難易度**：「やさしい・ふつう・むずかしい」をタイトル画面で切り替えます。「むずかしい」では罠が先頭を狙ってきます。
- **ランク**：ステージごと・難易度ごとに、S〜Cのランクとベストタイムが残ります。

<p align="center">
  <img src="docs/mobile.jpg" width="62%" alt="スマホで遊んでいるところ">
  <img src="docs/vertical.jpg" width="20%" alt="縦型PVの1コマ">
</p>

## 絵の描き方

5つの画材を関数として作り、背景もキャラクターも、その組み合わせだけで描いています。

| 画材 | 使いどころ |
| --- | --- |
| 2B鉛筆 | 輪郭線、下描き |
| 色鉛筆 | 面の塗り、セル影 |
| ソフトパステル | 空、光、ぼかし |
| 白コンテ | かすれたハイライト |
| ひかり色鉛筆（架空の画材） | 逆光の縁、きらめき |

- **線**は一筆で引かず、ノイズで揺らしながら、短い区間ごとに太さと濃さを変えて描きます。
- **塗り**は線から少しずらして、塗り絵のような「人が塗った」ぎこちなさを出しています。
- **動き**は、歩きの6コマを別々の乱数シードで描いて、アニメの「線のゆらぎ」を出しています。
- **速さ**のために、絵は起動時にまとめて描いておき、プレイ中は置くだけにしています（60fps）。

## 開発

<details>
<summary>手元で動かす・作り直す</summary>

<br>

`public/index.html` はフォント込みの1ファイルなので、ダウンロードしてブラウザで開くだけでも遊べます。

作り直すときに必要なもの：Node.js 18以上、Python 3（`pip install fonttools brotli`）。音を入れかえるときとPVを作るときは、ffmpeg と `pip install numpy scipy` も使います。

```bash
npm install                 # Node上で同じ描画コードを動かすため（@napi-rs/canvas）
python3 tools/build.py      # src/ を1ファイルにまとめて public/index.html を作る
node tools/smoke.js         # できたHTMLをNodeの中で動かして、画面が進むか確かめる
node tools/sim.js           # ボットに全ステージを自動プレイさせる（DIFF=hard なども可）
node tools/title.js         # タイトル画を docs/title.jpg に書き出す（引数 2 で3200x1800）
node tools/og.js            # SNS用カード public/og.jpg とファビコンを作る
python3 tools/audio.py      # BGMと効果音の音量・ループのつなぎ目を測る（音を入れかえたら、build.py の前に）
bash tools/pv.sh            # PV3本（日本語・英語字幕・縦型）を out/ に書き出す
```

- `main` の `public/` を変えて push すると、GitHub Actions がその中身を `gh-pages` ブランチへ載せ、GitHub Pages に公開されます。
- 公開URLを変えるときは `SITE_URL=https://example.com python3 tools/build.py` で作り直してください（SNSカードの画像URLに使います）。
- BGMは `public/bgm/` のMP3を鳴らします（[一覧](public/bgm/README.md)）。曲ごとの音量をそろえ、曲の終わりの数秒を頭に重ねて、ループのつなぎ目がとぎれないようにしています。
- 効果音は `assets/sfx/` のMP3を `index.html` に埋めこんでいます（[一覧](assets/sfx/README.md)）。

</details>

```
src/       ゲーム本体（画材・生き物・背景・タイトル画・ステージ・物語・ゲーム進行）
tools/     まとめ・確認・PV書き出しのスクリプト
public/    公開するファイル（GitHub Pages はここを配信）。BGMは public/bgm/
assets/    効果音のもと（build.py が index.html に埋めこむ）
fonts/     Klee One（SIL Open Font License 1.1）
docs/      このREADMEの画像
```

## クレジット

- **フォント**：[Klee One](https://github.com/fontworks-fonts/Klee)（Fontworks / The Klee Project Authors、SIL Open Font License 1.1、全文は [fonts/OFL.txt](fonts/OFL.txt)）。ゲームには使う文字だけに絞って埋め込んでいます。
- **BGMと効果音**：`public/bgm/` と `assets/sfx/` の音を使っています。
- **PVの音楽**：`tools/music.py` で数式から合成しています。

---

<details>
<summary>English</summary>

<br>

**Dragged Along to Freedom** — In 1932, emus beat an army. True story. This game starts there.

Caged creatures drag each other along to freedom through eight escapes based on real history, from the Emu War to an octopus that slipped down a drainpipe to the sea. Every line and letter is drawn in plain JavaScript on a Canvas, in the style of pencil and pastel — no image files. Game text is in Japanese.

**[▶ Play in your browser](https://ryosaku610.github.io/jiyuu-michizure/)**

</details>
