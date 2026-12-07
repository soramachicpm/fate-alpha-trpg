# Fate+α TRPG — 聖杯戦争 バトルエンジン

ココフォリアのチャットパレットを読み込んで戦わせる、Fate二次創作ブラウザゲーム（非公式・非営利のファンゲーム）。

遊ぶ：https://soramachicpm.github.io/fate-alpha-trpg/

## 遊び方

- **1対1・2対2**：タイトルの「対戦」→ 印章でキャラを選ぶ → 戦闘開始。操作するキャラは設定で選べる（AI同士の観戦も可）
- **聖杯戦争サバイバル**：舞台（冬木・京都）と立場を選び、昼はマスターとして行動、夜はサーヴァントで戦って最後の1組を目指す
- 自分のパレットは「対戦」の設定にある「パレットからキャラを追加」から貼り付けられる（そのブラウザにだけ保存）

## ファイル

- `index.html` 画面とCSS（ビルド不要）
- `js/palette.js` パレットの読み込み ／ `js/app.js` 戦闘ルール・画面・汎用AI ／ `js/ai.js` キャラの性格
- `js/survival.js` 聖杯戦争サバイバル ／ `js/sfx.js` 効果音
- `chars/` キャラのパレット（追加したら `chars/index.json` に足す）
- `lines/` キャラのセリフ（書き方は `lines/README.md`）
- `maps/` サバイバルのマップ（書き方は `maps/README.md`）
- `docs/proposals.md` 数値・バランスの提案（未実装）
- `CLAUDE.md` これまで決めたルールと開発メモ

## 検証ツール（Node）

```
node tools/sim.js           # AI同士の大量対戦
node tools/league.js 150 2  # 全キャラ総当たりの総合勝率
node tools/scan.js 20       # 睨み合い・長期戦の多い組を探す
```
