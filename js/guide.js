/* 遊び方ガイド（全体の説明）と、初めての場面で1回だけ出るヒント */
(function(){
const GKEY='seihai-guide';
const load=()=>{try{return JSON.parse(localStorage.getItem(GKEY))||{}}catch(e){return{}}};
const save=o=>{try{localStorage.setItem(GKEY,JSON.stringify(o))}catch(e){}};

// 全体の説明。[見出し, 本文(HTML)]
const PAGES=[
['戦いの流れ',`<p>相手のHPを0にしたら勝ち。SPの高い方が先に動く。</p>
<ul><li><b>自分のターン</b>：「間合いの移動」と「バフ（強化）」は各1回まで、手番を使わずにできる。最後に<b>攻撃か回復</b>をするとターン終了</li>
<li>同じバフは1ターン1回（判定に失敗しても1回に数える）</li>
<li>技には成功率とMPがある。失敗したらMPは減らない</li></ul>`],
['判定（CCB）',`<p>1〜100のダイスを振り、<b>成功率以下なら成功</b>。画面の真ん中のゲージに出る。</p>
<ul><li><b>1〜5はスペシャル</b>：攻撃なら「威力2倍」か「必中」を選べる。MPも使わない</li>
<li>96〜100で失敗するとファンブル（大失敗）</li></ul>`],
['防御',`<p>攻撃を受けたら、守り方を選ぶ。ボタンに成功率と予想ダメージが出る。</p>
<ul><li><b>回避</b>：成功でダメージ0。回避のスペシャルはカウンター</li>
<li><b>相殺</b>：成功で「装甲＋相殺判定のダイス」だけ減らす。宝具は宝具で相殺できる</li>
<li><b>パリィ</b>（一部のキャラ）：近接攻撃だけ。成功でダメージ0</li>
<li>失敗しても<b>装甲の分は必ず減らせる</b></li>
<li><b>必中</b>の攻撃は回避できない（相殺はできる）</li></ul>`],
['間合い',`<p>相手ごとに「遠い／近い」がある（戦いは遠くから始まる）。</p>
<ul><li><b>近接</b>の技は近い時だけ使える</li>
<li><b>射撃</b>は遠くても使えるが、近いと命中−10</li>
<li>移動は1ターン1回、手番を使わない判定。自分のSPが相手より高いほど成功しやすい</li></ul>
<p>遠くから撃つキャラは離れる、近接のキャラは詰める、が基本。</p>`],
['宝具と溜め',`<p>宝具（大技）はすぐには撃てない。</p>
<ul><li>1ターン目に<b>溜め</b>、次の自分のターンに<b>解放</b>（命中+10）</li>
<li>溜めは相手に見える（印章に魔力の輪）。<b>行動不能</b>になるか、<b>最大HPの25%以上</b>のダメージを受けると崩れる</li>
<li>相手が溜めていたら、強い攻撃で崩すチャンス</li>
<li>一部の宝具（死棘の槍など）は溜めずに撃てる</li>
<li><b>領域展開・固有結界</b>を相手も張ると<b>押し合い</b>：大差で勝てば相手の領域を破る。差が小さいと拮抗し、互いの必中が消える。呪術師は<b>簡易領域</b>で必中を防げる</li></ul>`],
['読み合い',`<p>攻撃が当たると、攻める側は<b>攻め方</b>を選ぶ（相手には見えない）。</p>
<table><tbody>
<tr><th>強攻</th><td>ダメージ×1.3、相殺の軽減を崩す。ただし回避されやすい</td></tr>
<tr><th>牽制</th><td>ダメージ×0.7、回避されにくい</td></tr>
<tr><th>フェイント</th><td>見切りを必ず崩す。回避・相殺されると弱い</td></tr>
<tr><th>見切り</th><td>守る側の選択肢。強攻・牽制を読めばダメージ0＋カウンター</td></tr>
</tbody></table>
<p>相手の癖は「相手は回避が多い」などのヒントで分かる。</p>`],
['CPUの強さ（心眼）',`<p>設定の<b>CPUの強さ</b>で、相手のCPUを選べる。</p>
<ul><li><b>見習い</b>：作戦も先読みもせず、手がゆらぐ</li>
<li><b>英霊</b>：今までのCPU。その場で一番得な手を選ぶ</li>
<li><b>心眼</b>（はじめはこれ）：局面を見て「距離を取って削る」「宝具を通す」などの<b>作戦</b>を立てる（ログに〔作戦〕と出る）。さらに迷った時は<b>戦いの続きを頭の中で何通りも試して</b>から手を選ぶ（ログに〔心眼〕）</li></ul>`],
['新しい戦闘',`<p>今の標準の戦闘。強い技の連打だけでは勝てない。</p>
<ul><li><b>見切られ</b>：同じ技を続けると、相手のその技への守りが上がる（状態に「見」）。別の技を使うと薄れる</li>
<li><b>隙</b>：宝具など重い技の後は、次の手番まで守りが下がる（外すともっと）</li>
<li><b>技の性質</b>：［重い］相殺を押し切る／［速い］隙や溜め中の相手に強い／［崩し］守りの上乗せを剥がす</li>
<li><b>山場</b>：相手が宝具を溜めた時と、どちらかが瀕死の時だけ、両者が伏せて選ぶ。撃つ↔守る、崩す↔溜め続ける、迎え撃つ↔崩す…どれにも勝ち負けがある（次のページの表）。攻め方（強攻・牽制・フェイント）の読み合いは山場の中だけ。<b>読み勝つと</b>その山場の攻撃×1.3、相手に隙</li>
<li><b>MPの自動回復</b>：自分のターンの終わりに最大MPの10%</li></ul>`],
['山場の読み合い（新しい戦闘）',`<p>山場は<b>じゃんけん</b>。両者が同時に伏せて選ぶ。どの手にも負ける相手がいる。<b>読み勝つと</b>その山場の攻撃×1.3、相手に隙。さらに<b>読み負けた側は次の手番を失う</b>（主導権）。</p>
<p><b>山場A：宝具を溜めた次の手番</b>（左＝溜めた側、上＝相手）</p>
<table class="gt"><thead><tr><th></th><th>崩す</th><th>守る</th><th>退く</th></tr></thead><tbody>
<tr><th>撃つ</th><td>溜め側やや得</td><td><b>相手の勝ち</b>（防御+40）</td><td>溜め側やや得</td></tr>
<tr><th>迎え撃つ</th><td><b>溜め側の勝ち</b>（カウンター）</td><td>次の手番で撃つ</td><td>次の手番で撃つ</td></tr>
<tr><th>溜め続ける</th><td><b>相手の勝ち</b>（溜めが崩れる）</td><td><b>溜め側の勝ち</b>（威力×1.3）</td><td>上乗せなし（次の手番で撃つ）</td></tr>
</tbody></table>
<p>山場は<b>溜め1回につき1回</b>。迎え撃つ・溜め続けるを選ぶと、次の手番で必ず撃つ（山場なし）。「崩す」は次の手番を使う。守る・退くは使わない。<b>守るを続けると</b>防御の上乗せが +40→+20→0 に下がる（ほかの手を挟むと戻る）。</p>
<p><b>山場B：どちらかがHP25%以下</b>（左＝追う側、上＝追われる側）</p>
<table class="gt"><thead><tr><th></th><th>捨て身</th><th>守る</th><th>しのぐ</th></tr></thead><tbody>
<tr><th>とどめ</th><td>殴り合い</td><td><b>追われる側の勝ち</b>（外すと隙）</td><td><b>追う側の勝ち</b>（回復が間に合わない）</td></tr>
<tr><th>詰める</th><td>追う側やや得</td><td>普通に削る</td><td>回復される</td></tr>
<tr><th>見る</th><td><b>追う側の勝ち</b>（空振りさせる）</td><td>何もなし</td><td><b>追われる側の勝ち</b></td></tr>
</tbody></table>
<p>追われる側は、どれを選んでも次の手番を使う。</p>
<p><b>コツ</b>：同じ手を続けない（心眼のCPUはあなたの選び方を戦いをまたいで覚える）。画面の「相手は山場で〇〇が多い」を見て、それに勝つ手を。迷ったら、山場Aの相手側は「退く」、山場Bの追う側は「詰める」が大負けしにくい。</p>`],
['令呪',`<p>3画。1ターン1回、手番を使わずに使える（1対1では設定で「あり」にした時だけ）。</p>
<ul><li><b>宝具を即時解放</b>：溜めずに撃つ</li>
<li><b>魔力供給</b>：HPを最大の30%回復、MP全回復</li>
<li><b>撤退</b>：サバイバルだけ。両者生き残って戦いを終える</li></ul>`],
['聖杯戦争サバイバル',`<p>7騎で最後の1騎を目指す。あなたはマスター。</p>
<ul><li><b>昼</b>：その日の状況から出る「今日の機会」3枚から1つ。ほかの行動（移転・外道の策・裏切りなど）は「ほかの行動」から</li>
<li><b>夜</b>：拠点で迎え撃つか、知っている敵を攻める（勝ち目の目安が出る）。同じ地点に来た者どうしが戦う</li>
<li><b>聖杯の刻限</b>：7夜目に聖杯が満ちる。その夜から全員の拠点が知れ渡り、誰も拠点に籠れず、戦場から退くこともできない（一度だけの敗走は使える）</li>
<li><b>霊基強化</b>：敵を倒すたび、HP・ダメージ・回避・装甲・令呪から1つ強くなる（3つから選ぶ）。1〜2日目の小競り合い（5ラウンド）は、自分で戦うか自動で済ませるかを選べる。初めては自分で戦うのがおすすめ（練習になる）</li>
<li><b>おまかせ戦闘</b>：夜の戦いをCPUに任せ、山場・令呪・退く時だけ選ぶ。準備画面か、戦いの途中にログの上のボタンで切り替え</li>
<li>相手ごとの<b>情報値</b>：25で力量、50で戦い方、75で宝具の気配、100で<b>真名</b>（命中+5）。偵察・戦い・目撃・密書で増える。宝具を見れば即座に看破</li>
<li><b>主従の絆</b>：悪事（外道の策）や暗殺・裏切りを嫌う英霊もいる。絆が30を切ると命令を拒み、20を切ると離反する。休息や勝利で戻り、令呪で縛り直せる。昼の街でほかのマスターと出くわすこともある</li>
<li><b>マスターの援護</b>：夜の戦いで1回だけ、マスターが魔術で手助けする（手番は使わない）。ただし身をさらすので、戦いの後に流れ弾を受けることがある。原作のマスター（遠坂凛など）が現れることも</li>
<li>監督役の<b>討伐令</b>、同盟と裏切り、マスターの暗殺もある</li>
<li>苦しい時は「戦場から退く」で生き延びられる。負けても<b>一度だけ</b>は敗走して生き残る（代わりに令呪1画、無ければマスターの体力1を失い、相手に真名を知られる）</li></ul>`],
];

// 初めての場面で1回だけ出るヒント
const COACH={
  turn:'移動・バフは手番を使わず各1回。攻撃か回復でターン終了。迷ったら「期待」の大きい攻撃を',
  def:'守り方を選ぶ。％は成功率、下は予想ダメージ。失敗しても装甲ぶんは減る',
  stance:'攻め方は相手に見えない。強攻＝重いが避けられやすい／牽制＝当てやすい／フェイント＝見切り崩し',
  sp:'スペシャル！ 威力2倍か、回避できない必中かを選ぶ',
  cs:'令呪は手番を使わない切り札。3画だけ',
  yama:'山場：両者が伏せて選ぶじゃんけん。上の表が勝ち負け。相手の癖に勝つ手を',
  day:'昼は今日の機会から1つ。拠点を突き止めると、夜にその相手を攻められる',
  night:'夜は攻める相手か、拠点で迎え撃つかを選ぶ',
};
const coach=k=>{if(!COACH[k]||load()[k]||load().off)return'';
  return`<div class="coach" role="note"><span class="ic" aria-hidden="true">？</span><p>${COACH[k]}</p><button type="button" data-coach="${k}" aria-label="わかった（このヒントを消す）" title="わかった">✓</button></div>`};

let pg=0;
const render=()=>{const o=document.getElementById('guide');if(!o)return;const [h,b]=PAGES[pg];
  o.innerHTML=`<div class="gbox" role="dialog" aria-modal="true" aria-labelledby="gh"><div class="ghead"><span class="num">遊び方 ${pg+1}/${PAGES.length}</span><button type="button" class="btn small" data-gx="close" aria-label="閉じる">✕</button></div>
  <nav class="gtabs">${PAGES.map((p,i)=>`<button type="button" data-gp="${i}" class="${i===pg?'on':''}" aria-current="${i===pg}">${p[0]}</button>`).join('')}</nav>
  <h3 id="gh">${h}</h3><div class="gbody">${b}</div>
  <label class="goff"><input type="checkbox" data-goff ${load().off?'checked':''}> 初めての場面のヒントを出さない</label><div class="gnav"><button type="button" class="btn" data-gx="prev" ${pg?'':'disabled'}>前へ</button>${pg<PAGES.length-1?'<button type="button" class="btn main" data-gx="next">次へ</button>':'<button type="button" class="btn main" data-gx="close">閉じる</button>'}</div></div>`;
  const f=o.querySelector('.gnav .main');if(f)f.focus()};
const open=(p=0)=>{let o=document.getElementById('guide');if(!o){o=document.createElement('div');o.id='guide';document.body.appendChild(o)}pg=p;o.classList.add('on');render()};
const close=()=>{const o=document.getElementById('guide');if(o)o.classList.remove('on')};

if(document.addEventListener){
  document.addEventListener('click',e=>{const t=e.target;if(!t.closest)return;
    const g=t.closest('[data-guide]');if(g){open(0);return}
    const c=t.closest('[data-coach]');if(c){const s=load();s[c.dataset.coach]=1;save(s);const box=c.closest('.coach');if(box)box.remove();return}
    if(t.matches&&t.matches('[data-goff]')){const s=load();if(t.checked)s.off=1;else{for(const k in s)delete s[k]}save(s);return}
    const p=t.closest('[data-gp]');if(p){pg=+p.dataset.gp;render();return}
    const x=t.closest('[data-gx]');if(x){const k=x.dataset.gx;if(k==='close')close();else{pg=Math.max(0,Math.min(PAGES.length-1,pg+(k==='next'?1:-1)));render()}return}
    if(t.id==='guide')close()});
  document.addEventListener('keydown',e=>{const o=document.getElementById('guide');if(!o||!o.classList.contains('on'))return;
    if(e.key==='Escape'){e.preventDefault();close()}else if(e.key==='ArrowRight'&&pg<PAGES.length-1){pg++;render()}else if(e.key==='ArrowLeft'&&pg>0){pg--;render()}});
}
window.Guide={open,close,coach,reset:()=>save({}),PAGES,COACH};
})();
