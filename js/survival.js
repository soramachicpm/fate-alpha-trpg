/* 聖杯戦争サバイバル。7組（マスター＋サーヴァント）がマップ上の拠点を持ち、昼に行動・夜に出撃して最後の1組を目指す。
   戦闘は js/app.js のエンジン（window.Engine）を使う。マップは maps/*.json（作者が増やせる）
   マスターにもHPがあり、倒されるとサーヴァントは「はぐれ」になる（弓クラスは単独行動で3日もつ）。
   サーヴァントを失ったマスターは教会に保護され、はぐれと再契約すれば戦いに戻れる */
{
const E=()=>window.Engine,$=s=>document.querySelector(s),esc=s=>E().esc(s);
let MAPS=null; // maps/index.json の一覧（作者が増やせる。書き方は maps/README.md）
const POS={
  gosanke:{name:'御三家',desc:'自分の屋敷（霊地・工房Lv2）から始まる。屋敷は自分しか使えない',ws:2,mhp:3,asn:10,guard:0,title:'御三家の当主'},
  kyokai:{name:'魔術協会',desc:'外来の魔術師。空いている拠点へ2マス先まで移れる',ws:1,mhp:3,asn:10,guard:0,title:'魔術協会の魔術師'},
  seido:{name:'聖堂教会',desc:'監督役と通じている。毎朝、正体不明の1組の拠点と真名が分かる。代行者は暗殺に強く、しぶとい',ws:1,mhp:4,asn:25,guard:10,title:'聖堂教会の代行者'},
  ippan:{name:'巻き込まれた一般人',desc:'自宅から始まる。工房はなく（Lv0）体も弱いが、同盟を結びやすい',ws:0,mhp:2,asn:0,guard:0,title:'巻き込まれた学生'}};
const SEATS=['gosanke','gosanke','gosanke','kyokai','kyokai','seido','ippan'];
const CLASSES=['剣','弓','槍','騎','術','狂'];
const SOLO=3;
const SCSP=.05,SCV=()=>20+Math.floor(Math.random()*16); // 偵察：5%で真名、ふだんは情報値+20〜35
const ENC=15,RDV=5,WIT=10; // 遭遇・にらみ合い+15、戦い1ラウンド+5（最大40）、近くの拠点から目撃+10 // 単独行動（弓クラス）：マスターを失っても消耗しない日数
let SV=null,MAP=null;
const shuffle=a=>{for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
const node=id=>MAP.nodes.find(n=>n.id===id);
const nbr=id=>MAP.edges.filter(e=>e.includes(id)).map(e=>e[0]===id?e[1]:e[0]);
function dist(a){const d={[a]:0},q=[a];while(q.length){const x=q.shift();for(const y of nbr(x))if(d[y]==null){d[y]=d[x]+1;q.push(y)}}return d}
const within=(a,k)=>{const d=dist(a);return MAP.nodes.filter(n=>d[n.id]>0&&d[n.id]<=k)};
const alive=()=>SV.ps.filter(p=>p.alive);
const meP=()=>SV.ps.find(p=>p.me&&p.alive);
const playing=()=>!SV.auto&&!!meP();
const AU=()=>SV.auto||SV.omk>0; // おまかせ中は、あなたの組もCPUが動かす
const mx=p=>p.c.hp*E().OPT.hpMul;
const sn=p=>p.tn?p.c.name:`${p.c.cls}のサーヴァント`,mn=p=>(p.tn?p.c.name:p.c.cls)+'のマスター'; // 真名を知らなければクラスで呼ぶ
const nm=p=>p.me?`${p.c.name}（あなた）`:sn(p);
const baseAt=id=>alive().find(p=>p.base===id);
const canBase=(p,n)=>n.for.length&&(n.for.includes('*')||n.for.includes(p.pos))&&(n.kind!=='manor'||p.home===n.id)&&!alive().some(q=>q!==p&&q.base===n.id);
function recover(p,h,m){p.hp=Math.min(mx(p),p.hp+Math.round(mx(p)*h));p.mp=Math.min(p.c.mp,p.mp+Math.round(p.c.mp*m))}
function learn(p,q){if(p.me)q.known=true;else p.kn.add(q.id)} // 拠点を知る
function nameIt(p,q){if(p===q)return;if(p.me){q.inf=100;if(!q.tn&&!SV.auto&&!q.me){q.tn=true;return true}q.tn=true}else{p.iv[q.id]=100;p.tk.add(q.id)}} // 真名を知る（情報値100）
/* 情報値：相手ごとに0〜100。25で力量（HP・MP）、50で戦い方、75で宝具の気配、100で真名。偵察・遭遇・戦い・目撃・密書・同盟で増える */
const IVS=[[100,'真名'],[75,'宝具の気配'],[50,'戦い方'],[25,'力量'],[0,'クラス']];
const inf=(p,q)=>!p||!q?0:p===q?100:p.me?(q.me?100:q.inf||0):(p.iv[q.id]||0);
const ivName=v=>IVS.find(([t])=>v>=t)[1];
function gain(p,q,v){if(!p||!q||p===q||v<=0)return 0;const b=inf(p,q);if(b>=100)return 0;const a=Math.min(100,Math.round(b+v));if(p.me)q.inf=a;else p.iv[q.id]=a;if(a>=100)nameIt(p,q);return a-b}
/* 自分の得た情報を報せの文にする（段階が上がった時だけ「〜が分かった」） */
function gainMe(q,v){const me=meP();if(!me)return'';const b=inf(me,q),d=gain(me,q,v);if(!d)return'';const a=inf(me,q),up=ivName(a)!==ivName(b);return`（情報+${d}→${a}${up?`：${a>=100?`真名は${esc(q.c.name)}！`:ivName(a)+'が分かった'}`:''}）`}
const avgF=f=>!f?0:String(f).split('+').reduce((s,t)=>{const x=t.match(/^(\d+)D(\d+)$/i);return s+(x?x[1]*(+x[2]+1)/2:+t||0)},0);
function styleHint(c){const A=c.acts.filter(a=>a.kind==='atk');const me=A.filter(a=>a.fx.melee).length,ra=A.filter(a=>a.fx.ranged).length;
  const s=[me&&!ra?'近接主体':ra&&!me?'射撃主体':me>=ra?'近接寄り（射撃もある）':'射撃寄り（近接もある）'];
  if(c.armor>=8)s.push('守りが堅い');else if(c.eva>=65)s.push('身のこなしが軽い');if(A.some(a=>a.fx.sword))s.push('剣を使う');if(c.guts.length)s.push('しぶとい');return s.join('・')}
function npHint(c){const N=c.acts.filter(a=>a.kind==='atk'&&a.dmg&&(a.mp>=20||/宝具/.test(a.note))).sort((a,b)=>avgF(b.dmg)-avgF(a.dmg));if(!N.length)return'目立つ宝具の気配はない';
  const b=N[0],v=avgF(b.dmg);return`${v>=60?'対城級の':v>=35?'強力な':''}宝具を持つ（${b.fx.melee?'近接':'射撃'}${b.fx.sure||b.fx.noEva?'・必中':''}${N.length>1?`・ほかに${N.length-1}つ`:''}）`}
const knowsName=(p,q)=>p.me?q.tn:p.tk.has(q.id);
const knows=(p,q)=>p.me?q.known:p.kn.has(q.id);
const hearts=(n,m)=>'♥'.repeat(Math.max(0,n))+'♡'.repeat(Math.max(0,m-n));

async function loadMaps(){if(MAPS)return MAPS;let L=['fuyuki.json'];try{L=await(await fetch('maps/index.json',{cache:'no-cache'})).json()}catch(e){}
  MAPS=[];for(const f of L){try{const m=await(await fetch('maps/'+f,{cache:'no-cache'})).json();m.file=f;MAPS.push(m)}catch(e){}}return MAPS}

/* ---------- 準備 ---------- */
async function setup(){const c=$('#ctl'),R=E().ROSTER(),L=R.map((r,i)=>[r,i]).filter(([r])=>!r.boss);$('#board').innerHTML='';
  await loadMaps();if(!MAP)MAP=MAPS[0];
  c.innerHTML=`<h3>聖杯戦争サバイバル</h3><label>舞台</label><div class="btns two">${MAPS.map(m=>`<button class="btn pick${m===MAP?' on':''}" data-map="${esc(m.file)}"><b>${esc(m.name)}</b><small>${esc(m.note)}</small></button>`).join('')}</div>
  <label for="svname">マスターの名前</label><input id="svname" class="inp" maxlength="12" value="あなた">
  <label>立場</label><div class="btns two">${Object.entries(POS).map(([k,v],i)=>`<button class="btn pick${i?'':' on'}" data-pos="${k}"><b>${v.name}</b><small>${v.desc}（マスターの体力${v.mhp}）</small></button>`).join('')}</div>
  <label for="svme">召喚するサーヴァント（同じクラスは1騎まで。7騎目はイレギュラー）</label><select id="svme"><option value="-1">ランダム</option>${L.map(([r,i])=>`<option value="${i}">${esc(r.cls)}：${esc(r.name)}</option>`).join('')}</select>
  <div class="btns" style="margin-top:14px"><button class="btn main" data-s="go">召喚する</button><button class="btn" data-s="back"><b>戻る</b></button></div>`;
  let pos='gosanke';
  c.onclick=e=>{const mb=e.target.closest('[data-map]');if(mb){MAP=MAPS.find(m=>m.file===mb.dataset.map);c.querySelectorAll('[data-map]').forEach(x=>x.classList.toggle('on',x===mb));return}
    const pb=e.target.closest('[data-pos]');if(pb){pos=pb.dataset.pos;c.querySelectorAll('[data-pos]').forEach(x=>x.classList.toggle('on',x===pb));return}
    const t=e.target.closest('[data-s]');if(!t)return;c.onclick=null;if(t.dataset.s==='back')return E().title();
    const v=+$('#svme').value;start({me:v<0?L[Math.floor(Math.random()*L.length)][1]:v,pos,name:($('#svname').value||'あなた').trim()})}}

/* 7騎を選ぶ：剣弓槍騎術狂を1騎ずつ＋イレギュラー1騎（あなたの選んだ騎はその枠に入る） */
function pickServants(me){const R=E().ROSTER(),pool=R.map((r,i)=>i).filter(i=>!R[i].boss),mine=R[me];
  const out=[me],used=new Set([me]);
  for(const k of CLASSES.filter(k=>k!==mine.cls)){const c=shuffle(pool.filter(i=>R[i].cls===k&&!used.has(i)))[0];if(c!=null){out.push(c);used.add(c)}}
  const rest=shuffle(pool.filter(i=>!used.has(i)));while(out.length<7&&rest.length)out.push(rest.shift());return out}

async function start(o){await loadMaps();if(o.map)MAP=MAPS.find(m=>m.file===o.map||m.name===o.map)||MAP;if(!MAP)MAP=MAPS[0];const R=E().ROSTER(),sv=pickServants(o.me),seats=SEATS.slice();
  seats.splice(seats.indexOf(o.pos),1);shuffle(seats);seats.unshift(o.pos);
  const homes={};Object.entries(MAP.homes).forEach(([k,v])=>homes[k]=shuffle(v.slice()));
  SV={day:1,auto:!!o.auto,news:[],quiet:0,drop:[],me:{name:o.name||'あなた',pos:o.pos,fate:'pair'},ps:sv.map((i,k)=>{const pos=seats[k],home=homes[pos].shift();
    return{id:k,me:k===0,name:k===0?o.name||'あなた':POS[pos].title,pos,home,base:home,ws:POS[pos].ws,mhp:POS[pos].mhp,c:R[i],alive:true,known:k===0,tn:k===0,kn:new Set(),tk:new Set(),iv:{},inf:0,ally:null,cs:3,hp:R[i].hp*E().OPT.hpMul,mp:R[i].mp,gl:null,serious:0,stray:0}})};
  SV.news.push(`聖杯戦争が始まった。あなたは${esc(POS[o.pos].name)}のマスターとして「${esc(node(SV.ps[0].base).name)}」に拠点を構え、${esc(R[o.me].name)}を召喚した`);
  return day()}

/* ---------- 画面 ---------- */
function mapSVG(sel,tg){const me=meP(),W=MAP.w,H=MAP.h;
  const marks=id=>alive().filter(p=>p.base===id&&(p.me||p.known||p.ally)).map(p=>p.c.cls).join('');
  return`<svg class="map" viewBox="-10 -10 ${W+20} ${H+24}" role="img" aria-label="${esc(MAP.name)}の地図">
  ${MAP.edges.map(([a,b])=>{const A=node(a),B=node(b);return`<line x1="${A.x}" y1="${A.y}" x2="${B.x}" y2="${B.y}"/>`}).join('')}
  ${MAP.nodes.map(n=>{const m=marks(n.id),mine=me&&me.base===n.id;const t=tg&&tg.has(n.id),bt=(SV.bt||[]).includes(n.id),bq=SV.bounty!=null&&SV.ps[SV.bounty].alive&&SV.ps[SV.bounty].base===n.id&&(SV.ps[SV.bounty].known||SV.ps[SV.bounty].me),al=me&&me.ally&&me.ally.alive&&me.ally.base===n.id,fn=SV.finTold&&finalNode().id===n.id;
    return`${bt?`<text class="btx" x="${n.x-14}" y="${n.y-8}" aria-label="昨夜の戦場">⚔</text>`:''}${fn?`<text class="fnx" x="${n.x}" y="${n.y-28}">★決戦の地</text>`:''}<g class="nd k-${n.kind}${mine?' mine':''}${sel===n.id?' sel':''}${t?' tg':''}${bq?' bq':''}${al?' al':''}${fn?' fn':''}"${t?` data-n="${n.id}" role="button" tabindex="0" aria-label="${esc(n.name)}を選ぶ"`:''}>${t?`<circle class="hit" cx="${n.x}" cy="${n.y}" r="20"/>`:''}<circle cx="${n.x}" cy="${n.y}" r="${n.kind==='city'?6:9}"/>
  <text x="${n.x}" y="${n.y+21}">${esc(n.name)}</text>${m?`<text class="mk" x="${n.x}" y="${n.y-13}">${esc(m)}</text>`:''}${n.ley?`<text class="ley" x="${n.x+12}" y="${n.y+4}">${'◆'.repeat(n.ley)}</text>`:''}</g>`}).join('')}</svg>`}
const grail=()=>SV.ps.filter(p=>!p.alive).length,finalNode=()=>node(MAP.final)||MAP.nodes.filter(n=>n.kind!=='church').sort((a,b)=>b.ley-a.ley)[0];
/* 画面の開閉（朝の報せ・陣営）は localStorage に覚える */
const UIK='seihai-ui',ui=()=>{try{return JSON.parse(localStorage.getItem(UIK))||{}}catch(e){return{}}};
if(document.addEventListener)document.addEventListener('toggle',e=>{const d=e.target;if(!d||!d.dataset||!d.dataset.ui)return;const o=ui();o[d.dataset.ui]=d.open;try{localStorage.setItem(UIK,JSON.stringify(o))}catch(x){}},true);
/* 朝の報せ：種類ごとにアイコンを付け、あなたに関わる報せを目立たせる */
const NK=[[/密書|偵察|使い魔/,'偵','tl'],[/討伐令|監督役|警告/,'監','gd'],[/暗殺|傷を負|命を落|命を/,'暗','rd'],[/同盟|証文/,'盟','gd'],[/はぐれ|再契約|保護/,'契','tl'],[/夜|戦い|撃破|脱落|聖杯|退い|撤退/,'戦','rd']];
const newsHTML=()=>`<details class="news pnl" data-ui="news" ${ui().news===false?'':'open'}><summary><h3>${SV.ph==='day'?'今日の出来事':'朝の報せ'}<small>${SV.day}日目 ・ ${SV.news.length}件</small></h3></summary><div class="nws${SV.over?' all':''}">${SV.news.map((n,i)=>[n,i]).sort((a,b)=>/あなた/.test(b[0])-/あなた/.test(a[0])||a[1]-b[1]).map(([n])=>{const k=NK.find(([r])=>r.test(n))||[0,'報',''];return`<p class="nw ${k[2]}${/あなた/.test(n)?' me':''}"><i>${k[1]}</i><span>${n}</span></p>`}).join('')}</div></details>`;
function board(sel,tg){if(document.body)document.body.classList.add('sv');const ps=SV.ps,fate=SV.me.fate;let brk=false;const dc=p=>{if(p.alive)return'';const c=p.seen?' dead':' shatter';if(!p.seen)brk=true;p.seen=1;return c};const me=meP();
  const shp=p=>p.me||p.ally||!p.alive||(p.inf||0)>=25||SV.over;const mini=p=>{const kb=shp(p);return`<span class="rs${p.alive?'':' out'}${p.me?' me':''}${p.ally?' al':''}" title="${esc(p.me||p.tn||!p.alive?p.c.name:nm(p))}"><span class="sig${dc(p)}">${esc(p.c.cls)}</span>${p.alive&&kb?`<i style="width:${Math.round(p.hp/mx(p)*100)}%"></i>`:''}</span>`};
  $('#board').innerHTML=`<h3 style="margin:6px 0 8px">${SV.day}日目 ・ ${esc(MAP.name)} <span class="num" title="脱落した英霊の魂">聖杯 ${'●'.repeat(grail())}${'○'.repeat(Math.max(0,SV.ps.length-1-grail()))}</span></h3>
  ${SV.news.length?newsHTML():''}
  ${SV.over&&fate&&fate!=='pair'?`<p class="warn">聖杯戦争は終わった。あなたの最終順位は${SV.rank||'?'}位（${ps.length}組中）</p>`:fate==='drop'?'<p class="warn">あなたはサーヴァントを失い、教会に保護されている。はぐれサーヴァントが現れれば再契約できるかもしれない</p>':fate==='dead'?'<p class="warn">あなたは命を落とした</p>':''}
  ${mapSVG(sel,tg)}
  <details class="pnl lg" data-ui="legend" ${ui().legend?'open':''}><summary class="num">地図の見かた</summary><p class="num" style="margin:2px 0 6px">◆＝霊地の強さ ・ 文字＝分かっている拠点のクラス ・ 白い輪＝あなたの拠点 ・ 金の輪＝同盟相手 ・ 赤い輪＝討伐令 ・ ⚔＝昨夜の戦場 ・ 光る輪＝選べる地点（タップ） ・ 教会は戦闘禁止 ・ ♥＝マスターの体力</p></details>
  <details class="pnl ros" data-ui="roster" ${ui().roster?'open':''}><summary><b>陣営</b><span class="rsl">${ps.map(mini).join('')}</span>${me?`<span class="num">あなた HP${me.hp}/${mx(me)} ・ MP${me.mp} ・ 令呪${me.cs} ・ ${hearts(me.mhp,POS[me.pos].mhp)}</span>`:''}</summary>
  <div class="roster">${ps.map(p=>{const sh=p.me||p.tn||!p.alive,kb=p.me||p.known||p.ally,n=node(p.base);
  return`<div class="card row" style="${p.alive?'':'opacity:.7'}"><span class="sig">${esc(p.c.cls)}</span><div style="flex:1"><b>${esc(sh?p.c.name:nm(p))}</b>${p.me?' <span class="chip">あなた</span>':''}${p.ally?` <span class="chip">同盟${p.geis?'（証文）':''}${p.ally.me?'（あなた）':p.me||p.tn&&p.ally.tn?'：'+esc(p.ally.c.name):''}</span>`:''}${p.alive&&p.id===SV.bounty?' <span class="chip r">討伐令</span>':''}${p.serious?' <span class="chip">本気</span>':''}${p.stray&&p.alive&&kb?' <span class="chip r">はぐれ</span>':''}${p.alive?'':' <span class="chip r">脱落</span>'}
  <div class="num">${p.alive&&!sh?` <span class="chip">真名不明・情報${p.inf||0}</span>`:''}${p.alive&&p.warn?` <span class="chip r">警告${p.warn}</span>`:''}${p.alive&&kb?(p.stray?`マスター不在・拠点 ${esc(n.name)}`:`${esc(p.name)}（${esc(POS[p.pos].name)}）${hearts(p.mhp,POS[p.pos].mhp)}・拠点 ${esc(n.name)}${p.ws?`（工房Lv${p.ws}）`:''}`):p.alive?'拠点 不明':''}</div>
  ${p.alive&&!sh&&(p.inf||0)>=50?`<div class="num">戦い方：${esc(styleHint(p.c))}</div>`:''}${p.alive&&!sh&&(p.inf||0)>=75?`<div class="num">宝具：${esc(npHint(p.c))}</div>`:''}
  ${p.alive&&shp(p)?`<div class="num">HP${p.hp}/${mx(p)} ・ MP${p.mp}/${p.c.mp} ・ 令呪${p.cs}</div><div class="bar hp${p.hp<mx(p)*.3?' low':''}"><i style="width:${p.hp/mx(p)*100}%"></i></div>`:''}</div></div>`}).join('')}</div>
  ${SV.drop.length?`<p class="num" style="margin-top:8px">教会に保護されたマスター：${SV.drop.map(d=>esc(d.me?(d.name==='あなた'?'あなた':d.name+'（あなた）'):d.name)).join('・')}</p>`:''}</details>`;
  if(brk)setTimeout(()=>E().snd('break'),300)}
/* 地図をタップして選ぶ：選べる地点を光らせ、押すと下の同じ選択肢を押したことにする */
async function mapAsk(title,opts,sel,cfg){const tg=new Set(opts.filter(o=>o.nd&&!o.dis).map(o=>o.nd));board(sel,tg);const bd=$('#board');
  const pick=g=>{const i=opts.findIndex(o=>o.nd===g.dataset.n&&!o.dis),b=i>=0&&$(`#ctl [data-i="${i}"]`);if(b)b.click()};
  bd.onclick=e=>{const g=e.target.closest('[data-n]');if(g)pick(g)};bd.onkeydown=e=>{const g=e.target.closest&&e.target.closest('[data-n]');if(g&&(e.key==='Enter'||e.key===' ')){e.preventDefault();pick(g)}};
  const mp=bd.querySelector('svg.map');if(mp&&mp.scrollIntoView&&!SV.auto)mp.scrollIntoView({block:'start',behavior:'smooth'});
  const r=await ask(`${title}<small class="hint">地図の光る地点をタップ（下からも選べる）</small>`,opts,cfg);bd.onclick=bd.onkeydown=null;return r}
const ask=(t,o,c)=>E().ask(t,o,c);

/* ---------- マスターの生死 ---------- */
function masterHit(q,d,why){q.mhp-=d;SV.news.push(`${why}：${esc(q.me?'あなた':mn(q))}が傷を負った（体力${Math.max(0,q.mhp)}）`);
  if(q.mhp>0)return;SV.news.push(`${esc(q.me?'あなた':mn(q))}は命を落とした。サーヴァントははぐれとなった`);
  if(q.me){SV.me.fate='dead';q.me=false;q.known=q.tn=true}if(q.ally){q.ally.ally=null;q.ally=null}q.stray=1;q.strayD=0;q.cs=0;q.ws=0}
function servantDown(p){if(p.ally){p.ally.ally=null;p.ally=null}if(p.stray)return;
  SV.drop.push({name:p.name,pos:p.pos,cs:p.cs,mhp:p.mhp,me:p.me});if(p.me)SV.me.fate='drop'}
async function strays(){for(const p of alive().filter(x=>x.stray)){p.strayD++;
    if(!(p.c.cls==='弓'&&p.strayD<=SOLO)){p.hp-=Math.round(mx(p)*.2);if(p.hp<=0){p.hp=0;p.alive=false;SV.news.push(`はぐれの${esc(nm(p))}は魔力が尽きて消えた`);continue}}
    if(!SV.drop.length||Math.random()>.6)continue;const d=shuffle(SV.drop.slice()).sort((a,b)=>(b.me&&!SV.auto)-(a.me&&!SV.auto))[0];
    if(d.me&&!SV.auto){board();const r=await ask(`はぐれサーヴァント「${esc(p.c.name)}」（${esc(p.c.cls)}・HP${p.hp}/${mx(p)}）が契約を求めている。再契約する？`,[{id:'y',b:'再契約する',k:'main',s:'令呪1画を授かり、戦いに戻る'},{id:'n',b:'断る'}]);if(r!=='y'){SV.drop=SV.drop.filter(x=>x!==d||(d.no=(d.no||0)+1)<3);continue}}
    SV.drop=SV.drop.filter(x=>x!==d);Object.assign(p,{stray:0,me:!!d.me,name:d.name,pos:d.pos,mhp:Math.max(1,d.mhp),cs:Math.max(1,d.cs),ws:0});
    if(p.me){SV.me.fate='pair';p.known=p.tn=true}SV.news.push(`${esc(d.me?'あなた':d.name)}は、はぐれの${esc(sn(p))}と再契約した`)}}
/* 昼の暗殺：マスター自ら敵マスターを狙う。成功で体力−1、失敗すると40%で返り討ち */
function assassinate(p,q){const r=35+POS[p.pos].asn-q.ws*10-POS[q.pos].guard;learn(q,p);
  if(Math.random()*100<r){masterHit(q,1,`${p.me?'あなた':esc(mn(p))}の暗殺`);return true}
  SV.news.push(`${p.me?'あなたの':'ある'}暗殺は失敗した`);if(Math.random()<.4)masterHit(p,1,'暗殺の失敗、返り討ち');return false}

/* ---------- 同盟・裏切り・監督役 ---------- */
const trick=p=>{const P=(window.AI&&AI.persona||{})[p.c.name]||{};return P.trick!=null?P.trick:.3};
const accept=(q,from,b=0)=>Math.random()<b+.3+.4*(1-q.hp/mx(q))+(from.pos==='ippan'||q.pos==='ippan'?.2:0)-(alive().length<=3?.3:0);
function ally(a,b,geis){a.ally=b;b.ally=a;a.geis=b.geis=!!geis;learn(a,b);learn(b,a);nameIt(a,b);nameIt(b,a)}
function breakAlly(p,why){const q=p.ally;if(!q)return;p.ally=q.ally=null;p.geis=q.geis=false;if(why)SV.news.push(why)}
/* 同盟相手どうしは毎朝、知っている拠点を教え合う */
function share(){for(const p of alive().filter(x=>x.ally&&x.ally.alive)){const q=p.ally;alive().forEach(r=>{if(r===p)return;if(knows(q,r))learn(p,r);const d=(inf(q,r)-inf(p,r))/2;if(d>0)gain(p,r,d)})}} // 拠点と、情報値の差の半分を教え合う
/* CPUの外交：同盟を持ちかける（相手があなたなら尋ねる）／裏切る（姑息な性格ほど、相手が弱るほど、残りが少ないほど） */
async function diplomacy(){for(const p of shuffle(alive().filter(x=>!x.me&&!x.stray))){if(!p.alive)continue;
    if(p.ally){if(p.geis)continue;const q=p.ally,w=q.hp<mx(q)*.4?.2:0,r=.03+trick(p)*.12+w+(alive().length<=3?.25:0);
      if(Math.random()<r){breakAlly(p,q.me?`${esc(mn(p))}が同盟を破った！ 今夜、奇襲に来るかもしれない`:p.tn&&q.tn||SV.auto?`${esc(nm(p))}のマスターが${esc(nm(q))}との同盟を破った`:'どこかで同盟が崩れたらしい');p.betray=q}continue}
    if(alive().length<=3||Math.random()>.12+(p.hp<mx(p)*.6?.1:0))continue;
    const c=shuffle(alive().filter(q=>q!==p&&!q.ally&&!q.stray&&knows(p,q)&&p.betray!==q))[0];if(!c)continue;const gs=p.cs>=2&&Math.random()<.4;
    if(c.me&&!AU()){board();const r=await ask(`${esc(mn(p))}（${esc(POS[p.pos].name)}）から同盟の申し出が来た${gs?'。令呪1画を賭けた自己強制証文つき':''}`,[{id:'y',b:'受ける',k:'main',s:gs?'証文により、互いに裏切れない（最後の2組で契約は切れる）。戦わず、拠点を教え合い、同じ地点では共闘する':'互いに戦わず、拠点の情報を教え合う。同じ地点では共闘する。裏切られることもある'},{id:'n',b:'断る'}]);
      if(r==='y'){if(gs)p.cs--;ally(p,c,gs);SV.news.push(`${esc(p.c.name)}のマスターと同盟を結んだ${gs?'（自己強制証文）':''}`)}else SV.news.push('同盟の申し出を断った');continue}
    if(accept(c,p,gs?.2:0)){if(gs)p.cs--;ally(p,c,gs);if(SV.auto||p.tn||c.tn||c.me)SV.news.push(`${esc(nm(p))}と${esc(c.me?'あなた':nm(c))}のマスターが手を組んだ${gs?"（自己強制証文）":""}`)}}}
function warnP(p,why){if(!p.alive||p.stray)return;p.warn=(p.warn||0)+1;SV.news.push(`監督役：${why}。${esc(p.me?'あなた':mn(p))}に神秘の秘匿を守るよう警告した（${p.warn}回目）`);
  if(p.warn<2)return;if(SV.bounty==null&&alive().length>3){SV.bounty=p.id;alive().forEach(q=>{if(q!==p){learn(q,p);nameIt(q,p)}});SV.news.push(`監督役が討伐令を出した：秘匿を破り続ける${esc(p.me?'あなたの'+p.c.name:p.c.name)}（拠点「${esc(node(p.base).name)}」）。討ち取った者には令呪1画`)}
  else if(p.cs>0&&SV.bounty!==p.id){p.cs--;SV.news.push(`監督役が${esc(p.me?'あなた':mn(p))}の令呪1画を剥奪した（残り${p.cs}）`)}}
/* 魂食い：一般人から魔力を吸う。MP全回復・HP25%回復。35%で監督役に知られる */
function soulEat(p){p.mp=p.c.mp;p.hp=Math.min(mx(p),p.hp+Math.round(mx(p)*.25));if(p.me)SV.news.push('サーヴァントに街の人々から魔力を吸わせた（MP全回復・HP回復）');if(Math.random()<.35)warnP(p,`${p.me?'あなた':esc(sn(p))}の魂食いが発覚した`)}
/* 監督役：3日目以降、最も強い組に討伐令。討ち取った組に令呪1画 */
function overseer(){if(SV.bounty!=null&&SV.ps[SV.bounty].alive)return;SV.bounty=null;if(SV.day<3||alive().length<=3||Math.random()>.25)return;
  const t=alive().filter(p=>!p.stray).sort((a,b)=>(b.kills||0)-(a.kills||0)||b.hp/mx(b)-a.hp/mx(a))[0];if(!t)return;SV.bounty=t.id;alive().forEach(p=>{if(p!==t){learn(p,t);nameIt(p,t)}});
  SV.news.push(`監督役が討伐令を出した：${esc(t.me?'あなたの'+t.c.name:t.c.name)}（拠点「${esc(node(t.base).name)}」）。討ち取った者には令呪1画`)}

/* ---------- 昼 ---------- */
async function day(){SV.ph='am';if(end())return;const al=alive();
  al.filter(p=>!p.stray).forEach(p=>recover(p,.1,.1+node(p.base).ley*.1));
  await strays();if(end())return;share();overseer();await diplomacy();
  al.filter(p=>p.alive&&p.pos==='seido'&&!p.stray).forEach(p=>{const u=shuffle(alive().filter(q=>q!==p&&!(knows(p,q)&&knowsName(p,q))))[0];if(u){learn(p,u);if(p.me){const g=gainMe(u,50);SV.news.push(`監督役からの密書：${esc(sn(u))}の拠点は「${esc(node(u.base).name)}」${g}`)}else gain(p,u,50)}}); /* 密書は拠点＋情報値50 */
  const me=meP();
  if(SV.omk>0){SV.omk--;const why=!me?'':me.hp<mx(me)*.5?'HPが半分を切った':me.mhp<=1?'マスターの体力が残り1':SV.bounty===me.id?'あなたに討伐令が出た':alive().length<=2?'残り2騎になった':'';
    if(!me)SV.omk=0;else if(why){SV.omk=0;SV.news.push(`${why}ので、おまかせを止めた`)}else if(!SV.omk)SV.news.push('おまかせの3日間が終わった')}
  if(me&&!AU()){board();const foes=alive().filter(p=>!p.me&&p!==me.ally),reach2=within(me.base,2),movable=within(me.base,me.pos==='kyokai'?2:1).filter(n=>canBase(me,n)),d=dist(me.base);
    const tg=foes.filter(q=>q.known&&!q.stray&&d[q.base]<=2);
    const BK={id:'__back',b:'やめる',s:'行動を選び直す'};let id,t,gk;
    for(;;){board();id=await ask(`${SV.day}日目・昼：マスターの行動を1つ選ぶ`,[
      {id:'scout',ic:'偵',b:'使い魔で偵察',s:'2マス先までの地点を1つ調べ、そこを拠点にする組を見つける。情報値+20〜35（まれに真名まで分かる）'},
      {id:'rest',ic:'休',b:'休息',s:'HPを最大の40%、MPを60%、マスターの体力を1回復'},
      {id:'ws',ic:'工',b:'工房を強化',s:`拠点での防衛戦で装甲+2/Lv（キャスターは+4）。暗殺もされにくくなる。今Lv${me.ws}`,dis:me.ws>=3},
      {id:'mv',ic:'移',b:'拠点を移す',s:movable.length?`移れる先：${movable.map(n=>n.name).join('・')}（工房はLv0から）`:'移れる拠点がない',dis:!movable.length},
      {id:'asn',ic:'暗',b:'敵マスターを暗殺',k:'atk',s:tg.length?'2マス先までの、拠点の分かっている敵マスターを狙う。失敗すると返り討ちに遭うことも':'狙える相手がいない（偵察で拠点を突き止める）',dis:!tg.length},
      {id:'eat',ic:'食',b:'魂食い',k:'atk',s:'街の人々から魔力を吸う：MP全回復・HPを25%回復。35%で監督役に知られ警告（2度目で討伐令）'},
      {id:'betray',ic:'裏',b:'同盟を破って奇襲',k:'atk',s:me.geis?'自己強制証文により裏切れない':me.ally?`今夜、${esc(me.ally.c.name)}の拠点「${esc(node(me.ally.base).name)}」を奇襲する（先攻・相手は最初の被弾まで回避−20）`:'同盟相手がいない',dis:!me.ally||me.geis},
      {id:'omk',ic:'任',b:'おまかせ（3日）',s:me.hp<mx(me)*.5?'HPが半分を切っている間は任せられない':'昼の行動をCPUに任せ、夜は拠点で迎え撃つ（暗殺・魂食いはしない）。敵が来た・HPが半分を切った・討伐令・残り2騎などで止まる',dis:me.hp<mx(me)*.5||alive().length<=2},
      {id:'ally',ic:'盟',b:'同盟を持ちかける',s:'正体の分かっている相手と。成功すれば互いに戦わない。最後の2組で決裂',dis:!!me.ally||!foes.some(p=>p.known&&!p.stray)}],{cls:'cards',coach:'day',head:me.mhp<=1?'<p class="warn">マスターの体力が残り1。暗殺や留守の襲撃で命を落とす。「休息」で回復できる</p>':''});t=null;
    if(id==='scout')t=await mapAsk('どこを偵察する？',reach2.filter(n=>n.kind!=='church').map(n=>({id:n.id,nd:n.id,b:esc(n.name),s:esc(n.tip)})).concat([BK]));
    else if(id==='mv')t=await mapAsk('どこへ移る？',movable.map(n=>({id:n.id,nd:n.id,b:esc(n.name),s:`霊地${'◆'.repeat(n.ley)||'なし'} ・ ${esc(n.tip)}`})).concat([BK]));
    else if(id==='asn')t=await mapAsk('誰を狙う？',tg.map(q=>({id:String(q.id),nd:q.base,k:'atk',b:`${esc(q.c.name)}のマスター`,s:`${esc(POS[q.pos].name)}・体力${hearts(q.mhp,POS[q.pos].mhp)}・工房Lv${q.ws}・成功率${Math.max(5,35+POS[me.pos].asn-q.ws*10-POS[q.pos].guard)}%`})).concat([BK]));
    else if(id==='ally'){t=await ask('誰に同盟を持ちかける？',foes.filter(p=>p.known&&!p.stray).map(p=>({id:String(p.id),b:esc(sn(p)),s:`${esc(POS[p.pos].name)}・HP${p.hp}/${mx(p)}`})).concat([BK]));
      if(t!=='__back'){gk=await ask('どんな同盟にする？',[{id:'n',b:'口約束の同盟',s:'裏切られることもある'},{id:'g',b:'令呪1画を賭けて自己強制証文を結ぶ',s:'互いに裏切れない（最後の2組で切れる）。受けてもらいやすい（+20%）',dis:me.cs<1},BK]);if(gk==='__back')t='__back'}}
    else if(id==='betray')t=await ask(`${esc(me.ally.c.name)}のマスターとの同盟を破る？`,[{id:'y',k:'atk',b:'同盟を破って奇襲する',s:'今夜、相手の拠点を奇襲する。元には戻せない'},BK]);
    if(t!=='__back')break}
    SV.news=[];SV.ph='day';
    if(id==='rest'){recover(me,.4,.6);me.mhp=Math.min(POS[me.pos].mhp,me.mhp+1);SV.news.push('あなたは休息した')}
    if(id==='omk'){SV.omk=3;SV.news.push('3日間、行動をCPUに任せた')}
    if(id==='ws'){me.ws++;SV.news.push(`工房を強化した（Lv${me.ws}）`)}
    if(id==='scout'){const q=baseAt(t);
      if(q&&q!==me){learn(me,q);const sp=Math.random()<SCSP,was=q.tn;const g=sp?(nameIt(me,q),''):gainMe(q,SCV());SV.news.push(`偵察：「${esc(node(t).name)}」は${esc(sn(q))}（${q.stray?'マスター不在のはぐれ':esc(POS[q.pos].name)}）の拠点${sp&&!was?`。使い魔が決定的な場面を見た——真名は${esc(q.c.name)}！`:g}`)}else SV.news.push(`偵察：「${esc(node(t).name)}」に拠点を構える者はいない`)}
    if(id==='mv'){me.base=t;me.ws=0;SV.news.push(`拠点を「${esc(node(t).name)}」へ移した`)}
    if(id==='asn'){assassinate(me,SV.ps[+t])}
    if(id==='eat')soulEat(me);
    if(id==='betray'){const q=me.ally;breakAlly(me,`${esc(q.c.name)}のマスターとの同盟を破った`);me.betray=q}
    if(id==='ally'){const q=SV.ps[+t];
      const ok=accept(q,me,gk==='g'?.2:0);if(gk==='g')me.cs--;if(ok){ally(me,q,gk==='g');SV.news.push(`${esc(sn(q))}のマスターと同盟を結んだ${gk==='g'?'（自己強制証文）':''}`)}else SV.news.push(`${esc(sn(q))}のマスターは同盟を断った${gk==='g'?'（令呪は失われた）':''}`)}}
  else if(!(me&&SV.omk>0)){if(!SV.auto&&!SV.skip){board();const r=await ask(`${SV.day}日目：あなたは戦いを見守っている`,[{id:'n',b:'次の日へ',k:'main'},{id:'s',b:'決着まで飛ばす'}]);if(r==='s')SV.skip=1}SV.news=SV.news.filter(n=>/はぐれ|再契約|消えた|密書/.test(n)&&!/命を落とした/.test(n));SV.ph='day'}
  alive().filter(p=>(!p.me||AU())&&!p.stray).forEach(cpuDay);
  return night()}
function cpuDay(p){if(!p.alive||p.stray)return;const om=p.me&&!SV.auto;/* おまかせ中のあなたの組は、暗殺・魂食いをしない */if(!om&&p.mp<p.c.mp*.5&&(p.warn||0)<1&&Math.random()<trick(p)*.5){soulEat(p);return}if(p.hp<mx(p)*.5||p.mp<p.c.mp*.3||p.mhp<POS[p.pos].mhp-1){recover(p,.4,.6);p.mhp=Math.min(POS[p.pos].mhp,p.mhp+1);if(om)SV.news.push('（おまかせ）休息した');return}
  const r=Math.random(),d=dist(p.base),tg=alive().filter(q=>q!==p&&q!==p.ally&&!q.stray&&knows(p,q)&&d[q.base]<=2)[0];
  if(!om&&tg&&r<(p.pos==='seido'?.25:.1)){assassinate(p,tg);return}
  if(r<.45){const t=shuffle(within(p.base,2).filter(n=>n.kind!=='church'))[0],q=t&&baseAt(t.id);let g='';if(q&&q!==p){learn(p,q);if(Math.random()<SCSP)nameIt(p,q);else if(om)g=gainMe(q,SCV());else gain(p,q,SCV())}if(om&&t)SV.news.push(q&&q!==p?`（おまかせ）偵察：「${esc(t.name)}」は${esc(sn(q))}の拠点${g}`:`（おまかせ）偵察：「${esc(t.name)}」に拠点を構える者はいない`)}
  else if(r<.75&&p.ws<3){p.ws++;if(om)SV.news.push(`（おまかせ）工房を強化した（Lv${p.ws}）`)}
  else{const b=within(p.base,p.pos==='kyokai'?2:1).filter(n=>canBase(p,n)&&n.ley>node(p.base).ley)[0];if(b){p.base=b.id;p.ws=0;if(om)SV.news.push(`（おまかせ）拠点を「${esc(b.name)}」へ移した`)}else if(p.ws<3){p.ws++;if(om)SV.news.push(`（おまかせ）工房を強化した（Lv${p.ws}）`)}}}

/* ---------- 夜：宵と深夜の2回、全組が街を動く。同じ地点で出会ったら「仕掛ける／様子を見る／退く」。3陣営以上なら三つ巴 ---------- */
const PH=['宵','深夜'];
const persP=p=>{const P=(window.AI&&AI.persona||{})[p.c.name]||{};return{agg:P.agg!=null?P.agg:.5,caution:P.caution!=null?P.caution:.5}};
const hops=(a,b)=>dist(a)[b]||0,mvCost=(p,to)=>Math.round(p.c.mp*.04*Math.max(0,hops(p.at,to)-2)); // 3マス目からは遠出の消耗（1マスごとにMP4%）
/* CPUの行き先：知っている敵の拠点を狙う（弱い・情報の多い・討伐令の相手ほど）、なければ街を見回る */
function cpuDest(p,ph){if(!ph&&p.betray&&p.betray.alive){p.amb=p.betray;p.betray=null;return p.amb.base}if(!ph)p.betray=null;
  if(p.hp<mx(p)*.5&&!p.stray)return p.base;const{agg}=persP(p);
  if(Math.random()>((.3+.5*agg)*(SV.day<=2?.35:SV.day===3?.6:1)+(alive().length<=3?.3:0)+(p.stray?.3:0))*(ph?.45:1))return p.base;const d=dist(p.at);
  const sc=q=>q.hp/mx(q)+d[q.base]*.08-(q.id===SV.bounty?.4:0)-inf(p,q)/250,tg=alive().filter(q=>q!==p&&q!==p.ally&&knows(p,q)&&node(q.base).kind!=='church').sort((a,b)=>sc(a)-sc(b))[0];
  if(tg&&Math.random()<.75)return tg.base;
  const pt=shuffle(within(p.at,3).filter(n=>n.kind!=='church'&&n.id!==p.base))[0];return pt?pt.id:p.base}
/* CPUの構え：好戦的・元気・拠点・討伐令の相手なら仕掛ける。弱っていれば退く */
function cpuStance(p,F){const O=F.flat(),{agg,caution}=persP(p),hr=p.hp/mx(p);if(p.amb&&O.includes(p.amb))return'fight';
  if(hr<.35&&Math.random()<.4+caution*.4)return'flee';const oh=Math.min(...O.map(q=>q.hp/mx(q)));
  const f=(.05+.5*agg+(hr-.5)*.4+(1-oh)*.3+(p.at===p.base?.25:0)+(O.some(q=>q.id===SV.bounty)?.2:0)-(F.length>1?.15:0)+(O.some(q=>q.base===p.at)?.2:0))*(SV.day<=2?.6:1);
  return Math.random()<f?'fight':hr<.5&&Math.random()<.5?'flee':'watch'}
const facName=F=>F.map(p=>esc(nm(p))).join('・');
/* その地点の陣営：同じ地点にいる同盟相手どうしは一つの陣営 */
function factions(g){const F=[];for(const p of g){const f=F.find(f=>f.some(q=>q.ally===p));if(f)f.push(p);else F.push([p])}return F}
async function chooseMove(me,ph){const opts=[];const here=me.at;
  opts.push({id:here,nd:here,b:here===me.base?`拠点「${esc(node(here).name)}」で迎え撃つ`:`「${esc(node(here).name)}」に留まる`,s:here===me.base?`工房Lv${me.ws}の守りで戦える`:'動かずに様子をうかがう'});
  if(here!==me.base)opts.push({id:me.base,nd:me.base,b:`拠点「${esc(node(me.base).name)}」へ戻る`,s:`工房Lv${me.ws}の守り${mvCost(me,me.base)?`・MP−${mvCost(me,me.base)}`:''}`});
  const d=dist(here);for(const n of MAP.nodes.filter(n=>n.kind!=='church'&&n.id!==here&&n.id!==me.base).sort((a,b)=>d[a.id]-d[b.id])){const q=baseAt(n.id),c=mvCost(me,n.id);
    opts.push({id:n.id,nd:n.id,k:q&&q.known&&q!==me.ally?'atk':'',b:`${esc(n.name)}へ`,s:`${d[n.id]}マス先${c?`・MP−${c}`:''} ・ ${q&&(q.known||q===me.ally)?(q===me.ally?'同盟相手の拠点':`${esc(sn(q))}の拠点（工房Lv${q.ws}）`):esc(n.tip)}`})}
  return mapAsk(`${SV.day}日目・${PH[ph]}：サーヴァントをどこへ向かわせる？`,opts,here,{coach:'night',head:`<p class="num">${ph?'宵の戦いのあと、もう一度動ける。':'今夜は宵と深夜の2回動ける。'}同じ地点で出会えば、仕掛けるか様子を見るか退くかを選ぶ。3マス目からは遠出でMPを使う</p>${me.mhp<=2?`<p class="warn">マスターの体力が残り${me.mhp}。拠点を離れて留守を襲われると体力−2</p>`:''}`})}
async function myStance(me,F,n){const O=F.filter(f=>!f.includes(me)),mine=F.find(f=>f.includes(me));
  const desc=O.map(f=>f.map(q=>{const v=inf(me,q);return`<b>${esc(sn(q))}</b>${q.tn?'':`（情報${v}：${ivName(v)}まで）`}${v>=25||q.tn?` HP${q.hp}/${mx(q)}`:''}${q.base===n.id?' ・ ここが拠点':''}`}).join('＋')).join('<br>');
  board(n.id);return ask(`${SV.day}日目・${PH[SV.ph2]}「${esc(n.name)}」：${O.length>1?'三つ巴——':''}敵と出会った`,[
    {id:'fight',k:'atk',b:'仕掛ける',s:O.length>1?'その場の全員との乱戦になる':'戦う'},
    {id:'watch',b:'様子を見る',s:'誰も仕掛けなければ、にらみ合って情報を得る（情報+15）。仕掛けられれば戦う'},
    {id:'flee',b:'退く',s:`逃げ切れば戦わずに済む（成功率${fleeRate(mine,O.flat())}%）。失敗すると戦いに巻き込まれる`,dis:SV.fin}],{head:`${n.id===me.base?'<p class="warn">あなたの拠点に敵が来た（工房の守りで戦える）</p>':''}<p>${desc}</p>`})}
const fleeRate=(F,O)=>Math.max(20,Math.min(90,60+(Math.max(...F.map(p=>p.c.sp))-Math.max(...O.map(q=>q.c.sp)))*5));
/* 1つの地点の遭遇を解決する。戦いになれば三つ巴まで */
async function encounter(n,g,ph){const F=factions(g);if(F.length<2)return null;const me=meP();
  F.forEach(f=>F.forEach(h=>{if(f!==h)f.forEach(p=>h.forEach(q=>{learn(p,q);if(!(p.me&&!SV.auto))gain(p,q,ENC)}))}));
  const myF=F.find(f=>f.some(p=>p.me));let ig='';if(myF&&!SV.auto)ig=F.filter(f=>f!==myF).flat().map(q=>{const t=gainMe(q,ENC);return t?`。${esc(q.c.cls)}のサーヴァント${t}`:''}).join('');
  const st=new Map();for(const f of F){const lead=f.find(p=>p.me&&!AU())||f[0];const O=F.filter(h=>h!==f);st.set(f,SV.fin?'fight':lead.me&&!AU()?await myStance(lead,F,n):cpuStance(lead,O))}
  const att=F.filter(f=>st.get(f)==='fight');
  if(!att.length){F.forEach(f=>F.forEach(h=>{if(f!==h)f.forEach(p=>h.forEach(q=>gain(p,q,ENC)))}));
    SV.news.push(`${SV.day}日目・${PH[ph]}「${esc(n.name)}」：${F.map(facName).join(' と ')}が出会ったが、にらみ合いのまま別れた${myF&&!SV.auto?'（にらみ合いで情報+15）':''}`);return{bt:false}}
  const fled=[],stay=[];for(const f of F){if(st.get(f)!=='flee'){stay.push(f);continue}const r=fleeRate(f,att.flat());if(Math.random()*100<r){fled.push(f);f.forEach(p=>p.at=p.base)}else{stay.push(f);SV.news.push(`${facName(f)}は「${esc(n.name)}」から退こうとしたが、逃げ切れなかった`)}}
  if(fled.length)SV.news.push(`${SV.day}日目・${PH[ph]}「${esc(n.name)}」：${fled.map(facName).join('・')}は戦いを避けて退いた`);
  if(stay.length<2)return{bt:false};
  const am=stay.flat().find(p=>p.amb&&stay.flat().includes(p.amb))||null;
  await fight(stay,n,am);if(am)SV.news.push(`${SV.day}日目・${PH[ph]}：${esc(nm(am))}が元同盟相手を奇襲した`);
  const dead=T=>T.filter(p=>!p.alive),out=stay.flat().filter(p=>!p.alive),live=stay.filter(f=>f.some(p=>p.alive));
  SV.news.push(`${SV.day}日目・${PH[ph]}「${esc(n.name)}」：${stay.flat().some(p=>p.back)?'（拠点へ引き返して迎撃）':''}${stay.length>2?'三つ巴——':stay.some(f=>f.length>1)?'共闘——':''}${stay.map(facName).join(' 対 ')} → ${!live.length?'相打ち':live.length===1&&stay.length-1===stay.filter(f=>dead(f).length===f.length).length?`${facName(live[0].filter(p=>p.alive))}の勝利`:'決着つかず、退いた'}${out.length?`。${facName(out)}は脱落`:''}${ig}`);
  stay.flat().forEach(p=>p.back=0);return{bt:true}}
async function night(){const al=alive(),me=meP();const fin=al.length===2?finalNode():null;SV.fin=!!fin;SV.bt=[];let any=false;al.forEach(p=>{p.at=p.base;p.amb=null});
  if(fin&&!SV.finTold){SV.finTold=1;SV.news.push(`残り2騎。聖杯は満ちようとしている——監督役が最後の決戦の地を告げた：「${esc(fin.name)}」`)}
  for(let ph=0;ph<(fin?1:2);ph++){SV.ph2=ph;const L=alive();if(L.length<2)break;
    if(fin){if(me&&me.alive&&!AU()){board(fin.id);await ask(`${SV.day}日目・夜：最後の決戦`,[{id:'n',b:`「${esc(fin.name)}」へ向かう`,k:'atk',s:'聖杯を賭けた最後の戦い。退くことはできない'}])}L.forEach(p=>p.at=fin.id)}
    else{let mine=null;const m=meP();
      if(m&&!AU()){if(!ph&&m.betray){m.amb=m.betray.alive?m.betray:null;m.betray=null}mine=m.amb&&!ph?m.amb.base:await chooseMove(m,ph)}
      const to=new Map(L.map(p=>[p,p.me&&!AU()?mine:p.me&&!SV.auto?p.base:cpuDest(p,ph)])); /* おまかせ中は拠点で迎え撃つ */
      if(!ph)for(const p of L.filter(x=>x.ally&&(!x.me||SV.auto)&&to.get(x)===x.base&&x.hp>=mx(x)*.5)){const q=p.ally,t=baseAt(to.get(q));if(to.get(q)!==q.base&&t&&t!==p&&Math.random()<.5)to.set(p,to.get(q))} // 同盟相手の出撃に加勢
      for(const p of L){const t=to.get(p);if(t==null||t===p.at)continue;const c=mvCost(p,t);if(c){p.mp=Math.max(0,p.mp-c)}p.at=t}}
    /* 拠点に敵が来たのに、主が他所で誰とも会っていなければ、引き返して迎え撃つ */
    const hostile=(p,q)=>p!==q&&p.ally!==q;
    for(const q of alive().filter(q=>q.at!==q.base&&!q.stray)){const here=alive().some(x=>x.at===q.at&&hostile(x,q)),home=alive().some(x=>x.at===q.base&&hostile(x,q));if(home&&!here){q.at=q.base;q.back=1}}
    const raidT=[],met=new Set(); /* 退いて拠点へ戻った組が、同じ刻にもう一度出会わないように */
    for(const n of MAP.nodes){if(n.kind==='church')continue;const g=alive().filter(p=>p.at===n.id&&!met.has(p));if(!g.length)continue;g.forEach(p=>met.add(p));
      const r=await encounter(n,g,ph);if(r&&r.bt){SV.bt.push(n.id);any=true}
      const own=alive().find(q=>q.base===n.id&&q.at!==n.id&&!q.stray);if(own)alive().filter(p=>p.at===n.id&&hostile(p,own)).forEach(p=>raidT.push([p,own]))}
    /* 主の留守の拠点に乗り込んだサーヴァントは、マスターを直接狙う（工房Lvごとに−10%） */
    const done=new Set();for(const [p,q] of raidT){if(!p.alive||!q.alive||q.stray||done.has(q))continue;done.add(q);any=true;SV.bt.push(q.base);learn(q,p);if(Math.random()*100<70-q.ws*10-POS[q.pos].guard)masterHit(q,2,`${esc(nm(p))}が主の留守の「${esc(node(q.base).name)}」を襲撃`);else SV.news.push(`${esc(nm(p))}が「${esc(node(q.base).name)}」を襲ったが、工房の守りに阻まれた`)}
    if(end()){SV.fin=false;return}}
  alive().forEach(p=>{p.amb=null;p.at=p.base});SV.fin=false;
  if(!any){SV.news.push(`${SV.day}日目・夜：戦いは起きなかった`);if(SV.day>=3&&++SV.quiet>=2){SV.quiet=0;alive().forEach(p=>alive().forEach(q=>q!==p&&learn(p,q)));SV.news.push('監督役が全マスターの拠点を通達した。戦いを促している')}}else SV.quiet=0;
  if(SV.me.fate!=='pair'&&!SV.rank)SV.rank=alive().length+1;
  if(SV.me.fate!=='pair'&&!SV.auto&&SV.told!==SV.me.fate){SV.told=SV.me.fate;board();await ask(SV.me.fate==='drop'?'サーヴァントを失った。あなたは教会に保護された':'あなたは命を落とした',[{id:'n',b:SV.me.fate==='drop'?'教会で再起を待つ':'残りの戦いを見届ける',k:'main'}])}
  const gn=grail();if(gn>(SV.gn||0)){SV.news.push(`聖杯に英霊の魂が注がれた（${gn}/${SV.ps.length-1}）`);SV.gn=gn}
  SV.day++;if(SV.day>40){SV.over=true;return}return day()}

/* 戦闘：エンジンの陣営戦（三つ巴なら3陣営）。拠点の主には工房の守り（装甲+2/Lv、キャスターは+4/Lv） */
function fighter(p,n){const m=E().F(p.c,!p.me||AU());m.cs=p.cs;m.hp=p.hp;m.mp=Math.min(p.mp,p.c.mp);if(p.gl)m.gl=p.gl.slice();
  if(p.base===n.id&&p.ws>0)m.states['P:工房（防衛）']={left:Infinity,fx:{armorUp:p.ws*(p.c.cls==='術'?4:2)}};return m}
function fight(TS,n,amb){const ps0=TS.flat();if(SV.omk>0&&ps0.some(p=>p.me)){SV.omk=0;SV.news.push('敵が来たので、おまかせを止めた')} /* 自分の戦いは自分で */const ps=ps0,watch=ps.some(p=>p.me)&&!AU();
  const tOf=p=>TS.findIndex(T=>T.includes(p));ps.forEach(a=>ps.forEach(b=>{if(tOf(a)!==tOf(b)){learn(a,b);learn(b,a)}}));
  return new Promise(res=>{const M=new Map(),P=new Map(),np=new Set();ps.forEach(p=>{const m=fighter(p,n);m.team=tOf(p);M.set(p,m);P.set(m,p)});
    ps.forEach(p=>{const m=M.get(p);m.tnk=new Set(ps.filter(q=>M.get(q).team!==m.team&&knowsName(p,q)).map(q=>M.get(q)))});
    const first=amb?M.get(amb):null;if(amb&&amb.amb&&M.get(amb.amb))M.get(amb.amb).fat=20;
    const mask=new Map(watch?ps.filter(q=>!q.me&&!q.tn&&!(meP()&&meP().ally===q)).map(q=>[q.c.name,`${q.c.cls}のサーヴァント`]):[]);
    const onNP=m=>{const p=P.get(m);np.add(p);ps.forEach(q=>{const o=M.get(q);if(o.team===m.team)return;o.tnk.add(m);
        if(nameIt(q,p)&&watch){g.mask.delete(p.c.name);E().log(`真名看破——${esc(p.c.cls)}のサーヴァントの正体は${esc(p.c.name)}！`,'sp');E().say(m,'看破');E().draw()}})};
    const g={f:ps.map(p=>M.get(p)),over:false,cur:null,sim:!watch,surv:true,first,final:alive().length<=2,maxRd:SV.day<=2?5:0,mask,onNP,opt:{...E().OPT},done:(k,rd)=>{
      ps.forEach(p=>{const m=M.get(p);p.cs=m.cs;p.hp=Math.min(mx(p),Math.max(0,m.hp));p.mp=Math.max(0,m.mp);p.gl=m.gl;
        if(p.hp<=0||m.lost||(!m.fled&&k!=null&&!g.retreat&&m.team!==k)){p.alive=false;servantDown(p)}});
      /* 戦った相手の情報：1ラウンドごとに+5（最大40） */
      const iv=Math.min(40,(rd||1)*RDV);ps.forEach(a=>ps.forEach(b=>{if(tOf(a)!==tOf(b))gain(a,b,iv)}));
      for(const q of ps.filter(q=>!q.alive)){const p=ps.filter(p=>p.alive&&tOf(p)!==tOf(q)).sort((u,v)=>(v.me?1:0)-(u.me?1:0))[0];if(!p)continue;
        p.kills=(p.kills||0)+1;if(q.id===SV.bounty&&!p.stray){p.cs++;SV.bounty=null;SV.news.push(`討伐令を果たした${esc(nm(p))}のマスターに、監督役から令呪1画が与えられた`)}}
      /* 近くに拠点を持つ組の使い魔が戦いを見ていた：情報+10、宝具を撃った者は真名が知れる */
      for(const q of alive().filter(q=>!ps.includes(q)&&!q.stray&&dist(q.base)[n.id]<=1)){const seen=[...np].filter(p=>nameIt(q,p));ps.forEach(p=>gain(q,p,WIT));if(q.me&&seen.length)SV.news.push(`使い魔が「${esc(n.name)}」の戦いを目撃した：${seen.map(p=>`${esc(p.c.cls)}のサーヴァントの真名は${esc(p.c.name)}`).join('、')}`)}
      if(n.kind==='city')ps.forEach(p=>warnP(p,`人目のある「${n.name}」で戦った`));
      E().setG(null);res(k)}};
    E().setG(g);if(watch){$('#board').innerHTML=`<p class="num" style="margin:4px 0 6px">${SV.day}日目・${SV.fin?'決戦':PH[SV.ph2||0]} ・ ${esc(n.name)}${g.f.some(m=>m.states['P:工房（防衛）'])?' ・ 拠点の防衛戦':''}${TS.length>2?' ・ 三つ巴':ps.length>2?' ・ 共闘':''}</p>`+E().boardHTML();E().draw()}E().run()})}
 
function end(){const al=alive();if(al.length===2&&al[0].ally===al[1]){al[0].ally=al[1].ally=null;SV.news.push('残り2組。同盟は決裂した')}
  if(al.length>1)return false;SV.over=true;SV.ps.forEach(p=>p.known=p.tn=true);if(SV.auto)return true;const w=al[0];board();
  E().recSurv(!!(w&&w.me),w&&w.me?1:SV.rank||0);
  if(w){const g=document.createElement('div');g.className='grail';g.setAttribute('role','dialog');g.innerHTML=`<div class="cup"></div><h2>聖杯顕現</h2><p>${w.me?`${esc(SV.me.name)}と${esc(w.c.name)}が、最後の1組として聖杯を手にした`:`聖杯は${esc(w.c.name)}${w.stray?'':'のマスター'}の手に渡った`}</p><p class="num">${SV.day}日目 ・ タップで閉じる</p>`;g.onclick=()=>g.remove();document.body.appendChild(g);E().snd(w.me?'win':'lose')}
  (async()=>{if(w&&w.me){const k=await ask(`満ちた聖杯が目の前にある。何を願う？`,Object.entries(WISH).map(([k,v])=>({id:k,b:v[0],s:v[1]})));document.querySelectorAll('.grail').forEach(g=>g.remove());SV.news.push(WISH[k][2].replace('{s}',esc(w.c.name)).replace('{m}',esc(SV.me.name)));board()}
  ask(w&&w.me?`聖杯を手にした——${esc(SV.me.name)}と${esc(w.c.name)}の勝利`:w&&w.stray?`最後に残ったのは主なきサーヴァント、${esc(w.c.name)}だった`:`聖杯を手にしたのは${w?esc(w.c.name)+'のマスター':'誰もいない'}`,[{id:'again',b:'もう一度召喚する',k:'main'},{id:'menu',b:'タイトルへ'}]).then(r=>{document.querySelectorAll('.grail').forEach(g=>g.remove());r==='again'?setup():E().title()})})();return true}
const WISH={flesh:['サーヴァントの受肉','英霊を現世に留める','聖杯の光が{s}を包み、英霊は確かな肉体を得た。{m}と{s}の新しい日々が始まる'],
  own:['自分の願いを叶える','万能の願望機に、マスター自身の願いを託す','{m}の願いは聖杯に聞き届けられた。その代償を知る者は、まだいない'],
  break:['聖杯を破壊する','この戦いを二度と繰り返させない','{s}の一撃が聖杯を砕いた。街を覆っていた魔力の霧が晴れ、聖杯戦争は終わりを告げた']};

window.Survival={setup,start,SV:()=>SV};
}
