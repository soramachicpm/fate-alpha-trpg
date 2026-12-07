/* 遊び方ガイド（全体の説明）と、初めての場面で1回だけ出るヒント */
{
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
['構えと心眼',`<p>自分のターンの終わりに<b>構え</b>を1つ取れる（手番は使わない・相手には見えない）。相手の<b>次のターンだけ</b>効く。行動の一覧の「構え」から選ぶ。</p>
<table><tbody>
<tr><th>迎え撃ち</th><td>相手が間合いを詰めてきたら、MPを使わない技でただで一撃。ただし相手がその場で宝具を溜めたら、次の攻撃の命中−10</td></tr>
<tr><th>引き</th><td>相手の「間合いを詰める」判定−25。ただし相手が射撃してきたら回避−10</td></tr>
<tr><th>備え</th><td>相手が宝具を解放したら相殺+20。外れても損はない</td></tr>
</tbody></table>
<p>攻め方（当たった時の読み合い）とは別の、<b>次の一手</b>の読み合い。</p>
<p>設定の<b>CPUの強さ</b>：見習い（ゆらぐ）／英霊（今までのCPU）／<b>心眼</b>（局面を見て「距離を取って削る」「宝具を通す」などの作戦を立て、数手先とあなたの癖も読む。作戦はログに〔作戦〕と出る）。</p>`],
['令呪',`<p>3画。1ターン1回、手番を使わずに使える（1対1では設定で「あり」にした時だけ）。</p>
<ul><li><b>宝具を即時解放</b>：溜めずに必中で撃つ</li>
<li><b>魔力供給</b>：HPを最大の30%回復、MP全回復</li>
<li><b>撤退</b>：サバイバルだけ。両者生き残って戦いを終える</li></ul>`],
['聖杯戦争サバイバル',`<p>7騎で最後の1騎を目指す。あなたはマスター。</p>
<ul><li><b>昼</b>：偵察・休息・工房強化・拠点の移転・同盟などから1つ</li>
<li><b>夜</b>：拠点で迎え撃つか、敵の拠点へ出撃。同じ地点に来た者どうしが戦う</li>
<li>相手ごとの<b>情報値</b>：25で力量、50で戦い方、75で宝具の気配、100で<b>真名</b>（命中+5）。偵察・戦い・目撃・密書で増える。宝具を見れば即座に看破</li>
<li><b>主従の絆</b>：悪事（外道の策）や暗殺・裏切りを嫌う英霊もいる。絆が30を切ると命令を拒み、20を切ると離反する。休息や勝利で戻り、令呪で縛り直せる。昼の街でほかのマスターと出くわすこともある</li>
<li><b>マスターの援護</b>：夜の戦いで1回だけ、マスターが魔術で手助けする（手番は使わない）。ただし身をさらすので、戦いの後に流れ弾を受けることがある。原作のマスター（遠坂凛など）が現れることも</li>
<li>監督役の<b>討伐令</b>、同盟と裏切り、マスターの暗殺もある</li>
<li>苦しい時は「戦場から退く」で生き延びられる</li></ul>`],
];

// 初めての場面で1回だけ出るヒント
const COACH={
  turn:'移動・バフは手番を使わず各1回。攻撃か回復でターン終了。迷ったら「期待」の大きい攻撃を',
  def:'守り方を選ぶ。％は成功率、下は予想ダメージ。失敗しても装甲ぶんは減る',
  stance:'攻め方は相手に見えない。強攻＝重いが避けられやすい／牽制＝当てやすい／フェイント＝見切り崩し',
  sp:'スペシャル！ 威力2倍か、回避できない必中かを選ぶ',
  cs:'令呪は手番を使わない切り札。3画だけ',
  kamae:'構えは相手の次のターンだけ効く。詰めてきそうなら迎え撃ち、宝具を溜めていたら備え',
  day:'昼はマスターの行動を1つ。まずは偵察か工房強化がおすすめ',
  night:'夜は行き先を選ぶ。拠点なら工房の守りで戦える',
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
    if(e.key==='Escape')close();else if(e.key==='ArrowRight'&&pg<PAGES.length-1){pg++;render()}else if(e.key==='ArrowLeft'&&pg>0){pg--;render()}});
}
window.Guide={open,close,coach,reset:()=>save({}),PAGES,COACH};
}
