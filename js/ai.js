/* CPUの性格。手順は固定せず、毎ターンの点数づけをこの数値で補正する（js/app.js の「CPU」節）
   agg     攻撃性 0〜1：高いほどMPを惜しまず大技を早く撃つ
   npRes   宝具の温存 0〜1：「ここぞ」（倒し切れる・自分が追い込まれた・相手が宝具を撃ってきた・相手が瀕死）以外で宝具を控える度合い
   caution 慎重さ 0〜1：受けるダメージを減らす手（防御バフ・回復）を重く見る
   trick   姑息さ 0〜1：妨害（スタン・回避/相殺低下・バフ解除・捕縛）を好む
   rand    ゆらぎ：点数を ±rand の幅でランダムに揺らす
   eva/so/alt 防御の好み：1未満ほどその防御を選びやすい（相殺好きなら so<1）
   desperate 自分のHPがこの割合以下で「決死」→宝具解禁。finish 相手のHPがこの割合以下で「とどめ」→宝具解禁
   pace    慢心：HPが until の割合より多い間、宝具は np 発まで（消費MPが maxMp を超える大技は使わない）・王の財宝の連射は shots 発まで
   pride   誇り：相手が宝具を撃ってきた直後か自分のHPが半分以下なら、パッシブを失う宝具も惜しまない */
window.AI={
 persona:{
  'アーチャー':{agg:.4,npRes:.2,caution:.8,trick:.3,rand:.1},                 // 慎重だが堅実に殺す
  'セイバー':{agg:.6,npRes:.6,caution:.5,trick:.1,rand:.1},                    // 宝具はここぞで
  'カルナ':{agg:.6,npRes:.4,caution:.3,trick:0,rand:.1,pride:1},               // 高貴。相手の宝具・決死には装甲を捨ててでも
  'メディア':{agg:.3,npRes:.2,caution:.7,trick:.9,rand:.2},             // 姑息
  'ギルガメッシュ':{agg:.5,npRes:.2,caution:.1,trick:.2,rand:.15,pace:{until:.6,np:2,shots:2,maxMp:20},serious:{agg:.8,npRes:.1,caution:.4,trick:.4}}, // なめ切っている→削られると本気
  'クー・フーリン':{agg:.6,npRes:.3,caution:.4,trick:0,rand:.15},             // 勝負を重んじる（小細工しない）
  'ジャンヌ・ダルク':{agg:.4,npRes:.6,caution:.6,trick:.2,rand:.1},           // 宝具はここぞで
  'モードレッド':{agg:.9,npRes:.1,caution:.1,trick:.1,rand:.2,so:.8},          // 激しい
  '両面宿儺':{agg:.7,npRes:.2,caution:.3,trick:.4,rand:.15},
  '乙骨憂太':{agg:.7,npRes:.3,caution:.5,trick:.4,rand:.3,eva:.85},            // ヒットアンドアウェイ、慎重に見えて大胆
  '五条悟':{agg:.6,npRes:.3,caution:.2,trick:.3,rand:.1},
  'ヘラクレス':{agg:1,npRes:0,caution:0,trick:0,rand:.2,so:.9},               // 暴れまわる
  'メドゥーサ':{agg:.4,npRes:.3,caution:.6,trick:.9,rand:.2},                  // 姑息
  'アーラシュ':{agg:.5,npRes:.3,caution:.5,trick:.1,rand:.1}                   // 彼の通り（まっすぐ、堅実）
 }
};
