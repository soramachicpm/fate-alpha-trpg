/* 戦闘エンジンと画面。キャラは chars/*.txt のパレットと、画面から追加したパレットから読み込む */
{
const $=s=>document.querySelector(s);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let G=null,ROSTER=[];
const OPT={a:0,b:1,ctl:'a',hpMul:1,fat:false};
const KEY='seihai-custom-palettes';
const loadCustom=()=>{try{return JSON.parse(localStorage.getItem(KEY))||{}}catch(e){return{}}};
const saveCustom=o=>{try{localStorage.setItem(KEY,JSON.stringify(o))}catch(e){}};

/* ---------- ダイス ---------- */
const wait=ms=>(G&&G.sim)?Promise.resolve():new Promise(r=>setTimeout(r,ms));
const avg=f=>!f?0:f.split('+').reduce((s,t)=>{const x=t.match(/^(\d+)D(\d+)$/i);return s+(x?x[1]*(+x[2]+1)/2:+t||0)},0);
function roll(f){let t=0;const p=[];f.split('+').forEach(s=>{const x=s.match(/^(\d+)D(\d+)$/i);if(x){const r=[];for(let i=0;i<+x[1];i++)r.push(1+Math.floor(Math.random()*+x[2]));t+=r.reduce((a,b)=>a+b,0);p.push(`[${r.join(',')}]`)}else{t+=+s||0;p.push(s)}});return{t,s:`${f} ＞ ${p.join('+')} ＞ ${t}`}}
const log=(h,c='')=>{if(G&&G.sim)return;const l=$('#log');if(!l)return;const p=document.createElement('p');p.className=c;p.innerHTML=h;l.appendChild(p);l.scrollTop=l.scrollHeight};
function ccb(rt,name){const v=1+Math.floor(Math.random()*100);const r=v<=rt?(v<=5?'sp':'ok'):(v>=96?'fb':'ng');
  log(`<span class="cmd">CCB&lt;=${rt} 【${esc(name)}】</span> (1D100&lt;=${rt}) ＞ ${v} ＞ <b class="${r}">${{sp:'決定的成功（スペシャル）',ok:'成功',ng:'失敗',fb:'致命的失敗'}[r]}</b>`);return r}
const good=r=>r==='ok'||r==='sp';

/* ---------- 状態と計算 ---------- */
const opp=m=>G.f[0]===m?G.f[1]:G.f[0];
const act=m=>Object.values(m.states).filter(s=>s.left>0);
const has=(m,k)=>act(m).some(s=>s.fx[k]);
const sum=(m,k)=>act(m).reduce((t,s)=>t+(+s.fx[k]||0),0);
const inState=(m,n)=>!!(m.states[n]&&m.states[n].left>0);
const cost=(m,a)=>a.fx.mpAll?m.mp:(a.kind==='atk'&&has(m,'free'))?0:m.half?Math.ceil(a.mp/2):a.mp;
const rate=(m,r)=>r+sum(m,'rateUp');
const rng=(m,a)=>a?(a.fx.copy?(m.last&&m.last.r):a.fx.ranged?'ranged':a.fx.melee?'melee':null):null;
const evaR=(d,a,k)=>d.c.eva+sum(d,'evaUp')+(rng(d,k)==='ranged'?sum(d,'evaRanged'):0)+(d.tmp.eva&&d.tmp.eva.left>0?d.tmp.eva.v:0)+sum(d,'rateUp')-sum(a,'oppDef')-d.fat;
const soR=(d,a)=>d.c.so+sum(d,'rateUp')-sum(a,'oppDef');
const formula=(m,o,a)=>{if(a.fx.copy)return o.last?o.last.f:null;let f=a.dmg;a.vars.forEach(v=>{if(inState(m,v.state))f=v.f});return f};
const isNormal=a=>a.kind==='atk'&&a.mp===0&&!a.fx.copy;
const mult=(m,a)=>isNormal(a)?Math.max(1,...act(m).map(s=>s.fx.normalX||1)):1;
const plus=m=>(m.tmp.dmg||0)+sum(m,'dmgPlus');
const can=(m,o,a)=>!!a&&cost(m,a)<=m.mp&&!(a.fx.mpAll&&m.mp<=0)&&!(a.once&&m.used[a.name])&&!(a.kind==='buff'&&a.stateName&&inState(m,a.stateName))&&!(a.kind==='atk'&&!formula(m,o,a));
function desc(m,o,a){const p=[];if(a.kind==='atk'){if(a.fx.copy)p.push(o.last?`コピー：${o.last.n}（${o.last.f}）`:'相手が攻撃するとコピーできる');else p.push(formula(m,o,a));const x=mult(m,a);if(x>1)p.push(`×${x}`)}
  const l=Palette.labels(a.fx).filter(s=>!/^状態/.test(s));if(l.length)p.push(l.join('・'));if(a.once)p.push('戦闘中1回');return p.join(' ・ ')}
function applyFx(m,a){const f=a.fx;if(f.turns)m.states[a.stateName]={left:f.turns+(a.kind==='atk'?1:0),fx:f};
  if(f.shield)m.shield=f.shield;if(f.halfNext)m.halfNext=1;if(f.evaUp&&!f.turns)m.tmp.eva={v:f.evaUp,left:2};if(f.dmgPlus&&!f.turns)m.tmp.dmg=(m.tmp.dmg||0)+f.dmgPlus}

/* ---------- 画面部品 ---------- */
const bar=(v,m,k)=>`<div class="bar ${k}${k==='hp'&&v/m<.3?' low':''}"><i style="width:${Math.max(0,Math.min(100,v/m*100))}%"></i></div>`;
function card(m){const o=opp(m);const ch=Object.entries(m.states).filter(([,s])=>s.left>0).map(([n,s])=>`<span class="chip">${esc(n)} 残${s.left}T</span>`).join('');
  return`<div class="card${G.cur===m?' turn':''}"><div class="row"><span class="sig">${esc(m.c.cls)}</span><div><div class="num">${m.ai?'AI':'あなた'} ・ SP${m.c.sp}</div><h3>${esc(m.c.name)}</h3></div></div>
  <div class="num" style="margin-top:8px">HP ${m.hp}/${m.max}</div>${bar(m.hp,m.max,'hp')}<div class="num">MP ${m.mp}/${m.c.mp}</div>${bar(m.mp,m.c.mp,'mp')}
  ${m.shield>0?`<div class="num">シールド ${m.shield}</div>${bar(m.shield,100,'sh')}`:''}<div class="num">装甲${m.c.armor} ・ 回避${evaR(m,o)} ・ 相殺${soR(m,o)}</div>
  ${ch}${m.tmp.eva&&m.tmp.eva.left>0?`<span class="chip">回避+${m.tmp.eva.v}</span>`:''}${m.tmp.dmg?`<span class="chip">ダメージ+${m.tmp.dmg}</span>`:''}${m.half||m.halfNext?'<span class="chip r">MP半減</span>':''}${m.fat?`<span class="chip r">回避疲労 −${m.fat}</span>`:''}</div>`}
function draw(){if(!G||G.sim)return;const c=$('#cards');if(c)c.innerHTML=card(G.f[0])+card(G.f[1])}
function ask(title,opts){return new Promise(res=>{$('#ctl').innerHTML=`<h3>${title}</h3><div class="btns">${opts.map((o,i)=>`<button class="btn ${o.k||''}" data-i="${i}" ${o.dis?'disabled':''}><b>${o.b}</b>${o.s?`<small>${o.s}</small>`:''}</button>`).join('')}</div>`;
  $('#ctl').onclick=e=>{const t=e.target.closest('[data-i]');if(!t||t.disabled)return;$('#ctl').onclick=null;$('#ctl').innerHTML='<p class="lead">処理中…</p>';res(opts[+t.dataset.i].id)}})}

/* ---------- 戦闘処理 ---------- */
function damage(o,v){if(o.shield>0&&v>0){const s=Math.min(o.shield,v);o.shield-=s;v-=s;log(`シールドが${s}を受け止めた（残り${o.shield}）`,'ok')}
  if(v>0){const b=o.hp;o.hp=Math.max(0,o.hp-v);o.fat=0;log(`${esc(o.c.name)} HP ${b} → ${o.hp}`,'dmg')}if(o.hp<=0)G.over=true;draw()}
async function buff(m,a){const c=cost(m,a),r=ccb(rate(m,a.rate),a.name);
  if(good(r)){if(r!=='sp')m.mp-=c;else if(c)log('スペシャル：MP消費なし','sp');applyFx(m,a);if(a.once)m.used[a.name]=1;log(`${esc(a.name)}：${esc(Palette.labels(a.fx).join('・')||'発動')}`,'ok')}else log('不発。MPは消費しない','ng');draw()}
async function attack(m,o,a,counter){const f=formula(m,o,a),c=counter?0:cost(m,a),rg=rng(o,a);
  const r=ccb(rate(m,a.rate),a.name);await wait(m.ai?350:150);
  if(!good(r)){log('攻撃は外れた（MPは消費しない）','ng');return}
  if(r!=='sp')m.mp-=c;else if(c)log('スペシャル：MP消費なし','sp');
  if(a.fx.selfLost&&!counter)m.lost=1;
  applyFx(m,a);if(!a.fx.copy)m.last={n:a.name,f,r:rg};
  let sure=(a.fx.sure&&!a.fx.turns)||has(m,'sure'),dbl=false;const noSo=!!a.fx.noSo;
  if(r==='sp'){const ch=m.ai?((!sure&&evaR(o,m,a)>=50)?'sure':'dbl'):await ask('スペシャル！ 効果を選ぶ',[{id:'dbl',b:'威力2倍',s:'ダメージを2倍にする'},{id:'sure',b:'必中',s:'相手は回避できない',dis:sure}]);
    if(ch==='dbl'){dbl=true;log('スペシャル効果：威力2倍','sp')}else{sure=true;log('スペシャル効果：必中','sp')}}
  if(sure&&has(o,'antiSure')){sure=false;log('必中無効化により、必中が消えた','ok')}
  draw();const x=mult(m,a)*(dbl?2:1),exp=avg(f)*x+plus(m);
  const opts=[{id:'eva',b:`回避（${evaR(o,m,a)}%）`,s:sure?'必中のため回避できない':'成功でダメージ0。スペシャルでカウンター',dis:sure},{id:'so',b:`相殺（${soR(o,m)}%）`,s:noSo?'相殺不可':`成功でダメージ −（装甲${o.c.armor}+${o.c.sd}）`,dis:noSo}];
  const par=o.c.parry&&rg==='melee'&&!sure;if(par)opts.push({id:'par',b:`パリィ（${o.c.parry}%）`,s:'近接攻撃のみ。成功でダメージ0'});
  let dc=(sure&&noSo)?'none':o.ai?aiDef(o,m,sure,noSo,exp,a,par):await ask(`${esc(m.c.name)}の「${esc(a.name)}」が来る！ 防御を選ぶ`,opts);
  await wait(o.ai?350:100);let red=o.c.armor,lab='装甲';
  if(dc==='eva'){const rr=ccb(evaR(o,m,a),'回避');if(good(rr)){log(`${esc(o.c.name)}は回避した！`,'ok');if(G.opt.fat)o.fat+=15;if(rr==='sp'&&!counter){log('回避スペシャル：カウンター発生！','sp');await counterAtk(o,m)}draw();return}}
  else if(dc==='par'){const rr=ccb(o.c.parry,'パリィ');if(good(rr)){log(`${esc(o.c.name)}はパリィで受け流した！`,'ok');draw();return}}
  else if(dc==='so'){const rr=ccb(soR(o,m),'相殺');if(good(rr)){const d=roll(`${o.c.armor}+${o.c.sd}`);log(`<span class="cmd">【相殺判定】</span> ${d.s}`);red=d.t;lab='相殺'}}
  const dm=roll(f),p=plus(m),v=dm.t*x+p;
  log(`<span class="cmd">【ダメージ：${esc(a.name)}】</span> ${dm.s}${x>1?` ×${x}`:''}${p?` +${p}`:''}`);
  const fin=Math.max(0,v-red);log(`${lab}で −${red} ＞ <b>${fin}ダメージ</b>`,'dmg');damage(o,fin)}
async function attackL(m,o,a,counter){await attack(m,o,a,counter);if(m.lost&&m.hp>0){m.hp=0;G.over=true;log(`${esc(m.c.name)}は力を使い果たし、消滅した`,'dmg');draw()}}
async function counterAtk(m,o){const l=m.c.acts.filter(a=>a.kind==='atk'&&cost(m,a)===0&&formula(m,o,a));if(!l.length)return;
  const id=m.ai?l.sort((x,y)=>avg(formula(m,o,y))*mult(m,y)-avg(formula(m,o,x))*mult(m,x))[0].name:await ask('カウンター：MPを使わない技を選ぶ',l.map(a=>({id:a.name,b:esc(a.name),s:esc(desc(m,o,a)),k:'atk'})));
  await attack(m,o,m.c.acts.find(a=>a.name===id),true)}
function aiDef(o,m,sure,noSo,exp,a,par){const pv=par?o.c.parry/100:0,Lp=(1-pv)*Math.max(0,exp-o.c.armor);if(sure)return'so';if(noSo)return par&&pv>evaR(o,m,a)/100?'par':'eva';const e=evaR(o,m,a)/100,s=Math.min(1,soR(o,m)/100),ar=o.c.armor,sa=ar+avg(o.c.sd);
  const Le=(1-e)*Math.max(0,exp-ar),Ls=s*Math.max(0,exp-sa)+(1-s)*Math.max(0,exp-ar);return par&&Lp<Math.min(Le,Ls)?'par':Le<Ls?'eva':'so'}

/* ---------- CPU ---------- */
const bestAtk=(m,o)=>m.c.acts.filter(a=>a.kind==='atk'&&can(m,o,a)&&!(a.fx.selfLost&&(m.hp>m.max*.25||avg(formula(m,o,a))-o.c.armor<o.hp+o.shield))).sort((x,y)=>avg(formula(m,o,y))*mult(m,y)*y.rate-avg(formula(m,o,x))*mult(m,x)*x.rate)[0];
function helper(m,o){return{A:k=>m.c.acts.find(a=>a.name.includes(k)),can:a=>can(m,o,a),cost:a=>cost(m,a),inState,avg,log,
  tryB:async k=>{const a=m.c.acts.find(x=>x.kind==='buff'&&x.name.includes(k));if(a&&can(m,o,a)){await buff(m,a);await wait(400);return true}return false}}}
async function aiTurn(m,o){await wait(500);const H=helper(m,o),pb=AI.playbooks[m.c.name];let atk=null;
  if(pb)atk=await pb(m,o,H);
  else for(const a of m.c.acts.filter(x=>x.kind==='buff')){const f=a.fx;if(can(m,o,a)&&(f.sure||f.normalX||f.rateUp||f.antiSure||f.free||(f.shield&&m.shield<=0))){await buff(m,a);await wait(400)}}
  if(!atk||!can(m,o,atk))atk=bestAtk(m,o);
  if(!pb&&atk){const pw=m.c.acts.find(x=>x.kind==='buff'&&x.fx.dmgPlus&&can(m,o,x));if(pw&&m.mp>=cost(m,atk)+cost(m,pw)&&atk.mp>0){await buff(m,pw);await wait(400)}}
  if(atk&&can(m,o,atk))await attackL(m,o,atk);else log(`${esc(m.c.name)}は様子を見た`)}
async function playerTurn(m,o){while(!G.over){const ops=m.c.acts.map(a=>({id:a.name,k:a.kind,dis:!can(m,o,a),b:`${a.kind==='buff'?'［バフ］':''}${esc(a.name)}`,s:esc(`${rate(m,a.rate)}% ・ MP${cost(m,a)} ・ ${desc(m,o,a)}`)}));
  ops.push({id:'__end',b:'ターン終了',s:'攻撃せずに終える'});
  const id=await ask('あなたのターン：バフは何回でも、攻撃すると終了',ops);if(id==='__end')return;const a=m.c.acts.find(x=>x.name===id);
  if(a.kind==='buff')await buff(m,a);else{await attackL(m,o,a);return}}}

/* ---------- ターン進行 ---------- */
async function turn(m,o){G.cur=m;m.half=m.halfNext;m.halfNext=0;draw();log(`${esc(m.c.name)}のターン`,'sys');if(m.half)log('反動：このターンの全行動MP半減');
  if(m.ai)await aiTurn(m,o);else await playerTurn(m,o);if(G.over)return;
  for(const au of m.c.autos){if(au.state&&!inState(m,au.state))continue;const r=roll(au.f),v=Math.max(0,r.t-o.c.armor);log(`<span class="cmd">【${esc(au.key)}】</span> ${r.s} − 装甲${o.c.armor} ＞ <b>${v}</b>`,'dmg');damage(o,v);if(G.over)return}
  for(const [n,s] of Object.entries(m.states)){s.left--;if(s.left<=0)delete m.states[n]}
  if(m.tmp.eva){m.tmp.eva.left--;if(m.tmp.eva.left<=0)delete m.tmp.eva}m.tmp.dmg=0;m.half=0;draw()}
async function run(){const g=G,order=[...G.f].sort((a,b)=>b.c.sp-a.c.sp);log(`${esc(order[0].c.name)}（SP${order[0].c.sp}）が先攻`,'sys');
  for(let rd=1;!g.over&&G===g&&rd<=60;rd++){g.rd=rd;log(`— ラウンド${rd} —`,'sys');for(const m of order){if(g.over)break;await turn(m,opp(m));await wait(250)}}
  if(G!==g)return;const w=G.f.find(x=>x.hp>0)||G.f[0];const draw60=!g.over||!G.f.some(x=>x.hp>0);if(g.sim){g.done(draw60?null:G.f.indexOf(w),g.rd);return}
  G.cur=null;draw();log(draw60?(g.over?'相打ち':'60ラウンドで決着つかず'):`${esc(w.c.name)}の勝利`,'sys');
  const r=await ask(draw60?'引き分け':`決着：${esc(w.c.name)}の勝利`,[{id:'again',b:'同じ設定でもう一戦',k:'main'},{id:'menu',b:'設定に戻る'}]);r==='again'?start():menu()}
function F(c,ai){return{c,ai,hp:c.hp*OPT.hpMul,max:c.hp*OPT.hpMul,mp:c.mp,shield:c.shield||0,states:{},tmp:{},used:{},half:0,halfNext:0,last:null,fat:0}}
function start(){const A=ROSTER[OPT.a],B=ROSTER[OPT.b];G={f:[F(A,OPT.ctl!=='a'),F(B,OPT.ctl!=='b')],over:false,cur:null,opt:{...OPT}};
  $('#board').innerHTML='<div class="grid2" id="cards"></div><div class="log" id="log" aria-live="polite"></div>';draw();run()}
async function simulate(){const N=500,w=[0,0];let rds=0,q=0,dr=0;$('#simres').innerHTML='<p class="lead">計算中…</p>';await new Promise(r=>setTimeout(r,30));
  for(let i=0;i<N;i++){await new Promise(res=>{G={f:[F(ROSTER[OPT.a],true),F(ROSTER[OPT.b],true)],over:false,cur:null,sim:true,opt:{...OPT},done:(k,rd)=>{if(k===null)dr++;else w[k]++;rds+=rd;if(rd<=2)q++;res()}};run()})}
  G=null;const A=ROSTER[OPT.a].name,B=ROSTER[OPT.b].name;
  $('#simres').innerHTML=`<div class="card" style="margin-top:12px"><b>AI同士 ${N}戦（HP×${OPT.hpMul}・回避疲労${OPT.fat?'あり':'なし'}）</b><div class="num" style="margin-top:6px">${esc(A)} 勝率 ${(w[0]/N*100).toFixed(1)}% ・ ${esc(B)} 勝率 ${(w[1]/N*100).toFixed(1)}%${dr?` ・ 引き分け ${dr}`:''}<br>平均 ${(rds/N).toFixed(1)}ラウンドで決着 ・ 2ラウンド以内の決着 ${(q/N*100).toFixed(1)}%</div></div>`}

/* ---------- 設定画面 ---------- */
function menu(){G=null;$('#board').innerHTML='';const c=$('#ctl');const sel=(id,v)=>`<select id="${id}">${ROSTER.map((r,i)=>`<option value="${i}"${i===v?' selected':''}>${esc(r.name)}</option>`).join('')}</select>`;
  c.innerHTML=`<div class="grid2"><div><label for="sa">キャラA</label>${sel('sa',OPT.a)}</div><div><label for="sb">キャラB</label>${sel('sb',OPT.b)}</div></div>
  <label>操作</label><div class="btns three"><button class="btn pick${OPT.ctl==='a'?' on':''}" data-p="ctl:a"><b>Aを操作</b></button><button class="btn pick${OPT.ctl==='b'?' on':''}" data-p="ctl:b"><b>Bを操作</b></button><button class="btn pick${OPT.ctl==='ai'?' on':''}" data-p="ctl:ai"><b>AI同士で観戦</b></button></div>
  <label>バランス調整</label><div class="btns three"><button class="btn pick${OPT.hpMul===1?' on':''}" data-p="hp:1"><b>HP×1</b><small>パレットのまま</small></button><button class="btn pick${OPT.hpMul===3?' on':''}" data-p="hp:3"><b>HP×3</b><small>一撃で終わりにくい</small></button><button class="btn pick${OPT.fat?' on':''}" data-p="fat"><b>回避疲労 ${OPT.fat?'あり':'なし'}</b><small>回避成功ごとに次の回避−15%</small></button></div>
  <div class="btns" style="margin-top:14px"><button class="btn main" data-p="go">戦闘開始</button><button class="btn" data-p="sim"><b>バランス検証</b><small>AI同士500戦して勝率を出す</small></button><button class="btn" data-p="add"><b>パレットからキャラを追加</b><small>ココフォリアのパレットを貼り付ける</small></button></div>
  <div id="simres"></div><h3 style="margin-top:22px">登録キャラ</h3><div class="roster">${ROSTER.map((r,i)=>`<div class="card row"><span class="sig">${esc(r.cls)}</span><div style="flex:1"><b>${esc(r.name)}</b>${r.custom?' <span class="chip">追加</span>':''}<div class="num">HP${r.hp} MP${r.mp} 装甲${r.armor} SP${r.sp} 回避${r.eva} ・ 技${r.acts.length}</div></div><button class="btn small" data-p="edit:${i}">中身</button></div>`).join('')}</div>`;
  const rd=()=>{OPT.a=+$('#sa').value;OPT.b=+$('#sb').value};
  c.onclick=e=>{const t=e.target.closest('[data-p]');if(!t)return;rd();const[p,v]=t.dataset.p.split(':');
    if(p==='go'){c.onclick=null;start()}else if(p==='sim')simulate();else if(p==='add')editor('');else if(p==='edit')editor(ROSTER[+v].src);
    else{if(p==='ctl')OPT.ctl=v;if(p==='hp')OPT.hpMul=+v;if(p==='fat')OPT.fat=!OPT.fat;menu()}}}
const TEMPLATE=`//=== ステータス ===
名前:クー・フーリン クラス:槍 HP:45 MP:50 装甲:4 SP:20 回避:60

//=== 攻撃 ===
CCB<={回避} 【回避】
CCB<=80 【相殺】
{装甲}+1D8+5 【相殺判定】
CCB<=80 【槍術】
2D10+1D8 【ダメージ：槍術】`;
function report(ch){const warn=[];if(!ch.hp)warn.push('ステータス行（HP:〇〇）が見つからない');if(!ch.acts.some(a=>a.kind==='atk'))warn.push('攻撃技が1つもない');
  return`<div class="card" style="margin-top:12px"><div class="row"><span class="sig">${esc(ch.cls)}</span><div><h3>${esc(ch.name)}</h3><div class="num">HP${ch.hp} MP${ch.mp} 装甲${ch.armor} SP${ch.sp} 回避${ch.eva} 相殺${ch.so} 相殺判定 装甲+${esc(ch.sd)}${ch.shield?` 初期シールド${ch.shield}`:''}</div></div></div>
  ${warn.map(w=>`<p class="warn">${w}</p>`).join('')}
  <table class="stack"><thead><tr><th>技</th><th>種類</th><th>成功率</th><th>MP</th><th>ダメージ</th><th>読み取った効果</th></tr></thead><tbody>${ch.acts.map(a=>`<tr><td>${esc(a.name)}</td><td>${a.kind==='atk'?'攻撃':'バフ'}${a.once?'・1回':''}</td><td class="r">${a.rate}%</td><td class="r">${a.mp}</td><td>${esc(a.fx.copy?'コピー':a.dmg||'—')}${a.vars.map(v=>`<br><span class="num">${esc(v.state)}中：${esc(v.f)}</span>`).join('')}</td><td>${Palette.labels(a.fx).map(l=>`<span class="chip">${esc(l)}</span>`).join('')}${a.fx.unknown.map(u=>`<span class="chip r" title="読めなかった">？${esc(u)}</span>`).join('')}</td></tr>`).join('')}</tbody></table>
  ${ch.autos.map(au=>`<p class="num">自動発動：${esc(au.key)} ${esc(au.f)}（${esc(au.state||'常時')}の間、ターン終了時）</p>`).join('')}
  ${ch.skipped.length?`<p class="num" style="margin-top:8px">読み飛ばした行</p><ul class="skip">${ch.skipped.map(s=>`<li>${esc(s)}</li>`).join('')}</ul>`:''}
  <p class="num" style="margin-top:8px"><span class="chip r">？</span> の効果は自動では動きません。演出だけの言葉ならそのままで大丈夫です。動かしたい効果は個別に組み込みます。</p></div>`}
function editor(src){G=null;$('#board').innerHTML='';const c=$('#ctl');let parsed=null;const cu=loadCustom();
  c.innerHTML=`<h3>パレットからキャラを追加</h3><p class="lead">先頭に「名前:〇〇 クラス:〇 HP:〇〇 MP:〇〇 装甲:〇 SP:〇〇 回避:〇〇」の1行を入れて、ココフォリアのパレットをそのまま貼り付けます。</p>
  <textarea id="pt" rows="14" spellcheck="false">${esc(src||TEMPLATE)}</textarea>
  <div class="btns" style="margin-top:10px"><button class="btn main" data-e="parse">読み込む</button><button class="btn" data-e="save" id="sv" disabled><b>保存して登録</b><small>このブラウザに保存</small></button><button class="btn" data-e="back"><b>戻る</b></button></div><div id="rep"></div>`;
  const doParse=()=>{parsed=Palette.parse($('#pt').value);$('#rep').innerHTML=report(parsed)+(cu[parsed.name]?`<div class="btns" style="margin-top:8px"><button class="btn" data-e="del"><b>追加した「${esc(parsed.name)}」を削除</b></button></div>`:'');$('#sv').disabled=false};
  if(src)doParse();
  c.onclick=e=>{const t=e.target.closest('[data-e]');if(!t||t.disabled)return;const p=t.dataset.e;
    if(p==='parse')doParse();else if(p==='back')menu();
    else if(p==='save'){doParse();cu[parsed.name]=$('#pt').value;saveCustom(cu);boot()}
    else if(p==='del'){delete cu[parsed.name];saveCustom(cu);boot()}}}
async function boot(){let texts=[];try{const list=await(await fetch('chars/index.json')).json();texts=await Promise.all(list.map(async f=>(await fetch('chars/'+f)).text()))}catch(e){}
  const all=new Map();texts.forEach(t=>{const c=Palette.parse(t);all.set(c.name,c)});Object.values(loadCustom()).forEach(t=>{const c=Palette.parse(t);c.custom=1;all.set(c.name,c)});
  ROSTER=[...all.values()];if(!ROSTER.length){$('#ctl').innerHTML='<p class="warn">キャラを読み込めませんでした。</p>';editor('');return}
  OPT.a=Math.min(OPT.a,ROSTER.length-1);OPT.b=Math.min(OPT.b,ROSTER.length-1);menu()}
window.__test={Palette,ROSTER:()=>ROSTER,OPT,F,run,setG:g=>{G=g},boot};
boot();
}
