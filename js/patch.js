/* 更新履歴（パッチノート）。タイトルの「更新履歴」から開く。新しい版があると「NEW」と未読の数を出す（localStorage seihai-patch に読んだ版の番号）
   PRを作るたびに先頭へ1件足す（CLAUDE.md「更新履歴」）。id はPRの番号、t は見出し、n はプレイヤー向けの短い箇条（仕組みの名前・数字の細部は書かない） */
{
const PATCH=[
{id:50,d:'2026-12-08',t:'ヘラクレスの山場ほか',n:[
 'ヘラクレスは山場でたまに違う手を選ぶ（いつも同じ手で読み切れていた）',
 'ダメージの倍率が「×1.4040000000000001」のように長く出ることがあったのを直した',
 '勝利のセリフが決着の表示に消されていた。表示が消えてから出るように']},
{id:49,d:'2026-12-08',t:'画面の見やすさを手直し',n:[
 'スマホの戦闘：状態の札は1行にまとめ、自分のHPが行動欄に隠れないように。ログも2〜3行見える',
 'スマホの山場：説明は「技の説明を表示」で開く形にして、選択肢が表の下に収まるように',
 'PCの対戦準備：キャラの詳細を印章の横に。「戦闘開始」に隠れない',
 '設定を開いてスクロールしても右上のボタンと重ならない',
 '名前や見出しが言葉の途中で折り返さない。赤いボタンの小さい説明を読みやすく',
 '右上の令呪に「令呪」の字。防御の成功率は100%までの表示に',
 '「もう1発撃つ？」の「やめる」も Esc で選べる']},
{id:48,d:'2026-12-08',t:'不具合の修正：反撃・真名',n:[
 'カウンターで、届かない間合いの近接技や、攻撃できない状態の技が出ていたのを直した',
 'サバイバルの共闘で、間合いの表示から相手の真名が分かってしまっていたのを直した']},
{id:47,d:'2026-12-08',t:'小競り合いは選べる',n:[
 'サバイバル1〜2日目の小競り合いは「自分で戦う」か「自動で済ませる」かを選べる（初めては自分で戦うのがおすすめ）']},
{id:46,d:'2026-12-08',t:'更新履歴',n:[
 'タイトル画面に「更新履歴」を追加。新しい更新があると NEW が付く']},
{id:45,d:'2026-12-08',t:'サバイバル：短く、濃く',n:[
 '1〜2日目の小競り合いは自動で進み、結果だけカードで出る',
 '7夜目で聖杯が満ちる。全員の拠点が知れ渡り、もう退けない決戦に',
 '霊基強化：倒すたびに HP・命中・回避・装甲・令呪 から強化を選べる（サバイバルだけ）',
 '画面に出ていた細かい数字や、ほとんど使わない選択肢を減らした']},
{id:44,d:'2026-12-08',t:'オリジナル紋章',n:[
 'キャラごとにオリジナルの紋章を用意。真名が分かっているキャラは印章が紋章に替わる（クラスの字は右下に残る）']},
{id:43,d:'2026-12-08',t:'戦闘をもっと見やすく',n:[
 '演出は1つずつ順番に出る。吹き出しも同時に1つだけ',
 '簡易ログでは細かい計算の行を隠す',
 '技カードを2行に。スマホでは「技の説明を表示」で説明を開ける',
 '山場の選択欄に、自分の手と相手の手の勝ち負けの小さな表',
 '山場（溜め）は宝具の溜め1回につき1回だけ。戦いのテンポが上がった',
 '防御は「痛い時だけ選ぶ」が標準に（宝具・必中・大きな一撃の時だけ聞く）。設定で「毎回選ぶ」にも戻せる',
 '遠い時に近接技を押すと「詰めて攻撃」：間合いを詰めて、成功したらそのまま攻撃',
 '同じクラスが並ぶ時は、印章に小さく 自・敵・味']},
{id:42,d:'2026-12-08',t:'サバイバルの流れを手直し',n:[
 '昼は「今日の機会」3枚から選ぶ（全部の行動は「ほかの行動」から）',
 '夜は攻める相手をカードで選ぶ。勝ち目の目安つき',
 '朝の報せは今日の1件を大きく、残りは折りたたみ',
 'おまかせ戦闘：山場・令呪・退く時だけ自分で選ぶ。戦闘中も切り替えられる',
 '一度だけの敗走：負けても1回だけ生き残れる（代償あり）']},
{id:41,d:'2026-12-08',t:'山場の「守る」の調整',n:[
 '山場で「守る」を続けて選ぶと、守りの効き目が下がっていく']},
{id:40,d:'2026-12-08',t:'捕縛中でも間合いを詰められる',n:[
 '縛られている間も、相手に詰めることはできる（離れることはできない）。天の鎖で遠くから縛られて何もできない、を直した']},
{id:39,d:'2026-12-08',t:'Escキーで戻る',n:[
 'PCで Esc を押すと前の画面に戻る。ガイドやログの全画面は先に閉じる（戦闘中は戻らない）']},
{id:37,d:'2026-12-08',t:'クー・フーリンの強化',n:[
 '死棘の槍は遠い間合いからでも撃てる（その分MPを少し多く使う）',
 '刺突の連撃・ルーン魔術が使えるようになり、手数が増えた',
 'セリフが条件どおりに出ないことがあったのを直した']},
{id:35,d:'2026-12-07',t:'ゲームらしい見た目と技の演出',n:[
 '魔術陣の背景・火の粉・クラス色の印章・金の飾り枠・カットイン',
 '全キャラの宝具に専用の演出、通常の攻撃にも短い演出']},
{id:33,d:'2026-12-07',t:'新しい戦闘',n:[
 '同じ技ばかりだと見切られる。重い技の後には隙ができる',
 '宝具の溜めやとどめの場面は「山場」：両者が伏せて手を選ぶ読み合い',
 '各キャラに宝具以外の技を追加。MPはターンの終わりに少し回復',
 'CPUの強さを3段階に（見習い・英霊・心眼）']},
{id:24,d:'2026-12-07',t:'マスターとサバイバルの深まり',n:[
 'マスターが毎回ちがう人物で生まれる。サーヴァントとの相性・因縁・主従の絆',
 '偵察してもすぐには真名が分からない',
 'ジャンヌに宝具「紅蓮の聖女」を追加']},
{id:17,d:'2026-12-07',t:'遊び方ガイドと遊びやすさ',n:[
 '遊び方ガイドと、初めての場面で1回だけ出るヒント',
 '決着画面に「振り返り」',
 'キャラごとの定石：原作らしい動きをCPUがするように',
 '領域展開のぶつかり合い（押し合い）に演出']},
{id:10,d:'2026-12-06',t:'読み合いとセリフ',n:[
 '攻め方（強攻・牽制・フェイント）と見切りの読み合い',
 'キャラのセリフ。特定の相手や場面には特別なセリフ',
 '戦闘画面を1画面に。地図をタップして地点を選べる']},
{id:5,d:'2026-12-06',t:'聖杯戦争、開幕',n:[
 '全14キャラが参戦',
 '間合い（遠い・近い）と宝具の溜め',
 '令呪（3画）',
 '聖杯戦争サバイバル（冬木・京都）：昼の行動と夜の戦い']},
];
const KEY='seihai-patch',latest=PATCH[0].id;
const seen=()=>{try{const v=localStorage.getItem(KEY);return v==null?null:+v}catch(e){return latest}};
/* 未読の数。初めての人は最新の日の分だけ NEW にする */
const unread=()=>{const s=seen();if(s==null)return PATCH.filter(p=>p.d===PATCH[0].d).length;return PATCH.filter(p=>p.id>s).length};
const badge=()=>{const n=unread();return n?`<span class="pnew" aria-label="新しい更新 ${n}件">NEW${n>1?' '+n:''}</span>`:''};
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const close=()=>{const o=document.getElementById('patch');if(o)o.classList.remove('on')};
const open=()=>{const s=seen(),cut=s==null?null:s;let o=document.getElementById('patch');if(!o){o=document.createElement('div');o.id='patch';document.body.appendChild(o)}
  const isNew=p=>cut==null?p.d===PATCH[0].d:p.id>cut;
  o.innerHTML=`<div class="gbox" role="dialog" aria-modal="true" aria-labelledby="ph"><div class="ghead"><h3 id="ph" style="margin:0">更新履歴</h3><button type="button" class="btn small" data-px="1" aria-label="閉じる">✕</button></div>
  <div class="gbody plist">${PATCH.map(p=>`<section class="${isNew(p)?'on':''}"><div class="ptop"><b>${esc(p.t)}</b>${isNew(p)?'<span class="pnew">NEW</span>':''}<span class="num">${p.d.slice(5).replace('-','/')} ・ #${p.id}</span></div><ul>${p.n.map(x=>`<li>${esc(x)}</li>`).join('')}</ul></section>`).join('')}</div>
  <div class="gnav"><button type="button" class="btn main" data-px="1">閉じる</button></div></div>`;
  o.classList.add('on');try{localStorage.setItem(KEY,String(latest))}catch(e){}
  for(const b of document.querySelectorAll('[data-patch] .pnew'))b.remove();const f=o.querySelector('.gnav .main');if(f)f.focus({preventScroll:true});const g=o.querySelector('.gbox');if(g)g.scrollTop=0};
if(document.addEventListener){
  document.addEventListener('click',e=>{const t=e.target;if(!t.closest)return;
    if(t.closest('[data-patch]')){open();return}
    if(t.closest('[data-px]')||t.id==='patch')close()});
  document.addEventListener('keydown',e=>{const o=document.getElementById('patch');if(!o||!o.classList.contains('on'))return;if(e.key==='Escape'){e.preventDefault();close()}});
}
window.Patch={open,close,badge,unread,PATCH};
}
