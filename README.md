# Fate+α TRPG — 聖杯戦争 バトルエンジン

ココフォリアのチャットパレットを読み込んで戦わせる、Fate二次創作ブラウザゲームの戦闘エンジン（非公式ファンゲーム）。

- `chars/` キャラのパレット（先頭にステータス行）。追加したら `chars/index.json` にファイル名を足す
- `js/palette.js` パレットの読み込み
- `js/app.js` 戦闘ルールと画面
- `js/ai.js` キャラ別のCPU定石
- `CLAUDE.md` これまで決めたルールと開発メモ
- `tools/sim.js` AI同士の大量対戦（`node tools/sim.js`）
