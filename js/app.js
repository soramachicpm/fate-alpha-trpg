/* 戦闘エンジンと画面。キャラは chars/*.txt のパレットと、画面から追加したパレットから読み込む */
{
const $=s=>document.querySelector(s);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let G=null,ROSTER=[];
const OPT={a:0,b:1,ctl:'a',hpMul:2,fat:false,np:'full'};
const KEY='seihai-custom-palettes';
const loadCustom=()=>{try{return JSON.parse(localStorage.getItem(KEY))||{}}catch(e){return{}}};
const saveCustom=o=>{try{localStorage.setItem(KEY,JSON.stringify(o))}catch(e){}};
/* 戦績（このブラウザに保存）。c：キャラ別の勝敗（あなたが操作した対戦）、sv：サバイバルの回数・優勝・最高順位 */
const RKEY='seihai-records';
const loadRec=()=>{let r=null;try{r=JSON.parse(localStorage.getItem(RKEY))}catch(e){}r=r||{};r.c=r.c||{};r.sv=r.sv||{runs:0,wins:0,best:0};return r};
const saveRec=r=>{try{localStorage.setItem(RKEY,JSON.stringify(r))}catch(e){}};
function recBattle(n,k){const r=loadRec(),c=r.c[n]=r.c[n]||{w:0,l:0,d:0};c[k]++;saveRec(r)}
function recSurv(win,rank){const r=loadRec();r.sv.runs++;if(win)r.sv.wins++;if(rank&&(!r.sv.best||rank<r.sv.best))r.sv.best=rank;saveRec(r)}

/* ---------- ダイス ---------- */
const wait=ms=>(G&&G.sim)?Promise.resolve():new Promise(r=>setTimeout(r,ms*.6));
const avg=f=>!f?0:f.split('+').reduce((s,t)=>{const x=t.match(/^(\d+)D(\d+)$/i);return s+(x?x[1]*(+x[2]+1)/2:+t||0)},0);
function roll(f){let t=0;const p=[];f.split('+').forEach(s=>{const x=s.match(/^(\d+)D(\d+)$/i);if(x){const r=[];for(let i=0;i<+x[1];i++)r.push(1+Math.floor(Math.random()*+x[2]));t+=r.reduce((a,b)=>a+b,0);p.push(`[${r.join(',')}]`)}else{t+=+s||0;p.push(s)}});return{t,s:`${f} ＞ ${p.join('+')} ＞ ${t}`}}
const log=(h,c='')=>{if(G&&G.sim)return;if(!c&&/^<span class="cmd">【/.test(h))c='dice';const l=$('#log');if(!l)return;const p=document.createElement('p');p.className=c;p.innerHTML=h;l.appendChild(p);l.scrollTop=l.scrollHeight};
function ccb(rt,name,spx=0){const v=1+Math.floor(Math.random()*100);const r=v<=rt?(v<=5+spx?'sp':'ok'):(v>=96?'fb':'ng');
  const lb={sp:'決定的成功（スペシャル）',ok:'成功',ng:'失敗',fb:'致命的失敗'}[r];log(`<span class="full"><span class="cmd">CCB&lt;=${rt} 【${esc(name)}】</span> (1D100&lt;=${rt}) ＞ ${v} ＞ </span><span class="short">【${esc(name)}】 </span><b class="${r}">${lb}</b>`,'roll');diceFx(rt,v,r,name,spx);return r}
const good=r=>r==='ok'||r==='sp';
const sumL=(t,g)=>log(t,'sum'+(g?' g':''));

/* ---------- 状態と計算 ---------- */
const opp=m=>G.f[0]===m?G.f[1]:G.f[0];
const act=m=>Object.values(m.states).filter(s=>s.left>0);
const has=(m,k)=>act(m).some(s=>s.fx[k]);
const sum=(m,k)=>act(m).reduce((t,s)=>t+(+s.fx[k]||0),0);
const prod=(m,k)=>act(m).reduce((t,s)=>t*(s.fx[k]||1),1);
const inState=(m,n)=>!!(m.states[n]&&m.states[n].left>0);
const stateLike=(m,k)=>Object.keys(m.states).find(n=>m.states[n].left>0&&n.includes(k));
const isNP=a=>a.kind==='atk'&&(a.mp>=20||/宝具/.test(a.note));
/* 間合い（G.dist：far/near）。近接技は近い時だけ、射撃は近いと命中−10。宝具は1ターン溜めてから解放（m.charge） */
const far=()=>!!(G&&G.dist==='far'),distPen=(o,a)=>G&&G.dist==='near'&&rng(o,a)==='ranged'?10:0;
const ready=(m,a)=>!isNP(a)||!!(m.charge&&m.charge.a===a)||(a.fx.sword&&has(m,'free')); // UBW中の剣の投影は溜め不要
const chant=(m,a)=>a.kind==='buff'&&!!a.fx.free&&!(m.charge&&m.charge.a===a); // 固有結界（攻撃MP0のバフ）は1ターン詠唱してから
const mvRate=(m,o)=>Math.max(20,Math.min(90,(far()?60:50)+(m.c.sp-o.c.sp)*5));
const snd=n=>{if(G&&G.sim)return;if(window.SFX)SFX.play(n)};
const meF=()=>G&&G.f?(G.f.find(x=>!x.ai)||G.f[0]):null,side=m=>m===meF()?'bot':'top';
function bump(el,c){if(!el||!el.classList)return;el.classList.remove(c);void el.offsetWidth;el.classList.add(c)}
function pop(m,t,k){if(!G||G.sim)return;const l=$('#fxl');if(!l||!G.f)return;const d=document.createElement('div');d.className='pop '+(k||'');d.style.left=(44+Math.random()*12)+'%';d.style.top=side(m)==='top'?'6%':'70%';d.textContent=t;l.appendChild(d);setTimeout(()=>d.remove(),1400);
  if(k==='dmg'){const big=Math.abs(parseInt(t))>=m.max*.25;snd(big?'big':'hit');bump($('#s-'+side(m)),'hit');if(big)bump($('#arena'),'flash')}else if(t==='溜め'||t==='詠唱')snd('charge')}
/* CCBの1D100ゲージ。成功域（緑）・スペシャル域（金）・ファンブル域（赤）に針が止まる */
function diceFx(rt,v,r,name,spx){if(!G||G.sim)return;const z=$('#dz');if(!z||!z.style)return;const R=Math.max(0,Math.min(100,rt));z.style.width=R+'%';$('#ds').style.width=Math.min(R,5+spx)+'%';
  const n=$('#dneedle');n.style.transition='none';n.style.left='0%';void n.offsetWidth;n.style.transition='';n.style.left=(v-.5)+'%';$('#dn').textContent=`${name}　${v} / ${rt}`;const b=$('#dr');b.className=r;b.textContent={sp:'スペシャル',ok:'成功',ng:'失敗',fb:'ファンブル'}[r];snd('dice');setTimeout(()=>snd(r),330)}
/* 大技の演出。FX[技名] に関数を足せば技ごとのアニメーションにできる（今は共通の帯） */
const FX={};
const FXR=[[/^領域展開/,'domain']];
Object.assign(FX,{'約束された勝利の剣':'beam','日輪よ、死に随え':'beam','我が麗しき父への叛逆':'beam','天地乖離す開闢の星':'spiral','虚式「茈」':'spiral','突き穿つ死翔の槍':'spear','偽・螺旋剣':'spear','騎英の手綱':'spear','射殺す百頭':'cut','世界を断つ斬撃':'cut','アンリミテッドブレイドワークス':'ubw'});
const fxKind=a=>FX[a.base||a.name]||FX[a.name]||(FXR.find(([r])=>r.test(a.name))||[])[1];
function fxEl(l,c,st){const e=document.createElement('div');e.className='fx '+c;for(const[k,v]of Object.entries(st||{}))e.style.setProperty(k,v);l.appendChild(e);setTimeout(()=>e.remove(),2400);return e}
const FXF={
  beam:(l,m)=>{const t=side(m)==='top';fxEl(l,'beam',{top:'4%',height:'92%','--o':t?'top':'bottom'});setTimeout(()=>bump($('#arena'),'flash'),500);return wait(1500)},
  spear:(l,m)=>{const t=side(m)==='top';fxEl(l,'spear',{'--a':t?'-46%':'100%','--b':t?'60%':'-6%'});setTimeout(()=>snd('slash'),300);return wait(900)},
  spiral:(l)=>{fxEl(l,'spiral');setTimeout(()=>{bump($('#s-top'),'hit');bump($('#s-bot'),'hit')},700);return wait(1700)},
  cut:(l)=>{for(let i=0;i<9;i++)setTimeout(()=>{fxEl(l,'cut',{top:(15+Math.random()*70)+'%','--r':(Math.random()*70-35)+'deg'});snd('slash')},i*110);return wait(1300)},
  ubw:(l)=>{fxEl(l,'dusk');for(let i=0;i<16;i++)setTimeout(()=>fxEl(l,'sword',{left:(4+Math.random()*92)+'%',height:(18+Math.random()*25)+'%'}),200+i*60);return wait(2000)},
  domain:(l,m,a)=>{fxEl(l,'domain');const k=fxEl(l,'kanji');k.textContent=a.name.replace(/^領域展開[：:]/,'');return wait(1900)}};
async function npFx(m,a){if(!G||G.sim)return;const l=$('#fxl');if(!l)return;snd('np');const k=fxKind(a);if(typeof k==='function')return k(l,m,a);
  const d=document.createElement('div');d.className='banner';d.innerHTML=`<small>${esc(m.c.name)}・${a.kind==='atk'?'宝具解放':'発動'}</small>${esc(a.base||a.name)}`;l.appendChild(d);
  await Promise.all([k&&FXF[k]?FXF[k](l,m,a):null,wait(1300)]);d.remove()}
function cost(m,a){if(a.fx.mpAll)return m.mp;if(a.kind==='atk'&&has(m,'free')&&(!isNP(a)||a.fx.sword))return 0; // UBW中のMP0：宝具は剣の投影（剣タグ）だけ

  let c=a.mp;if(a.fx.mpAlt&&stateLike(m,a.fx.mpAlt.k))c=a.fx.mpAlt.mp;else if(isNP(a)&&has(m,'npHalf'))c=Math.ceil(c/2);
  if(m.half)c=Math.ceil(c/2);if(c>0&&has(m,'mpTenth'))c=Math.max(1,Math.floor(c/10));return c}
const rate=(m,r,atk)=>r+sum(m,'rateUp')+(atk?sum(m,'hitUp')+(m.tmp.hit||0):0)-m.pen;
const hitR=(m,o,a)=>rate(m,a.rate,1)-distPen(o,a);
const rng=(m,a)=>a?(a.fx.copy?(m.last&&m.last.r):a.fx.ranged?'ranged':a.fx.melee?'melee':null):null;
const missile=(d,k)=>!!k&&(k.fx.copy?!!(d.last&&d.last.mi):!!k.fx.missile); // 矢よけは投擲・遠距離武器（飛び道具）だけ
const own=(k,key)=>k&&!k.fx.turns?(+k.fx[key]||0):0; // 攻撃そのものに付いた効果（状態にならないもの）
const evaR=(d,a,k)=>d.c.eva+sum(d,'evaUp')+(missile(d,k)?sum(d,'evaRanged'):0)+(d.tmp.eva&&d.tmp.eva.left>0?d.tmp.eva.v:0)+sum(d,'rateUp')+sum(d,'defUp')-sum(a,'oppDef')-sum(a,'oppEva')-own(k,'oppDef')-own(k,'oppEva')-d.fat-d.pen;
const soR=(d,a,k)=>d.c.so+sum(d,'rateUp')+sum(d,'defUp')-sum(a,'oppDef')-sum(a,'oppSo')-own(k,'oppDef')-own(k,'oppSo')-d.pen;
const arm=(d,k)=>{const v=d.c.armor+sum(d,'armorUp');return k&&k.fx.ignArmor?0:k&&k.fx.halfArmor?Math.floor(v/2):v};
function sdF(d){for(const [s,f] of Object.entries(d.c.sdVars||{})){const n=stateLike(d,s);if(n){const up=String(d.states[n].fx.armorUp||''),t=f.split('+'),i=t.indexOf(up);if(up&&i>=0)t.splice(i,1);return t.join('+')}}return d.c.sd}
const formula=(m,o,a)=>{if(a.fx.copy)return o.last&&o.last.sw?o.last.f:null; // トレース・オンは剣・剣技だけ
let f=a.dmg;(a.vsVars||[]).forEach(v=>{if(v.names.some(n=>o.c.name.includes(n)))f=v.f});a.vars.forEach(v=>{if(inState(m,v.state))f=v.f});return f};
const isNormal=a=>a.kind==='atk'&&a.mp===0&&!a.fx.copy;
const cutF=(o,a)=>act(o).reduce((t,s)=>t*(a&&isNP(a)&&s.fx.cutNP?s.fx.cutNP:(s.fx.cut||1)),1); // 特殊装甲：宝具は軽減が弱い
const HEALMAX=3; // 手番を使う回復は戦闘中3回まで
const isJutsu=a=>/術式|解|捌|斬撃|竈|蒼|赫|茈/.test(a.name);
const mult=(m,a)=>(isNormal(a)?Math.max(1,...act(m).map(s=>s.fx.normalX||1)):1)*(isJutsu(a)?prod(m,'jutsuX'):1);
const sumOn=m=>!!(m.sum&&m.sum.hp>0&&inState(m,m.sum.state)); // 顕現中の使い魔（リカ）
const mpAvail=m=>m.mp+(sumOn(m)&&m.sum.mpPay?m.sum.mp:0);
function pay(m,c){if(c>0&&sumOn(m)&&m.sum.mpPay){const t=Math.min(c,m.sum.mp);m.sum.mp-=t;c-=t;if(t)log(`${esc(m.sum.name)}がMP${t}を肩代わり（残り${m.sum.mp}）`)}m.mp-=c}
const needOK=(m,a)=>!a.fx.need||a.fx.need.some((n,i)=>stateLike(m,n)||(i>0&&m.prevAtk&&m.prevAtk.includes(n)));
const dieN=f=>!f?0:f.split('+').reduce((s,t)=>{const x=t.match(/^(\d+)D/i);return s+(x?+x[1]:0)},0);
const dieUp=m=>sum(m,'dieUp')+(m.tmp.die||0);
const plusF=m=>[...(m.tmp.dmg||[]),...act(m).filter(s=>s.fx.dmgPlus).map(s=>s.fx.dmgPlus)].join('+');
const expDmg=(m,o,a)=>{const f=formula(m,o,a);return f?(avg(f)+dieN(f)*dieUp(m)+(a.addArmor?arm(m):0))*mult(m,a)+avg(plusF(m)):0};
const burnt=(m,a)=>m.burn>0&&/術式|虚式|領域/.test(a.name);
const can=(m,o,a)=>!!a&&!(a.kind==='atk'&&far()&&rng(o,a)==='melee')&&!(a.fx.hpBelow&&m.hp>m.max*a.fx.hpBelow/100)&&a.kind!=='ally'&&a.kind!=='soCounter'&&!(a.kind==='aim'&&m.aim)&&!burnt(m,a)&&cost(m,a)<=mpAvail(m)&&!(a.fx.mpAll&&m.mp<=0)&&!(a.once&&m.used[a.name])&&!(a.uses&&(m.used[a.name]||0)>=a.uses)&&needOK(m,a)&&!(a.kind==='atk'&&has(m,'noAtk'))&&!(a.kind==='heal'&&(m.used[a.name]||0)>=HEALMAX)&&!(a.kind==='buff'&&a.stateName&&inState(m,a.stateName))&&!(a.kind==='buff'&&m.bt[a.name])&&!(a.kind==='atk'&&!formula(m,o,a))&&!(isNP(a)&&has(o,'bind'))&&!(a.kind==='heal'&&a.heal.res==='hp'&&(m.hp>=m.max||m.hb>0)&&!a.fx.cleanse);
function desc(m,o,a){const p=[];if(a.kind==='atk'){if(a.fx.copy)p.push(o.last&&o.last.sw?`コピー：${o.last.n}（${o.last.f}）`:o.last?`「${o.last.n}」は剣・剣技ではないのでコピーできない`:'相手が剣・剣技で攻撃するとコピーできる');else p.push(formula(m,o,a));const x=mult(m,a);if(x>1)p.push(`×${x}`)}
  if(a.heal)p.push(`${a.heal.res==='mp'?'MP':'HP'}回復 ${a.heal.f}`);
  const l=Palette.labels(a.fx).filter(s=>!/^状態/.test(s));if(l.length)p.push(l.join('・'));if(a.once)p.push('戦闘中1回');return p.join(' ・ ')}
const DEBUFF=['oppEva','oppDef','oppSo','stunEach','bind','vuln','noEva','noSo'];
function heal(m,h,mul=1){if(h.res==='hp'&&m.hb>0){log(`${esc(m.c.name)}はHP回復を封じられている`,'ng');return}const r0=roll(h.f),r={t:r0.t,s:/D/i.test(h.f)?r0.s:String(r0.t)},v=r.t*mul;if(h.res==='mp'){const b=m.mp;m.mp=Math.min(m.c.mp,m.mp+v);log(`<span class="cmd">【MP回復】</span> ${r.s}${mul>1?` ×${mul}`:''} ＞ MP ${b} → ${m.mp}`,'ok')}
  else{const b=m.hp;m.hp=Math.min(m.max,m.hp+v);log(`<span class="cmd">【HP回復】</span> ${r.s}${mul>1?` ×${mul}`:''} ＞ ${esc(m.c.name)} HP ${b} → ${m.hp}`,'ok')}draw()}
function cleanse(m,o){let n=0;for(const [k,s] of Object.entries(o.states))if(!k.startsWith('P:')&&DEBUFF.some(x=>s.fx[x])){delete o.states[k];n++}if(m.stun){m.stun=0;n++}if(n)log(`${esc(m.c.name)}に掛かっていた効果を解除した`,'ok')}
function dispel(m,o){let n=0;for(const k of Object.keys(o.states))if(!k.startsWith('P:')){delete o.states[k];n++}if(o.shield>0){o.shield=0;n++}if(n)log(`${esc(o.c.name)}のバフ・結界を解除した`,'sp')}
function stun(o,n){if(o.stunImm){log(`${esc(o.c.name)}は直前に行動不能だったため効かない`,'ng');return}o.stun=Math.max(o.stun,n);if(o.charge){o.charge=null;log('溜めが途切れた','sp')}log(`${esc(o.c.name)}は${n}ターン行動不能`,'sp')}
function applyFx(m,a,o){const f=a.fx;if(f.next&&a.kind!=='atk'){m.pend.push({n:a.stateName||a.base,fx:{...f,next:0}});return}
  if(f.summon){m.sum={...f.summon,state:a.stateName,mpPay:!!f.mpPay,guard:!!f.guard};log(`${esc(f.summon.name)}が顕現した（HP${f.summon.hp}・MP${f.summon.mp}）`,'ok')}
  if(f.turns){m.states[a.stateName]={left:f.turns+(a.kind==='atk'?1:0),fx:f};if(f.permBind&&f.permBind.includes(o.c.name)){m.states[a.stateName].left=999;m.states[a.stateName].noEsc=1;log(`${esc(o.c.name)}は脱出できない（永続）`,'sp')}}
  if(f.form&&m.c.formCh)transform(m);
  if(f.shield)m.shield=f.shield;if(f.halfNext)m.halfNext=1;if(f.evaUp&&!f.turns)m.tmp.eva={v:f.evaUp,left:2};
  if(!f.turns){if(f.dmgPlus)m.tmp.dmg.push(f.dmgPlus);if(f.dieUp)m.tmp.die=(m.tmp.die||0)+f.dieUp;if(f.hitUp)m.tmp.hit=(m.tmp.hit||0)+f.hitUp}
  if(f.mpFull){m.mp=m.c.mp;log('MP全回復','ok')}
  if(f.hpCost){m.hp=Math.max(1,m.hp-f.hpCost);log(`反動：HP −${f.hpCost}（残り${m.hp}）`,'dmg')}
  if(f.cleanse)cleanse(m,o);
  if(f.stun&&a.kind!=='atk')stun(o,f.stun);
  if(f.loseP&&m.states['P:'+f.loseP]){delete m.states['P:'+f.loseP];log(`【${esc(f.loseP)}】を失った`,'ng')}
  if(f.aim)m.aim=1;
  if(a.heal&&a.kind!=='atk')heal(m,a.heal)}

/* 本気モード：別パレット（ステータス行の 本気:ファイル名）に切り替える。HP・MPは引き継ぐ。切り替えたターンはそこで終わる */
function transform(m){const n=m.c.formCh;m.c={...n,acts:n.acts.slice()};m.max=n.hp*G.opt.hpMul;m.mp=Math.min(n.mp,m.mp);m.serious=1;m.formEnd=1;
  for(const k of Object.keys(m.states))if(k.startsWith('P:'))delete m.states[k];(n.passives||[]).forEach(p=>m.states['P:'+p.name]={left:Infinity,fx:p.fx});
  m.gl=(n.guts||[]).map(g=>g.max);m.rr=n.reroll?1:0;m.used={};m.charge=null;log(`${esc(m.c.name)}の慢心が消えた——本気モード（HP${m.hp}/${m.max}・MP${m.mp}）`,'sp')}
/* ---------- 画面部品 ---------- */
const pctW=(v,m)=>Math.max(0,Math.min(100,v/m*100));
const bar=(v,m,k,g)=>`<div class="bar ${k}${k==='hp'&&v/m<.3?' low':''}">${g!==undefined&&g>v?`<b class="gh" style="width:${pctW(g,m)}%"></b>`:''}<i style="width:${pctW(v,m)}%"></i></div>`;
const ICON=f=>f.bind||f.stun||f.stunEach||f.permBind?'縛':f.dispel||f.cleanse?'祓':f.heal||f.mpRegen||f.drain||f.healAct?'癒':f.armorUp||f.cut||f.soUp||f.defUp||f.shield||f.cutNP||f.barrier||f.infinity?'守':f.evaUp||f.evaRanged||f.meleeImm||f.antiSure?'避':f.normalX||f.dmgPlus||f.dieUp||f.hitUp||f.sure||f.free||f.ignArmor||f.jutsuX?'攻':f.oppDef||f.oppEva||f.oppSo||f.vuln||f.healBlock?'呪':'術';
const chip=(ic,t,left,tip,red)=>`<button type="button" class="chip${red?' r':''}" data-tip="${esc(tip||t)}"><em>${ic}</em>${esc(t)}${left!==undefined&&left!==''?`<sup>${left}</sup>`:''}</button>`;
const fxTip=(n,fx)=>`${n}：${Palette.labels(fx||{}).filter(x=>!/^状態/.test(x)).join('・')||'効果あり'}`;
function card(m){const o=opp(m);const ch=Object.entries(m.states).filter(([,s])=>s.left>0).map(([n,s])=>n.startsWith('P:')?chip(ICON(s.fx),n.slice(2),'',fxTip('パッシブ「'+n.slice(2)+'」',s.fx)):chip(ICON(s.fx),n,s.left>=900?'∞':s.left,fxTip(n,s.fx)+(s.left>=900?'（永続）':`（残り${s.left}ターン）`),s.fx.bind||s.fx.stunEach)).join('')+m.c.guts.map((g,i)=>chip('命',g.name,m.gl[i],`${g.name}：HP0になっても判定で踏みとどまる（残り${m.gl[i]}回）`)).join('');
  const T=[];if(m.tmp.eva&&m.tmp.eva.left>0)T.push(chip('避','回避+'+m.tmp.eva.v,'','一時的に回避が上がっている'));if(m.tmp.dmg.length)T.push(chip('攻','ダメージ+'+m.tmp.dmg.join('+'),'','このターンの攻撃に加算'));if(m.tmp.die)T.push(chip('攻','ダイス毎+'+m.tmp.die,'','ダメージダイス1個ごとに加算'));
  if(sumOn(m))T.push(chip('従',m.sum.name,'',`${m.sum.name}：HP${m.sum.hp}・MP${m.sum.mp}。ダメージを先に受け、MPを先に払う`));if(m.pend.length)T.push(chip('予','次ターン：'+m.pend.map(x=>x.n).join('・'),'','次の自分のターンだけ効く'));
  if(m.charge)T.push(chip('溜',m.charge.a.base||m.charge.a.name,'',`溜め中：次の自分のターンに解放（命中+10）。行動不能か最大HP25%以上の被弾で崩れる`,1));if(m.serious)T.push(chip('真','本気','','本気モード'));
  if(m.hb>0)T.push(chip('封','HP回復封印',m.hb,'HPを回復できない',1));if(m.stun)T.push(chip('縛','行動不能',m.stun,'次のターンは行動できない',1));if(m.aim)T.push(chip('狙','狙い済み','','次の攻撃に「威力2倍」か「必中」を付ける'));
  if(m.burn)T.push(chip('焼','術式使用不可',m.burn,'脳の焼尽：術式・領域・遮断が使えない',1));if(m.pen)T.push(chip('呪','判定−'+m.pen,'','すべての判定にマイナス',1));if(m.half||m.halfNext)T.push(chip('半','MP半減','','このターン（次ターン）の消費MPが半分',1));if(m.fat)T.push(chip('疲','回避疲労 −'+m.fat,'','回避に成功するたびに次の回避が下がる',1));
  return`<div class="card${G.cur===m?' turn':''}"><div class="row"><span class="sig">${esc(m.c.cls)}</span><div style="flex:1"><div class="num">${m.ai?'AI':'あなた'} ・ SP${m.c.sp} ・ 装甲${arm(m)} ・ 回避${evaR(m,o)} ・ 相殺${soR(m,o)}</div><h3>${esc(m.c.name)}</h3></div></div>
  <div class="num" style="margin-top:6px">HP ${m.hp}/${m.max}</div>${bar(m.hp,m.max,'hp',m._gh)}<div class="num">MP ${m.mp}/${m.c.mp}</div>${bar(m.mp,m.c.mp,'mp')}
  ${m.shield>0?`<div class="num">シールド ${m.shield}</div>${bar(m.shield,100,'sh')}`:''}<div>${ch}${T.join('')}</div></div>`}
const boardHTML=()=>`<div class="arena" id="arena"><div class="slot" id="s-top"></div><div class="field" id="field"><div class="track"></div><div class="tok" id="t-top"></div><div class="tok" id="t-bot"></div><div class="dlab" id="dlab"></div>
  <div class="dice" id="dice"><div class="t"><span id="dn">判定</span><b id="dr"></b></div><div class="g"><div class="z" id="dz" style="width:0"></div><div class="z s" id="ds" style="width:0"></div><div class="f"></div><div class="n" id="dneedle" style="left:0"></div></div></div></div>
  <div class="slot" id="s-bot"></div><div id="fxl" aria-hidden="true"></div></div><div class="logbar"><span class="num">戦闘ログ</span><button class="btn small" id="lgt">${OPT.full?'簡易表示':'ダイスの詳細も表示'}</button></div><div class="log${OPT.full?'':' brief'}" id="log" aria-live="polite"></div>`;
if(document.addEventListener)document.addEventListener('click',e=>{if(e.target.closest('#lgt')){OPT.full=!OPT.full;$('#log').classList.toggle('brief',!OPT.full);$('#lgt').textContent=OPT.full?'簡易表示':'ダイスの詳細も表示'}
  if(e.target.closest('#snd')){SFX.on=!SFX.on;updHud();snd('click')}
  const tp=e.target.closest('[data-tip]'),tip=$('#tip');if(tp&&tip){tip.textContent=tp.dataset.tip;tip.classList.add('on');clearTimeout(tip._t);tip._t=setTimeout(()=>tip.classList.remove('on'),3500)}});
const setBattle=on=>{if(document.body&&document.body.classList)document.body.classList.toggle('battle',!!on)};
const CSP=['M10 3C4 9 4 14 10 18C16 22 14 26 7 26','M3 5L10 14L17 5M10 14V26','M4 23C8 9 12 9 16 23M5 16H15'];
function updHud(){const h=$('#hud');if(!h||!document.body||!window.SFX)return;const p=SV&&!SV.over&&!SV.auto&&SV.ps[0].alive?SV.ps[0]:null;
  h.innerHTML=`${p?`<div class="cs" role="img" aria-label="令呪 残り${p.cs}画" title="令呪 残り${p.cs}画">${[0,1,2].map(i=>`<svg viewBox="0 0 20 28" class="${i<p.cs?'':'off'}"><path d="${CSP[i]}" fill="none" stroke="#e0485e" stroke-width="2.6" stroke-linecap="round"/></svg>`).join('')}</div>`:''}<button id="snd" aria-pressed="${SFX.on}">${SFX.on?'♪ 音あり':'♪ 音なし'}</button>`}
function draw(){if(!G||G.sim||!G.f)return;const me=meF(),op=opp(me),t=$('#s-top'),b=$('#s-bot');if(t)t.innerHTML=card(op);if(b)b.innerHTML=card(me);
  for(const m of G.f){if(m._gh===undefined||m._gh<m.hp)m._gh=m.hp;else if(m._gh>m.hp){const mm=m;setTimeout(()=>{mm._gh=mm.hp;const e=$('#s-'+side(mm)+' .gh');if(e)e.style.width=pctW(mm.hp,mm.max)+'%'},420)}
    const k=$('#t-'+side(m));if(!k||!k.classList)continue;const sd=side(m)==='top';k.textContent=m.c.cls;k.style.left=(sd?(far()?86:58):(far()?14:42))+'%';k.classList.toggle('me',!m.ai);k.classList.toggle('now',G.cur===m);k.classList.toggle('charge',!!m.charge);
    if(m._chv&&!m.charge&&!m._rel){const e=document.createElement('span');e.className='brk';k.appendChild(e);setTimeout(()=>e.remove(),700);snd('break')}if(!m.charge)m._rel=0;m._chv=!!m.charge}
  const d=$('#dlab');if(d){d.className='dlab'+(far()?'':' near');d.textContent=`間合い：${far()?'遠い':'近い'}`}updHud()}
function ask(title,opts,cfg={}){return new Promise(res=>{const c=$('#ctl');
  if(cfg.cls==='def')opts.forEach(o=>{const x=String(o.b).match(/（(\d+)%）$/);if(x){o.pc=x[1]+'%';o.b=o.b.replace(/（\d+%）$/,'')}});
  const btn=(o,i)=>`<button class="btn ${o.k||''}" data-i="${i}" ${o.dis?'disabled':''}>${o.ic?`<span class="ic">${o.ic}</span>`:''}${o.pc?`<span class="pc">${o.pc}</span>`:''}<b>${o.b}</b>${o.s?`<small>${o.s}</small>`:''}</button>`;
  const TO=['攻撃','バフ','回復・他'],tabs=[...new Set(opts.filter(o=>o.tab).map(o=>o.tab))].sort((x,y)=>TO.indexOf(x)-TO.indexOf(y)),ix=opts.map((o,i)=>[o,i]);
  const render=()=>{let h=`<h3>${title}</h3>${cfg.head||''}`;
    if(tabs.length>1){if(!tabs.includes(OPT.tab))OPT.tab=tabs[0];const fx=ix.filter(([o])=>!o.tab);
      h+=`${fx.length?`<div class="btns fixed">${fx.map(([o,i])=>btn(o,i)).join('')}</div>`:''}<div class="tabs" role="tablist">${tabs.map(t=>`<button type="button" role="tab" data-t="${t}" class="${t===OPT.tab?'on':''}" aria-selected="${t===OPT.tab}">${t}<span>${opts.filter(o=>o.tab===t&&!o.dis).length}</span></button>`).join('')}</div><div class="btns">${ix.filter(([o])=>o.tab===OPT.tab).map(([o,i])=>btn(o,i)).join('')}</div>`}
    else h+=`<div class="btns ${cfg.cls||''}">${opts.map(btn).join('')}</div>`;c.innerHTML=h};
  render();
  c.onclick=e=>{const tb=e.target.closest('[data-t]');if(tb){OPT.tab=tb.dataset.t;snd('click');render();return}const t=e.target.closest('[data-i]');if(!t||t.disabled)return;snd('click');c.onclick=null;c.innerHTML='<p class="lead">処理中…</p>';res(opts[+t.dataset.i].id)}})}

/* ---------- 戦闘処理 ---------- */
function guts(o,over){for(const [i,g] of o.c.guts.entries()){const left=o.gl[i];if(left<=0)continue;const need=1+(g.over?Math.floor(over/g.over):0);
  const r=ccb(g.rate,g.name);if(!good(r))continue;
  if(left<need){o.gl[i]=0;log(`【${esc(g.name)}】ストック不足（必要${need}・残り${left}）`,'ng');continue}
  o.gl[i]-=need;o.hp=Math.min(o.max,g.hp);o.pen+=g.pen;log(`${esc(o.c.name)}の【${esc(g.name)}】！ HP${o.hp}で踏みとどまった${g.max>1?`（ストック残り${o.gl[i]}）`:''}${g.pen?`。以降の判定 −${g.pen}`:''}`,'sp');return}}
function damage(o,v,k){if(v>0&&sumOn(o)&&o.sum.guard){const t=Math.min(o.sum.hp,v);o.sum.hp-=t;v-=t;log(`${esc(o.sum.name)}が身代わりに${t}を受けた（残りHP${o.sum.hp}）`,'ok');if(o.sum.hp<=0){log(`${esc(o.sum.name)}が倒れた`,'ng');delete o.states[o.sum.state]}}
  if(o.shield>0&&v>0){if(k&&k.fx.ignShield)log('シールドを無視','sp');else{if(k&&k.fx.halfShield){o.shield=Math.floor(o.shield/2);log('シールド半減','sp')}const s=Math.min(o.shield,v);o.shield-=s;v-=s;log(`シールドが${s}を受け止めた（残り${o.shield}）`,'ok')}}
  let dealt=0;if(v>0){const b=o.hp;o.hp=Math.max(0,o.hp-v);dealt=b-o.hp;o.fat=0;log(`${esc(o.c.name)} HP ${b} → ${o.hp}`,'dmg');pop(o,'-'+dealt,'dmg');if(o.hp<=0)guts(o,v-b)}
  if(o.charge&&dealt>=o.max*.25&&o.hp>0){o.charge=null;log(`${esc(o.c.name)}の溜めが崩された！`,'sp');pop(o,'溜め崩し','sp')}
  if(dealt>0&&k&&k.fx&&k.fx.healBlock){o.hb=Math.max(o.hb||0,k.fx.healBlock);log(`${esc(o.c.name)}のHP回復を${k.fx.healBlock}ターン封印`,'sp')}
  if(o.hp<=0)G.over=true;draw();return dealt}
async function buff(m,a){if(m.charge&&m.charge.a===a){m.charge=null;m._rel=1}const o=opp(m),c=cost(m,a),r=ccb(rate(m,a.rate)-(a.fx.vsUp&&o.max>m.max?a.fx.vsUp:0),a.name);if(a.kind==='buff')m.bt[a.name]=1;
  if(good(r)&&fxKind(a))await npFx(m,a);
  if(good(r)){if(r!=='sp')pay(m,c);else if(c)log('スペシャル：MP消費なし','sp');if(a.once||a.uses||a.kind==='heal')m.used[a.name]=(m.used[a.name]||0)+1;log(`${esc(a.name)}：${esc(Palette.labels(a.fx).join('・')||(a.heal?'回復':'発動'))}`,'ok');applyFx(m,a,o)}else log('不発。MPは消費しない','ng');draw()}
const pierce=a=>!!(a.fx.dispel||/空間/.test(a.note||''));
const npList=(o,m)=>o.c.acts.filter(x=>isNP(x)&&!x.fx.selfLost&&!x.fx.loseP&&can(o,m,x));
/* 防御の判定。黄金率（振り直し）を持っていれば、痛い攻撃のときだけ使う */
function dchk(o,rt,name,big){let r=ccb(rt,name);if(!good(r)&&big&&o.rr>0&&o.c.reroll){o.rr--;const k=ccb(o.c.reroll.rate,o.c.reroll.name);if(good(k)){log('判定を振り直す','sp');r=ccb(rt,name)}}return r}
async function attack(m,o,a,counter,free){const f=formula(m,o,a),c=counter||free?0:cost(m,a),rg=rng(o,a);
  if(isNP(a)&&!counter&&!free)await npFx(m,a);
  const r=ccb(hitR(m,o,a),a.name,sum(m,'spUp'));await wait(m.ai?350:150);
  if(!good(r)){log('攻撃は外れた（MPは消費しない）','ng');pop(o,'ミス','ng');sumL(`${esc(m.c.name)}「${esc(a.name)}」→ 外れた`,1);return}
  if(r!=='sp')pay(m,c);else if(c)log('スペシャル：MP消費なし','sp');if(a.once||a.uses)m.used[a.name]=(m.used[a.name]||0)+1;
  if(a.fx.selfLost&&!counter)m.lost=1;
  if(isNP(a)&&!counter){m.npUsed=(m.npUsed||0)+1;m.npRd=G.rd}
  applyFx(m,a,o);if(!a.fx.copy){m.last={n:a.name,f,r:rg,mi:!!a.fx.missile,sw:!!a.fx.sword};m.lastAct=a}if(!counter)m.atkThis=a.base||a.name;
  if(rg==='melee'&&has(o,'meleeImm')){log(`${esc(o.c.name)}は近接攻撃を自動で回避した`,'ok');sumL(`${esc(m.c.name)}「${esc(a.name)}」→ ${esc(o.c.name)}が自動回避`,1);draw();return}
  let sure=(a.fx.sure&&!a.fx.turns)||has(m,'sure'),dbl=false;const noEva=!!a.fx.noEva||has(m,'noEva')||has(o,'selfNoEva'),noSo=!!a.fx.noSo||has(m,'noSo');
  let picks=(r==='sp'?1:0)+(m.aim&&!counter?1:0);if(m.aim&&!counter){m.aim=0;log('狙いを定めた一撃','sp')}
  while(picks-->0){const ch=dbl?'sure':(sure||noEva)?'dbl':m.ai?(evaR(o,m,a)>=50?'sure':'dbl'):await ask('スペシャル！ 効果を選ぶ',[{id:'dbl',b:'威力2倍',s:'ダメージを2倍にする'},{id:'sure',b:'必中',s:'相手は回避できない'}]);
    if(ch==='dbl'){dbl=true;log('効果：威力2倍','sp')}else{sure=true;log('効果：必中','sp')}}
  if(sure&&has(o,'antiSure')){sure=false;log('必中無効化により、必中が消えた','ok')}
  const blockE=sure||noEva;
  draw();const x=mult(m,a)*(dbl?2:1),du=dieUp(m),pf=plusF(m),exp=(avg(f)+dieN(f)*du)*x+avg(pf);
  const ar=arm(o,a),sdf=sdF(o),soAdd=sum(o,'soUp'),big=exp-ar>=o.hp*.3;
  const opts=[{id:'eva',b:`回避（${evaR(o,m,a)}%）`,s:sure?'必中のため回避できない':noEva?'回避できない':'成功でダメージ0。スペシャルでカウンター',dis:blockE},{id:'so',b:`相殺（${soR(o,m,a)}%）`,s:noSo?'相殺できない':`成功でダメージ −（装甲${ar}+${sdf}${soAdd?'+'+soAdd:''}）${a.fx.halfSo?'の半分':''}`,dis:noSo}];
  const eb=o.c.evaBoost,ebOk=eb&&!blockE&&mpAvail(o)>=eb.mp;if(ebOk)opts.splice(1,0,{id:'evb',b:`回避＋MP${eb.mp}（${evaR(o,m,a)+eb.v}%）`,s:`MP${eb.mp}を払って判定+${eb.v}`});
  const par=o.c.parry&&rg==='melee'&&!blockE;if(par)opts.push({id:'par',b:`パリィ（${o.c.parry}%）`,s:'近接攻撃のみ。成功でダメージ0'});
  const al=o.c.altEva,alOk=al&&o.mp>=al.mp&&(al.barrier?!pierce(a)&&!(o.burn>0):!blockE);if(alOk)opts.push({id:'alt',b:`${esc(al.name)}（${al.rate}%）`,s:`${al.mp?`MP${al.mp}・`:''}成功でダメージ0${al.barrier?'（必中でも使える）':''}`});
  const nps=isNP(a)&&!noSo&&G.opt.np!=='off'?npList(o,m):[];nps.forEach((n,i)=>opts.push({id:'np'+i,b:`宝具相殺：${esc(n.base)}（${rate(o,n.rate,1)}%）`,s:`MP${cost(o,n)}・成功でダメージ −（装甲${ar}+${formula(o,m,n)}）`}));
  let dc=(blockE&&noSo&&!alOk)?'none':o.ai?aiDef(o,m,blockE,noSo,exp,a,par,alOk,nps):await ask(`${esc(m.c.name)}の「${esc(a.name)}」が来る！`,opts.map(q=>({...q,s:q.dis?q.s:q.s+(/^(eva|evb|par|alt)$/.test(q.id)?` ／ 失敗なら約${Math.max(0,Math.round(exp-ar))}`:q.id==='so'?` ／ 成功で約${Math.max(0,Math.round(exp-ar-avg(String(sdf))-soAdd))}・失敗で約${Math.max(0,Math.round(exp-ar))}`:'')})),{cls:'def',head:`<p class="incoming">予想ダメージ 約${Math.round(exp)}${dbl?'（威力2倍）':''}${sure?'・必中':''} ／ あなたのHP ${o.hp}</p>`});
  await wait(o.ai?350:100);let red=ar,lab=a.fx.ignArmor?'装甲無視':a.fx.halfArmor?'装甲半減':'装甲';
  if(dc==='eva'||dc==='evb'){const bo=dc==='evb'?eb:null;if(bo)pay(o,bo.mp);const rr=dchk(o,evaR(o,m,a)+(bo?bo.v:0),bo?'回避（呪力強化）':'回避',big);if(good(rr)){log(`${esc(o.c.name)}は回避した！`,'ok');pop(o,'回避','ok');sumL(`${esc(m.c.name)}「${esc(a.name)}」→ ${esc(o.c.name)}が回避`,1);if(G.opt.fat)o.fat+=15;if(rr==='sp'&&!counter){log('回避スペシャル：カウンター発生！','sp');await counterAtk(o,m)}draw();return}}
  else if(dc==='par'){const rr=dchk(o,o.c.parry,'パリィ',big);if(good(rr)){log(`${esc(o.c.name)}はパリィで受け流した！`,'ok');pop(o,'パリィ','ok');sumL(`${esc(m.c.name)}「${esc(a.name)}」→ ${esc(o.c.name)}がパリィ`,1);draw();return}}
  else if(dc==='alt'){const rr=dchk(o,al.rate,al.name,big);if(good(rr)){if(rr!=='sp')pay(o,al.mp);log(`${esc(o.c.name)}の${esc(al.name)}：${al.barrier?'攻撃は届かない':'回避した'}！`,'ok');pop(o,al.barrier?'遮断':'回避','ok');sumL(`${esc(m.c.name)}「${esc(a.name)}」→ ${esc(o.c.name)}の${esc(al.name)}`,1);draw();return}}
  else if(/^np/.test(dc)){const n=nps[+dc.slice(2)],rr=dchk(o,rate(o,n.rate,1),'宝具相殺：'+n.base,big);
    if(good(rr)){if(rr!=='sp')pay(o,cost(o,n));if(n.once)o.used[n.name]=1;const d=roll(formula(o,m,n)),dv=G.opt.np==='half'?Math.floor(d.t/2):d.t;red=ar+dv;lab='宝具相殺';log(`<span class="cmd">【宝具相殺：${esc(n.base)}】</span> 装甲${ar} + ${d.s}${dv!==d.t?` ×1/2`:''}`)}}
  else if(dc==='so'){const rr=dchk(o,soR(o,m,a),'相殺',big);if(good(rr)){const d=roll(`${ar}+${sdf}`);red=d.t+soAdd;if(a.fx.halfSo)red=Math.floor(red/2);log(`<span class="cmd">【相殺判定】</span> ${d.s}${soAdd?` +${soAdd}`:''}${a.fx.halfSo?' ×1/2':''}`);lab='相殺';
    const sc=o.c.acts.find(x=>x.kind==='soCounter');if(sc&&o.mp>=cost(o,sc)&&!counter&&(o.ai||await ask(`相殺成功！ 「${esc(sc.base)}」で反撃する？（MP${cost(o,sc)}）`,[{id:'y',b:'反撃する',k:'atk'},{id:'n',b:'しない'}])==='y'))await soCounter(o,m,sc)}}
  if(G.over)return;
  const dm=roll(f),bonus=dieN(f)*du+(a.addArmor?arm(m):0),pr=pf?roll(pf):null,cr=(r==='sp'&&a.crit)?roll(a.crit):null;
  const v=(dm.t+bonus)*x+(pr?pr.t:0)+(cr?cr.t:0);
  log(`<span class="cmd">【ダメージ：${esc(a.name)}】</span> ${dm.s}${bonus?` +${a.addArmor?'装甲・':''}補正${bonus}`:''}${x>1?` ×${x}`:''}${pr?` ＋ ${pr.s}`:''}`);
  if(cr)log(`黒閃！ <span class="cmd">【追加ダメージ】</span> ${cr.s}`,'sp');
  let fin=Math.max(0,v-red);log(`${lab}で −${red} ＞ <b>${fin}ダメージ</b>`,'dmg');
  const vu=prod(m,'vuln'),cu=cutF(o,a);if(fin>0&&(vu!==1||cu!==1)){fin=Math.floor(fin*vu*cu);log(`${vu!==1?`被ダメージ×${vu} `:''}${cu!==1?`軽減×${+cu.toFixed(2)} `:''}＞ <b>${fin}ダメージ</b>`,'dmg')}
  const dealt=damage(o,fin,a);sumL(`${esc(m.c.name)}「${esc(a.name)}」→ ${esc(o.c.name)}に${dealt}ダメージ${lab!=='装甲'?`（${lab}）`:''}`);
  if(dealt>0&&m.c.mimic&&!G.over)mimic(m,o);
  if(dealt>0&&has(m,'drain'))heal(m,{f:String(Math.floor(dealt/2)),res:'hp'});
  if(a.fx.execute&&o.hp>0&&o.hp<=a.fx.execute){log(`残りHP${o.hp}：即死`,'sp');damage(o,o.hp,{fx:{ignShield:1}})}
  if(!G.over&&a.fx.dispel)dispel(m,o);
  if(!G.over&&a.fx.stun)stun(o,a.fx.stun)}
/* 相殺成功時の反撃（ジャンヌの聖旗の薙ぎ払い） */
async function soCounter(o,m,sc){const c=cost(o,sc),r=ccb(rate(o,sc.rate,1),sc.name);if(!good(r)){log('反撃は外れた','ng');return}
  if(r!=='sp')pay(o,c);const d=roll(formula(o,m,sc)),add=sc.addArmor?o.c.armor:0,ar=arm(m,sc),v=Math.max(0,d.t+add-ar);
  log(`<span class="cmd">【反撃：${esc(sc.base)}】</span> ${d.s}${add?` +装甲${add}`:''} − 装甲${ar} ＞ <b>${v}ダメージ</b>`,'dmg');damage(m,Math.floor(v*prod(m,'cut')),sc)}
/* 1ターンに何発も撃てる技（光弾雨・王の財宝）。2発目からは続けるか選ぶ */
/* 攻撃の入口：宝具は溜め→次の自分のターンに解放（命中+10）。溜め中は相手に見え、行動不能か最大HP25%以上の被弾で崩れる */
async function doAtk(m,o,a){if(chant(m,a)){m.charge={a,rd:G.rd};log(`${esc(m.c.name)}は「${esc(a.base||a.name)}」の詠唱を始めた`,'sp');pop(m,'詠唱','sp');draw();return}
  if(isNP(a)&&!ready(m,a)){m.charge={a,rd:G.rd};log(`${esc(m.c.name)}は「${esc(a.base||a.name)}」の構え——魔力を溜めている`,'sp');pop(m,'溜め','sp');draw();return}
  if(m.charge&&m.charge.a===a){m.charge=null;m._rel=1;m.tmp.hit=(m.tmp.hit||0)+10}else if(m.charge&&a.kind==='atk'){m.charge=null;log('溜めを解いて別の攻撃に移った','ng')}
  await attackL(m,o,a)}
async function move(m,o){m.moved=1;const nf=!far(),r=ccb(mvRate(m,o),nf?'間合いを離す':'間合いを詰める');if(good(r)){G.dist=nf?'far':'near';log(nf?'距離を取った（遠い）':'間合いを詰めた（近い）','ok')}else log('間合いは変わらない','ng');draw()}
async function attackL(m,o,a,counter){await attack(m,o,a,counter);
  const n=a.fx.shots||1;for(let i=1;i<n&&!G.over&&!counter&&can(m,o,a);i++){
    const P=m.ai&&pers(m),go=m.ai?(n<99||i<(slowed(m,P)?P.pace.shots:5)&&m.mp-cost(m,a)>=Math.max(0,...m.c.acts.filter(x=>x!==a&&isNP(x)).map(x=>cost(m,x)))):await ask(`「${esc(a.base)}」をもう1発撃つ？（${i+1}発目・MP${cost(m,a)}）`,[{id:'y',b:'撃つ',k:'atk'},{id:'n',b:'やめる'}])==='y';
    if(!go)break;log(`— ${i+1}発目 —`,'sys2');await attack(m,o,a,false)}
  if(m.lost&&m.hp>0){if(o.hp<=0){G.over=true;log(`${esc(m.c.name)}は役目を果たし、消えていった`,'sp')}else{m.hp=0;G.over=true;log(`${esc(m.c.name)}は力を使い果たし、消滅した`,'dmg')}draw()}}
/* 術式模倣：相手にダメージを与えたら、相手が使った技をコピーできるか判定（宝具・自滅技・コピー技は除く） */
function mimic(m,o){const t=o.lastAct;if(!t||t.kind!=='atk'||!t.dmg||isNP(t)||t.fx.selfLost||t.fx.loseP||t.fx.copy)return;const name='術式模倣:'+t.base;if(m.c.acts.some(x=>x.name===name))return;
  const r=ccb(m.c.mimic.rate,m.c.mimic.name);if(good(r)){m.c.acts.push({...t,name,base:name,once:false,uses:0,vars:[],vsVars:undefined,mimicked:1});log(`「${esc(t.base)}」を模倣リストに加えた`,'sp')}}
/* 刀剣乱舞：領域中、通常攻撃の代わりに模倣技を1D3回、MP0（相殺不可）で連続発動 */
const flList=(m,o)=>m.c.acts.filter(x=>x.kind==='atk'&&x.name.startsWith('術式模倣')&&formula(m,o,x)&&!burnt(m,x));
const flOK=(m,o)=>!!(m.c.flurry&&inState(m,m.c.flurry.state)&&flList(m,o).length);
const flAct=(m,x)=>m.c.flurry.noSo?{...x,fx:{...x.fx,noSo:1}}:x;
async function flurry(m,o){const fl=m.c.flurry,r=roll(fl.f);log(`<span class="cmd">【${esc(fl.name)}】</span> ${r.s} ＞ ${r.t}回連続発動`,'sp');
  for(let i=0;i<r.t&&!G.over;i++){const L=flList(m,o);let x;
    if(m.ai)x=L.map(y=>[y,est(m,o,flAct(m,y))]).sort((p,q)=>q[1]-p[1])[0][0];
    else{const id=await ask(`${esc(fl.name)}：${i+1}発目の模倣技を選ぶ（MP0${fl.noSo?'・相殺不可':''}）`,L.map(y=>({id:y.name,b:esc(y.name),s:esc(desc(m,o,y)),k:'atk'})));x=L.find(y=>y.name===id)}
    if(i)log(`— ${i+1}発目 —`,'sys2');await attack(m,o,flAct(m,x),false,true)}}
async function counterAtk(m,o){const l=m.c.acts.filter(a=>a.kind==='atk'&&cost(m,a)===0&&formula(m,o,a));if(!l.length)return;
  const id=m.ai?l.sort((x,y)=>expDmg(m,o,y)-expDmg(m,o,x))[0].name:await ask('カウンター：MPを使わない技を選ぶ',l.map(a=>({id:a.name,b:esc(a.name),s:esc(desc(m,o,a)),k:'atk'})));
  await attack(m,o,m.c.acts.find(a=>a.name===id),true)}
function aiDef(o,m,blockE,noSo,exp,a,par,alOk,nps){const ar=arm(o,a),hit=v=>Math.max(0,exp-v),L={};
  if(!blockE)L.eva=(1-evaR(o,m,a)/100)*hit(ar);const eb=o.c.evaBoost;if(!blockE&&eb&&mpAvail(o)>=eb.mp)L.evb=(1-Math.min(100,evaR(o,m,a)+eb.v)/100)*hit(ar)+eb.mp*(o.mp>100?.1:.8);if(par)L.par=(1-o.c.parry/100)*hit(ar);
  if(alOk){const al=o.c.altEva;L.alt=(1-al.rate/100)*hit(ar)+al.mp*.8}
  if(!noSo){const s=Math.min(1,soR(o,m,a)/100);let sa=ar+avg(sdF(o))+sum(o,'soUp');if(a.fx.halfSo)sa/=2;L.so=s*hit(sa)+(1-s)*hit(ar);
    (nps||[]).forEach((n,i)=>{const s2=Math.min(1,rate(o,n.rate,1)/100);L['np'+i]=s2*hit(ar+avg(formula(o,m,n))*(G.opt.np==='half'?.5:1))+(1-s2)*hit(ar)+cost(o,n)*.5})}
  const p=pers(o);if(L.eva!=null)L.eva*=p.eva;if(L.so!=null)L.so*=p.so;if(L.alt!=null)L.alt*=p.alt;
  const k=Object.keys(L);return k.length?k.sort((x,y)=>L[x]-L[y])[0]:'none'}

/* ---------- CPU ----------
   毎ターン、使える手すべてに「期待できる得（ダメージ換算）」の点数を付け、性格（js/ai.js の AI.persona）で補正して選ぶ。
   定石で手順を固定せず、状況（HP・MP・相手の宝具・バフ）に応じて動く。点数には少しゆらぎを入れる */
const PDEF={agg:.5,npRes:.3,caution:.5,trick:.3,rand:.15,eva:1,so:1,alt:1,desperate:.35,finish:.4};
const pers=m=>{const P=(window.AI&&AI.persona||{})[m.c.name]||{},b=Object.assign({},PDEF,P);return m.serious&&P.serious?Object.assign(b,P.serious,{pace:null}):b};
const effHP=(o,a)=>o.hp+(a&&a.fx.ignShield?0:o.shield)+(o.gl||[]).reduce((t,n,i)=>t+(n>0?(o.c.guts[i].hp+(o.c.guts[i].over||40))*n:0),0); // 耐える・蘇生のストックも削り切る必要がある
function withS(m,a,fn){ // 技を使った後の状態を仮に作って計算する
  const f=a.fx,key=a.stateName||a.name,prev=m.states[key],t={dmg:m.tmp.dmg,die:m.tmp.die,hit:m.tmp.hit,eva:m.tmp.eva},sh=m.shield;
  if(f.turns)m.states[key]={left:f.turns,fx:f};else{m.tmp={...m.tmp,dmg:[...m.tmp.dmg,...(f.dmgPlus?[f.dmgPlus]:[])],die:(m.tmp.die||0)+(f.dieUp||0),hit:(m.tmp.hit||0)+(f.hitUp||0)};if(f.evaUp)m.tmp.eva={v:f.evaUp,left:2}}
  if(f.shield)m.shield=f.shield;
  try{return fn()}finally{if(prev)m.states[key]=prev;else delete m.states[key];Object.assign(m.tmp,t);m.shield=sh}}
/* 攻撃aが相手に与える期待ダメージ（相手が最善の防御を選ぶ前提） */
function est(m,o,a,shots){const ex=expDmg(m,o,a);if(!ex||rng(o,a)==='melee'&&has(o,'meleeImm'))return 0;
  let sure=(a.fx.sure&&!a.fx.turns)||has(m,'sure');if(sure&&has(o,'antiSure'))sure=false;
  const blockE=sure||!!a.fx.noEva||has(m,'noEva')||has(o,'selfNoEva'),noSo=!!a.fx.noSo||has(m,'noSo'),ar=arm(o,a),hit=v=>Math.max(0,ex-v),L=[hit(ar)];
  if(!blockE)L.push((1-Math.max(0,Math.min(100,evaR(o,m,a)+(o.c.evaBoost&&mpAvail(o)>=o.c.evaBoost.mp?o.c.evaBoost.v:0)))/100)*hit(ar));
  if(!noSo){const s=Math.max(0,Math.min(1,soR(o,m,a)/100));let sa=ar+avg(sdF(o))+sum(o,'soUp');if(a.fx.halfSo)sa/=2;L.push(s*hit(sa)+(1-s)*hit(ar))}
  if(o.c.parry&&rng(o,a)==='melee'&&!blockE)L.push((1-o.c.parry/100)*hit(ar));
  const al=o.c.altEva;if(al&&o.mp>=al.mp&&(al.barrier?!pierce(a)&&!(o.burn>0):!blockE))L.push((1-al.rate/100)*hit(ar));
  let v=Math.min(...L)*Math.max(0,Math.min(100,hitR(m,o,a)))/100*prod(m,'vuln')*cutF(o,a);
  if(a.fx.execute)v+=(o.hp<=a.fx.execute+v?o.hp*.3:0);
  return v*(shots||1)}
const shotsOf=(m,o,a,p)=>{const n=a.fx.shots||1;if(n<2)return 1;const c=cost(m,a)||1,cap=n<99?n:(p&&p.slow?p.pace.shots:5);return Math.max(1,Math.min(cap,Math.floor(m.mp/c)))};
const atkList=(m,o)=>m.c.acts.filter(a=>a.kind==='atk'&&can(m,o,a)&&!a.fx.selfLost&&!a.fx.loseP);
const threat=(m,o)=>Math.max(0,...atkList(m,o).filter(a=>ready(m,a)).map(a=>est(m,o,a,shotsOf(m,o,a))));
function mpVal(m,o,p){const fr=Math.max(0,...atkList(m,o).filter(a=>!cost(m,a)).map(a=>est(m,o,a)));
  const r=Math.max(0,...m.c.acts.filter(a=>a.kind==='atk'&&!a.fx.selfLost&&!a.fx.loseP&&cost(m,a)>0&&formula(m,o,a)).map(a=>(est(m,o,a)-fr)/cost(m,a)));
  const rich=m.mp>=Math.max(1,...m.c.acts.map(a=>a.mp))*3?.3:1;return r*(1-p.agg)*.6*rich}
/* ここぞ：倒し切れる・自分が追い込まれた・相手が宝具を撃ってきた・相手が瀕死 */
const koko=(m,o,a,p)=>(expDmg(m,o,a)-arm(o,a))*cutF(o,a)>=effHP(o,a)*.9||m.hp<=m.max*p.desperate||(o.npRd&&o.npRd>=G.rd-1)||o.hp<=o.max*p.finish;
const slowed=(m,p)=>p.pace&&!m.serious&&m.hp>m.max*p.pace.until;
const cleanseVal=(m,o)=>Object.values(o.states).filter(s=>s.left>0&&DEBUFF.some(k=>s.fx[k])).length*15+(m.stun?20:0);
function dispelVal(m,o){const ks=Object.keys(o.states).filter(k=>!k.startsWith('P:')&&o.states[k].left>0);if(!ks.length)return Math.min(o.shield,40)*.5;
  const sv=ks.map(k=>[k,o.states[k]]),t0=threat(o,m),b0=Math.max(0,...atkList(m,o).map(x=>est(m,o,x))),T=Math.min(2,...sv.map(([,x])=>x.left));
  ks.forEach(k=>delete o.states[k]);const t1=threat(o,m),b1=Math.max(0,...atkList(m,o).map(x=>est(m,o,x)));sv.forEach(([k,x])=>o.states[k]=x);
  return Math.max(0,t0-t1)*T+Math.max(0,b1-b0)*T+Math.min(o.shield,40)*.5}
function atkScore(m,o,a,p,mv){const sh=shotsOf(m,o,a,{...p,slow:slowed(m,p)});let s=est(m,o,a,sh);
  if((expDmg(m,o,a)-arm(o,a))*sh>=effHP(o,a))s+=effHP(o,a)*.5*Math.min(100,hitR(m,o,a))/100;
  if(a.fx.dispel)s+=dispelVal(m,o)*(.5+p.trick);
  if(a.fx.stun&&!(o.stun||o.stunImm))s+=threat(o,m)*a.fx.stun*(.5+p.trick);
  if(a.fx.halfNext&&!m.halfNext&&!m.half){const big=m.c.acts.filter(x=>x.kind==='buff'&&x.mp>=20&&!(x.once&&m.used[x.name])&&!(x.stateName&&inState(m,x.stateName))).reduce((t,x)=>t+x.mp,0);if(big&&m.mp-cost(m,a)>=big/2)s+=.5*big*Math.max(mv,.3)*(.5+p.caution)}
  if(a.fx.turns&&!a.fx.selfLost)s+=withS(m,{...a,fx:{...a.fx,shield:0}},()=>Math.max(0,...atkList(m,o).filter(x=>x!==a).map(x=>est(m,o,x))))*.3*Math.min(a.fx.turns,3)*(a.fx.oppDef||a.fx.oppEva?1:0);
  s-=cost(m,a)*mv;if(a.fx.hpCost)s-=a.fx.hpCost*(.3+p.caution);
  return s}
function chooseAtk(m,o,p,mv){let held=null;const L=[];
  for(const a of m.c.acts.filter(x=>x.kind==='atk'&&can(m,o,x))){
    if(a.fx.selfLost&&!(est(m,o,a)>=effHP(o,a)*.95||m.hp<=m.max*.35&&expDmg(m,o,a)-arm(o,a)>=effHP(o,a)))continue;
    if(a.fx.loseP&&m.states['P:'+a.fx.loseP]){const pr=p.pride&&((o.npRd&&o.npRd>=G.rd-1&&evaR(o,m,a)<60)||m.hp<=m.max*.5);if(!pr&&est(m,o,a)<effHP(o,a)*.6){held=held||a;continue}}
    let s=atkScore(m,o,a,p,mv);if(!ready(m,a))s*=.6;
    if(o.charge&&ready(m,a)&&expDmg(m,o,a)*(a.fx.shots>1?2:1)-arm(o,a)>=o.max*.25)s+=est(o,m,o.charge.a)*.6*Math.min(100,hitR(m,o,a))/100;
    if(isNP(a)){if(slowed(m,p)&&((m.npUsed||0)>=p.pace.np||a.mp>p.pace.maxMp)){held=a;continue}if(!koko(m,o,a,p)){s*=1-p.npRes;if(p.npRes>=.5)held=held||a}}
    L.push([a,s*(1+p.rand*(Math.random()*2-1))])}
  L.sort((x,y)=>y[1]-x[1]);const best=L[0]&&L[0][0];
  if(held&&best&&!isNP(best)&&m.holdLog!==G.rd&&(m.holdLog=G.rd))log(slowed(m,p)?`〔慢心〕${esc(m.c.name)}は本気を出さない`:`〔温存〕${esc(m.c.name)}は宝具を温存する`,'sys2');
  return L[0]?L[0]:[null,0]}
/* バフの点数：使った後の攻撃力の伸び＋受けるダメージの減り（慎重なほど重い）＋妨害の価値 − MPとHPの代価 */
function buffVal(m,o,a,p,mv,bestNow){const f=a.fx;if(a.fx.stun&&(o.stun||o.stunImm))return-1;
  const hor=Math.max(1,Math.min(4,Math.ceil(effHP(o)/Math.max(1,bestNow)))),T=f.turns?Math.min(f.turns>=900?4:f.turns,hor):1;
  const off=Math.max(0,withS(m,a,()=>Math.max(0,...atkList(m,o).map(x=>est(m,o,x,shotsOf(m,o,x)))))-bestNow);
  const inc=threat(o,m),incB=withS(m,a,()=>threat(o,m)),low=m.hp<m.max*.4?1.6:1;
  let v=off*T+(inc-incB)*Math.min(T,3)*(.4+p.caution)*low;
  if(f.stun)v+=inc*f.stun*(.6+p.trick);if(f.stunEach)v+=inc*T*(.6+p.trick);if(f.bind)v+=Math.max(0,...o.c.acts.filter(x=>isNP(x)&&can(o,m,x)).map(x=>est(o,m,x)))*.5*(.5+p.trick);
  if(f.oppEva||f.oppDef||f.oppSo||f.vuln)v*=1+p.trick*.5;
  m.c.autos.filter(x=>x.state&&x.state===a.stateName).forEach(x=>v+=(x.type==='dmg'?Math.max(0,avg(x.f)-arm(o)):x.type==='drain'?avg(x.f)*.6:avg(x.f)*.4)*T);
  if(f.noAtk)v-=bestNow*T*(1-p.caution*.5);
  if(f.summon)v+=Math.min(f.summon.hp,inc*T)*(.4+p.caution)+(f.mpPay?f.summon.mp*Math.max(mv,.2)*.5:0);
  if(f.mpFull)v+=(m.c.mp-m.mp)*Math.max(mv,.3);
  if(f.free)v+=T*Math.max(0,...m.c.acts.filter(x=>x.kind==='atk'&&can(m,o,x)).map(x=>cost(m,x)))*Math.max(mv,.5);
  if(f.cleanse)v+=cleanseVal(m,o);
  if(f.npHalf)v+=10;if(f.form&&m.c.formCh)v+=200;
  if(a.once&&!(m.hp<m.max*.5||inc>=m.hp*.4||koko(m,o,a,p)))v*=.5;
  if(a.mp>=20&&p.npRes>=.5&&!(m.hp<=m.max*.5||(o.npRd&&o.npRd>=G.rd-1)||inc>=m.hp*.4))v*=1-p.npRes;
  v-=cost(m,a)*mv;if(f.hpCost)v-=m.hp<=f.hpCost+1?999:f.hpCost*(.3+p.caution)*(m.hp<m.max*.4?3:1);
  return v}
/* 間合いのAI：今の距離と反対の距離で「自分の最善の攻撃 − 相手の脅威×慎重さ」を比べ、得なら動く */
function distVal(m,o,p,d){const k=G.dist;G.dist=d;try{const b=Math.max(0,...atkList(m,o).map(a=>est(m,o,a,shotsOf(m,o,a))*(ready(m,a)?1:.6)));return b-threat(o,m)*(.4+p.caution)}finally{G.dist=k}}
async function aiMove(m,o,p){if(m.moved||has(o,'bind'))return;const cur=G.dist,oth=cur==='far'?'near':'far',g=distVal(m,o,p,oth)-distVal(m,o,p,cur);if(g*mvRate(m,o)/100>2){await move(m,o);await wait(300)}}
async function aiTurn(m,o){await wait(500);const p=pers(m);await aiMove(m,o,p);if(G.over)return;
  const done=new Set(),buffs=async now=>{for(let i=0;i<5&&!G.over;i++){const mv=mpVal(m,o,p),bn=Math.max(0,...atkList(m,o).map(x=>est(m,o,x,shotsOf(m,o,x))));
    const c=m.c.acts.filter(a=>a.kind==='buff'&&can(m,o,a)&&!done.has(a.name)&&(now||a.fx.turns||!(a.fx.dmgPlus||a.fx.dieUp||a.fx.hitUp||a.fx.evaUp))).map(a=>[a,buffVal(m,o,a,p,mv,bn)*(1+p.rand*(Math.random()*2-1))]).filter(x=>x[1]>.8).sort((x,y)=>y[1]-x[1])[0];
    if(!c)break;done.add(c[0].name);if(chant(m,c[0])){if(c[1]>Math.max(3,chooseAtk(m,o,p,mv)[1]*.8)){await doAtk(m,o,c[0]);m.chanted=1;return}continue}await buff(m,c[0]);await wait(400);if(m.formEnd)break}};
  await buffs(false);if(G.over)return;if(m.formEnd){m.formEnd=0;return}if(m.chanted){m.chanted=0;return}
  const mv=mpVal(m,o,p);let [atk,s]=chooseAtk(m,o,p,mv);
  const h=m.c.acts.filter(a=>a.kind==='heal'&&can(m,o,a)).map(a=>{const miss=a.heal.res==='hp'?m.max-m.hp:m.c.mp-m.mp,g=Math.min(avg(a.heal.f),miss)*Math.min(1,rate(m,a.rate)/100);
    const w=a.heal.res==='hp'?(.3+p.caution)*(m.hp<m.max*.3?2.5:m.hp<m.max*.5?1.5:.5):Math.max(mv,.2);return[a,g*w+(a.fx.cleanse?cleanseVal(m,o):0)-cost(m,a)*mv]}).sort((x,y)=>y[1]-x[1])[0];
  const kill=atk&&(expDmg(m,o,atk)-arm(o,atk))>=effHP(o,atk);
  const hurt=h&&(h[0].heal.res==='mp'?m.mp<m.c.mp*.3:m.hp<m.max*(.3+.3*p.caution)||h[0].fx.cleanse&&cleanseVal(m,o)>=15);
  if(h&&hurt&&!kill&&h[1]>Math.max(s,2)){await buff(m,h[0]);return}
  const aim=m.c.acts.find(x=>x.kind==='aim');
  if(aim&&atk&&can(m,o,aim)&&!kill&&m.hp>m.max*.4){const b=withS(m,{fx:{turns:1,sure:1},stateName:'_aim'},()=>est(m,o,atk));if(b>2*est(m,o,atk)*(1+p.agg*.3)){await buff(m,aim);return}}
  if(atk||flOK(m,o)){if(!(atk&&!ready(m,atk)))await buffs(true);if(G.over)return;const [b,bs]=chooseAtk(m,o,p,mpVal(m,o,p));if(b)atk=b;
    if(flOK(m,o)){const fs=avg(m.c.flurry.f)*Math.max(...flList(m,o).map(y=>est(m,o,flAct(m,y))));if(!atk||fs>bs){await flurry(m,o);return}}
    if(atk&&can(m,o,atk))await doAtk(m,o,atk)}else log(`${esc(m.c.name)}は様子を見た`)}
const why=(m,o,a)=>{if(a.kind==='atk'&&far()&&rng(o,a)==='melee')return'遠いので届かない（間合いを詰める）';if(a.fx.mpAll&&m.mp<=0||cost(m,a)>mpAvail(m))return`MPが足りない（必要${cost(m,a)}・残り${mpAvail(m)}）`;
  if(a.once&&m.used[a.name]||a.uses&&(m.used[a.name]||0)>=a.uses)return'戦闘中の使用回数を使い切った';if(a.kind==='heal'&&(m.used[a.name]||0)>=HEALMAX)return`回復は戦闘中${HEALMAX}回まで`;if(a.kind==='buff'&&m.bt[a.name])return'このターンはもう使った';
  if(a.kind==='buff'&&a.stateName&&inState(m,a.stateName))return'すでに効いている';if(a.fx.hpBelow&&m.hp>m.max*a.fx.hpBelow/100)return`HP${a.fx.hpBelow}%以下で使える`;if(burnt(m,a))return'脳の焼尽で使えない';if(isNP(a)&&has(o,'bind'))return'捕縛中は宝具を使えない';
  if(a.kind==='atk'&&has(m,'noAtk'))return'この状態では攻撃できない';if(a.kind==='aim'&&m.aim)return'すでに狙いを定めている';if(a.kind==='heal'&&a.heal&&a.heal.res==='hp'&&m.hb>0)return'HP回復を封じられている';if(a.kind==='heal'&&a.heal&&a.heal.res==='hp'&&m.hp>=m.max)return'HPは満タン';
  if(!needOK(m,a))return'使用条件を満たしていない';if(a.kind==='atk'&&!formula(m,o,a))return a.fx.copy?'コピーできる剣技がまだない':'この状態では使えない';return'今は使えない'};
const tabOf=a=>a.kind==='atk'?'攻撃':a.kind==='buff'?'バフ':'回復・他';
async function playerTurn(m,o){OPT.tab='攻撃';while(!G.over){const ops=m.c.acts.filter(a=>a.kind!=='soCounter'&&a.kind!=='ally').map(a=>{const np=isNP(a),dis=!can(m,o,a);
    const s=dis?`<span class="why">${esc(why(m,o,a))}</span>`:`${a.kind==='atk'&&!chant(m,a)?`<span class="ev">期待${Math.round(est(m,o,a,shotsOf(m,o,a)))}</span> ・ `:''}${a.kind==='atk'?hitR(m,o,a):rate(m,a.rate)}% ・ MP${cost(m,a)} ・ ${esc(desc(m,o,a))}${np&&!ready(m,a)?' ・ このターンは溜めるだけ（次のターンに解放、命中+10）':''}${chant(m,a)?' ・ このターンは詠唱だけ（攻撃の代わり。次のターンに発動）':''}`;
    return{id:a.name,k:a.kind,tab:tabOf(a),dis,b:`${a.kind==='heal'?'［回復］':a.kind==='aim'?'［集中］':np?(ready(m,a)?'［解放］':'［溜め］'):''}${chant(m,a)?'［詠唱］':''}${esc(a.name)}`,s}});
  if(m.c.flurry)ops.push({id:'__fl',k:'atk',tab:'攻撃',dis:!flOK(m,o),b:esc(m.c.flurry.name),s:esc(`領域中のみ・模倣技を${m.c.flurry.f}回、MP0${m.c.flurry.noSo?'・相殺不可':''}で連続発動`)});
  if(!m.moved&&!has(o,'bind'))ops.push({id:'__mv',b:far()?'間合いを詰める':'間合いを離す',s:`${mvRate(m,o)}% ・ 手番は使わない`});
  const sv=G.surv&&SV&&!SV.auto&&SV.ps[0];if(sv&&sv.cs>0&&!m.bt.__cs)ops.push({id:'__cs',k:'atk',b:`令呪（残り${sv.cs}画）`,s:'MP全回復・必勝の命・治癒から1つ'});
  ops.push({id:'__end',b:'ターン終了',s:'攻撃せずに終える'});
  const id=await ask(`あなたのターン：移動・バフは各1回、攻撃か回復で終了`,ops);if(id==='__end')return;if(id==='__mv'){await move(m,o);continue}if(id==='__cs'){await cmdSeal(m,o);continue}if(id==='__fl'){await flurry(m,o);return}const a=m.c.acts.find(x=>x.name===id);
  if(chant(m,a)){await doAtk(m,o,a);return}
  if(a.kind==='buff')await buff(m,a);else if(a.kind==='heal'||a.kind==='aim'){await buff(m,a);return}else{await doAtk(m,o,a);return}}}
/* 令呪（サバイバルのあなただけ・戦争全体で3画）。手番は使わない。1ターン1画まで（Claude仮置き） */
async function cmdSeal(m,o){const p=SV.ps[0];const id=await ask(`令呪を切る（残り${p.cs}画）`,[{id:'mp',b:'魔力供給',s:'MPを全回復'},{id:'aim',b:'必勝の命',s:'次の攻撃に「威力2倍」か「必中」を付ける',dis:!!m.aim},{id:'hp',b:'治癒の命',s:m.hb>0?'HP回復を封じられている':'HPを最大の30%回復',dis:m.hb>0||m.hp>=m.max},{id:'x',b:'やめる'}]);
  if(id==='x')return;p.cs--;m.bt.__cs=1;log(`令呪をもって命ずる——（残り${p.cs}画）`,'sys');pop(m,'令呪','sp');snd('sp');
  if(id==='mp'){m.mp=m.c.mp;log('MPが全回復した','ok')}if(id==='aim'){m.aim=1;log('次の攻撃は狙い澄ました一撃になる','ok')}if(id==='hp'){const b=m.hp;m.hp=Math.min(m.max,m.hp+Math.round(m.max*.3));log(`HP ${b} → ${m.hp}`,'ok')}draw()}

/* ---------- ターン進行 ---------- */
async function autoFx(m,o,au){if(au.mp){if(m.mp<au.mp)return;m.mp-=au.mp}
  if(au.type==='dmg'){const k={fx:au.fx||{}},ar=arm(o,k),r=roll(au.f);let v=Math.max(0,r.t-ar);const mul=prod(m,'vuln')*prod(o,'cut');if(mul!==1)v=Math.floor(v*mul);
    log(`<span class="cmd">【${esc(au.key)}】</span> ${r.s} − 装甲${ar}${mul!==1?` ×${+mul.toFixed(2)}`:''} ＞ <b>${v}</b>`,'dmg');const d=damage(o,v,k);if(d>0&&has(m,'drain'))heal(m,{f:String(Math.floor(d/2)),res:'hp'});return}
  if(au.type==='drain'){const r=roll(au.f),v=Math.min(o.mp,r.t);o.mp-=v;log(`<span class="cmd">【${esc(au.key)}】</span> ${r.s} ＞ ${esc(o.c.name)}のMP −${v}`,'ok');if(v>0)heal(m,{f:String(v),res:m.hp<m.max?'hp':'mp'});return}
  if(au.type==='hp'&&(m.hp>=m.max||m.hb>0)||au.type==='mp'&&m.mp>=m.c.mp)return;
  log(`<span class="cmd">【${esc(au.key)}】</span>`);heal(m,{f:au.f,res:au.type},au.x2&&stateLike(m,au.x2)?2:1)}
async function turn(m,o){G.cur=m;m.bt={};m.moved=0;m.half=m.halfNext;m.halfNext=0;draw();log(`${esc(m.c.name)}のターン`,'sys');if(m.half)log('反動：このターンの全行動MP半減');
  for(const au of m.c.autos)if(au.start&&(!au.state||inState(m,au.state)))await autoFx(m,o,au);
  for(const sc of m.c.startChecks){const r=ccb(rate(m,sc.rate),sc.name);if(good(r)){m.states[sc.name]={left:2,fx:sc.fx};log(`${esc(sc.name)}：${esc(Palette.labels(sc.fx).join('・'))}`,'ok')}}
  for(const pd of m.pend){m.states[pd.n]={left:1,fx:pd.fx};log(`${esc(pd.n)}：${esc(Palette.labels(pd.fx).join('・'))}`,'ok')}m.pend=[];m.prevAtk=m.atkThis;m.atkThis=null;
  let skip=false;
  if(m.stun>0){m.stun--;m.stunImm=1;skip=true;log(`${esc(m.c.name)}は行動できない`,'ng')}
  else if(has(o,'stunEach')){skip=true;log(`${esc(m.c.name)}は領域の中で行動できない`,'ng')}
  else m.stunImm=0;
  if(!skip&&has(o,'bind')&&Object.values(o.states).some(s=>s.left>0&&s.fx.bind&&s.noEsc))log(`${esc(m.c.name)}は鎖から逃れられない`,'ng');
  else if(!skip&&has(o,'bind')){const b=Math.max(m.c.checks.STR||0,m.c.checks.DEX||0)||50,r=ccb(b,'捕縛からの脱出（STR/DEX）');
    if(good(r)){for(const k of Object.keys(o.states))if(o.states[k].fx.bind)delete o.states[k];log('捕縛から脱出した','ok')}}
  if(!skip){if(m.ai)await aiTurn(m,o);else await playerTurn(m,o)}if(G.over)return;
  for(const au of m.c.autos)if(!au.start&&(!au.state||inState(m,au.state))){await autoFx(m,o,au);if(G.over)return}
  if(m.burn>0)m.burn--;if(m.hb>0)m.hb--;
  for(const [n,s] of Object.entries(m.states)){s.left--;if(s.left<=0){delete m.states[n];if(m.sum&&m.sum.state===n){log(`${esc(m.sum.name)}が消えた`);m.sum=null}const bo=m.c.burnout;if(bo&&bo.state===n){const r=roll(bo.f);m.burn=r.t;log(`<span class="cmd">【${esc(bo.key)}】</span> ${r.s} ＞ ${r.t}ターンの間、術式と${m.c.altEva?esc(m.c.altEva.name):''}が使えない`,'ng')}}}
  if(m.tmp.eva){m.tmp.eva.left--;if(m.tmp.eva.left<=0)delete m.tmp.eva}m.tmp.dmg=[];m.tmp.die=0;m.tmp.hit=0;m.half=0;draw()}
async function run(){const g=G;if(!g.dist)g.dist='far';const order=g.first?[g.first,opp(g.first)]:[...G.f].sort((a,b)=>b.c.sp-a.c.sp);log(g.first?`${esc(order[0].c.name)}の奇襲！ 先攻を取った`:`${esc(order[0].c.name)}（SP${order[0].c.sp}）が先攻`,'sys');
  for(let rd=1;!g.over&&G===g&&rd<=60;rd++){g.rd=rd;log(`— ラウンド${rd} —`,'sys');for(const m of order){if(g.over)break;await turn(m,opp(m));await wait(250)}}
  if(G!==g)return;let w=G.f.find(x=>x.hp>0)||G.f[0],judge=false;if(!g.over){const r=G.f.map(x=>x.hp/x.max+(x.gl||[]).reduce((t,n,i)=>t+n*x.c.guts[i].hp,0)/x.max);if(r[0]!==r[1]){w=G.f[r[0]>r[1]?0:1];judge=true;log(`60ラウンド経過：残りHPの割合で判定（${G.f.map((x,i)=>esc(x.c.name)+' '+Math.round(r[i]*100)+'%').join(' 対 ')}）`,'sys')}}
  const draw60=!judge&&(!g.over||!G.f.some(x=>x.hp>0));if(g.sim){g.done(draw60?null:G.f.indexOf(w),g.rd);return}
  G.cur=null;draw();log(draw60?(g.over?'相打ち':'60ラウンドで決着つかず'):`${esc(w.c.name)}の${judge?'判定':''}勝利`,'sys');
  const pl=G.f.find(x=>!x.ai);snd(!pl||draw60?'page':w===pl?'win':'lose');if(!g.surv&&pl)recBattle(pl.c.name,draw60?'d':w===pl?'w':'l');
  if(g.surv){await ask(draw60?'決着つかず':`${esc(w.c.name)}の${judge?'判定':''}勝利`,[{id:'n',b:'夜を続ける',k:'main'}]);g.done(draw60?null:G.f.indexOf(w),g.rd);return}
  const r=await ask(draw60?'引き分け':`決着：${esc(w.c.name)}の勝利`,[{id:'again',b:'同じ設定でもう一戦',k:'main'},{id:'menu',b:'キャラ選択に戻る'},{id:'title',b:'タイトルへ'}]);r==='again'?start():r==='menu'?menu():title()}
function F(c,ai){c={...c,acts:c.acts.slice()};return{c,ai,sum:null,pend:[],prevAtk:null,atkThis:null,lastAct:null,hp:c.hp*OPT.hpMul,max:c.hp*OPT.hpMul,mp:c.mp,shield:c.shield||0,states:Object.fromEntries((c.passives||[]).map(p=>['P:'+p.name,{left:Infinity,fx:p.fx}])),
  tmp:{dmg:[]},used:{},bt:{},half:0,halfNext:0,last:null,fat:0,stun:0,stunImm:0,pen:0,aim:0,burn:0,rr:c.reroll?1:0,gl:(c.guts||[]).map(g=>g.max)}}
function start(){const A=ROSTER[OPT.a],B=ROSTER[OPT.b];G={f:[F(A,OPT.ctl!=='a'),F(B,OPT.ctl!=='b')],over:false,cur:null,opt:{...OPT}};
  setBattle(1);$('#board').innerHTML=boardHTML();draw();run()}
async function simulate(){const N=500,w=[0,0];let rds=0,q=0,dr=0;$('#simres').innerHTML='<p class="lead">計算中…</p>';await new Promise(r=>setTimeout(r,30));
  for(let i=0;i<N;i++){await new Promise(res=>{G={f:[F(ROSTER[OPT.a],true),F(ROSTER[OPT.b],true)],over:false,cur:null,sim:true,opt:{...OPT},done:(k,rd)=>{if(k===null)dr++;else w[k]++;rds+=rd;if(rd<=2)q++;res()}};run()})}
  G=null;const A=ROSTER[OPT.a].name,B=ROSTER[OPT.b].name;
  $('#simres').innerHTML=`<div class="card" style="margin-top:12px"><b>AI同士 ${N}戦（HP×${OPT.hpMul}・回避疲労${OPT.fat?'あり':'なし'}）</b><div class="num" style="margin-top:6px">${esc(A)} 勝率 ${(w[0]/N*100).toFixed(1)}% ・ ${esc(B)} 勝率 ${(w[1]/N*100).toFixed(1)}%${dr?` ・ 引き分け ${dr}`:''}<br>平均 ${(rds/N).toFixed(1)}ラウンドで決着 ・ 2ラウンド以内の決着 ${(q/N*100).toFixed(1)}%</div></div>`}

/* ---------- 聖杯戦争サバイバル（最小版） ----------
   7騎（自分＋CPU6騎、ボス除く）。昼に1つ行動（偵察・休息・同盟・奇襲）→ 夜に遭遇戦。
   HP・MP・蘇生ストック・本気モードは夜をまたいで持ち越す。最後の1騎が勝者（同盟は2騎になったら決裂） */
let SV=null;
const shuffle=a=>{for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
const svMax=p=>p.c.hp*OPT.hpMul,svAlive=()=>SV.ps.filter(p=>p.alive),svNm=p=>p.known?p.c.name:`${p.c.cls}のサーヴァント`;
function svRecover(p,h,m){p.hp=Math.min(svMax(p),p.hp+Math.round(svMax(p)*h));p.mp=Math.min(p.c.mp,p.mp+Math.round(p.c.mp*m))}
function svSetup(){const c=$('#ctl'),L=ROSTER.map((r,i)=>[r,i]).filter(([r])=>!r.boss);setBattle(0);$('#board').innerHTML='';let sel=-1;
  const render=()=>{c.innerHTML=`<div class="row" style="justify-content:space-between"><h2 style="font-size:22px">聖杯戦争サバイバル</h2><button class="btn small" data-s="back">タイトル</button></div><p class="lead">7騎で最後の1騎になるまで戦う。昼に1つ行動し、夜に遭遇した相手と戦う。HP・MPは持ち越し。令呪は3画。</p>
  <div class="pickgrid"><button class="pk${sel<0?' a':''}" data-s="pick:-1"><span class="sig">？</span>ランダム</button>${L.map(([r,i])=>`<button class="pk${sel===i?' a':''}" data-s="pick:${i}"><span class="sig">${esc(r.cls)}</span>${esc(r.name)}</button>`).join('')}</div>
  ${sel>=0?`<div class="card" style="margin-top:12px">${detail(sel)}</div>`:''}
  <div class="btns" style="margin-top:14px"><button class="btn main" data-s="go">召喚する</button></div>`};render();
  c.onclick=e=>{const t=e.target.closest('[data-s]');if(!t)return;snd('click');const[k,v]=t.dataset.s.split(':');if(k==='back'){c.onclick=null;return title()}if(k==='pick'){sel=+v;return render()}if(k==='edit')return;
    if(k==='go'){c.onclick=null;svStart(sel<0?L[Math.floor(Math.random()*L.length)][1]:sel)}}}
function svStart(me,auto){const L=ROSTER.map((r,i)=>i).filter(i=>!ROSTER[i].boss&&i!==me);
  SV={day:1,auto,news:[],ps:[me,...shuffle(L).slice(0,6)].map((i,k)=>({c:ROSTER[i],me:k===0,alive:true,known:k===0,ally:null,hp:ROSTER[i].hp*OPT.hpMul,mp:ROSTER[i].mp,gl:null,serious:0,cs:k===0?3:0}))};
  return svDay()}
const LOC=[['教会',16,20],['寺',50,13],['洋館',84,20],['橋',52,50],['港',14,78],['公園',44,86],['森',84,76]];
function svMap(pairs){const al=svAlive(),me=SV.ps[0],fp=new Set((pairs||[]).flat());
  const lines=(pairs||[]).filter(([x,y])=>x.loc!==undefined&&y.loc!==undefined).map(([x,y])=>`<line x1="${LOC[x.loc][1]}" y1="${LOC[x.loc][2]}" x2="${LOC[y.loc][1]}" y2="${LOC[y.loc][2]}" stroke="#c62f45" stroke-width=".9" stroke-dasharray="2 1.5"/>`).join('');
  return`<div class="map" role="img" aria-label="夜の街の地図：生存${al.length}騎"><svg viewBox="0 0 100 100" preserveAspectRatio="none"><path d="M16 20L50 13L84 20M50 13L52 50L14 78M52 50L44 86M52 50L84 76M16 20L52 50M84 20L52 50" stroke="#1f3236" stroke-width=".8" fill="none"/><path d="M0 62Q30 56 52 64T100 58" stroke="#16324a" stroke-width="3" fill="none"/>${lines}</svg>
  ${LOC.map(([n,x,y])=>`<span class="loc" style="left:${x}%;top:${y+7}%"><i></i>${n}</span>`).join('')}
  ${al.filter(p=>p.loc!==undefined).map(p=>`<span class="mt${p.me?' me':''}${p.ally&&me.alive&&p.ally===me?' al':''}${p.known?'':' unk'}${fp.has(p)?' fight':''}" style="left:${LOC[p.loc][1]}%;top:${LOC[p.loc][2]}%" title="${esc(svNm(p))}">${esc(p.c.cls)}</span>`).join('')}</div>`}
function svBoard(pairs,label){setBattle(0);const ps=SV.ps;let brk=false;
  $('#board').innerHTML=`<div class="row" style="justify-content:space-between;margin:6px 0 8px"><h3>${label||SV.day+'日目・昼'}</h3><span class="num">生存 ${svAlive().length}/7</span></div>${svMap(pairs)}
  ${SV.news.length&&!pairs?`<div class="news"><h3>朝の報せ<small>${SV.day}日目</small></h3>${SV.news.map(n=>`<p>${n}</p>`).join('')}</div>`:''}
  <div class="roster" style="margin-top:12px">${ps.map(p=>{const sh=p.known||!p.alive;let dc='';if(!p.alive){dc=p.seen?' dead':' shatter';if(!p.seen)brk=true;p.seen=1}
  return`<div class="card row"><span class="sig${dc}">${esc(p.c.cls)}</span><div style="flex:1"><b>${esc(sh?p.c.name:svNm(p))}</b>${p.me?' <span class="chip">あなた</span>':''}${p.ally?' <span class="chip">同盟</span>':''}${p.serious?' <span class="chip">本気</span>':''}${p.alive?'':' <span class="chip r">脱落</span>'}
  ${p.alive&&p.known?`<div class="num">HP${p.hp}/${svMax(p)} ・ MP${p.mp}/${p.c.mp}</div><div class="bar hp${p.hp<svMax(p)*.3?' low':''}"><i style="width:${pctW(p.hp,svMax(p))}%"></i></div>`:p.alive?'<div class="num">正体不明</div>':''}</div></div>`}).join('')}</div>`;
  if(brk)setTimeout(()=>snd('break'),300);updHud()}
async function svDay(){const me=SV.ps[0];if(svEnd())return;
  const al=svAlive();al.forEach(p=>svRecover(p,.1,.2));const lc=shuffle(LOC.map((_,i)=>i));al.forEach((p,i)=>p.loc=lc[i%lc.length]);
  let act='rest',tg=null;
  if(me.alive&&!SV.auto){svBoard();const foes=al.filter(p=>!p.me&&p!==me.ally);
    const id=await ask(`${SV.day}日目・昼：行動を1つ選ぶ`,[{id:'scout',ic:'偵',b:'偵察',s:'正体不明の1騎のクラス以外（真名・HP・MP）を探る',dis:!foes.some(p=>!p.known)},{id:'rest',ic:'休',b:'休息',s:'HPを最大の40%、MPを60%回復'},
      {id:'ally',ic:'盟',b:'同盟',s:'成功すれば互いに戦わない。相手が弱っているほど応じやすい。最後の2騎で決裂',dis:!!me.ally||foes.length<2},{id:'amb',ic:'襲',b:'奇襲',s:'今夜その相手と必ず戦う。先攻を取り、相手は最初の被弾まで回避−20',k:'atk',dis:!foes.length}],{cls:'cards'});
    act=id;if(id==='ally'||id==='amb'){const t=await ask(id==='ally'?'誰に同盟を持ちかける？':'誰を奇襲する？',foes.map((p,i)=>({id:String(i),b:esc(svNm(p)),s:p.known?`HP${p.hp}/${svMax(p)}`:'正体不明'})).concat([{id:'x',b:'やめて休息する'}]));
      if(t==='x')act='rest';else tg=foes[+t]}}
  else if(me.alive)act=me.hp<svMax(me)*.5?'rest':'none';
  SV.news=[];SV.amb=null;
  if(me.alive){if(act==='rest'){svRecover(me,.4,.6);SV.news.push('あなたは休息した')}
    if(act==='scout'){const u=shuffle(al.filter(p=>!p.me&&!p.known))[0];u.known=true;SV.news.push(`偵察：${esc(u.c.cls)}のサーヴァントの正体は${esc(u.c.name)}（HP${u.hp}/${svMax(u)}）`)}
    if(act==='ally'){const ok=Math.random()<.3+.4*(1-tg.hp/svMax(tg));if(ok){me.ally=tg;tg.ally=me;tg.known=true;SV.news.push(`${esc(tg.c.name)}と同盟を結んだ`)}else SV.news.push(`${esc(svNm(tg))}は同盟を断った`)}
    if(act==='amb')SV.amb=tg}
  al.filter(p=>!p.me).forEach(p=>{p.hunt=false;if(p.hp<svMax(p)*.5||p.mp<p.c.mp*.3)svRecover(p,.4,.6);else p.hunt=Math.random()<.6});
  return svNight()}
function svEnd(){const al=svAlive();if(al.length===2&&al[0].ally===al[1]){al[0].ally=al[1].ally=null;SV.news.push('残り2騎。同盟は決裂した')}
  if(al.length>1)return false;SV.over=true;const w=al[0];SV.ps.forEach(p=>p.known=true);if(SV.auto)return true;svBoard(null,'聖杯戦争、終結');
  const me=SV.ps[0];recSurv(!!(w&&w.me),w&&w.me?1:me.rank||0);updHud();
  if(w){const g=document.createElement('div');g.className='grail';g.setAttribute('role','dialog');g.innerHTML=`<div class="cup"></div><h2>聖杯顕現</h2><p>${w.me?`あなたと${esc(w.c.name)}が、最後の1騎として聖杯を手にした`:`聖杯は${esc(w.c.name)}の手に渡った`}</p><p class="num">${SV.day}日目 ・ タップで閉じる</p>`;g.onclick=()=>g.remove();document.body.appendChild(g);snd(w.me?'win':'lose')}
  ask(w&&w.me?`聖杯を手にした——${esc(w.c.name)}の勝利`:`聖杯を手にしたのは${w?esc(w.c.name):'誰もいない'}`,[{id:'again',b:'もう一度召喚する',k:'main'},{id:'menu',b:'タイトルへ'}]).then(r=>{document.querySelectorAll('.grail').forEach(g=>g.remove());r==='again'?svSetup():title()});return true}
function svF(p){const m=F(p.c,!p.me||!!SV.auto);m.hp=p.hp;m.mp=Math.min(p.mp,p.c.mp);if(p.gl)m.gl=p.gl.slice();if(p.serious)m.serious=1;return m}
function svFight(a,b){const watch=(a.me||b.me)&&!SV.auto;if(a.me)b.known=true;if(b.me)a.known=true;
  return new Promise(res=>{const A=svF(a),B=svF(b),first=SV.amb&&a.me&&b===SV.amb?A:null;if(first)B.fat=20;
    G={f:[A,B],over:false,cur:null,sim:!watch,surv:true,first,opt:{...OPT},done:k=>{
      [[a,A],[b,B]].forEach(([p,m])=>{p.hp=Math.max(0,m.hp);p.mp=Math.max(0,m.mp);p.gl=m.gl;if(m.serious&&!p.serious){p.c=m.c;p.serious=1}if(p.hp<=0||m.lost){p.alive=false;if(p.ally){p.ally.ally=null;p.ally=null}}});
      G=null;res(k)}};
    if(watch){setBattle(1);$('#board').innerHTML=boardHTML()}draw();run()})}
async function svNight(){const al=svAlive(),me=SV.ps[0],pairs=[],used=new Set(),ok=(x,y)=>x!==y&&x.ally!==y&&!used.has(x)&&!used.has(y);
  const pair=(x,y)=>{pairs.push([x,y]);used.add(x);used.add(y)};
  if(SV.amb&&SV.amb.alive)pair(me,SV.amb);
  if(me.alive&&!used.has(me)&&Math.random()<.5){const c=shuffle(al.filter(p=>ok(me,p)&&p.hunt))[0];if(c)pair(c,me)}
  for(const p of shuffle(al.filter(p=>!p.me&&p.hunt))){if(used.has(p))continue;const c=shuffle(al.filter(q=>!q.me&&ok(p,q)))[0];if(c)pair(p,c)}
  if(!pairs.length){const L=shuffle(al.filter(p=>!p.me||!me.alive||SV.auto));for(const p of L){const c=L.find(q=>ok(p,q));if(c){pair(p,c);break}}}
  if(!pairs.length&&me.alive){const c=al.find(p=>ok(me,p));if(c)pair(c,me)}
  if(pairs.length&&!SV.auto&&me.alive){svBoard(pairs,`${SV.day}日目・夜`);const mine=pairs.some(q=>q.includes(me));
    await ask(mine?`今夜、${esc(svNm(pairs.find(q=>q.includes(me)).find(p=>!p.me)))}と遭遇した`:`今夜は${pairs.length}組が戦う。あなたは遭遇しなかった`,[{id:'n',b:mine?'戦いに向かう':'夜明けを待つ',k:'main'}])}
  for(const [x,y] of pairs.sort((u,v)=>(u[0].me||u[1].me)-(v[0].me||v[1].me))){const k=await svFight(x,y);
    const dx=!x.alive,dy=!y.alive;SV.news.push(`${SV.day}日目・夜：${esc(svNm(x))} 対 ${esc(svNm(y))} → ${dx&&dy?'相打ち':dx?`${esc(svNm(y))}の勝利。${esc(svNm(x))}は脱落`:dy?`${esc(svNm(x))}の勝利。${esc(svNm(y))}は脱落`:'決着つかず、両者退いた'}`)}
  if(!pairs.length)SV.news.push(`${SV.day}日目・夜：戦いは起きなかった`);
  if(!me.alive&&!me.rank)me.rank=svAlive().length+1;
  if(me.alive===false&&!SV.auto&&!SV.toldDead){SV.toldDead=1;svBoard();await ask('あなたのサーヴァントは脱落した',[{id:'n',b:'残りの戦いを見届ける',k:'main'}])}
  SV.day++;if(SV.day>60){SV.over=true;return}return svDay()}

/* ---------- 設定画面 ---------- */
function recHTML(){const r=loadRec(),L=Object.entries(r.c).sort((a,b)=>(b[1].w+b[1].l)-(a[1].w+a[1].l));
  if(!L.length&&!r.sv.runs)return'<p class="num" style="text-align:center">戦績はまだありません</p>';
  return`<h3>戦績</h3>${r.sv.runs?`<p class="num">サバイバル ${r.sv.runs}回 ・ 優勝 ${r.sv.wins}回${r.sv.best?` ・ 最高 ${r.sv.best}位`:''}</p>`:''}${L.length?`<table><thead><tr><th>サーヴァント</th><th>勝</th><th>敗</th><th>勝率</th></tr></thead><tbody>${L.map(([n,c])=>`<tr><td>${esc(n)}</td><td class="r">${c.w}</td><td class="r">${c.l}</td><td class="r">${Math.round(c.w/Math.max(1,c.w+c.l+c.d)*100)}%</td></tr>`).join('')}</tbody></table>`:''}`}
function title(){G=null;SV=null;setBattle(0);$('#board').innerHTML='';const c=$('#ctl');
  c.innerHTML=`<div class="title"><div class="crest" aria-hidden="true">杯</div><h1>聖杯戦争</h1><p class="sub">バトルエンジン ─ ココフォリアのパレットで戦う非公式ファンゲーム</p></div>
  <div class="btns"><button class="btn main" data-p="vs">対戦</button><button class="btn" data-p="surv"><b>聖杯戦争サバイバル</b><small>7騎で最後の1騎を目指す（昼の行動→夜の戦闘）</small></button><button class="btn" data-p="add"><b>パレットからキャラを追加</b><small>ココフォリアのパレットを貼り付ける</small></button></div>
  <div class="recs">${recHTML()}</div>`;updHud();
  c.onclick=e=>{const t=e.target.closest('[data-p]');if(!t)return;snd('click');c.onclick=null;const p=t.dataset.p;if(p==='vs')menu();else if(p==='surv')svSetup();else editor('')}}
/* キャラの能力をレーダー図に。火力 = 攻撃のダメージ式の期待値の最大。ボスを除いた最大値を外周にする */
const fire=r=>Math.max(0,...r.acts.filter(a=>a.kind==='atk'&&a.dmg).map(a=>avg(a.dmg)||0));
function radar(ch){const ax=[['HP',r=>r.hp],['MP',r=>r.mp],['装甲',r=>r.armor],['SP',r=>r.sp],['回避',r=>r.eva],['火力',fire]],mx=ax.map(([,f])=>Math.max(1,...ROSTER.filter(r=>!r.boss).map(r=>f(r)||0)));
  const pt=(i,v)=>{const t=-Math.PI/2+i*Math.PI/3,R=48*Math.min(1.15,Math.max(0,v));return[(70+R*Math.cos(t)).toFixed(1),(68+R*Math.sin(t)).toFixed(1)]};
  return`<svg class="radar" viewBox="0 0 140 136" role="img" aria-label="${esc(ch.name)}の能力：${ax.map(([n,f])=>n+(Math.round(f(ch))||0)).join('・')}">${[1/3,2/3,1].map(k=>`<polygon points="${ax.map((_,i)=>pt(i,k).join(',')).join(' ')}" fill="none" stroke="#24393e"/>`).join('')}
  <polygon points="${ax.map(([,f],i)=>pt(i,(f(ch)||0)/mx[i]).join(',')).join(' ')}" fill="#c62f4555" stroke="#e9a0ab" stroke-width="1.5"/>${ax.map(([n],i)=>{const[x,y]=pt(i,1.3);return`<text x="${x}" y="${y}" text-anchor="middle" dominant-baseline="middle">${n}</text>`}).join('')}</svg>`}
function detail(i){const r=ROSTER[i];if(!r)return'';const memo=window.AI&&AI.memo&&AI.memo[r.name];
  return`<div class="detail">${radar(r)}<div><div class="row"><span class="sig">${esc(r.cls)}</span><div><h3>${esc(r.name)}</h3><div class="num">HP${r.hp}（×${OPT.hpMul}） MP${r.mp} 装甲${r.armor} SP${r.sp} 回避${r.eva} ・ 技${r.acts.length}</div></div></div>
  ${memo?`<p class="memo">${esc(memo)}</p>`:''}${r.boss?'<span class="chip r">ボス</span>':''}${r.custom?'<span class="chip">追加</span>':''}<div style="margin-top:8px"><button class="btn small" data-p="edit:${i}" data-s="edit:${i}">パレットの中身</button></div></div></div>`}
let PICK='a',SHOW=null;
function menu(){G=null;setBattle(0);$('#board').innerHTML='';const c=$('#ctl');const A=ROSTER[OPT.a],B=ROSTER[OPT.b];if(SHOW===null||!ROSTER[SHOW])SHOW=PICK==='a'?OPT.a:OPT.b;
  const who=k=>OPT.ctl===k?'あなた':'AI',slot=(k,r)=>`<div class="slotb${PICK===k?' on':''}" data-p="slot:${k}" role="button" tabindex="0" aria-pressed="${PICK===k}"><span class="num">${k.toUpperCase()} ・ ${who(k)}</span><span class="sig">${esc(r.cls)}</span><br><b>${esc(r.name)}</b></div>`;
  c.innerHTML=`<div class="row" style="justify-content:space-between"><h2 style="font-size:22px">対戦の準備</h2><button class="btn small" data-p="title">タイトル</button></div>
  <div class="slots" style="margin-top:12px">${slot('a',A)}<span class="vs">VS</span>${slot('b',B)}</div>
  <p class="num" style="margin:8px 0 0">${PICK.toUpperCase()}の枠を選び中：下の印章をタップ</p>
  <div class="pickgrid">${ROSTER.map((r,i)=>`<button class="pk${i===OPT.a?' a':''}${i===OPT.b?' b':''}" data-p="pick:${i}" aria-label="${esc(r.name)}"><span class="sig">${esc(r.cls)}</span>${esc(r.name)}${r.boss?'<small>ボス</small>':r.custom?'<small>追加</small>':''}</button>`).join('')}</div>
  <div class="card" style="margin-top:12px">${detail(SHOW)}</div>
  <label>操作</label><div class="btns three"><button class="btn pick${OPT.ctl==='a'?' on':''}" data-p="ctl:a"><b>Aを操作</b></button><button class="btn pick${OPT.ctl==='b'?' on':''}" data-p="ctl:b"><b>Bを操作</b></button><button class="btn pick${OPT.ctl==='ai'?' on':''}" data-p="ctl:ai"><b>AI同士で観戦</b></button></div>
  <label>バランス調整</label><div class="btns three"><button class="btn pick${OPT.hpMul===2?' on':''}" data-p="hp:2"><b>HP×2</b><small>標準</small></button><button class="btn pick${OPT.hpMul===1?' on':''}" data-p="hp:1"><b>HP×1</b><small>パレットのまま</small></button><button class="btn pick${OPT.hpMul===3?' on':''}" data-p="hp:3"><b>HP×3</b><small>長期戦</small></button><button class="btn pick${OPT.fat?' on':''}" data-p="fat"><b>回避疲労 ${OPT.fat?'あり':'なし'}</b><small>回避成功ごとに次の回避−15%</small></button></div>
  <div class="btns" style="margin-top:14px"><button class="btn main" data-p="go">戦闘開始</button><button class="btn" data-p="sim"><b>バランス検証</b><small>AI同士500戦して勝率を出す</small></button><button class="btn" data-p="add"><b>パレットからキャラを追加</b><small>ココフォリアのパレットを貼り付ける</small></button></div>
  <div id="simres"></div>`;updHud();
  c.onclick=e=>{const t=e.target.closest('[data-p]');if(!t)return;snd('click');const[p,v]=t.dataset.p.split(':');
    if(p==='go'){c.onclick=null;start()}else if(p==='title'){c.onclick=null;title()}else if(p==='sim')simulate();else if(p==='add')editor('');else if(p==='edit')editor(ROSTER[+v].src);
    else{if(p==='slot'){PICK=v;SHOW=PICK==='a'?OPT.a:OPT.b}if(p==='pick'){OPT[PICK]=+v;SHOW=+v;if(PICK==='a')PICK='b'}if(p==='ctl')OPT.ctl=v;if(p==='hp')OPT.hpMul=+v;if(p==='fat')OPT.fat=!OPT.fat;menu()}}}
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
function editor(src){G=null;setBattle(0);$('#board').innerHTML='';const c=$('#ctl');let parsed=null;const cu=loadCustom();
  c.innerHTML=`<h3>パレットからキャラを追加</h3><p class="lead">先頭に「名前:〇〇 クラス:〇 HP:〇〇 MP:〇〇 装甲:〇 SP:〇〇 回避:〇〇」の1行を入れて、ココフォリアのパレットをそのまま貼り付けます。</p>
  <textarea id="pt" rows="14" spellcheck="false">${esc(src||TEMPLATE)}</textarea>
  <div class="btns" style="margin-top:10px"><button class="btn main" data-e="parse">読み込む</button><button class="btn" data-e="save" id="sv" disabled><b>保存して登録</b><small>このブラウザに保存</small></button><button class="btn" data-e="back"><b>戻る</b></button></div><div id="rep"></div>`;
  const doParse=()=>{parsed=Palette.parse($('#pt').value);$('#rep').innerHTML=report(parsed)+(cu[parsed.name]?`<div class="btns" style="margin-top:8px"><button class="btn" data-e="del"><b>追加した「${esc(parsed.name)}」を削除</b></button></div>`:'');$('#sv').disabled=false};
  if(src)doParse();
  c.onclick=e=>{const t=e.target.closest('[data-e]');if(!t||t.disabled)return;const p=t.dataset.e;
    if(p==='parse')doParse();else if(p==='back')menu();
    else if(p==='save'){doParse();cu[parsed.name]=$('#pt').value;saveCustom(cu);boot(1)}
    else if(p==='del'){delete cu[parsed.name];saveCustom(cu);boot(1)}}}
async function boot(toMenu){let texts=[];try{const list=await(await fetch('chars/index.json',{cache:'no-cache'})).json();texts=await Promise.all(list.map(async f=>(await fetch('chars/'+f,{cache:'no-cache'})).text()))}catch(e){}
  const all=new Map();texts.forEach(t=>{const c=Palette.parse(t);all.set(c.name,c)});Object.values(loadCustom()).forEach(t=>{const c=Palette.parse(t);c.custom=1;all.set(c.name,c)});
  await Promise.all([...all.values()].filter(c=>c.formFile).map(async c=>{try{c.formCh=Palette.parse(await(await fetch('chars/'+c.formFile,{cache:'no-cache'})).text())}catch(e){}}));
  ROSTER=[...all.values()];if(!ROSTER.length){$('#ctl').innerHTML='<p class="warn">キャラを読み込めませんでした。</p>';editor('');return}
  OPT.a=Math.min(OPT.a,ROSTER.length-1);OPT.b=Math.min(OPT.b,ROSTER.length-1);toMenu?menu():title()}
window.__test={title,menu,svSetup,svStart,SV:()=>SV,Palette,ROSTER:()=>ROSTER,OPT,F,run,setG:g=>{G=g},boot};
boot();
}
