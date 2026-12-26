/* 戦闘エンジンと画面。キャラは chars/*.txt のパレットと、画面から追加したパレットから読み込む */
(function(){
const $=s=>document.querySelector(s);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let G=null,ROSTER=[];
/* CPUの強さ lv：0 見習い（作戦・先読みなし、ゆらぎ大）／1 英霊（今までのCPU）／2 心眼（作戦＋先読み＋1戦を仮に回して手を比べる）。画面の初期は心眼、
   tools（Node）は総合勝率を今まで通り「英霊」で測るため初期1（環境変数 LV=2 で心眼） */
const LV0=()=>{if(typeof process!=='undefined'&&process.versions&&process.versions.node)return process.env.LV!=null?+process.env.LV:1;try{const v=localStorage.getItem('seihai-lv');return v!==null&&+v>=0&&+v<=2?+v:2}catch(e){return 2}};
const LVN=['見習い','英霊','心眼'],LVS=['作戦も先読みもせず、ゆらぐ','今までのCPU','作戦を立て、数手先とあなたの癖を読む'];
const NB0=()=>{if(typeof process!=='undefined'&&process.versions&&process.versions.node)return process.env.NB!=='0';try{return true /* 2026-12-08 提案書8：従来の戦闘は設定から外した（検証の NB=0 だけ残す） */}catch(e){return true}}; /* 2026-12-07 作者決定：新を標準に（従来は NB=0 ／ 設定で選ぶ） */ // 新しい戦闘（試作）。初期は従来
const LSG=(k,d)=>{try{const v=localStorage.getItem(k);return v==null?d:v}catch(e){return d}};
const OPT={a:0,b:1,a2:-1,b2:-1,a3:-1,b3:-1,ctl:'a',hpMul:2,fat:false,np:'full',cs:false,lv:LV0(),nb:NB0(),dsc:LSG('seihai-dsc','0')==='1',ad:LSG('seihai-ad','big'),bf:LSG('seihai-bf','auto'),mo:LSG('seihai-mo','auto')}; // dsc：技の説明を出す（スマホ）／ad：防御を聞く時 big＝痛い時だけ・all＝毎回／bf：バフ auto＝おまかせ・self＝自分で選ぶ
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
const wait=ms=>(G&&G.sim)?Promise.resolve():new Promise(r=>setTimeout(r,ms*.6*(autoP()?.4:1)));
/* おまかせ戦闘（2026-12-08 作者「プレイヤーが選択できるように」）：あなたのキャラ（own）をCPUが動かし、山場・令呪・退く時だけあなたが選ぶ。早送りで進む */
const hum=x=>!!x&&(!x.ai||!!x.own),loc=x=>hum(x)&&!(G&&G.net&&x.team!==G.net.me) /* この端末で操作するキャラ（合言葉の対戦では相手のキャラを除く） */,autoP=()=>!!(G&&G.f&&!G.sim&&G.f.some(x=>x.own&&x.ai));
const avg=f=>!f?0:f.split('+').reduce((s,t)=>{const x=t.match(/^(\d+)D(\d+)$/i);return s+(x?x[1]*(+x[2]+1)/2:+t||0)},0);
/* 乱数（2026-12-16 合言葉の対戦）：戦闘の判定・選択は rnd()。2台の対戦では両方の端末で同じ種の乱数（RNGF）を使い、同じ戦闘を動かす。演出・セリフの乱数は Math.random のまま */
let RNGF=null;const rnd=()=>RNGF?RNGF():Math.random();
function roll(f){let t=0;const p=[];f.split('+').forEach(s=>{const x=s.match(/^(\d+)D(\d+)$/i);if(x){const r=[];for(let i=0;i<+x[1];i++)r.push(1+Math.floor(rnd()*+x[2]));t+=r.reduce((a,b)=>a+b,0);p.push(`[${r.join(',')}]`)}else{t+=+s||0;p.push(s)}});return{t,s:`${f} ＞ ${p.join('+')} ＞ ${t}`}}
/* 真名を伏せる（サバイバル）：G.mask の 真名→「〇のサーヴァント」 に置き換えて表示 */
const mask=h=>{if(G&&G.mask&&G.mask.size)for(const [k,v] of G.mask)h=h.split(k).join(v);return h};
const log=(h,c='')=>{if(G&&G.sim)return;if(!c&&/^<span class="cmd">【/.test(h))c='dice';const l=$('#log');if(!l)return;const p=document.createElement('p');p.className=c;p.innerHTML=mask(h);l.appendChild(p);l.scrollTop=l.scrollHeight};
function ccb(rt,name,spx=0){const v=1+Math.floor(rnd()*100);const r=v<=rt?(v<=5+spx?'sp':'ok'):(v>=96?'fb':'ng');
  const lb={sp:'決定的成功（スペシャル）',ok:'成功',ng:'失敗',fb:'致命的失敗'}[r];log(`<span class="full"><span class="cmd">CCB&lt;=${rt} 【${esc(name)}】</span> (1D100&lt;=${rt}) ＞ ${v} ＞ </span><span class="short">【${esc(name)}】 </span><b class="${r}">${lb}</b>`,'roll');diceFx(rt,v,r,name,spx);return r}
const good=r=>r==='ok'||r==='sp';
const sumL=(t,g)=>log(t,'sum'+(g?' g':''));

/* ---------- 状態と計算 ---------- */
/* 陣営（m.team 0/1）。1対1なら相手、パーティー戦なら狙っている敵（m.tgt）。倒れた者は手番を飛ばす */
const foes=m=>G.f.filter(x=>x.team!==m.team&&x.hp>0),mates=m=>G.f.filter(x=>x!==m&&x.team===m.team&&x.hp>0);
const opp=m=>{if(G.f.length===2)return G.f[0]===m?G.f[1]:G.f[0];const t=m.tgt&&m.tgt.hp>0&&m.tgt.team!==m.team?m.tgt:foes(m)[0];return t||G.f.find(x=>x.team!==m.team)};
const teamDown=t=>!G.f.some(x=>x.team===t&&x.hp>0);
const teams=()=>[...new Set(G.f.map(x=>x.team))],upT=()=>teams().filter(t=>!teamDown(t)); /* 三つ巴（サバイバル）では陣営が3つ以上 */
const checkOver=()=>{if(upT().length<=1)G.over=true};
const party=()=>!!(G&&G.f&&G.f.length>2);
const act=m=>Object.values(m.states).filter(s=>s.left>0);
/* 領域の押し合い（2026-12-07 作者決定）：領域展開・固有結界は「領域」（状態に dom）。相手も領域を張っているか、相手が簡易領域（domGuard）中なら、
   こちらの領域の必中効果（必中・回避不可・相殺不可・毎ターン行動不能）は消え、領域の自動ダメージは半分（Claude案・作者承認） */
const DOM=a=>/領域展開|ブレイドワークス|固有結界/.test(a.name),SUREK=new Set(['sure','noEva','noSo','stunEach']);
const domOn=m=>Object.values(m.states).some(s=>s.left>0&&s.dom);
const domSup=m=>{const o=G&&G.f?opp(m):null;return!!o&&(domOn(o)||Object.values(o.states).some(s=>s.left>0&&s.fx.domGuard))};
const has=(m,k)=>act(m).some(s=>s.fx[k]&&!(s.dom&&SUREK.has(k)&&domSup(m)));
/* 捕縛は「誰を縛ったか」を状態に持つ（on）。2対1・2対2で、縛った相手とは別の相手を狙っている間も縛られたまま・縛っていない相手は縛られない（2026-12-09） */
const binds=(x,y)=>act(x).some(s=>s.fx.bind&&!s.hold&&(!s.on||s.on===y)),boundBy=m=>G.f.find(x=>x.team!==m.team&&x.hp>0&&binds(x,m));
const sum=(m,k)=>act(m).reduce((t,s)=>t+(+s.fx[k]||0),0);
const prod=(m,k)=>act(m).reduce((t,s)=>t*(s.fx[k]||1),1);
const inState=(m,n)=>!!(m.states[n]&&m.states[n].left>0);
const stateLike=(m,k)=>Object.keys(m.states).find(n=>m.states[n].left>0&&n.includes(k));
const isNP=a=>a.kind==='atk'&&(a.mp>=20||/宝具/.test(a.note));
/* 間合い（組ごと：G.dd[ペア]＝far/near、既定は遠い。パーティー戦で味方と別々）。近接技は近い時だけ、射撃は近いと命中−10。宝具は1ターン溜めてから解放（m.charge） */
const pk=(a,b)=>{const i=G.f.indexOf(a),j=G.f.indexOf(b);return i<j?i+'-'+j:j+'-'+i},dGet=(m,o)=>(G.dd&&G.dd[pk(m,o)])||'far',dSet=(m,o,d)=>{(G.dd||(G.dd={}))[pk(m,o)]=d};
const far=(m,o)=>{if(!G)return false;m=m||G.cur||G.f[0];o=o||opp(m);return dGet(m,o)==='far'},distPen=(m,o,a)=>G&&!far(m,o)&&rng(o,a)==='ranged'?10:0;
const ready=(m,a)=>!isNP(a)||!!a.fx.quick||!!m.csNP||!!(m.charge&&m.charge.a===a)||(a.fx.sword&&has(m,'free')); // UBW中の剣の投影は溜め不要
const chant=(m,a)=>false; // 固有結界の詠唱（1ターン溜めてから発動）は 2026-12-09 作者「詠唱要素なしに」で外した。UBWはすぐ張れて、同時展開の張り返しにも使える
const mvRate=(m,o)=>Math.max(20,Math.min(90,(far(m,o)?60+(mates(m).some(x=>dGet(o,x)==='near')?10:0):50)+(m.c.sp-o.c.sp)*5));/* 味方が引きつけている相手には詰めやすい（提案5） */
const snd=n=>{if(G&&G.sim)return;if(window.SFX)SFX.play(n)};
const meF=()=>G&&G.f?(G.f.find(loc)||G.f[0]):null,side=m=>{const me=meF();return me&&m.team===me.team?'bot':'top'};
const tIx=m=>G.f.filter(x=>side(x)===side(m)).indexOf(m),tN=m=>G.f.filter(x=>side(x)===side(m)).length; /* 上下の並び（三つ巴では上に複数の陣営） */
function bump(el,c){if(!el||!el.classList)return;el.classList.remove(c);void el.offsetWidth;el.classList.add(c)}
/* ---------- セリフ：lines/〇〇.txt に「【場面：条件、条件】セリフ」。条件が細かいほど優先、同じ細かさならランダム ----------
   場面ごとの出る確率 SAYP（1＝必ず）。条件つきのセリフは出やすい。同じキャラは同じラウンドに2回は喋らない（必ず喋る場面を除く） */
const SAYP={開戦:1,宝具:1,勝利:1,敗北:1,本気:1,令呪:1,踏みとどまり:1,看破:1,瀕死:1,撤退:1,味方撃破:1,半分:.7,溜め:.6,見切り:.7,回避:.35,被弾:.5,読み勝ち:.35,読み負け:.25,攻撃:.2,ターン:.1};
function parseLines(t){const L=[];for(const raw of String(t).split(/\r?\n/)){const x=raw.trim().match(/^【([^】：:]+)(?:[：:]([^】]*))?】\s*(.+)$/);if(!x)continue;
    const cond=(x[2]||'').split(/[、,]/).map(v=>v.trim()).filter(Boolean).map(v=>{const q=v.match(/^(相手クラス|相手|技|味方)\s*=\s*(.+)$/);return q?{k:q[1],v:q[2].split('|').map(w=>w.trim())}:{k:v}});
    L.push({sc:x[1].trim(),cond,text:x[3].trim()})}return L}
function condOK(m,c,ctx){const o=ctx.o||opp(m),has1=(V,n)=>!!n&&V.some(v=>n.includes(v));
  switch(c.k){case'相手':return party()?foes(m).some(f=>has1(c.v,f.c.name)):!!o&&has1(c.v,o.c.name);case'相手クラス':return !!o&&c.v.includes(o.c.cls);case'技':return !!ctx.a&&has1(c.v,ctx.a.name||ctx.a.base); // name はカッコ内の読み（ロー・アイアス）も含む
    case'味方':return mates(m).some(f=>has1(c.v,f.c.name));case'決戦':return !!G.final;case'サバイバル':return !!G.surv;case'本気':return !!m.serious;case'慢心':return !m.serious;case'共闘':return party();case'1対1':return !party();default:return false}}
function say(m,sc,ctx={}){if(!G||G.sim||!m||!m.c.lines)return;const C=m.c.lines.filter(l=>l.sc===sc&&l.cond.every(c=>condOK(m,c,ctx)));if(!C.length)return;
  const top=Math.max(...C.map(l=>l.cond.length)),B=C.filter(l=>l.cond.length===top);let P=SAYP[sc]!=null?SAYP[sc]:.3;if(top)P=Math.min(1,P*2.5);
  if(P<1&&G.saidRd===G.rd&&G.saidBy===m)return;if(Math.random()>P)return;
  const nb=B.filter(l=>l!==m.lastLine),l=(nb.length?nb:B)[Math.floor(Math.random()*(nb.length||B.length))];m.lastLine=l;G.saidRd=G.rd;G.saidBy=m;
  log(`${esc(m.c.name)}「${esc(l.text)}」`,'say');const f=$('#fxl');if(!f||!f.appendChild||!G.f)return;const d=document.createElement('div');d.className='sayb '+(side(m)==='top'?'top':'bot');
  d.style.left=(tN(m)>1?(tIx(m)?68:32):side(m)==='top'?25:75)+'%';{const fd=$('#field'),ar=$('#arena');if(fd&&ar&&fd.offsetHeight){if(side(m)==='top')d.style.top=(fd.offsetTop+4)+'px';else d.style.bottom=(ar.offsetHeight-fd.offsetTop-fd.offsetHeight+4)+'px'}}/* 吹き出しは真ん中の帯の上に出し、名前・HPを隠さない（提案8 案A） */d.innerHTML=mask(`<b>${esc(m.c.name)}</b>${esc(l.text)}`);const k='sb'+G.f.indexOf(m);f.querySelectorAll('.sayb').forEach(x=>{if(x.dataset.k===k)x.remove()});d.dataset.k=k;fxLater(()=>{f.querySelectorAll('.sayb').forEach(x=>x.remove());f.appendChild(d);setTimeout(()=>d.remove(),2800)})}
function pop(m,t,k){if(!G||G.sim)return;const l=$('#fxl');if(!l||!G.f)return;const d=document.createElement('div');d.className='pop '+(k||'');d.style.left=(tN(m)>1?(tIx(m)?72:28):44+Math.random()*12)+'%';d.style.top=side(m)==='top'?'6%':'70%';d.textContent=t;fxLater(()=>{l.appendChild(d);setTimeout(()=>d.remove(),1400)});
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
/* 押し合いの演出：上下から2つの領域がせり出してぶつかり、拮抗なら火花、勝てば相手側を呑み込む */
async function clashFx(){const c=G&&G.cfx;if(!c)return;G.cfx=null;const l=$('#fxl');if(!l||G.sim)return;snd('np');
  const nm=n=>n.replace(/^領域展開[：:]/,'').replace(/^アンリミテッドブレイドワークス$/,'無限の剣製');const mt=side(c.m)==='top';
  const w=document.createElement('div');w.className='fx clash';w.innerHTML=`<div class="cl t"><b>${esc(nm(mt?c.mn:c.on))}</b></div><div class="cl b"><b>${esc(nm(mt?c.on:c.mn))}</b></div><div class="cls"></div><div class="clr">${c.res?'押し勝ち':'拮抗'}</div>`;
  if(c.res){const wt=(c.res>0)===mt;w.classList.add(wt?'wt':'wb')}else w.classList.add('tie');l.appendChild(w);
  setTimeout(()=>{snd('slash');bump($('#arena'),'flash')},700);if(c.res)setTimeout(()=>{snd('break');bump($(c.res>0===mt?'#s-bot':'#s-top'),'hit')},1300);
  await new Promise(r=>setTimeout(r,2300));w.remove()}
/* カットイン（開戦・ラウンド・手番・決着）。見た目だけで進行は待たない */
/* 演出を1つずつ（2026-12-08 提案書1）：カットインの間は吹き出し・大きな数字を待たせ、終わってから出す。決着のカットインは残っている物を消す */
const fxLater=fn=>{const w=G&&G.cutT?G.cutT-Date.now():0;if(w>0)setTimeout(fn,w);else fn()};
function cutIn(cls,html,ms=1600){if(!G||G.sim)return;const l=$('#fxl');if(!l)return;l.querySelectorAll('.cut,.pop,.sayb').forEach(x=>x.remove());G.cutT=Date.now()+Math.min(ms,1200);const d=document.createElement('div');d.className='cut '+cls;d.innerHTML=html;l.appendChild(d);setTimeout(()=>d.remove(),ms)}
/* 技ごとの演出（js/fx.js）に渡す材料：使う側・相手の位置（陣営の枠の中心）、クラスの色、揺れ・光 */
function fxCtx(m,a,o){const l=$('#fxl');if(!l||!window.FXV)return null;const R=l.getBoundingClientRect();if(!R.width)return null;o=o||opp(m);
  const pt=x=>{const e=x&&$('#cd-'+G.f.indexOf(x));if(!e)return{x:R.width/2,y:side(x||m)==='top'?R.height*.15:R.height*.85};const r=e.getBoundingClientRect();return{x:r.left-R.left+r.width/2,y:r.top-R.top+r.height/2}};
  return{l,W:R.width,H:R.height,A:pt(m),B:pt(o),top:side(m)==='top',col:(window.THEME&&THEME.CC[m.c.cls])||'#e3d6b8',m,a,o,st:Object.keys(m.states||{}).filter(k=>m.states[k].left>0).join(','),
    snd,hit:x=>x&&bump($(side(x)==='top'?'#s-top':'#s-bot'),'hit'),flash:()=>bump($('#arena'),'flash')}}
const RMQ=()=>!!(window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches); // 端末の「動きを減らす」
const RMO=()=>OPT.mo!=='on'&&RMQ(); // 演出：auto＝端末に合わせる／on＝常に出す（localStorage seihai-mo）
const moSet=()=>{try{document.documentElement.classList.toggle('mo',OPT.mo==='on')}catch(e){}};moSet();
/* 通常の攻撃の短い演出（斬撃・打撃・矢・魔弾、技によっては専用） */
async function atkFx(m,a,o){if(!G||G.sim||RMO())return;const c=fxCtx(m,a,o);if(!c)return;try{await FXV.atk(a)(c)}catch(e){console.warn(e)}}
/* バフ・回復の演出（待たない。大技は npFx） */
function buffFx(m,a){if(!G||G.sim||RMO())return;const c=fxCtx(m,a);if(!c)return;try{FXV.buff(a)(c)}catch(e){console.warn(e)}}
async function npFx(m,a){if(!G||G.sim)return;const l=$('#fxl');if(!l)return;snd('np');const v=window.FXV&&!RMO()&&(FXV.np(a)||(!fxKind(a)&&a.kind==='atk'&&FXV.atk(a)));
  if(v){const c=fxCtx(m,a);if(c){const d=document.createElement('div');d.className='banner nb';d.innerHTML=`<small>${esc(m.c.name)}・${a.kind==='atk'?'宝具解放':'発動'}</small>${esc(a.base||a.name)}`;l.appendChild(d);try{await Promise.all([v(c),wait(1300)])}catch(e){console.warn(e)}d.remove();return}}
  const k=fxKind(a);if(typeof k==='function')return k(l,m,a);
  const d=document.createElement('div');d.className='banner';d.innerHTML=`<small>${esc(m.c.name)}・${a.kind==='atk'?'宝具解放':'発動'}</small>${esc(a.base||a.name)}`;l.appendChild(d);
  await Promise.all([k&&FXF[k]?FXF[k](l,m,a):null,wait(1300)]);d.remove()}
function cost(m,a){if(a.fx.mpAll)return m.mp;if(a.kind==='atk'&&has(m,'free')&&(!isNP(a)||a.fx.sword))return 0; // UBW中のMP0：宝具は剣の投影（剣タグ）だけ

  let c=a.mp;if(a.fx.mpAlt&&stateLike(m,a.fx.mpAlt.k))c=a.fx.mpAlt.mp;else if(isNP(a)&&has(m,'npHalf'))c=Math.ceil(c/2);
  if(m.half)c=Math.ceil(c/2);if(c>0&&has(m,'mpTenth'))c=Math.max(1,Math.floor(c/10));return c}
const rate=(m,r,atk)=>r+sum(m,'rateUp')+(atk?sum(m,'hitUp')+(m.tmp.hit||0)+nbA(m,'hit'):0)-m.pen;
const hitR=(m,o,a)=>rate(m,a.rate,1)-distPen(m,o,a)+(m.tnk&&m.tnk.has(o)?5:0); // 真名看破：正体を知る相手に命中+5
const rng=(m,a)=>a?(a.fx.copy?(m.last&&m.last.r):a.fx.ranged?'ranged':a.fx.melee?'melee':null):null;
const missile=(d,k)=>!!k&&(k.fx.copy?!!(d.last&&d.last.mi):!!k.fx.missile); // 矢よけは投擲・遠距離武器（飛び道具）だけ
const own=(k,key)=>k&&!k.fx.turns?(+k.fx[key]||0):0; // 攻撃そのものに付いた効果（状態にならないもの）
/* ---------- 新しい戦闘（試作、docs/battle2.md）：G.opt.nb のときだけ ----------
   見切られ：守る側は相手が自分に使った技を覚える（慣れ、技ごとに最大3）。慣れ1つで その技への回避・相殺・パリィ・見切り+6、同じ系統（近接/射撃）の別の技の慣れ1つで+2（合計最大+18）。
   攻める側が別の技を使うたびに、その相手の他の技の慣れは1ずつ減る。宝具・カウンターは覚えない */
const NB=()=>!!(G&&G.opt&&G.opt.nb);const NBX=k=>!!(window.AI&&AI.nbX&&AI.nbX.includes(k)); // 検証用：新しい戦闘の部品を外す（fam gap yama nat mp moves）
const fkP=m=>G.f.indexOf(m)+':',fk=(m,a)=>fkP(m)+(a.base||a.name);
const FAM=()=>Object.assign({p:4,g:1,max:12,mv:0},window.AI&&AI.fam||{}); // 見切られの数値（試作。AI.fam で変えて測る、mv=1 で間合いを変えると慣れが1減る）
function famB(d,a,k){if(!NB()||NBX('fam')||G.nf||!k||!a||!d.fam||k.kind!=='atk'||isNP(k))return 0;const F=d.fam,key=fk(a,k),p=fkP(a),r=rng(d,k),C=FAM();let n=F[key]?F[key].n:0,g=0;
  for(const x in F)if(x!==key&&x.startsWith(p)&&F[x].r===r)g+=F[x].n;return Math.min(C.max,C.p*n+C.g*Math.min(3,g))}
function famRec(m,o,a){if(!NB()||!o||a.kind!=='atk')return;const F=o.fam||(o.fam={}),key=fk(m,a),p=fkP(m);
  for(const x in F)if(x!==key&&x.startsWith(p)&&--F[x].n<=0)delete F[x];
  if(!isNP(a)){const e=F[key]||(F[key]={n:0,r:rng(o,a)});e.n=Math.min(3,e.n+1)}}
/* 隙：重い技（宝具、注記「重い」）を使ったら、次の自分の手番まで回避・相殺・パリィ −15（外したら −25）、そのターンは動けない。溜め不要の宝具は半分、性格 noGap（ヘラクレス）はなし */
/* 技の性質（2.4）：重い＝宝具・注記「重い」・同じキャラの一番軽い技の1.5倍以上でMP10以上 → 相殺の軽減（装甲を除く分）が半分、使うと隙
   崩し＝スタン・捕縛・バフ解除・装甲無視/半減・回避/相殺−n → バフ中か守りを固めた相手の装甲・相殺値の上乗せと守り（山場）を無視
   速い＝それ以外でMP5以下・連射・飛び道具 → 隙か溜め中の相手に×1.3、溜め崩しは最大HP15%（普段25%）。注記「重い」「速い」「崩し」で上書き */
function nat(m,a){if(!a||a.kind!=='atk')return'';if(a._nat!=null)return a._nat;const f=a.fx;let n='';
  if(f.heavy||isNP(a))n='重い';else if(f.fast)n='速い';else if(f.brk)n='崩し';else{const nn=m.c.acts.filter(x=>x.kind==='atk'&&!isNP(x)&&x.dmg).map(x=>avg(x.dmg)),mn=Math.min(...nn);
    if(a.dmg&&a.mp>=10&&nn.length>1&&avg(a.dmg)>=mn*1.5)n='重い';else if(f.stun||f.bind||f.dispel||f.ignArmor||f.halfArmor||f.oppDef||f.oppEva||f.oppSo)n='崩し';else if(a.mp<=5||f.shots>1||f.missile)n='速い'}
  return a._nat=n}
const noGapA=(m,a)=>{const p=pers(m);return!!(p.noGap||p.fastCast&&!isNP(a))}; // fastCast（メディアの高速神言）：宝具以外は隙なし
const NAT=(m,a)=>NB()&&!NBX('nat')?nat(m,a):'';
const heavy=(m,a)=>NAT(m,a)==='重い';
const brkOn=(m,a,o)=>NAT(m,a)==='崩し'&&(o._guard>0||Object.keys(o.states).some(k=>!k.startsWith('P:')&&o.states[k].left>0&&(o.states[k].fx.armorUp||o.states[k].fx.soUp||o.states[k].fx.defUp||o.states[k].fx.evaUp)));
const fastX=(m,a,o)=>NAT(m,a)==='速い'&&(o.gap>0||!!o.charge)?1.3:1;
const gapV=d=>NB()&&d.gap?d.gap:0;
function setGap(m,a,mis){if(NBX('gap')||!heavy(m,a)||noGapA(m,a))return;let v=mis?25:15;if(a.fx.quick)v=Math.ceil(v/2);m.gap=v;m.moved=1;log(`${esc(m.c.name)}に隙ができた（次の手番まで防御−${v}）`,'ng det')} /* 隙は状態チップで見える。ログは詳細だけ・数字の演出なし（提案書2） */
const parR=(d,a,k)=>d.c.parry+famB(d,a,k)-gapV(d)+(d._guard||0),altR=(d,a,k)=>{const al=d.c.altEva;return al.rate+(al.barrier?0:famB(d,a,k)-gapV(d)+(d._guard||0))};
/* 新しい戦闘だけのキャラ補正（AI.nbAdj[名前]＝{eva,so,armor,hit,dx}。パレットは従来と共通なので、新のバランスはここで取る） */
const nbA=(m,k)=>{if(!NB()||!m||!window.AI||!AI.nbAdj)return 0;const q=AI.nbAdj[m.c.name];return q&&q[k]||0};
const evaR=(d,a,k)=>d.c.eva+nbA(d,'eva')+sum(d,'evaUp')+(missile(d,k)?sum(d,'evaRanged'):0)+(d.tmp.eva&&d.tmp.eva.left>0?d.tmp.eva.v:0)+sum(d,'rateUp')+sum(d,'defUp')-sum(a,'oppDef')-sum(a,'oppEva')-own(k,'oppDef')-own(k,'oppEva')-d.fat-d.pen+famB(d,a,k)-gapV(d)+(d._guard||0);
const soR=(d,a,k)=>d.c.so+nbA(d,'so')+sum(d,'rateUp')+sum(d,'defUp')-sum(a,'oppDef')-sum(a,'oppSo')-own(k,'oppDef')-own(k,'oppSo')-d.pen+famB(d,a,k)-gapV(d)+(d._guard||0);
const arm=(d,k)=>{const v=d.c.armor+nbA(d,'armor')+sum(d,'armorUp')+(party()?mates(d).reduce((t,x)=>t+sum(x,'allyArmor'),0):0);return k&&k.fx.ignArmor?0:k&&k.fx.halfArmor?Math.floor(v/2):v};
function sdF(d){for(const [s,f] of Object.entries(d.c.sdVars||{})){const n=stateLike(d,s);if(n){const up=String(d.states[n].fx.armorUp||''),t=f.split('+'),i=t.indexOf(up);if(up&&i>=0)t.splice(i,1);return t.join('+')}}return d.c.sd}
const cpOK=(o,a)=>!!(o.last&&(o.last.sw||a.fx.copyW&&o.last.mi)); // トレース・オンは剣・剣技だけ。武器を奪う（ナイト・オブ・オーナー）は飛び道具も
const formula=(m,o,a)=>{if(a.fx.copy)return cpOK(o,a)?o.last.f:null;
let f=a.dmg;(a.vsVars||[]).forEach(v=>{if(v.names.some(n=>o.c.name.includes(n)))f=v.f});a.vars.forEach(v=>{if(inState(m,v.state))f=v.f});return f};
const isNormal=a=>a.kind==='atk'&&a.mp===0&&!a.fx.copy;
const cutF=(o,a)=>act(o).reduce((t,s)=>t*(a&&isNP(a)&&s.fx.cutNP?s.fx.cutNP:(s.fx.cut||1)),1); // 特殊装甲：宝具は軽減が弱い
const HEALMAX=3; // 手番を使う回復は戦闘中3回まで
const isJutsu=a=>/術式|解|捌|斬撃|竈|蒼|赫|茈/.test(a.name);
/* 魔弾のストック（2026-12-09 作者「魔弾を使うたびにストック、7貯まったら次の魔弾は消費して強力に」）：注記「ストックn」の技を1発撃つたび m.stk+1（当たり外れは問わない。連射は発数ぶん）。
   n貯まった次の1発は全部使って ダメージ×STKX・装甲無視・相殺値半減（連射は1発だけ）。同じ注記の技でストックを共有 */
const STKX=3,stkMax=m=>{let n=0;m.c.acts.forEach(x=>{if(x.fx.stock)n=x.fx.stock});return n},stkFull=(m,a)=>!!a.fx.stock&&(m.stk||0)>=a.fx.stock;
const mult=(m,a)=>(1+(a.fx.selfLost?0:nbA(m,'dx')))*(stkFull(m,a)?STKX:1)*(isNormal(a)?Math.max(1,...act(m).map(s=>s.fx.normalX||1)):1)*(isJutsu(a)?prod(m,'jutsuX'):1);
const sumOn=m=>!!(m.sum&&m.sum.hp>0&&inState(m,m.sum.state)); // 顕現中の使い魔（リカ）
const mpAvail=m=>m.mp+(sumOn(m)&&m.sum.mpPay?m.sum.mp:0);
function pay(m,c){if(c>0&&sumOn(m)&&m.sum.mpPay){const t=Math.min(c,m.sum.mp);m.sum.mp-=t;c-=t;if(t)log(`${esc(m.sum.name)}がMP${t}を肩代わり（残り${m.sum.mp}）`)}m.mp-=c}
const needOK=(m,a)=>!a.fx.need||a.fx.need.some((n,i)=>stateLike(m,n)||(i>0&&m.prevAtk&&m.prevAtk.includes(n)));
const dieN=f=>!f?0:f.split('+').reduce((s,t)=>{const x=t.match(/^(\d+)D/i);return s+(x?+x[1]:0)},0);
const dieUp=m=>sum(m,'dieUp')+(m.tmp.die||0);
const plusF=m=>[...(m.tmp.dmg||[]),...act(m).filter(s=>s.fx.dmgPlus).map(s=>s.fx.dmgPlus)].join('+');
const expDmg=(m,o,a)=>{const f=formula(m,o,a);return f?(avg(f)+dieN(f)*dieUp(m)+(a.addArmor?arm(m):0))*mult(m,a)+avg(plusF(m)):0};
/* 術式の焼き切れ（脳の焼尽）：領域が切れた後、生得術式の技が使えない。反転術式・簡易領域・領域展延は術式ではないので使える（2026-12-09 作者「呪術師は全員」） */
const JT=/術式|無下限|虚式|領域|^解|捌|竈|斬撃|式神|蝦蟇|魔虚羅/,burnt=(m,a)=>m.burn>0&&JT.test(a.name)&&!/反転術式|簡易領域|展延/.test(a.name);
const can=(m,o,a)=>!!a&&!(a.fx.nbOnly&&(!NB()||NBX('moves')))&&!(a.kind==='atk'&&m.noAtkT)&&!(a.kind==='atk'&&far(m,o)&&rng(o,a)==='melee')&&!(a.fx.hpBelow&&m.hp>m.max*hpThr(m,a)/100)&&(a.kind!=='ally'||party()&&mates(m).length>0)&&a.kind!=='soCounter'&&!(a.kind==='aim'&&m.aim)&&!burnt(m,a)&&!(a.fx.unburn&&!(m.burn>0))&&!(m.noDom&&DOM(a))&&cost(m,a)<=mpAvail(m)&&!(a.fx.mpAll&&m.mp<=0)&&!(a.once&&m.used[a.name])&&!(a.uses&&(m.used[a.name]||0)>=a.uses)&&needOK(m,a)&&!(a.kind==='atk'&&has(m,'noAtk'))&&!(a.kind==='heal'&&(m.used[a.name]||0)>=HEALMAX)&&!(a.kind==='buff'&&a.stateName&&inState(m,a.stateName))&&!(a.kind==='buff'&&m.bt[a.name])&&!(a.kind==='atk'&&!formula(m,o,a))&&!(isNP(a)&&boundBy(m))&&!(a.kind==='heal'&&a.heal.res==='hp'&&(m.hp>=m.max||m.hb>0)&&!a.fx.cleanse);
function desc(m,o,a){const p=[];if(a.kind==='atk'&&NAT(m,a))p.push(`［${NAT(m,a)}］`);if(a.kind==='atk'){if(a.fx.copy){const w=a.fx.copyW?'武器（剣・飛び道具）':'剣・剣技';p.push(cpOK(o,a)?`コピー：${o.last.n}（${o.last.f}）`:o.last?`「${o.last.n}」は${w}ではないのでコピーできない`:`相手が${w}で攻撃するとコピーできる`)}else p.push(formula(m,o,a));const x=mult(m,a);if(x>1)p.push(`×${+x.toFixed(2)}`);if(!a.fx.aoe&&isAoe(m,a)&&party())p.push('全体攻撃（敵全員）')}
  if(a.heal)p.push(`${a.heal.res==='mp'?'MP':'HP'}回復 ${a.heal.f}`);
  const l=Palette.labels(a.fx).filter(s=>!/^状態/.test(s));if(l.length)p.push(l.join('・'));if(a.once)p.push('戦闘中1回');return p.join(' ・ ')}
const DEBUFF=['oppEva','oppDef','oppSo','stunEach','bind','vuln','noEva','noSo'];
function heal(m,h,mul=1){if(h.res==='hp'&&m.hb>0){log(`${esc(m.c.name)}はHP回復を封じられている`,'ng');return}const r0=roll(h.f),r={t:r0.t,s:/D/i.test(h.f)?r0.s:String(r0.t)},v=r.t*mul;if(h.res==='mp'){const b=m.mp;m.mp=Math.min(m.c.mp,m.mp+v);log(`<span class="cmd">【MP回復】</span> ${r.s}${mul>1?` ×${mul}`:''} ＞ MP ${b} → ${m.mp}`,'ok')}
  else{const b=m.hp;m.hp=Math.min(m.max,m.hp+v);log(`<span class="cmd">【HP回復】</span> ${r.s}${mul>1?` ×${mul}`:''} ＞ ${esc(m.c.name)} HP ${b} → ${m.hp}`,'ok')}draw()}
function cleanse(m,o){let n=0;for(const [k,s] of Object.entries(o.states))if(!k.startsWith('P:')&&DEBUFF.some(x=>s.fx[x])){delete o.states[k];n++}if(m.stun){m.stun=0;n++}if(n)log(`${esc(m.c.name)}に掛かっていた効果を解除した`,'ok')}
function dispel(m,o){let n=0;for(const k of Object.keys(o.states))if(!k.startsWith('P:')){delete o.states[k];n++}if(o.shield>0){o.shield=0;n++}if(n)log(`${esc(o.c.name)}のバフ・結界を解除した`,'sp')}
function stun(o,n){if(o.stunImm){log(`${esc(o.c.name)}は直前に行動不能だったため効かない`,'ng');return}o.stun=Math.max(o.stun,n);if(o.charge){o.charge=null;log('溜めが途切れた','sp')}log(`${esc(o.c.name)}は${n}ターン行動不能`,'sp')}
/* 押し合い：後から張った側と、すでに張っている相手が判定対決（各自の領域の成功率でCCB、成功度＝成功率−出目）。差が30以上なら負けた領域は消える（脳の焼尽などの反動あり）、未満なら拮抗 */
function clash(m,key){const ms=m.states[key];for(const o of foes(m)){const e=Object.entries(o.states).find(([,x])=>x.left>0&&x.dom);if(!e)continue;const [ok,os]=e;
  const v1=1+Math.floor(rnd()*100),v2=1+Math.floor(rnd()*100),d1=ms.rate-v1,d2=os.rate-v2,df=d1-d2;
  log(`領域の押し合い：${esc(ms.dname)}（${ms.rate}−${v1}＝${d1}） 対 ${esc(os.dname)}（${os.rate}−${v2}＝${d2}）`,'sp');pop(m,'押し合い','sp');
  if(G&&!G.sim)G.cfx={m,o,mn:ms.dname,on:os.dname,res:Math.abs(df)<30?0:df>0?1:-1};
  if(Math.abs(df)<30){log('拮抗——互いの必中効果が打ち消し合う','sys');continue}
  const [w,l,lk]=df>0?[m,o,ok]:[o,m,key];delete l.states[lk];log(`${esc(w.c.name)}の領域が押し勝った！ ${esc(l.c.name)}の領域が破られた`,'sp');pop(l,'領域崩壊','ng');
  const bo=l.c.burnout;if(bo&&bo.state===lk){const r=roll(bo.f);l.burn=r.t;log(`<span class="cmd">【${esc(bo.key)}】</span> ${r.s} ＞ ${r.t}ターンの間、術式${l.c.altEva?'と'+esc(l.c.altEva.name):''}が使えない`,'ng')}
  if(l===m)return}}
function applyFx(m,a,o){const f=a.fx;if(f.next&&a.kind!=='atk'){m.pend.push({n:a.stateName||a.base,fx:{...f,next:0}});return}
  if(f.summon){m.sum={...f.summon,state:a.stateName,mpPay:!!f.mpPay,guard:!!f.guard};log(`${esc(f.summon.name)}が顕現した（HP${f.summon.hp}・MP${f.summon.mp}）`,'ok')}
  if(f.turns){m.states[a.stateName]={left:f.turns+(a.kind==='atk'?1:0),fx:f};if(DOM(a)){Object.assign(m.states[a.stateName],{dom:1,rate:a.rate,dname:a.name});clash(m,a.stateName)}if(f.bind&&o){const s=m.states[a.stateName];s.on=o;if(a.kind==='atk')s.hold=1;else if(!(f.permBind&&f.permBind.includes(o.c.name)))log(`${esc(o.c.name)}は捕縛された（${f.turns}ターン・宝具と離脱ができない）`,'ng')}if(f.permBind&&f.permBind.includes(o.c.name)){m.states[a.stateName].left=999;m.states[a.stateName].noEsc=1;log(`${esc(o.c.name)}は脱出できない（永続）`,'sp')}}
  if(f.form&&m.c.formCh)transform(m);
  if(f.shield){m.shield=f.shield;m.cover=!!f.cover}if(f.halfNext)m.halfNext=1;if(f.evaUp&&!f.turns)m.tmp.eva={v:f.evaUp,left:2};
  if(!f.turns){if(f.dmgPlus)m.tmp.dmg.push(f.dmgPlus);if(f.dieUp)m.tmp.die=(m.tmp.die||0)+f.dieUp;if(f.hitUp)m.tmp.hit=(m.tmp.hit||0)+f.hitUp}
  if(f.mpFull){m.mp=m.c.mp;log('MP全回復','ok')}
  if(f.unburn&&m.burn>0){m.burn=0;log('脳を反転術式で治した——術式の焼き切れが消えた','sp');if((m.used[a.name]||0)>=2&&rnd()<.3){m.noDom=1;log(`無理がたたった——${esc(m.c.name)}はこの戦いではもう領域展開を使えない`,'ng')}} /* 2回目以降は30%でこの戦闘中の領域展開を失う（2026-12-09 作者） */
  if(f.hpCost){m.hp=Math.max(1,m.hp-f.hpCost);log(`反動：HP −${f.hpCost}（残り${m.hp}）`,'dmg')}
  if(f.cleanse)cleanse(m,o);
  if(f.stun&&a.kind!=='atk'&&!DOM(a))stun(o,f.stun); /* 領域の行動不能は同時展開を待ってから（domResp） */
  if(f.loseP&&m.states['P:'+f.loseP]){delete m.states['P:'+f.loseP];log(`【${esc(f.loseP)}】を失った`,'ng')}
  if(f.aim)m.aim=1;
  if(a.heal&&a.kind!=='atk')heal(m,a.heal)}

/* 王の眼（2026-12-09 作者「相手の格・強さを判断して本気に」）：注記「相手を認め」の技（fx.mitome＝ギルガメッシュの王の矜持）を持つキャラは、
   相手の格（KAKU・ボス）＋戦いで見せた強さ（最大HPの15%以上の一撃＋1・30%以上＋2、自分に向けた宝具＋1）を数え、MTH 点で相手を認める＝HPに関わらず本気へ移れる。
   認めていない相手にはHP20%以下（パレット）。7点・20%は総当たりで総合が変わらない値（48.5→48.8%、Claude案） */
const KAKU={'セイバー':2,'イスカンダル':2,'ヘラクレス':1,'カルナ':1,'スカサハ':1,'アルトリア・オルタ':1,'エルキドゥ':2,'アキレウス':1,'アルジュナ':1,'ネロ・クラウディウス':1},MTH=7;
const mtHas=m=>!m.serious&&m.c.acts.some(a=>a.fx.mitome);
function mtAdd(m,o,n,why){if(!m||!o||!mtHas(m)||m.mitome)return;if(m.mtP==null)mtInit(m);m.mtP+=n;if(m.mtP>=MTH){m.mitome=1;log(`〔認める〕${esc(m.c.name)}は${esc(o.c.name)}を${why}——王の矜持を解ける`,'sp');pop(m,'認める','sp')}}
function mtInit(m){m.mtP=0;const F=foes(m);let b=null,v=0;for(const f of F){const k=KAKU[f.c.name]||(f.c.boss?2:0);if(k>v){v=k;b=f}}if(b){m.mtP=v;if(v>=MTH){m.mitome=1;log(`〔認める〕${esc(m.c.name)}は${esc(b.c.name)}を一目で認めた——王の矜持を解ける`,'sp')}}}
const mtOK=m=>{if(!mtHas(m))return false;if(m.mtP==null)mtInit(m);return !!m.mitome};
const hpThr=(m,a)=>a.fx.mitome&&mtOK(m)?100:a.fx.hpBelow; // 認めた相手にはHPに関わらず
/* 本気モード：別パレット（ステータス行の 本気:ファイル名）に切り替える。HP・MPは引き継ぐ。切り替えたターンはそこで終わる */
function transform(m){const n=m.c.formCh;m.c={...n,acts:n.acts.slice()};{const g=G;if(!g.sim)setTimeout(()=>{if(G===g)say(m,'本気')},0)} /* 心眼の試し打ち（sim）の中で本気になってもセリフは出さない（以前は1戦に数十回出ていた） */m.max=n.hp*G.opt.hpMul;m.mp=Math.min(n.mp,m.mp);m.serious=1;m.formEnd=1;
  for(const k of Object.keys(m.states))if(k.startsWith('P:'))delete m.states[k];(n.passives||[]).forEach(p=>m.states['P:'+p.name]={left:Infinity,fx:p.fx});
  m.gl=(n.guts||[]).map(g=>g.max);m.rr=n.reroll?1:0;m.used={};m.charge=null;log(`${esc(m.c.name)}の慢心が消えた——本気モード（HP${m.hp}/${m.max}・MP${m.mp}）`,'sp')}
/* ---------- 画面部品 ---------- */
const pctW=(v,m)=>Math.max(0,Math.min(100,v/m*100));
const bar=(v,m,k,g)=>`<div class="bar ${k}${k==='hp'&&v/m<.3?' low':''}">${g!==undefined&&g>v?`<b class="gh" style="width:${pctW(g,m)}%"></b>`:''}<i style="width:${pctW(v,m)}%"></i></div>`;
const ICON=f=>f.bind||f.stun||f.stunEach||f.permBind?'縛':f.dispel||f.cleanse?'祓':f.heal||f.mpRegen||f.drain||f.healAct?'癒':f.armorUp||f.cut||f.soUp||f.defUp||f.shield||f.cutNP||f.barrier||f.infinity?'守':f.evaUp||f.evaRanged||f.meleeImm||f.antiSure?'避':f.normalX||f.dmgPlus||f.dieUp||f.hitUp||f.sure||f.free||f.ignArmor||f.jutsuX?'攻':f.oppDef||f.oppEva||f.oppSo||f.vuln||f.healBlock?'呪':'術';
const chip=(ic,t,left,tip,red)=>`<button type="button" class="chip${red?' r':''}" data-tip="${esc(tip||t)}"><em>${ic}</em>${esc(t)}${left!==undefined&&left!==''?`<sup>${left}</sup>`:''}</button>`;
const fxTip=(n,fx)=>`${n}：${Palette.labels(fx||{}).filter(x=>!/^状態/.test(x)).join('・')||'効果あり'}`;
const isTg=m=>!!(G.cur&&loc(G.cur)&&!G.cur.ai&&party()&&G.cur.team!==m.team&&foes(G.cur).length>1&&opp(G.cur)===m); /* あなたの手番で狙っている敵（印章とカードに印） */
function card(m){const o=opp(m);if(party()&&m.hp<=0)return`<div class="card" style="opacity:.4"><div class="row"><span class="sig dead">${esc(m.c.cls)}</span><div><div class="num">戦闘不能</div><h3>${esc(m.c.name)}</h3></div></div></div>`;const ch=Object.entries(m.states).filter(([,s])=>s.left>0&&!s.hold).map(([n,s])=>n.startsWith('P:')?chip(ICON(s.fx),n.slice(2),'',fxTip('パッシブ「'+n.slice(2)+'」',s.fx)):chip(ICON(s.fx),n,s.left>=900?'∞':s.left,fxTip(n,s.fx)+(s.left>=900?'（永続）':`（残り${s.left}ターン）`),s.fx.bind||s.fx.stunEach)).join('')+m.c.guts.map((g,i)=>chip('命',g.name,m.gl[i],`${g.name}：HP0になっても判定で踏みとどまる（残り${m.gl[i]}回）`)).join('');
  const T=[];if(m.tmp.eva&&m.tmp.eva.left>0)T.push(chip('避','回避+'+m.tmp.eva.v,'','一時的に回避が上がっている'));if(m.tmp.dmg.length)T.push(chip('攻','ダメージ+'+m.tmp.dmg.join('+'),'','このターンの攻撃に加算'));if(m.tmp.die)T.push(chip('攻','ダイス毎+'+m.tmp.die,'','ダメージダイス1個ごとに加算'));
  if(sumOn(m))T.push(chip('従',m.sum.name,'',`${m.sum.name}：HP${m.sum.hp}・MP${m.sum.mp}。ダメージを先に受け、MPを先に払う`));if(m.pend.length)T.push(chip('予','次ターン：'+m.pend.map(x=>x.n).join('・'),'','次の自分のターンだけ効く'));
  if(NB()&&m.gap>0)T.push(chip('隙','隙','',`隙：次の自分の手番まで回避・相殺・パリィ −${m.gap}。速い技で×1.3`,1));
  if(NB()&&m.fam&&OPT.full){const p=G.f.filter(x=>x.team!==m.team).map(x=>[x,fkP(x)]);for(const k in m.fam){const e=m.fam[k];const fo=p.find(([x,q])=>k.startsWith(q));if(fo&&e.n>0)T.push(chip('見',k.slice(fo[1].length),e.n,`見切り：${fo[0].c.name}の「${k.slice(fo[1].length)}」に慣れた（この技への守り+${Math.min(FAM().max,FAM().p*e.n)}）。別の技を使われると薄れる`))}}
  if(m.charge)T.push(chip('溜',m.charge.a.base||m.charge.a.name,'',`溜め中：次の自分のターンに解放（命中+10）。行動不能か最大HP25%以上の被弾で崩れる`,1));if(m.serious)T.push(chip('真','本気','','本気モード'));else if(m.mitome)T.push(chip('認','相手を認めた','','相手を認めた：HPに関わらず本気モードへ移れる'));if(m.cs)T.push(chip('令','令呪',m.cs,`令呪 残り${m.cs}画：1ターン1回・手番を使わない`,1));if(m.csNP)T.push(chip('令','宝具即時解放','','次の宝具は溜め不要',1));
  if(m.hb>0)T.push(chip('封','HP回復封印',m.hb,'HPを回復できない',1));if(m.stun)T.push(chip('縛','行動不能',m.stun,'次のターンは行動できない',1));if(m.aim)T.push(chip('狙','狙い済み','','次の攻撃に「威力2倍」か「必中」を付ける'));
  if(stkMax(m))T.push(chip('弾','魔弾',(m.stk||0)+'/'+stkMax(m),`魔弾のストック：魔弾を1発撃つたびに1つ貯まり、${stkMax(m)}つ貯まった次の1発は威力${STKX}倍・装甲無視・相殺値半減`,0));
  if(m.burn)T.push(chip('焼','術式使用不可',m.burn,'術式の焼き切れ：術式・領域が使えない（反転術式・簡易領域は使える）',1));if(m.pen)T.push(chip('呪','判定−'+m.pen,'','すべての判定にマイナス',1));if(m.half||m.halfNext)T.push(chip('半','MP半減','','このターン（次ターン）の消費MPが半分',1));if(m.fat)T.push(chip('疲','回避疲労 −'+m.fat,'','回避に成功するたびに次の回避が下がる',1));
  return`<div class="card${G.cur===m?' turn':''}${isTg(m)?' tgt':''}" id="cd-${G.f.indexOf(m)}"><div class="row"><span class="sig">${esc(m.c.cls)}</span><div style="flex:1"><div class="num">${G.net?(loc(m)?'あなた':'相手'):m.own?(m.ai?'おまかせ':'あなた'):m.ai?'AI':'あなた'}<span class="stx"> ・ SP${m.c.sp} ・ 装甲${arm(m)} ・ 回避${Math.max(0,evaR(m,o))} ・ 相殺${Math.max(0,soR(m,o))}</span></div><h3 class="kp${Math.max(...m.c.name.split('・').map(x=>x.length))>5?' ln':''}">${nmW(m.c.name)}</h3></div></div>
  <div class="hm"><div><div class="num">HP ${m.hp}/${m.max}</div>${bar(m.hp,m.max,'hp',m._gh)}</div><div><div class="num">MP ${m.mp}/${m.c.mp}</div>${bar(m.mp,m.c.mp,'mp')}</div></div>
  ${m.shield>0?`<div class="shr"><div class="num">シールド ${m.shield}</div>${bar(m.shield,100,'sh')}</div>`:''}<div class="chs">${ch}${T.join('')}</div></div>`}
const boardHTML=()=>`<div class="arena" id="arena"><div class="slot" id="s-top"></div><div class="field" id="field"><div class="track"></div><div class="dlab" id="dlab"></div>
  <div class="dice" id="dice"><div class="t"><span id="dn">判定</span><b id="dr"></b></div><div class="g"><div class="z" id="dz" style="width:0"></div><div class="z s" id="ds" style="width:0"></div><div class="f"></div><div class="n" id="dneedle" style="left:0"></div></div></div></div>
  <div class="slot" id="s-bot"></div><div id="fxl" aria-hidden="true"></div></div><div class="logbar"><span class="num">戦闘ログ</span><span class="lgb">${G&&G.f&&!G.net&&G.f.some(x=>x.own)?'<button class="btn small" id="aub" aria-pressed="false">おまかせ</button>':''}<button class="btn small" id="lgx" aria-expanded="false">ログを広げる</button><button class="btn small" id="lgt" aria-pressed="${OPT.full?'true':'false'}">${OPT.full?'簡易表示':'詳細を表示'}</button></span></div><div class="log${OPT.full?'':' brief'}" id="log" aria-live="polite"></div>`;
const logX=on=>{if(!document.body)return;document.body.classList.toggle('logx',!!on);const b=$('#lgx');if(b){b.textContent=on?'閉じる':'ログを広げる';b.setAttribute('aria-expanded',on?'true':'false')}const l=$('#log');if(l)l.scrollTop=l.scrollHeight};
/* Esc：前の画面に戻る（作者の依頼 2026-12-08）。開いている物を先に閉じる（ガイド＞ログの全画面＞説明の吹き出し）。
   戻り先は今の画面の data-esc のボタン（準備→タイトル、追加・サバイバルの準備→戻る、令呪・昼の行動の「やめる」、決着→キャラ選択）。戦闘中は無し（戦いを捨てない）。文字の入力中は効かない */
if(document.addEventListener){document.addEventListener('keydown',e=>{if(e.key!=='Escape'||e.defaultPrevented||e.isComposing)return;
  if(document.body.classList.contains('logx')){logX(0);return}const tip=$('#tip');if(tip&&tip.classList.contains('on')){tip.classList.remove('on');return}
  const a=document.activeElement;if(a&&/^(TEXTAREA|INPUT|SELECT)$/.test(a.tagName)){a.blur();return}
  const b=document.querySelector('#ctl [data-esc]:not([disabled])');if(b){e.preventDefault();b.click()}})}
if(document.addEventListener)document.addEventListener('click',e=>{if(e.target.closest('#lgx')){logX(!document.body.classList.contains('logx'));return}if(e.target.closest('#lgt')){OPT.full=!OPT.full;$('#log').classList.toggle('brief',!OPT.full);document.body.classList.toggle('fulld',!!OPT.full);$('#lgt').textContent=OPT.full?'簡易表示':'詳細を表示';$('#lgt').setAttribute('aria-pressed',String(!!OPT.full));if(G&&G.f)draw()}
  if(e.target.closest('#aub')&&!(G&&G.net)){const x=G&&G.f&&G.f.find(y=>y.own);if(x){x.ai=!x.ai;snd('click');log(x.ai?'おまかせにした——山場・令呪・退く時だけあなたが選ぶ':'自分で操作する（次のあなたのターンから）','sys2');draw()}return}
  if(e.target.closest('.dscb')){OPT.dsc=!OPT.dsc;try{localStorage.setItem('seihai-dsc',OPT.dsc?'1':'0')}catch(x){}document.body.classList.toggle('dscon',OPT.dsc);for(const b of document.querySelectorAll('.dscb')){b.textContent=OPT.dsc?'説明を隠す':'説明';b.setAttribute('aria-label','技・選択肢の説明を'+(OPT.dsc?'隠す':'表示'));b.setAttribute('aria-pressed',String(OPT.dsc))}return}
  if(e.target.closest('#snd')){SFX.on=!SFX.on;updHud();snd('click')}
  const tp=e.target.closest('[data-tip]'),tip=$('#tip');if(tp&&tip){tip.textContent=tp.dataset.tip;tip.classList.add('on');clearTimeout(tip._t);tip._t=setTimeout(()=>tip.classList.remove('on'),3500)}});
const setBattle=on=>{if(document.body&&document.body.classList){document.body.classList.toggle('dscon',!!OPT.dsc);document.body.classList.toggle('fulld',!!OPT.full);const b=document.body.classList.contains('battle');document.body.classList.toggle('battle',!!on);if(b!==!!on)updHud()}};
const CSP=['M10 3C4 9 4 14 10 18C16 22 14 26 7 26','M3 5L10 14L17 5M10 14V26','M4 23C8 9 12 9 16 23M5 16H15'];
function updHud(){const h=$('#hud');if(!h||!document.body||!window.SFX)return;const p=G&&!G.sim&&G.f&&document.body.classList.contains('battle')?G.f.find(loc):null,n=p?p.cs||0:0;
  h.innerHTML=`${p&&n?`<div class="cs" role="img" aria-label="令呪 残り${n}画" title="令呪 残り${n}画"><span class="csl" aria-hidden="true">令呪</span>${[0,1,2].map(i=>`<svg viewBox="0 0 20 28" class="${i<n?'':'off'}"><path d="${CSP[i]}" fill="none" stroke="#e0485e" stroke-width="2.6" stroke-linecap="round"/></svg>`).join('')}</div>`:''}<button data-guide="1" aria-label="遊び方" title="遊び方">？</button><button id="snd" aria-pressed="${SFX.on}">${SFX.on?'♪ 音あり':'♪ 音なし'}</button>`}
function draw(){if(!G||G.sim||!G.f)return;setBattle(1);const me=meF(),T=t=>G.f.filter(x=>x.team===t),slot=L=>L.length>1?`<div class="grid2${L.length>2?' g3':''}">${L.map(card).join('')}</div>`:L.map(card).join('');
  const t=$('#s-top'),b=$('#s-bot');const put=(e,h)=>{if(e&&e._h!==h){e._h=h;e.innerHTML=h}};put(t,mask(slot(G.f.filter(x=>x.team!==me.team))));put(b,mask(slot(T(me.team))));/* 変わった時だけ描き直す */const fl=$('#field');
  G.f.forEach((m,i)=>{if(m._gh===undefined||m._gh<m.hp)m._gh=m.hp;else if(m._gh>m.hp){const mm=m;setTimeout(()=>{mm._gh=mm.hp;const e=$(`#cd-${i} .gh`);if(e)e.style.width=pctW(mm.hp,mm.max)+'%'},420)}
    if(!fl||!fl.appendChild)return;let k=$('#tk-'+i);if(!k){k=document.createElement('div');k.id='tk-'+i;k.className='tok';fl.appendChild(k)}if(!k.classList)return;
    const sd=side(m)==='top',two=tN(m)>1,off=two?(tIx(m)-(tN(m)-1)/2)*(tN(m)>2?9:14)*(sd?1:-1):0;{const dup=G.f.some(x=>x!==m&&x.c.cls===m.c.cls);k.innerHTML=esc(m.c.cls)+(dup?`<i>${loc(m)?'自':side(m)==='top'?'敵':'味'}</i>`:'')} /* 同じクラスが並ぶ時は印章に小さく自・敵・味（真名は出さない） */const fr=far(m,opp(m));k.style.left=((sd?(fr?86:58):(fr?14:42))+off)+'%';k.style.display=m.hp>0||!party()?'':'none';
    k.classList.toggle('me',loc(m));k.classList.toggle('sm',two);k.classList.toggle('now',G.cur===m);k.classList.toggle('tgt',isTg(m));k.classList.toggle('charge',!!m.charge);
    if(m._chv&&!m.charge&&!m._rel){const e=document.createElement('span');e.className='brk';k.appendChild(e);setTimeout(()=>e.remove(),700);snd('break')}if(!m.charge)m._rel=0;m._chv=!!m.charge});
  const d=$('#dlab');if(d){const dm=G.cur||meF(),dn=far(dm,opp(dm));d.className='dlab'+(dn?'':' near');const nm=x=>{const n=mask(x.c.name);return n===x.c.name?n.slice(0,6):n.replace('のサーヴァント','')};/* サバイバルの伏せた真名は漏らさない（クラス名だけ） */d.textContent=`間合い${party()?'（'+nm(dm)+'↔'+nm(opp(dm))+'）':''}：${dn?'遠い':'近い'}`}const ab=$('#aub'),ow=G.f.find(y=>y.own);if(ab&&ow&&ab.setAttribute){ab.textContent=ow.ai?'自分で操作':'おまかせ';ab.setAttribute('aria-pressed',String(!!ow.ai));ab.title=ow.ai?'今はおまかせ中（山場・令呪・退く時だけ選ぶ）':'CPUに任せ、山場・令呪・退く時だけ選ぶ'}updHud()}
/* 合言葉の対戦（2026-12-16、js/net.js）：G.net があれば、キャラ（cfg.who）の選択は持ち主の端末だけが聞き、選んだ id を相手に送る。
   相手のキャラの選択は届くのを待つ。両方の端末で ask の順番は同じなので、通し番号 s で対応づける */
function ask(title,opts,cfg={}){const N=G&&G.net,w=cfg.who;if(!N||!w)return askUI(title,opts,cfg);const s=++N.seq;
  if(w.team!==N.me)return netWait(s,w);return askUI(title,opts,cfg).then(id=>{N.send({t:'pick',s,id});return id})}
function netWait(s,w){const N=G.net;return new Promise(res=>{if(s in N.q){const v=N.q[s];delete N.q[s];res(v);return}N.wq[s]=res;const c=$('#ctl');logX(0);c.onclick=null;
  c.innerHTML=`<h3>相手の番</h3><p class="lead">${esc(w.c.name)}（相手）が選んでいます…</p>`})}
function netGot(s,id){const N=G&&G.net;if(!N)return;if(N.wq[s]){const r=N.wq[s];delete N.wq[s];r(id)}else N.q[s]=id}
function askUI(title,opts,cfg={}){return new Promise(res=>{const c=$('#ctl');logX(0);setBattle(!!(document.getElementById&&document.getElementById('arena')));
  if(cfg.cls==='def')opts.forEach(o=>{const x=String(o.b).match(/（(-?\d+)%）$/);if(x){o.pc=Math.min(100,Math.max(0,+x[1]))+'%';o.b=o.b.replace(/（-?\d+%）$/,'')}if(String(o.b).replace(/<[^>]*>/g,'').length>6)o.k=(o.k||'')+' lg'});
  const btn=(o,i)=>`<button class="btn ${o.k||''}" data-i="${i}" ${o.dis?'disabled':''}${o.esc||o.id==='__back'?' data-esc="1"':''}>${o.ic?`<span class="ic">${o.ic}</span>`:''}${o.pc?`<span class="pc">${o.pc}</span>`:''}<b>${o.b}</b>${o.s?`<small${o.sd?' class="sd"':''}>${o.s}</small>`:''}</button>`;
  const TO=['攻撃','バフ','回復・他'],tabs=[...new Set(opts.filter(o=>o.tab).map(o=>o.tab))].sort((x,y)=>TO.indexOf(x)-TO.indexOf(y)),ix=opts.map((o,i)=>[o,i]);
  const tgs=ix.filter(([o])=>o.row==='tg'),tgH=tgs.length?`<div class="trgrow${tgs.length>2?' n3':''}" role="group" aria-label="狙う相手"><span class="num">狙い</span>${tgs.map(([o,i])=>`<button class="trg${o.on?' on':''}" data-i="${i}" aria-pressed="${!!o.on}">${o.b}</button>`).join('')}</div>`:'';
  const render=()=>{let h=`${cfg.dsc?`<div class="ahd"><h3>${title}</h3>${dscB()}</div>`:`<h3>${title}</h3>`}${cfg.coach&&window.Guide?Guide.coach(cfg.coach):''}${cfg.head||''}${tgH}`;
    if(tabs.length>1){if(!tabs.includes(OPT.tab))OPT.tab=tabs[0];const fx=ix.filter(([o])=>!o.tab&&!o.row);
      h+=`${fx.length?`<div class="btns fixed">${fx.map(([o,i])=>btn(o,i)).join('')}</div>`:''}<div class="tabs" role="tablist">${tabs.map(t=>`<button type="button" role="tab" data-t="${t}" class="${t===OPT.tab?'on':''}" aria-selected="${t===OPT.tab}">${t}<span>${opts.filter(o=>o.tab===t&&!o.dis).length}</span></button>`).join('')}</div><div class="btns">${ix.filter(([o])=>o.tab===OPT.tab).map(([o,i])=>btn(o,i)).join('')}</div>`}
    else h+=`<div class="btns ${cfg.cls||''}">${ix.filter(([o])=>!o.row).map(([o,i])=>btn(o,i)).join('')}</div>`;c.innerHTML=mask(h)};
  render();
  c.onclick=e=>{const tb=e.target.closest('[data-t]');if(tb){OPT.tab=tb.dataset.t;snd('click');render();return}const t=e.target.closest('[data-i]');if(!t||t.disabled)return;snd('click');c.onclick=null;c.innerHTML='<p class="lead">処理中…</p>';res(opts[+t.dataset.i].id)}})}

/* 戦闘の振り返り：戦闘中に数えて、決着画面に表で出す */
const ST=m=>m.st||(m.st={dmg:0,big:0,taken:0,np:0,eva:0,yw:0,yl:0,yd:0});
const nmW=n=>esc(n).replace(/・/g,'・<wbr>').replace(/^英雄王/,'英雄王<wbr>'); // 名前は「・」の後でだけ折り返す（.kp と組で）
function recap(){if(!G||!G.f)return'';const L=[...G.f].sort((x,y)=>x.team-y.team),best=Math.max(...L.map(x=>ST(x).dmg)),cols=[['与えた',x=>ST(x).dmg],['最大の一撃',x=>ST(x).big],['受けた',x=>ST(x).taken],['宝具',x=>ST(x).np],['回避',x=>ST(x).eva],['読み合い',x=>`${ST(x).yw}勝${ST(x).yl}敗${ST(x).yd?`${ST(x).yd}分`:''}`]];
  return`<details class="pnl recap" open><summary><b>振り返り</b><span class="num">${G.rd}ラウンド</span></summary><table><thead><tr><th></th>${L.map(x=>`<th class="${x.ai?'':'me'}"><span class="sig">${esc(x.c.cls)}</span><br><span class="kp">${nmW(x.c.name)}</span>${ST(x).dmg===best&&best>0?'<br><span class="chip">最多</span>':''}</th>`).join('')}</tr></thead><tbody>${cols.map(c=>`<tr><th>${c[0]}</th>${L.map(x=>`<td class="${x.ai?'':'me'}">${c[1](x)}</td>`).join('')}</tr>`).join('')}</tbody></table></details>`}
/* ---------- 戦闘処理 ---------- */
function guts(o,over){for(const [i,g] of o.c.guts.entries()){const left=o.gl[i];if(left<=0)continue;const need=1+(g.over?Math.floor(over/g.over):0);
  const r=ccb(g.rate,g.name);if(!good(r))continue;
  if(left<need){o.gl[i]=0;log(`【${esc(g.name)}】ストック不足（必要${need}・残り${left}）`,'ng');continue}
  o.gl[i]-=need;o.hp=Math.min(o.max,g.hp);o.pen+=g.pen;say(o,'踏みとどまり');log(`${esc(o.c.name)}の【${esc(g.name)}】！ HP${o.hp}で踏みとどまった${g.max>1?`（ストック残り${o.gl[i]}）`:''}${g.pen?`。以降の判定 −${g.pen}`:''}`,'sp');return}}
function damage(o,v,k){if(v>0&&party()){const cv=mates(o).find(t=>t.cover&&t.shield>0);if(cv&&!(k&&k.fx&&k.fx.ignShield)){const s=Math.min(cv.shield,v);cv.shield-=s;v-=s;log(`${esc(cv.c.name)}の盾が${esc(o.c.name)}への${s}を肩代わりした（残り${cv.shield}）`,'ok')}}
  if(v>0&&sumOn(o)&&o.sum.guard){const t=Math.min(o.sum.hp,v);o.sum.hp-=t;v-=t;log(`${esc(o.sum.name)}が身代わりに${t}を受けた（残りHP${o.sum.hp}）`,'ok');if(o.sum.hp<=0){log(`${esc(o.sum.name)}が倒れた`,'ng');delete o.states[o.sum.state]}}
  if(o.shield>0&&v>0){if(k&&k.fx.ignShield)log('シールドを無視','sp');else{if(k&&k.fx.halfShield){o.shield=Math.floor(o.shield/2);log('シールド半減','sp')}const s=Math.min(o.shield,v);o.shield-=s;v-=s;log(`シールドが${s}を受け止めた（残り${o.shield}）`,'ok')}}
  let dealt=0;if(v>0){const b=o.hp;o.hp=Math.max(0,o.hp-v);dealt=b-o.hp;o.fat=0;if(dealt){ST(o).taken+=dealt;const src=G.cur&&G.cur.team!==o.team?G.cur:opp(o);if(src){ST(src).dmg+=dealt;ST(src).big=Math.max(ST(src).big,dealt);if(dealt>=o.max*.15&&o.hp>0)mtAdd(o,src,dealt>=o.max*.3?2:1,'手強いと見た')}}log(`${esc(o.c.name)} HP ${b} → ${o.hp}`,'dmg');pop(o,'-'+dealt,'dmg');let gt=false;if(o.hp<=0){guts(o,v-b);gt=o.hp>0}
    if(o.hp>0&&!gt&&!(o.hb>0)){const rg=sum(o,'regenP');if(rg>0){const h=Math.min(o.max-o.hp,Math.floor(dealt*Math.min(1,rg)));if(h>0){o.hp+=h;log(`オートの反転術式：${esc(o.c.name)} HP +${h}（${o.hp}）`,'ok');pop(o,'+'+h,'ok')}}} /* 五条のオート反転術式：受けた分の7割をすぐ治す（倒れた一撃は治せない） */
    if(!gt&&o.hp>0){const M=o.max;if(b>M*.2&&o.hp<=M*.2)say(o,'瀕死');else if(b>M*.5&&o.hp<=M*.5)say(o,'半分');else if(dealt>=M*.25)say(o,'被弾')}}
  if(o.charge&&dealt>=o.max*(NAT(G.cur,k)==='速い'?.15:.25)&&o.hp>0&&!o._nobrk){o.charge=null;o._pw=0;log(`${esc(o.c.name)}の溜めが崩された！`,'sp');pop(o,'溜め崩し','sp')}
  if(dealt>0&&k&&k.fx&&k.fx.healBlock){o.hb=Math.max(o.hb||0,k.fx.healBlock);log(`${esc(o.c.name)}のHP回復を${k.fx.healBlock}ターン封印`,'sp')}
  if(o.hp<=0){checkOver();if(!o.saidDown){o.saidDown=1;say(o,'敗北');if(party())mates(o).forEach(t=>say(t,'味方撃破',{o:opp(t)}))}if(!G.over&&!o.downLog){o.downLog=1;log(`${esc(o.c.name)}は倒れた`,'dmg');o.charge=null}}draw();return dealt}
async function buff(m,a){if(m.charge&&m.charge.a===a){m.charge=null;m._rel=1}const o=opp(m);if(G.tr)G.tr(m,o,a.kind,a.name);const c=cost(m,a),r=ccb(rate(m,a.rate)-(a.fx.vsUp&&o.max>m.max?a.fx.vsUp:0),a.name);if(a.kind==='buff')m.bt[a.name]=1;
  if(good(r)&&(a.mp>=20||/宝具|領域展開/.test((a.note||'')+a.name)||a.fx.free||a.fx.summon))say(m,'宝具',{a,o});
  if(good(r)&&(fxKind(a)||(window.FXV&&FXV.np(a))))await npFx(m,a);else if(good(r))buffFx(m,a);
  if(good(r)){if(r!=='sp')pay(m,c);else if(c)log('スペシャル：MP消費なし','sp');if(a.once||a.uses||a.kind==='heal')m.used[a.name]=(m.used[a.name]||0)+1;log(`${esc(a.name)}：${esc(Palette.labels(a.fx).join('・')||(a.heal?'回復':'発動'))}`,'ok');applyFx(m,a,o);await clashFx();if(DOM(a)&&a.fx.free&&!m._dr&&G.cur===m){m.noAtkT=1;log('結界を張ったこの手番は攻撃できない','sys2')}if(DOM(a)&&!m._dr)await domResp(m,a)} /* UBW（攻撃MP0の固有結界）は詠唱なしで張れるが、自分の手番で張るとその手番は攻撃できない（2026-12-09 作者B）。張り返しは手番を使わない */else log('不発。MPは消費しない','ng');draw()}
/* 領域の同時展開（2026-12-09 作者「領域展開されたら、相手も領域か結界を持っていれば同時に展開して原作みたいに」）：領域が張られた瞬間、
   相手は手番を使わずに自分の領域（呪術の領域展開・王の軍勢・無限の剣製）か簡易領域で迎え撃てる。領域なら押し合い（clash）、簡易領域なら必中を防ぐ。行動不能中・領域中・脳の焼尽中は不可 */
const domOpts=(o,m)=>o.c.acts.filter(x=>x.kind==='buff'&&(DOM(x)||x.fx.domGuard)&&can(o,m,x));
async function domResp(m,a){const ms=Object.values(m.states).find(s=>s.left>0&&s.dom);if(!ms)return;
  const harm=Object.keys(ms.fx).some(k=>SUREK.has(k)||k==='vuln'||k==='oppEva'||k==='oppSo'||k==='oppDef')||m.c.autos.some(x=>x.state&&m.states[x.state]===ms);
  const rs=[m];for(const o of foes(m)){if(G.over||!domOn(m))break;if(o.hp<=0||o.fled||o.stun>0||domOn(o))continue;const L=domOpts(o,m);if(!L.length)continue;
    const D=L.find(x=>DOM(x)),Gd=L.find(x=>x.fx.domGuard);let pick=null;
    if(hum(o)&&!G.sim){const id=await ask(`${esc(m.c.name)}が「${esc(a.name)}」を展開した！ 迎え撃つ？（手番は使わない）`,[...(D?[{id:'d',k:'atk',b:'領域で迎え撃つ：'+esc(D.name),s:`押し合い（成功率${D.rate}の判定対決）。押し勝てば相手の領域が消え、拮抗なら互いの必中が消える。MP${cost(o,D)}`}]:[]),...(Gd?[{id:'g',b:'簡易領域で防ぐ',s:`領域の必中（行動不能・回避/相殺不可など）を${Gd.fx.turns||2}ターン防ぐ。MP${cost(o,Gd)}`}]:[]),{id:'n',b:'何もしない',s:'領域の効果をそのまま受ける'}],{who:o,cls:'cards'});pick=id==='d'?D:id==='g'?Gd:null}
    else if(D&&(harm||D.rate>=ms.rate-10))pick=D;else if(Gd&&harm)pick=Gd;
    if(!pick)continue;log(`${esc(o.c.name)}は即座に${DOM(pick)?'領域を展開して迎え撃つ':'簡易領域で備える'}！`,'sp');pop(o,DOM(pick)?'同時展開':'簡易領域','sp');o._dr=1;try{await buff(o,pick)}finally{o._dr=0}if(domOn(o))rs.push(o)}
  /* 残った領域の行動不能（無量空処は張った直後の1T＝2026-12-09 作者決定）を、領域・簡易領域で守っていない相手全員に */
  if(!G.over)for(const x of rs){const st=Object.values(x.states).find(s=>s.left>0&&s.dom);if(!st||!st.fx.stun)continue;for(const y of foes(x))if(!(domOn(y)||Object.values(y.states).some(s=>s.left>0&&s.fx.domGuard)))stun(y,st.fx.stun);else log(`${esc(y.c.name)}は領域の必中を防いだ`,'ok')}}
/* 剣技相殺（2026-12-18 作者「相手が剣撃または剣の形状を用いる宝具を使用した時、投影を用いて相殺が可能。完全相殺か80%相殺かの判定」）：
   `剣` の攻撃にだけ・相殺不可には使えない。MPは判定の成否に関わらず払う（スペシャルは無料）。成功でダメージ0、失敗でも受けるダメージ×0.2 */
const SWK=.2,swOk=(o,a,noSo)=>{const w=o.c.swSo;return !!(w&&a.fx.sword&&!noSo&&o.mp>=w.mp)},swR=(o,m,a)=>o.c.swSo.rate+famB(o,m,a)-gapV(o)+(o._guard||0);
const pierce=a=>!!(a.fx.dispel||/空間/.test(a.note||''));
const npList=(o,m)=>o.c.acts.filter(x=>isNP(x)&&!x.fx.selfLost&&!x.fx.loseP&&can(o,m,x));
/* 防御の判定。黄金率（振り直し）を持っていれば、痛い攻撃のときだけ使う */
function dchk(o,rt,name,big){let r=ccb(rt,name);if(!good(r)&&big&&o.rr>0&&o.c.reroll){o.rr--;const k=ccb(o.c.reroll.rate,o.c.reroll.name);if(good(k)){log('判定を振り直す','sp');r=ccb(rt,name)}}return r}
/* 読み合い：攻める側は攻め方（相手に見えない）、守る側は防御を同時に選ぶ。
   強攻＝相殺に強く回避に弱い／牽制＝回避に強く相殺に弱い／フェイント＝見切りに強い。見切り＝強攻・牽制を読めばダメージ0＋カウンター */
const STN={pow:'強攻',poke:'牽制',feint:'フェイント'},STD={pow:'ダメージ×1.3。相殺の軽減を半分にする（パリィ−20）。ただし大振りで回避+15、見切られるとカウンター',poke:'ダメージ×0.7。素早く回避−20。ただし相殺に受け止められやすく、見切られるとカウンター',feint:'見切りを必ず崩す（ダメージ×1.2）。回避・相殺されるとダメージ×0.8'};
const EM={pow:15,poke:-20,feint:0},dmS=(st,t)=>!st?1:st==='pow'?1.3:st==='poke'?.7:t==='m'?1.2:t==='n'?1:.8;
const dType=dc=>/^(eva|evb|alt)$/.test(dc)?'e':/^(so|par|np|sw)/.test(dc)?'g':dc==='mk'?'m':'n',DTN={e:'回避',g:'相殺',m:'見切り',n:'無防備'};
const mkR=(o,m,a)=>Math.min(95,evaR(o,m,a)+5);
const memo=(h,k)=>{for(const x of Object.keys(h))h[x]*=.75;h[k]=(h[k]||0)+1};
const freq=(h,ks)=>{const t=ks.reduce((u,k)=>u+(h&&h[k]||0),0)+ks.length;return Object.fromEntries(ks.map(k=>[k,((h&&h[k]||0)+1)/t]))};
function aiStance(m,o,a,blockE,noSo,canMk){if(blockE)return rnd()<.85?'pow':'feint';if(noSo)return canMk&&rnd()<.3?'feint':'poke';
  const p=pers(m),d=freq(o.dh,['e','g','m']),w={pow:d.g+.12*p.agg,poke:d.e+.12*p.caution,feint:(canMk?d.m*1.3:0)+.1*p.trick};
  const ks=Object.keys(w),W=ks.map(k=>Math.pow(Math.max(.01,w[k]),2)),T=W.reduce((u,v)=>u+v,0);let r=rnd()*T;for(let i=0;i<ks.length;i++){r-=W[i];if(r<=0)return ks[i]}return 'pow'}
const stHint=h=>{const f=freq(h,['e','g','m']),k=Object.keys(f).sort((x,y)=>f[y]-f[x])[0];return h&&Object.values(h).some(v=>v>.9)?`相手は${DTN[k]}が多い`:'相手の癖はまだ読めない'};
const atHint=h=>{const f=freq(h,['pow','poke','feint']),k=Object.keys(f).sort((x,y)=>f[y]-f[x])[0];return h&&Object.values(h).some(v=>v>.9)?`相手は${STN[k]}が多い`:'相手の攻め方はまだ読めない'};
async function attack(m,o,a,counter,free,ao){const sub=!!(ao&&ao.i>0);if(a.fx.stock&&!counter&&!sub)m._sk=(m._sk||0)+1;const f=formula(m,o,a),c=counter||free||sub?0:cost(m,a),rg=rng(o,a);
  if(sub)log(`全体攻撃 → ${esc(o.c.name)}`,'sys2');else if(isNP(a)&&!counter&&!free){if(G.onNP)G.onNP(m,a);ST(m).np++;mtAdd(o,m,1,'宝具を見て認めた');say(m,'宝具',{a,o});await npFx(m,a)}else if(!counter&&!free){say(m,'攻撃',{a,o});await atkFx(m,a,o)}
  const r=sub?ao.r:ccb(hitR(m,o,a),a.name,sum(m,'spUp'));if(ao&&!sub)ao.r=r;await wait(m.ai?(sub?150:350):150); /* 全体攻撃（ao）：命中の判定は1回、守り・ダメージは相手ごと */
  if(!good(r)){m._mis=1;log('攻撃は外れた（MPは消費しない）','ng');pop(o,'ミス','ng');sumL(`${esc(m.c.name)}「${esc(a.name)}」→ 外れた`,1);return}
  if(!sub){if(r!=='sp')pay(m,c);else if(c)log('スペシャル：MP消費なし','sp');if(a.once||a.uses)m.used[a.name]=(m.used[a.name]||0)+1;
  if(a.fx.selfLost&&!counter)m.lost=1;
  if(isNP(a)&&!counter){m.npUsed=(m.npUsed||0)+1;m.npRd=G.rd}
  applyFx(m,a,o)}await clashFx();if(!a.fx.copy){m.last={n:a.name,f,r:rg,mi:!!a.fx.missile,sw:!!a.fx.sword};m.lastAct=a}if(!counter)m.atkThis=a.base||a.name;
  if(rg==='melee'&&has(o,'meleeImm')){log(`${esc(o.c.name)}は近接攻撃を自動で回避した`,'ok');sumL(`${esc(m.c.name)}「${esc(a.name)}」→ ${esc(o.c.name)}が自動回避`,1);draw();return}
  let sure=(a.fx.sure&&!a.fx.turns)||has(m,'sure'),dbl=false;if(isNP(a)&&m.csNP&&!counter)m.csNP=0;const noEva=!!a.fx.noEva||has(m,'noEva')||has(o,'selfNoEva'),noSo=!!a.fx.noSo||has(m,'noSo');
  if(sub){dbl=!!ao.dbl;sure=sure||!!ao.sure}let picks=sub?0:(r==='sp'?1:0)+(m.aim&&!counter?1:0);if(m.aim&&!counter){m.aim=0;log('狙いを定めた一撃','sp')}
  while(picks-->0){const ch=dbl?'sure':(sure||noEva)?'dbl':m.ai?(evaR(o,m,a)>=50?'sure':'dbl'):await ask('スペシャル！ 効果を選ぶ',[{id:'dbl',b:'威力2倍',s:'ダメージを2倍にする'},{id:'sure',b:'必中',s:'相手は回避できない'}],{who:m,coach:'sp'});
    if(ch==='dbl'){dbl=true;log('効果：威力2倍','sp')}else{sure=true;log('効果：必中','sp')}}
  if(ao&&!sub){ao.dbl=dbl;ao.sure=sure}
  if(sure&&has(o,'antiSure')){sure=false;log('必中無効化により、必中が消えた','ok')}
  const blockE=sure||noEva;
  let st=null;if(!counter&&!free&&!sub&&G.opt.yomi!==false&&(!NB()||G.ym)){st=m.stCur;if(!st){const cm=!blockE;st=m.ai?aiStance(m,o,a,blockE,noSo,cm):await ask(`攻め方を選ぶ（相手には見えない）・${stHint(o.dh)}`,Object.keys(STN).map(k=>({id:k,k:'atk',b:STN[k],s:STD[k]})),{who:m,coach:'stance'});m.stCur=st}}
  draw();const x=mult(m,a)*(dbl?2:1)*(isNP(a)&&m._pw?m._pw:1)*(m._pw2&&!counter?m._pw2:1)*(m._ymW||1)*(ao?AOEK():1),du=dieUp(m),pf=plusF(m),exp=(avg(f)+dieN(f)*du)*x+avg(pf);
  const bk=brkOn(m,a,o),bh=bk&&pers(o).brkHalf;if(bk){o._guard=bh?Math.floor((o._guard||0)/2):0;log(bh?'崩し：守りの上乗せを半分剥がした':'崩し：守りの上乗せを剥がした','sp det')}const ar0=arm(o,a),ar=bk?(bh?Math.ceil((ar0+Math.min(ar0,o.c.armor))/2):Math.min(ar0,o.c.armor)):ar0,sdf=sdF(o),soAdd=bk?(bh?Math.floor(sum(o,'soUp')/2):0):sum(o,'soUp'),big=exp-ar>=o.hp*.3;
  const opts=[{id:'eva',b:`回避（${evaR(o,m,a)}%）`,s:sure?'必中のため回避できない':noEva?'回避できない':'成功でダメージ0。スペシャルでカウンター',dis:blockE},{id:'so',b:`相殺（${soR(o,m,a)}%）`,s:noSo?'相殺できない':`成功でダメージ −（装甲${ar}+${sdf}${soAdd?'+'+soAdd:''}）${a.fx.halfSo?'の半分':''}`,dis:noSo}];
  const eb=o.c.evaBoost,ebOk=eb&&!blockE&&mpAvail(o)>=eb.mp;if(ebOk)opts.splice(1,0,{id:'evb',b:`回避＋MP${eb.mp}（${evaR(o,m,a)+eb.v}%）`,s:`MP${eb.mp}を払って判定+${eb.v}`});
  const par=o.c.parry&&rg==='melee'&&!blockE;if(par)opts.push({id:'par',b:`パリィ（${parR(o,m,a)}%）`,s:'近接攻撃のみ。成功でダメージ0'});
  const al=o.c.altEva,alOk=al&&o.mp>=al.mp&&((al.barrier?!pierce(a):!blockE)&&!burnt(o,al));if(alOk)opts.push({id:'alt',b:`${esc(al.name)}（${altR(o,m,a)}%）`,s:`${al.mp?`MP${al.mp}・`:''}成功でダメージ0${al.barrier?'（必中でも使える）':''}`});
  const sw=swOk(o,a,noSo);if(sw)opts.push({id:'sw',b:`${esc(o.c.swSo.name)}（${swR(o,m,a)}%）`,s:`MP${o.c.swSo.mp}・剣を投影して相殺。成功で完全相殺（0）、失敗でも80%相殺`});
  if(st)opts.push({id:'mk',b:`見切り（${mkR(o,m,a)}%）`,s:blockE?'必中のため使えない':'強攻・牽制を読み切ればダメージ0＋カウンター。フェイントには必ず引っかかる',dis:blockE});
  const nps=isNP(a)&&!noSo&&G.opt.np!=='off'?npList(o,m):[];nps.forEach((n,i)=>opts.push({id:'np'+i,b:`宝具相殺：${esc(n.base)}（${rate(o,n.rate,1)}%）`,s:`MP${cost(o,n)}・成功でダメージ −（装甲${ar}+${formula(o,m,n)}）`}));
  /* 防御のおまかせ（2026-12-08 提案書6）：設定「痛い時だけ選ぶ」なら、宝具・必中・最大HPの25%以上・MPを払う守り・宝具相殺・山場の読み合いの時だけ聞き、ほかはCPUと同じ判断で守る */
  const autoD=!o.ai&&(o.pad||OPT.ad)!=='all'&&!G.sim&&!isNP(a)&&!sure&&exp-ar<o.max*.25&&!ebOk&&!(alOk&&al.mp>0)&&!sw&&!nps.length&&!st;
  let dc=(blockE&&noSo&&!alOk)?'none':(o.ai||autoD)?aiDef(o,m,blockE,noSo,exp,a,par,alOk,nps,!!st):await ask(`${esc(m.c.name)}の「${esc(a.name)}」が来る！`,opts.map(q=>({...q,s:q.dis?q.s:(q.id==='so'?`成功で約${Math.max(0,Math.round(exp-ar-avg(String(sdf))-soAdd))}`:/^(eva|evb|par|alt|sw)$/.test(q.id)?'成功で0':q.id==='mk'?'読めば0＋反撃':'')+`<span class="dsc"> ・ ${q.s}</span>`})),{who:o,cls:'def',coach:'def',dsc:1,head:`<p class="incoming">守れないと 約${Math.max(0,Math.round(exp-ar))}${dbl?'（威力2倍）':''}${sure?'・必中':''} ／ あなたのHP ${o.hp}${st?`<br>攻め方は見えない・${atHint(m.sh)}`:''}</p>`});
  await wait(o.ai?350:100);let red=ar,lab=a.fx.ignArmor?'装甲無視':a.fx.halfArmor?'装甲半減':'装甲';
  const dt=dType(dc),em=st?EM[st]:0;
  if(st){m.sh=m.sh||{};o.dh=o.dh||{};memo(m.sh,st);if(dt!=='n')memo(o.dh,dt);m.lastSt=st;
    const w=(st==='pow'&&dt==='g')||(st==='poke'&&dt==='e')||(st==='feint'&&dt==='m'),l=(st==='pow'&&dt==='e')||(st==='poke'&&dt==='g')||(dt==='m'&&st!=='feint');
    log(`読み合い：${esc(m.c.name)}の${STN[st]} 対 ${esc(o.c.name)}の${DTN[dt]} → ${w?`${esc(m.c.name)}の読み勝ち`:l?`${esc(o.c.name)}の読み勝ち`:'互角'}`,w||l?'sp':'sys2');if(w){ST(m).yw++;ST(o).yl++}else if(l){ST(o).yw++;ST(m).yl++}else{ST(m).yd++;ST(o).yd++}if(w){pop(m,'読み勝ち','sp');say(m,'読み勝ち',{o,a});say(o,'読み負け',{o:m,a})}else if(l){pop(o,'読み勝ち','sp');say(o,'読み勝ち',{o:m,a});say(m,'読み負け',{o,a})}}
  if(dc==='mk'){if(st==='feint'){log(`${esc(o.c.name)}はフェイントに引っかかった！`,'ng');pop(o,'崩し','ng')}
    else{const rr=dchk(o,mkR(o,m,a),'見切り',big);if(good(rr)){ST(o).eva++;log(`${esc(o.c.name)}は攻撃を見切った！`,'ok');say(o,'見切り',{o:m,a});pop(o,'見切り','ok');sumL(`${esc(m.c.name)}「${esc(a.name)}」→ ${esc(o.c.name)}が見切り`,1);if(!counter){log('見切り：カウンター！','sp');await counterAtk(o,m)}m.stCur=null;draw();return}}}
  if(dc==='eva'||dc==='evb'){const bo=dc==='evb'?eb:null;if(bo)pay(o,bo.mp);const rr=dchk(o,evaR(o,m,a)+(bo?bo.v:0)+em,bo?'回避（呪力強化）':'回避',big);if(good(rr)){ST(o).eva++;log(`${esc(o.c.name)}は回避した！`,'ok');say(o,'回避',{o:m,a});pop(o,'回避','ok');sumL(`${esc(m.c.name)}「${esc(a.name)}」→ ${esc(o.c.name)}が回避`,1);if(G.opt.fat)o.fat+=15;if(rr==='sp'&&!counter){log('回避スペシャル：カウンター発生！','sp');await counterAtk(o,m)}draw();return}}
  else if(dc==='par'){const rr=dchk(o,parR(o,m,a)-(st==='pow'?20:0),'パリィ',big);if(good(rr)){ST(o).eva++;log(`${esc(o.c.name)}はパリィで受け流した！`,'ok');say(o,'回避',{o:m,a});pop(o,'パリィ','ok');sumL(`${esc(m.c.name)}「${esc(a.name)}」→ ${esc(o.c.name)}がパリィ`,1);draw();return}}
  else if(dc==='alt'){const rr=dchk(o,altR(o,m,a)+(al.barrier?0:em),al.name,big);if(good(rr)){if(rr!=='sp')pay(o,al.mp);log(`${esc(o.c.name)}の${esc(al.name)}：${al.barrier?'攻撃は届かない':'回避した'}！`,'ok');pop(o,al.barrier?'遮断':'回避','ok');sumL(`${esc(m.c.name)}「${esc(a.name)}」→ ${esc(o.c.name)}の${esc(al.name)}`,1);draw();return}}
  else if(dc==='sw'){const w=o.c.swSo,rr=dchk(o,swR(o,m,a),w.name,big);if(rr!=='sp')pay(o,w.mp);
    if(good(rr)){ST(o).eva++;log(`${esc(o.c.name)}は剣を投影して打ち合わせた——完全相殺！`,'ok');say(o,'回避',{o:m,a});pop(o,'完全相殺','ok');sumL(`${esc(m.c.name)}「${esc(a.name)}」→ ${esc(o.c.name)}の${esc(w.name)}で完全相殺`,1);draw();return}
    o._swc=1;lab=w.name+'（80%）';log(`${esc(o.c.name)}の投影した剣が砕けた——80%を相殺`,'sys2')}
  else if(/^np/.test(dc)){const n=nps[+dc.slice(2)],rr=dchk(o,rate(o,n.rate,1),'宝具相殺：'+n.base,big);
    if(good(rr)){if(rr!=='sp')pay(o,cost(o,n));if(n.once)o.used[n.name]=1;const d=roll(formula(o,m,n)),dv=G.opt.np==='half'?Math.floor(d.t/2):d.t;red=ar+(st==='pow'?Math.floor(dv/2):dv);lab='宝具相殺';log(`<span class="cmd">【宝具相殺：${esc(n.base)}】</span> 装甲${ar} + ${d.s}${dv!==d.t?` ×1/2`:''}`)}}
  else if(dc==='so'){const rr=dchk(o,soR(o,m,a),'相殺',big);if(good(rr)){const d=roll(`${ar}+${sdf}`);red=d.t+soAdd;if(a.fx.halfSo)red=Math.floor(red/2);if((st==='pow'||heavy(m,a))&&red>ar){red=ar+Math.floor((red-ar)/2);log(st==='pow'?'強攻：相殺の守りを崩した':'重い一撃：相殺を押し切った',st==='pow'?'sp':'sp det')}log(`<span class="cmd">【相殺判定】</span> ${d.s}${soAdd?` +${soAdd}`:''}${a.fx.halfSo?' ×1/2':''}`);lab='相殺';
    const sc=o.c.acts.find(x=>x.kind==='soCounter');if(sc&&o.mp>=cost(o,sc)&&!counter&&(o.ai||await ask(`相殺成功！ 「${esc(sc.base)}」で反撃する？（MP${cost(o,sc)}）`,[{id:'y',b:'反撃する',k:'atk'},{id:'n',b:'しない'}],{who:o})==='y'))await soCounter(o,m,sc)}}
  if(G.over)return;
  for(const k of Object.keys(m.states)){const s=m.states[k];if(s.hold&&s.on===o){s.hold=0;log(`${esc(o.c.name)}は捕縛された（${s.left-1}ターン・宝具と離脱ができない）`,'ng')}} // 攻撃の捕縛は守りを抜けた時だけ（回避・パリィ・遮断されたら縛らない。2026-12-09）
  const dm=roll(f),bonus=dieN(f)*du+(a.addArmor?arm(m):0),pr=pf?roll(pf):null,cr=(r==='sp'&&a.crit)?roll(a.crit):null;
  const sm=dmS(st,dt)*fastX(m,a,o),v=Math.floor(((dm.t+bonus)*x+(pr?pr.t:0)+(cr?cr.t:0))*sm);if(sm!==1)log(st?`${STN[st]}：ダメージ×${+sm.toFixed(2)}`:`速い一撃：隙を突いた ×${+sm.toFixed(2)}`,st?'sys2':'sys2 det');
  log(`<span class="cmd">【ダメージ：${esc(a.name)}】</span> ${dm.s}${bonus?` +${a.addArmor?'装甲・':''}補正${bonus}`:''}${x>1?` ×${+x.toFixed(2)}`:''}${pr?` ＋ ${pr.s.replace(/^(\d+) ＞ \1 ＞ \1$/,'$1')}`:''}`); /* ダイスのない「ダメージ+6」は「＋ 6」とだけ出す */
  if(cr)log(`黒閃！ <span class="cmd">【追加ダメージ】</span> ${cr.s}`,'sp');
  let fin=Math.max(0,v-red);if(o._swc){o._swc=0;fin=Math.floor(fin*SWK)}log(`${lab}で −${red} ＞ <b>${fin}ダメージ</b>`,'dmg det');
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
/* 全体攻撃（2026-12-09 作者「宿儺の領域の必中攻撃・竈・解の拡散攻撃を全体攻撃に」）：注記 `全体攻撃`（fx.aoe）。敵が2人以上なら届く敵全員に当たる。
   命中の判定とMPは1回、守り（回避・相殺・装甲）とダメージは相手ごと（分けない）。1対1では普通の攻撃と同じ。狙っている敵から順に */
const AOEK=()=>window.AI&&AI.aoeX!=null?AI.aoeX:1; /* 全体攻撃で2人以上に当たる時の1人ごとの倍率（既定1＝分けない。検証用） */
/* UBW（2026-12-18 作者「UBW時は全射撃系の攻撃を全体攻撃化、追撃ダメージも」）：注記 `射撃は敵全員に`（fx.aoeR）の状態中は射撃の攻撃も全体攻撃 */
const isAoe=(m,a)=>!!(a&&a.fx&&!a.fx.copy&&(a.fx.aoe||(has(m,'aoeR')&&rng(m,a)==='ranged'))); // コピー技は相手の技の式を使うので全体攻撃にしない（UBW中のトレース・オンで2人目の式が無く止まった）
const aoeT=(m,o,a)=>!isAoe(m,a)||!party()?[o]:[o,...foes(m).filter(x=>x!==o&&!(far(m,x)&&rng(x,a)==='melee'))];
/* 攻撃の入口：宝具は溜め→次の自分のターンに解放（命中+10）。溜め中は相手に見え、行動不能か最大HP25%以上の被弾で崩れる */
async function doAtk(m,o,a){m.pass=0;if(G.tr)G.tr(m,o,'atk',a.base||a.name);if(chant(m,a)){m.charge={a,rd:G.rd};say(m,'溜め',{a,o});log(`${esc(m.c.name)}は「${esc(a.base||a.name)}」の詠唱を始めた`,'sp');pop(m,'詠唱','sp');draw();return}
  if(isNP(a)&&!ready(m,a)){m.charge={a,rd:G.rd};say(m,'溜め',{a,o});log(`${esc(m.c.name)}は「${esc(a.base||a.name)}」の構え——魔力を溜めている`,'sp');pop(m,'溜め','sp');draw();return}
  if(m.charge&&m.charge.a===a){m.charge=null;m._rel=1;m.tmp.hit=(m.tmp.hit||0)+10}else if(m.charge&&a.kind==='atk'){m.charge=null;log('溜めを解いて別の攻撃に移った','ng')}
  let bu=0;if(a.fx.stock){if(stkFull(m,a)){bu=1;a=Object.assign({},a,{name:a.name+'・全弾',fx:Object.assign({},a.fx,{ignArmor:1,halfSo:1,shots:1})});log(`魔弾のストック${a.fx.stock}を全部込めた——強化された一撃（威力${STKX}倍・装甲無視・相殺値半減）`,'sp');pop(m,'全弾装填','sp')}}
  const e0=ST(o).eva;m._mis=0;m._sk=0;const T=aoeT(m,o,a);if(T.length>1){const ao={i:0},t0=m.tgt;log(`全体攻撃——${T.map(x=>esc(x.c.name)).join('・')}を巻き込む`,'sp');for(const t of T){if(G.over||m.hp<=0)break;if(t.hp<=0)continue;m.tgt=t;if(ao.i===0)await attackL(m,t,a,false,ao);else await attack(m,t,a,false,false,ao);ao.i++;if(!good(ao.r))break}m.tgt=t0&&t0.hp>0?t0:m.tgt;m.stCur=null}else await attackL(m,o,a);if(a.fx.stock){m.stk=bu?0:Math.min(a.fx.stock,(m.stk||0)+m._sk);if(!bu&&m.stk===a.fx.stock&&m.stk-m._sk<a.fx.stock)log(`${esc(m.c.name)}の魔弾のストックが${m.stk}つ貯まった——次の魔弾は強化される`,'sp')}famRec(m,o,a);if(isNP(a))m._pw=0;const mis=m._mis||ST(o).eva>e0;if(m._pw2){m._pw2=0;if(mis&&!G.over){m.gap=25;m.moved=1;log(`とどめを外した——${esc(m.c.name)}に隙（防御−25）`,'ng')}}if(!G.over)setGap(m,a,mis)}
/* 令呪（3画）：1ターン1回・手番を使わない。宝具即時解放（溜め不要。必中は2026-12-08 提案書16で外した）／魔力供給（HP最大30%・MP全回復）／撤退（サバイバルのみ。戦闘を終えて両者生存） */
const CS={np:{b:'宝具を即時解放',s:'このターン、宝具を溜めずに撃てる'},heal:{b:'魔力供給',s:'HPを最大の30%回復、MP全回復'},run:{b:'撤退',s:'この戦闘から退く（両者生き残る）'}};
async function useCS(m,o,k){if(m.own&&m.ai&&!G.sim&&await ask(`おまかせ：令呪で「${CS[k].b}」を使う？（残り${m.cs}画）`,[{id:'y',k:'atk',b:'使う',s:CS[k].s},{id:'n',b:'使わない',s:'今は温存する'}])!=='y'){m.csT=G.rd;return}m.cs--;m.csT=G.rd;say(m,k==='run'?'撤退':'令呪',{o});log(`令呪をもって命ずる——${CS[k].b}（残り${m.cs}画）`,'sp');pop(m,'令呪','sp');
  if(k==='np'){m.csNP=1}
  if(k==='heal'){const b=m.hp;m.hp=Math.min(m.max,m.hp+Math.round(m.max*.3));m.mp=m.c.mp;m.hb=0;log(`${esc(m.c.name)} HP ${b} → ${m.hp}・MP全回復`,'ok')}
  if(k==='run'){if(leave(m))log(`${esc(m.c.name)}は戦場から離脱した（残りの者で戦いは続く）`,'sys2');else{G.over=true;G.retreat=m;log(`${esc(m.c.name)}は戦場から離脱した`,'sys2')}}draw()}
/* 三つ巴（3陣営以上）で退いた陣営は戦場から抜け、残りで戦いを続ける */
function leave(m){if(upT().length<=2)return false;G.f.filter(x=>x.team===m.team).forEach(x=>x.fled=1);G.f=G.f.filter(x=>x.team!==m.team);return true}
const csOK=(m,k)=>m.cs>0&&m.csT!==G.rd&&(k!=='run'||!!G.surv&&!G.final&&!G.noEsc)&&(k!=='np'||m.c.acts.some(a=>isNP(a)&&!ready(m,a)&&can(m,opp(m),a)));
/* 戦場のマスター（サバイバルのみ。m.msup={name,k,who,p}）：1戦1回・手番を使わない援護。使うとマスターが身をさらす（m.mexp、戦いの後に流れ弾の危険） */
const MSK={撃:'魔術を撃ち込む（2D8+4・装甲無視）',癒:'傷を癒やす（HPを最大の15%回復）',守:'守りを固める（装甲+6・2ターン）',看:'弱点を見抜く（相手の回避・相殺-15・2ターン）',呪:'呪いで蝕む（1D10+3・装甲無視、相手の回避-10・2ターン）',励:'声をかけて奮い立たせる（命中+10・このターン）'};
const msOK=m=>!!m.msup&&!m.msupU&&m.hp>0;
async function mSup(m,o){const s=m.msup;m.msupU=1;m.mexp=1;log(`マスターの援護——${esc(s.who)}の「${esc(s.name)}」：${esc(MSK[s.k]||'')}`,'sp');pop(m,'援護','sp');snd('sp');
  if(s.k==='撃'||s.k==='呪'){const r=roll(s.k==='撃'?'2D8+4':'1D10+3');log(`<span class="cmd">【援護：${esc(s.name)}】</span> ${r.s} ＞ <b>${r.t}</b>`,'dmg');damage(o,r.t,{fx:{}});if(s.k==='呪')m.states['マスターの呪い']={left:2,fx:{oppEva:10}}}
  if(s.k==='癒'){const b=m.hp;m.hp=Math.min(m.max,m.hp+Math.round(m.max*.15));log(`${esc(m.c.name)} HP ${b} → ${m.hp}`,'ok')}
  if(s.k==='守')m.states['マスターの守り']={left:2,fx:{armorUp:6}};if(s.k==='看')m.states['マスターの看破']={left:2,fx:{oppDef:15}};if(s.k==='励')m.states['マスターの鼓舞']={left:1,fx:{hitUp:10}};draw()}
/* CPUのマスター：危ない時に癒やし・守り、2ラウンド目からは隙を見て撃つ・見抜く。慎重なマスターほど身をさらさない */
async function aiMS(m,o){if(!msOK(m)||G.over)return;const s=m.msup,lo=m.hp<m.max*.5,w=rnd()<s.p;if(!w)return;
  if((s.k==='癒'&&lo)||(s.k==='守'&&m.hp<m.max*.6)||((s.k==='撃'||s.k==='呪')&&G.rd>=2&&(o.hp<=12||rnd()<.35))||((s.k==='看'||s.k==='励')&&G.rd>=2&&rnd()<.4))await mSup(m,o)}
/* 退く（サバイバルのみ・令呪なし）：手番を使う判定。成功で戦闘終了・両者生存。遠いほど・相手より速いほど成功しやすい */
const escOK=m=>!!G.surv&&!G.final&&!G.noEsc&&!boundBy(m),escRate=m=>Math.max(20,Math.min(85,(foes(m).every(x=>far(m,x))?60:40)+(m.c.sp-Math.max(...foes(m).map(x=>x.c.sp)))*5));
async function flee(m){const r=ccb(escRate(m),'戦場から退く');if(good(r)){say(m,'撤退');if(leave(m))log(`${esc(m.c.name)}は戦場から退いた（残りの者で戦いは続く）`,'sys2');else{G.over=true;G.retreat=m;log(`${esc(m.c.name)}は戦場から退いた`,'sys2')}}else log('退けなかった','ng');draw()}
/* CPUの令呪：倒されそうな時に回復、溜めずに宝具で倒し切れる時に即時解放、サバイバルで負けが見えたら撤退 */
async function aiCS(m,o,p){if(!m.cs||m.csT===G.rd)return;const th=threat(o,m),np=m.c.acts.filter(a=>isNP(a)&&!ready(m,a)&&can(m,o,a));
  if(csOK(m,'np')&&np.some(a=>withS(m,{fx:{turns:1},stateName:'_cs'},()=>est(m,o,a))>=effHP(o,a)*.9))return useCS(m,o,'np');
  if(m.hp<=th*1.2&&m.hp<m.max*.35){if(G.surv&&csOK(m,'run')&&o.hp>o.max*.6&&rnd()<.3)return useCS(m,o,'run');if(csOK(m,'heal')&&m.cs>(G.surv?1:0))return useCS(m,o,'heal')}}
/* 味方用の技（反転術式（他者）など）：いちばん減っている味方に */
async function useAlly(m,a){const t=mates(m).sort((x,y)=>x.hp/x.max-y.hp/y.max)[0];if(!t)return;m.bt[a.name]=1;const r=ccb(rate(m,a.rate),a.name);
  if(good(r)){if(r!=='sp')pay(m,cost(m,a));log(`${esc(a.name)} → ${esc(t.c.name)}`,'ok');if(a.heal)heal(t,a.heal)}else log('不発。MPは消費しない','ng');draw()}
function pickTarget(m){const F=foes(m);if(F.length<2)return F[0];return F.map(f=>[f,Math.max(1,...atkList(m,f).map(a=>est(m,f,a,shotsOf(m,f,a))))/Math.max(1,effHP(f))+(f.charge?.3:0)+(f.c.acts.some(a=>a.kind==='ally'||a.fx.cover||a.fx.allyArmor)?.1:0)]).sort((x,y)=>y[1]-x[1])[0][0]}
async function move(m,o){m.moved=1;const nf=!far(m,o);m.dp=m.dp||{near:0,far:0};m.dp.near*=.8;m.dp.far*=.8;m.dp[nf?'far':'near']++;const r=ccb(mvRate(m,o),nf?'間合いを離す':'間合いを詰める');if(good(r)){dSet(m,o,nf?'far':'near');log(nf?'距離を取った（遠い）':'間合いを詰めた（近い）','ok');}else log('間合いは変わらない','ng');draw()}
async function attackL(m,o,a,counter,ao){await attack(m,o,a,counter,false,ao);
  const n=a.fx.shots||1;for(let i=1;i<n&&!G.over&&!counter&&o.hp>0&&can(m,o,a);i++){
    const P=m.ai&&pers(m),go=m.ai?(n<99||i<(slowed(m,P)?P.pace.shots:5)&&m.mp-cost(m,a)>=Math.max(0,...m.c.acts.filter(x=>x!==a&&isNP(x)).map(x=>cost(m,x)))):await ask(`「${esc(a.base)}」をもう1発撃つ？（${i+1}発目・MP${cost(m,a)}）`,[{id:'y',b:'撃つ',k:'atk'},{id:'n',b:'やめる',esc:1}],{who:m})==='y';
    if(!go)break;log(`— ${i+1}発目 —`,'sys2');await attack(m,o,a,false)}
  m.stCur=null;
  if(m.lost&&m.hp>0){if(o.hp<=0&&teamDown(o.team)){G.over=true;log(`${esc(m.c.name)}は役目を果たし、消えていった`,'sp')}else{m.hp=0;checkOver();log(`${esc(m.c.name)}は力を使い果たし、消滅した`,'dmg')}draw()}}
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
    else{const id=await ask(`${esc(fl.name)}：${i+1}発目の模倣技を選ぶ（MP0${fl.noSo?'・相殺不可':''}）`,L.map(y=>({id:y.name,b:esc(y.name),s:esc(desc(m,o,y)),k:'atk'})),{who:m});x=L.find(y=>y.name===id)}
    if(i)log(`— ${i+1}発目 —`,'sys2');await attack(m,o,flAct(m,x),false,true)}}
async function counterAtk(m,o){const l=atkList(m,o).filter(a=>cost(m,a)===0); // 通常の攻撃と同じ条件（間合い・攻撃不可・使用条件など）で絞る（2026-12-08 遠い間合いの近接反撃を修正）
if(!l.length)return;
  const id=m.ai?l.sort((x,y)=>expDmg(m,o,y)-expDmg(m,o,x))[0].name:await ask('カウンター：MPを使わない技を選ぶ',l.map(a=>({id:a.name,b:esc(a.name),s:esc(desc(m,o,a)),k:'atk'})),{who:m});
  await attack(m,o,m.c.acts.find(a=>a.name===id),true)}
function aiDef(o,m,blockE,noSo,exp,a,par,alOk,nps,yomi){if(yomi)return aiDefY(o,m,blockE,noSo,exp,a,par,alOk,nps);const ar=arm(o,a),hit=v=>Math.max(0,exp-v),L={};
  if(!blockE)L.eva=(1-evaR(o,m,a)/100)*hit(ar);const eb=o.c.evaBoost;if(!blockE&&eb&&mpAvail(o)>=eb.mp)L.evb=(1-Math.min(100,evaR(o,m,a)+eb.v)/100)*hit(ar)+eb.mp*(o.mp>100?.1:.8);if(par)L.par=(1-parR(o,m,a)/100)*hit(ar);
  if(alOk){const al=o.c.altEva;L.alt=(1-altR(o,m,a)/100)*hit(ar)+al.mp*.8}
  if(swOk(o,a,noSo))L.sw=(1-Math.min(100,swR(o,m,a))/100)*hit(ar)*SWK+o.c.swSo.mp*.8;
  if(!noSo){const s=Math.min(1,soR(o,m,a)/100);let sa=ar+avg(sdF(o))+sum(o,'soUp');if(a.fx.halfSo)sa/=2;L.so=s*hit(sa)+(1-s)*hit(ar);
    (nps||[]).forEach((n,i)=>{const s2=Math.min(1,rate(o,n.rate,1)/100);L['np'+i]=s2*hit(ar+avg(formula(o,m,n))*(G.opt.np==='half'?.5:1))+(1-s2)*hit(ar)+cost(o,n)*.5})}
  const p=pers(o);if(L.eva!=null)L.eva*=p.eva;if(L.so!=null)L.so*=p.so;if(L.alt!=null)L.alt*=p.alt;
  const k=Object.keys(L);return k.length?k.sort((x,y)=>L[x]-L[y])[0]:'none'}

function aiDefY(o,m,blockE,noSo,exp,a,par,alOk,nps){const ar=arm(o,a),P=blockE?{pow:.85,poke:0,feint:.15}:freq(m.sh,['pow','poke','feint']),L={},p=pers(o);
  const ex=(s,t)=>exp*dmS(s,t),hit=(s,t,v)=>Math.max(0,ex(s,t)-v),cv=Math.max(0,...o.c.acts.filter(x=>x.kind==='atk'&&cost(o,x)===0&&formula(o,m,x)).map(x=>expDmg(o,m,x)-arm(m,x)))*.6;
  const E=f=>Object.keys(P).reduce((u,s)=>u+P[s]*f(s),0);
  if(!blockE)L.eva=E(s=>(1-Math.min(100,evaR(o,m,a)+EM[s])/100)*hit(s,'e',ar));const eb=o.c.evaBoost;if(!blockE&&eb&&mpAvail(o)>=eb.mp)L.evb=E(s=>(1-Math.min(100,evaR(o,m,a)+eb.v+EM[s])/100)*hit(s,'e',ar))+eb.mp*(o.mp>100?.1:.8);
  if(par)L.par=E(s=>(1-(parR(o,m,a)-(s==='pow'?20:0))/100)*hit(s,'g',ar));
  if(alOk){const al=o.c.altEva;L.alt=E(s=>(1-Math.min(100,altR(o,m,a)+(al.barrier?0:EM[s]))/100)*hit(s,'e',ar))+al.mp*.8}
  if(swOk(o,a,noSo))L.sw=E(s=>(1-Math.min(100,swR(o,m,a))/100)*hit(s,'g',ar)*SWK)+o.c.swSo.mp*.8;
  if(!blockE)L.mk=E(s=>s==='feint'?hit(s,'m',ar):(1-mkR(o,m,a)/100)*hit(s,'m',ar)-mkR(o,m,a)/100*cv);
  if(!noSo){const s1=Math.min(1,soR(o,m,a)/100);let sa=avg(sdF(o))+sum(o,'soUp');if(a.fx.halfSo)sa=(ar+sa)/2-ar;L.so=E(s=>s1*hit(s,'g',ar+sa*(s==='pow'?.5:1))+(1-s1)*hit(s,'g',ar));
    (nps||[]).forEach((n,i)=>{const s2=Math.min(1,rate(o,n.rate,1)/100),nv=avg(formula(o,m,n))*(G.opt.np==='half'?.5:1);L['np'+i]=E(s=>s2*hit(s,'g',ar+nv*(s==='pow'?.5:1))+(1-s2)*hit(s,'g',ar))+cost(o,n)*.5})}
  for(const k of Object.keys(L)){if(k==='eva'||k==='evb')L[k]*=p.eva;if(k==='so')L[k]*=p.so;if(k==='alt')L[k]*=p.alt;L[k]=L[k]*(1+.35*(rnd()*2-1))+exp*.04*(rnd()*2-1)} // 読まれないよう揺らぐ
  const k=Object.keys(L);return k.length?k.sort((x,y)=>L[x]-L[y])[0]:'none'}
/* ---------- CPU ----------
   毎ターン、使える手すべてに「期待できる得（ダメージ換算）」の点数を付け、性格（js/ai.js の AI.persona）で補正して選ぶ。
   定石で手順を固定せず、状況（HP・MP・相手の宝具・バフ）に応じて動く。点数には少しゆらぎを入れる */
const PDEF={agg:.5,npRes:.3,caution:.5,trick:.3,rand:.15,eva:1,so:1,alt:1,desperate:.35,finish:.4};
const pers=m=>{const P=(window.AI&&AI.persona||{})[m.c.name]||{},b=Object.assign({},PDEF,P),r=m.serious&&P.serious?Object.assign(b,P.serious,{pace:null}):b;if(lvOf(m)===0)r.rand+=.25;return r}; // 見習いはゆらぎ大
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
  if(!noSo){const s=Math.max(0,Math.min(1,soR(o,m,a)/100));let sa=ar+avg(sdF(o))+sum(o,'soUp');if(a.fx.halfSo)sa/=2;if(heavy(m,a))sa=ar+(sa-ar)/2;L.push(s*hit(sa)+(1-s)*hit(ar))}
  if(o.c.parry&&rng(o,a)==='melee'&&!blockE)L.push((1-parR(o,m,a)/100)*hit(ar));
  const al=o.c.altEva;if(al&&o.mp>=al.mp&&((al.barrier?!pierce(a):!blockE)&&!burnt(o,al)))L.push((1-altR(o,m,a)/100)*hit(ar));
  if(swOk(o,a,noSo))L.push((1-Math.min(100,swR(o,m,a))/100)*hit(ar)*SWK);
  let v=Math.min(...L)*Math.max(0,Math.min(100,hitR(m,o,a)))/100*prod(m,'vuln')*cutF(o,a)*fastX(m,a,o);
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
  if(isAoe(m,a)&&party())for(const x of aoeT(m,o,a).slice(1)){const e=est(m,x,a);s+=e+((expDmg(m,x,a)-arm(x,a))>=effHP(x,a)?effHP(x,a)*.3*Math.min(100,hitR(m,x,a))/100:0)} /* 全体攻撃：巻き込む敵の分も足す */
  s-=cost(m,a)*mv;if(a.fx.hpCost)s-=a.fx.hpCost*(.3+p.caution);
  return s}
function chooseAtk(m,o,p,mv){if(!m.spam)return chooseAtk0(m,o,p,mv);const n0=G.nf;G.nf=1;try{return chooseAtk0(m,o,p,mv)}finally{G.nf=n0}} // m.spam：見切られを気にしない（検証用 tools/b2.js）
function chooseAtk0(m,o,p,mv){let held=null;const L=[];
  for(const a of m.c.acts.filter(x=>x.kind==='atk'&&can(m,o,x))){
    if(a.fx.selfLost&&!(est(m,o,a)>=effHP(o,a)*.95||m.hp<=m.max*.35&&expDmg(m,o,a)-arm(o,a)>=effHP(o,a)))continue;
    if(a.fx.selfLost&&G.surv&&!G.final&&!(m.hp<=m.max*(m.c.name==='伏黒恵'?.2:.5)&&expDmg(m,o,a)-arm(o,a)>=effHP(o,a)))continue; // サバイバルでは自滅の宝具で倒しても脱落するので、最後の決戦以外はHP半分以下で倒し切れる時だけ（2026-12-08。アーラシュの優勝 0%→約15%。20%以下だと36%）
    if(a.fx.loseP&&m.states['P:'+a.fx.loseP]){const pr=p.pride&&((o.npRd&&o.npRd>=G.rd-1&&evaR(o,m,a)<60)||m.hp<=m.max*.5);if(!pr&&est(m,o,a)<effHP(o,a)*.6){held=held||a;continue}}
    let s=atkScore(m,o,a,p,mv);if(!ready(m,a))s*=.6;if(heavy(m,a)&&!noGapA(m,a))s-=threat(o,m)*(a.fx.quick?.08:.15)*(.5+p.caution); // 隙の代償（新しい戦闘）
    if(o.charge&&ready(m,a)&&expDmg(m,o,a)*(a.fx.shots>1?2:1)-arm(o,a)>=o.max*.25)s+=est(o,m,o.charge.a)*.6*Math.min(100,hitR(m,o,a))/100;
    if(isNP(a)){if(slowed(m,p)&&((m.npUsed||0)>=p.pace.np||a.mp>p.pace.maxMp)){held=a;continue}
      if(p.npCool&&m.npRd&&G.rd-m.npRd<p.npCool&&est(m,o,a)<effHP(o,a)*.9&&!m.charge){held=held||a;continue}/* 宝具を撃った後しばらくは連発しない（倒し切れる時と溜め済みは別） */if(!koko(m,o,a,p)&&!sgNP(m)){s*=1-p.npRes;if(p.npRes>=.5)held=held||a}}
    L.push([a,s*(1+p.rand*(rnd()*2-1))+pbBonus(m,o,a)[0]+sgAtk(m,o,a,s)])}
  L.sort((x,y)=>y[1]-x[1]);m._L=L;if(SGON(m)&&m.plan){for(const x of L.slice(0,5))x[1]+=look(m,o,x[0],p);L.sort((x,y)=>y[1]-x[1])} /* 先読みは点数の上位5つだけ */const best=L[0]&&L[0][0];
  if(held&&best&&!isNP(best)&&m.holdLog!==G.rd&&(m.holdLog=G.rd))log(slowed(m,p)?`〔慢心〕${esc(m.c.name)}は本気を出さない`:`〔温存〕${esc(m.c.name)}は宝具を温存する`,'sys2');
  return L[0]?L[0]:[null,0]}
/* 定石（js/ai.js の AI.playbooks）：条件に合う技に加点する。[加点, 理由] */
const PB=m=>window.AI&&AI.playbooks&&AI.playbooks[m.c.name];const PBK=()=>window.AI&&AI.pbScale!=null?AI.pbScale:1; // 定石の効きの強さ（全体の倍率）
function pbCtx(m,o){const sk=(x,n)=>Object.keys(x.states).some(k=>k.includes(n)&&x.states[k].left>0);
  return{m,o,hp:m.hp/m.max,ohp:o.hp/o.max,mp:m.mp,near:!far(m,o),st:n=>sk(m,n),ost:n=>sk(o,n),charge:!!o.charge,oNP:!!(o.npRd&&o.npRd>=G.rd-1),
    oBuff:Object.keys(o.states).filter(k=>!k.startsWith('P:')&&o.states[k].left>0).length+(o.shield>0?1:0),
    oRanged:o.c.acts.some(a=>a.kind==='atk'&&rng(o,a)==='ranged'),oMissile:o.c.acts.some(a=>a.kind==='atk'&&a.fx.missile&&!isNP(a)),used:n=>!!m.used[n],rd:G.rd,oname:o.c.name,stk:m.stk||0}}
function pbBonus(m,o,a){const R=PB(m);if(!R||G.opt&&G.opt.pb===false)return[0,''];let c=null,v=0,w='';
  for(const r of R){if(!r.k||!a.name.includes(r.k))continue;c=c||pbCtx(m,o);if(r.if&&!r.if(c))continue;v+=r.v*PBK();if(r.why&&!w)w=r.why}return[v,w]}
function pbMove(m,o,d){const R=PB(m);if(!R||G.opt&&G.opt.pb===false)return 0;let c=null,v=0;for(const r of R){if(!r.move)continue;c=c||pbCtx(m,o);if(r.if&&!r.if(c))continue;v+=(r.move===d?r.v:-r.v)*PBK()}return v}
const pbLog=(m,o,a)=>{const[v,w]=pbBonus(m,o,a);if(v>0&&w)log(`〔定石〕${esc(w)}`,'sys2')};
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
  if(f.domGuard){const od=Object.values(o.states).filter(s=>s.left>0&&s.dom);if(!od.length||domOn(m))return-1;v+=od.some(s=>s.fx.stunEach)?inc*1.5+20:0;o.c.autos.filter(x=>x.state&&o.states[x.state]&&o.states[x.state].dom&&x.type==='dmg').forEach(x=>v+=avg(x.f)*.5)}
  if(f.regenP)v+=(inc*Math.min(1,f.regenP))*Math.min(T,3)*(.4+p.caution)*low;
  if(f.unburn){const b=m.burn;m.burn=0;try{v+=Math.max(0,Math.max(0,...atkList(m,o).map(x=>est(m,o,x,shotsOf(m,o,x))))-bestNow)*Math.min(b,2)+Math.max(0,inc-threat(o,m))*Math.min(b,2)*(.4+p.caution)}finally{m.burn=b}}
  if(f.npHalf)v+=10;if(f.form&&m.c.formCh)v+=200;
  if(a.once&&!(m.hp<m.max*.5||inc>=m.hp*.4||koko(m,o,a,p)))v*=.5;
  if(a.mp>=20&&p.npRes>=.5&&!(m.hp<=m.max*.5||(o.npRd&&o.npRd>=G.rd-1)||inc>=m.hp*.4))v*=1-p.npRes;
  v-=cost(m,a)*mv;if(f.hpCost)v-=m.hp<=f.hpCost+1?999:f.hpCost*(.3+p.caution)*(m.hp<m.max*.4?3:1);
  return v+pbBonus(m,o,a)[0]+sgBuff(m,o,a,v)}
/* 間合いのAI：今の距離と反対の距離で「自分の最善の攻撃 − 相手の脅威×慎重さ」を比べ、得なら動く */
function distVal(m,o,p,d){const k=dGet(m,o);dSet(m,o,d);try{const b=Math.max(0,...atkList(m,o).map(a=>est(m,o,a,shotsOf(m,o,a))*(ready(m,a)?1:.6)));let t=threat(o,m);if(d==='far'&&mvOK(o,m)){const pc=mvRate(o,m)/100;dSet(m,o,'near');t=Math.max(t,threat(o,m)*pc)}return b-t*(.4+p.caution)}finally{dSet(m,o,k)}}/* 遠くても相手が詰めて来られるなら、詰める成功率ぶんの脅威は残る（近接どうしで離れては様子見を繰り返すのを直す） */
const atkAt=(m,o,d)=>{const k=dGet(m,o);dSet(m,o,d);try{return atkList(m,o).length}finally{dSet(m,o,k)}};
const noAtkPen=(m,o,d,e)=>!atkAt(m,o,d)&&atkAt(m,o,e)?3+(m.pass||0)*3:0;
const mvOK=(m,o)=>!binds(o,m)||far(m,o); // 捕縛中は離せないが、鎖を手繰って詰めることはできる（2026-12-08 作者決定）
async function aiMove(m,o,p){if(m.moved||!mvOK(m,o))return;const cur=dGet(m,o),oth=cur==='far'?'near':'far',g=distVal(m,o,p,oth)-distVal(m,o,p,cur)+(pbMove(m,o,oth)-pbMove(m,o,cur))/2+(oth==='near'&&(m.pass||0)>=2?m.pass*3:0)+noAtkPen(m,o,cur,oth)-noAtkPen(m,o,oth,cur)+sgMove(m,o,oth)-sgMove(m,o,cur);/* 攻撃が1つも使えない間合いには留まらない・移らない。自分が2ターン以上攻めていなければ間合いを詰める（提案2） */if(g*mvRate(m,o)/100>2){await move(m,o);await wait(300)}}
/* ---------- 心眼（docs/shingan.md 段階1・2） ----------
   ① 局面を読む sit：体力・資源・間合い・時間・相手の傾向を数個の数字にまとめる
   ② 作戦 m.plan：性格（AI.persona の plan・adapt）と局面から、数ターン続ける目標を1つ選ぶ。手の点数に加点するだけで、手順は固定しない
   ③ 先読み look：手を打った後の局面（相手を次で倒せるか・相手の一番痛い返し・MPの残り）も点数にする
   心眼は CPUの強さ lv＝2 の時だけ（OPT.lv・m.lv）。倍率 SGK（AI.sgScale、tools は SGK=倍率）、先読みだけ外すなら AI.sgLook=false */
const SGK=()=>window.AI&&AI.sgScale!=null?AI.sgScale:1;
const lvOf=m=>m&&m.lv!=null?m.lv:G&&G.opt&&G.opt.lv!=null?G.opt.lv:OPT.lv;
const SGON=m=>lvOf(m)>=2&&SGK()>0;
const PLANS={押し込み:'得意な間合いで削り続ける',引き撃ち:'距離を取って削る',溜め通し:'宝具を通す',崩し:'相手の強みを先に崩す',耐え:'相手の強い時間をやり過ごす',詰め:'倒し切る',賭け:'一発逆転に賭ける'};
const atD=(m,o,d,fn)=>{const k=dGet(m,o);dSet(m,o,d);try{return fn()}finally{dSet(m,o,k)}};
const bestAt=(m,o,d,np)=>atD(m,o,d,()=>Math.max(0,...atkList(m,o).filter(a=>np==null||isNP(a)===np).map(a=>est(m,o,a,shotsOf(m,o,a)))));
const oState=o=>Object.entries(o.states).filter(([k,s])=>!k.startsWith('P:')&&s.left>0);
function sit(m,o,p){
  const cur=dGet(m,o),S={cur,hp:m.hp/m.max,ohp:o.hp/o.max};
  S.my={near:bestAt(m,o,'near'),far:bestAt(m,o,'far')};S.th={near:atD(m,o,'near',()=>threat(o,m)),far:atD(m,o,'far',()=>threat(o,m))};
  S.best=S.my[cur];S.thr=S.th[cur];S.dv={near:S.my.near-S.th.near*(.4+p.caution),far:S.my.far-S.th.far*(.4+p.caution)};
  S.pref=S.dv.near>=S.dv.far?'near':'far';S.adv=Math.abs(S.dv.near-S.dv.far);
  const bestAny=Math.max(S.my.near,S.my.far,1);S.toKill=effHP(o)/bestAny;S.toDie=effHP(m)/Math.max(1,S.thr);
  /* 宝具：溜めの要る宝具の期待ダメージ（届く間合いで） */
  const np=m.c.acts.filter(a=>a.kind==='atk'&&isNP(a)&&!a.fx.selfLost&&!a.fx.loseP&&!(a.once&&m.used[a.name])&&!(a.uses&&(m.used[a.name]||0)>=a.uses)&&cost(m,a)<=mpAvail(m)&&formula(m,o,a)&&needOK(m,a));
  S.npE=Math.max(0,...np.map(a=>Math.max(atD(m,o,'near',()=>est(m,o,a)),atD(m,o,'far',()=>est(m,o,a)))));S.npSlow=np.some(a=>!ready(m,a)&&!a.fx.quick);
  S.breakers=o.c.acts.some(a=>a.kind==='atk'&&!isNP(a)&&(a.fx.stun||a.fx.dispel))||S.thr>=m.max*.25;
  /* 崩す価値：相手の溜め・強いバフ・領域 */
  S.crack=(o.charge?est(o,m,o.charge.a):0)+(oState(o).length||o.shield>0?dispelVal(m,o)*.5:0);
  S.tools=m.c.acts.some(a=>can(m,o,a)&&(a.fx.dispel||a.fx.stun||a.fx.stunEach))||(!!o.charge&&S.best>=o.max*.25);
  /* 耐える価値：相手の状態が切れた時に脅威がどれだけ下がるか */
  const st=oState(o);if(st.length){const sv=st.map(([k,x])=>[k,x]);sv.forEach(([k])=>delete o.states[k]);const t1=threat(o,m);sv.forEach(([k,x])=>o.states[k]=x);S.wait=Math.max(0,S.thr-t1);S.left=Math.min(...st.map(([,x])=>x.left))}else{S.wait=0;S.left=0}
  S.guard=m.c.acts.some(a=>can(m,o,a)&&(a.kind==='heal'||a.kind==='buff'&&(a.fx.armorUp||a.fx.cut||a.fx.soUp||a.fx.evaUp||a.fx.shield||a.fx.summon)));
  S.oMpLow=o.mp<Math.max(10,...o.c.acts.filter(a=>isNP(a)).map(a=>cost(o,a)));
  S.ranged=S.my.far>0;S.oNear=o.dp?o.dp.near-o.dp.far:0;
  return S}
/* 作戦ごとの局面の点数（0〜1くらい） */
function planScores(m,o,p,S){const cl=v=>Math.max(0,Math.min(1,v)),pr=Object.assign({},p.plan||{});const P={};
  P.押し込み=.35+cl(S.adv/Math.max(6,S.best))*.5;
  P.引き撃ち=S.ranged?cl((S.th.near-S.th.far)/Math.max(1,S.th.near))*.9*(S.my.far>=S.my.near*.5?1:.4):0;
  P.溜め通し=S.npSlow&&S.npE>0?cl(S.npE/Math.max(1,effHP(o)))*(S.breakers?.55:1)*(S.toKill>2?1:.5):0;
  P.崩し=S.tools?cl(S.crack/Math.max(8,S.best*2))*.9:0;
  P.耐え=S.wait>0&&S.toDie<4?cl(S.wait/Math.max(1,S.thr))*(S.guard?1:.6)*.9:0;
  P.詰め=S.toKill<=1.5?1:S.toKill<=2.2?.7:0;
  P.賭け=S.toDie<=1.6&&S.toKill>S.toDie+.6?.85:S.toDie<=2.5&&S.toKill>S.toDie*1.8?.5:0;
  for(const k in P)P[k]*=(pr[k]!=null?pr[k]:1)*(window.AI&&AI.sgX&&AI.sgX.includes(k)?0:1);return P} // AI.sgX：検証用に外す作戦
function sgPlan(m,o,p){if(!SGON(m)){m.plan=null;return null}if(p.adapt===0&&m.plan)return m.plan; // わざと作戦を変えないキャラ（ヘラクレス）
  const slow=slowed(m,p);if(slow){m.plan=null;return null} // 慢心中は作戦を持たない
  const S=m.sit=sit(m,o,p),P=planScores(m,o,p,S),cur=m.plan&&m.plan.k,ad=p.adapt!=null?p.adapt:.5;
  let k=Object.keys(P).sort((a,b)=>P[b]-P[a])[0];
  if(cur&&P[cur]>0&&k!==cur&&P[k]<P[cur]*(1.05+(1-ad)*.5)+.05*(1-ad)&&!(k==='詰め'||k==='賭け'))k=cur; // 続ける力：点数がはっきり逆転するまで変えない
  if(!P[k])k='押し込み';
  if(k!==cur){m.plan={k,rd:G.rd,d:S.pref};if(cur||k!=='押し込み')log(`〔作戦〕${esc(m.c.name)}：${PLANS[k]}（${k}）`,'sys2');if(G.tr)G.tr(m,o,'plan',k)}else m.plan.d=S.pref;
  return m.plan}
/* 作戦に合う手への加点（ダメージ換算）。R は今の最善の攻撃の大きさ */
const sgR=m=>Math.max(6,m.sit?Math.max(m.sit.my.near,m.sit.my.far):6)*SGK();
function sgAtk(m,o,a,s){const pl=SGON(m)&&m.plan;if(!pl)return 0;const R=sgR(m),k=pl.k,np=isNP(a);
  if(k==='押し込み')return np?0:R*.12;
  if(k==='引き撃ち')return rng(o,a)==='ranged'?R*.25:-R*.1;
  if(k==='溜め通し')return np?R*.5+(ready(m,a)?R*.4:0):(a.fx.stun||a.fx.dispel?R*.2:-R*.05);
  if(k==='崩し')return (a.fx.dispel?R*.5:0)+(a.fx.stun?R*.4:0)+(o.charge&&expDmg(m,o,a)-arm(o,a)>=o.max*.25?R*.4:0);
  if(k==='耐え')return np&&!(m.sit&&m.sit.toKill<=1.5)?-R*.3:0;
  if(k==='詰め')return (expDmg(m,o,a)-arm(o,a))*cutF(o,a)>=effHP(o,a)*.9?R*.6:np?R*.2:0;
  if(k==='賭け')return np||a.fx.selfLost?R*.6:0;return 0}
const sgNP=m=>SGON(m)&&m.plan&&/溜め通し|詰め|賭け/.test(m.plan.k); // 宝具の温存を解く作戦
function sgBuff(m,o,a,v){const pl=SGON(m)&&m.plan;if(!pl)return 0;const R=sgR(m),f=a.fx,k=pl.k,def=f.armorUp||f.cut||f.soUp||f.evaUp||f.shield||f.summon||f.cleanse;
  if(k==='耐え')return def?R*.5:f.noAtk?R*.3:0;
  if(k==='崩し')return f.dispel||f.stun||f.stunEach||f.oppEva||f.oppDef?R*.4:0;
  if(k==='溜め通し')return f.stun||f.dispel||f.bind?R*.3:0;
  if(k==='詰め'||k==='賭け')return def&&!(f.dmgPlus||f.dieUp||f.hitUp)?-R*.2:(f.dmgPlus||f.dieUp||f.hitUp||f.oppEva||f.oppDef?R*.2:0);
  return 0}
function sgHeal(m,o){const pl=SGON(m)&&m.plan;if(!pl)return 0;const R=sgR(m);return pl.k==='耐え'?R*.4:pl.k==='賭け'||pl.k==='詰め'?-R*.4:0}
function sgMove(m,o,d){const pl=SGON(m)&&m.plan;if(!pl)return 0;const R=sgR(m),k=pl.k;
  if(k==='押し込み'||k==='詰め')return d===pl.d?R*.3:0;
  if(k==='引き撃ち')return d==='far'?R*.5:0;
  if(k==='溜め通し'){const S=m.sit;return S&&S.th[d]<=S.th[d==='far'?'near':'far']?R*.25:0}
  if(k==='耐え'){const S=m.sit;return S&&S.th[d]<S.th[d==='far'?'near':'far']?R*.4:0}
  return 0}
/* ③ 先読み（1.5手）：攻撃aを打った後、相手の一番痛い返しを受け、次の自分の手番で何ができるか。
   深さ p.depth（1＝1.5手、2＝相手の返しの上位まで見る）。点数の上位だけ読む（重さ対策） */
function look(m,o,a,p){if(!SGON(m)||window.AI&&AI.sgLook===false)return 0;const R=sgR(m);
  const dm=Math.min(o.hp-1,Math.max(0,est(m,o,a,shotsOf(m,o,a)))),c=cost(m,a),h0=o.hp,mp0=m.mp,cg=m.charge;
  o.hp=Math.max(1,o.hp-dm);m.mp=Math.max(0,m.mp-(ready(m,a)?c:0));if(!ready(m,a)&&isNP(a))m.charge={a,rd:G.rd};
  try{const rep=threat(o,m),nx=Math.max(0,...atkList(m,o).filter(x=>cost(m,x)<=m.mp).map(x=>est(m,o,x,shotsOf(m,o,x))*(ready(m,x)?1:.5)));
    const kill2=nx>=effHP(o)*.9?effHP(o)*.25:0,die=rep>=effHP(m)*.9?-effHP(m)*.3*(.5+p.caution):0;
    const dpt=(p.depth||1)>=2?1:.6;return (nx*.35+kill2+die)*dpt*SGK()}
  finally{o.hp=h0;m.mp=mp0;m.charge=cg}}
/* ④ 試し打ち（2026-12-07 作者「1戦を最後まで仮に回す」）：迷った時（点数の上位が近い時）、候補の攻撃ごとに、
   今の局面を写した盤面で戦いの続きを英霊のCPU同士で何通りも仮に回し、勝ち（決着しなければ MC.h ラウンド後のHPの差）が一番よい手を選ぶ。
   k 候補数・n 1候補あたりの回数・h 先のラウンド数（AI.mcOpt で変えられる）。AI.mc=false で外す */
const MCO=()=>Object.assign({k:3,n:12,h:8,all:0},window.AI&&AI.mcOpt||{}); // all:1 で迷わない時も試す（検証用）
function mcClone(G0){const map=new Map(),acts=new Set();G0.f.forEach(x=>x.c.acts.forEach(a=>acts.add(a)));
  const cp=v=>{if(v===null||typeof v!=='object')return v;if(map.has(v))return map.get(v);if(acts.has(v))return v;
    if(v instanceof Set){const n=new Set();map.set(v,n);v.forEach(x=>n.add(cp(x)));return n}
    if(v instanceof Map){const n=new Map();map.set(v,n);v.forEach((x,k)=>n.set(cp(k),cp(x)));return n}
    if(Array.isArray(v)){const n=[];map.set(v,n);v.forEach(x=>n.push(cp(x)));return n}
    const n={};map.set(v,n);for(const k in v)n[k]=cp(v[k]);return n};
  const f=G0.f.map(x=>{const n={};map.set(x,n);return n});
  G0.f.forEach((x,i)=>{const n=f[i];for(const k in x)n[k]=k==='c'?{...x.c,acts:x.c.acts.slice()}:cp(x[k]);n.ai=true;n.own=0;n.lv=1});return{f,map}}
const mcFr=(f,t)=>{const L=f.filter(x=>x.team===t);return L.reduce((u,x)=>u+Math.max(0,x.hp)/x.max+(x.gl||[]).reduce((v,n,i)=>v+n*x.c.guts[i].hp,0)/x.max,0)/L.length};
const mcRng=sd=>()=>{sd|=0;sd=sd+0x6D2B79F5|0;let t=Math.imul(sd^sd>>>15,1|sd);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}; // 試し打ち用の決まったダイス列
async function rollout(m,o,a,seed){const G0=G,{f,map}=mcClone(G0),team=m.team,R0=Math.random,F0=RNGF;RNGF=null;if(seed!=null)Math.random=mcRng(seed);
  const g={f,rd:G0.rd,maxRd:G0.maxRd,first:G0.first?map.get(G0.first):null,dd:{...G0.dd},opt:{...G0.opt,lv:1},over:false,sim:true,mc:1};G=g;
  try{const mm=map.get(m),oo=map.get(o),srt=[...f].sort((x,y)=>y.c.sp-x.c.sp),order=g.first?[g.first,...srt.filter(x=>x!==g.first)]:srt,i0=order.indexOf(mm);
    await turn(mm,oo,a);
    for(let i=i0+1;i<order.length&&!g.over;i++){const x=order[i];if(x.hp>0&&!x.fled)await turn(x,opp(x))}
    const end=Math.min(g.rd+MCO().h,g.maxRd||60);
    for(let r=g.rd+1;!g.over&&r<=end;r++){g.rd=r;for(const x of order){if(g.over)break;if(x.hp<=0||x.fled)continue;await turn(x,opp(x))}}
    const up=f.filter(x=>x.hp>0).map(x=>x.team);if(!up.includes(team))return 0;if(!up.some(t=>t!==team))return 1;
    const ot=[...new Set(f.map(x=>x.team))].filter(t=>t!==team);return Math.max(0,Math.min(1,.5+(mcFr(f,team)-Math.max(...ot.map(t=>mcFr(f,t))))*.5))}
  finally{G=G0;Math.random=R0;RNGF=F0}}
async function mcPick(m,o,atk,p){if(!SGON(m)||G.mc||window.AI&&AI.mc===false||!m._L)return atk;
  const MC=MCO(),C=m._L.filter(x=>can(m,o,x[0])).slice(0,MC.k);if(C.length<2)return atk;
  if(!MC.all&&C[0][1]-C[1][1]>Math.max(3,Math.abs(C[0][1])*.5))return atk; // 迷わない時は試さない
  /* どの候補も同じダイス列（i番目の仮の対戦は同じ種）で回し、運の差を打ち消して比べる。今の手よりはっきり良い時だけ変える */
  const base=Math.floor(rnd()*1e9),sc=[];for(const [a] of C){const v=[];for(let i=0;i<MC.n;i++)v.push(await rollout(m,o,a,base+i));sc.push([a,v])}
  const v0=sc.find(x=>x[0]===atk)[1];let b=atk,bd=0;
  for(const [a,v] of sc){if(a===atk)continue;const d=v.map((x,i)=>x-v0[i]),mu=d.reduce((t,x)=>t+x,0)/d.length,sd=Math.sqrt(d.reduce((t,x)=>t+(x-mu)**2,0)/Math.max(1,d.length-1)),se=sd/Math.sqrt(d.length);
    if(mu>.04&&mu>2*se&&mu>bd){b=a;bd=mu}}if(G.tr)G.tr(m,o,'mc',b===atk?'same':'diff');
  if(b!==atk)log(`〔心眼〕${esc(m.c.name)}は先を読み、「${esc(b.base||b.name)}」を選んだ`,'sys2');return b}
async function aiTurn(m,o){await wait(500);const p=pers(m);await aiCS(m,o,p);if(G.over)return;sgPlan(m,o,p);
  if(escOK(m)&&m.hp<m.max*(.35+.3*p.caution)&&(effHP(m)<=threat(o,m)*2.5||m.hp/m.max<o.hp/o.max-.25)&&Math.max(0,...atkList(m,o).map(a=>est(m,o,a,shotsOf(m,o,a))))<effHP(o)*.8&&rnd()<.4+.5*p.caution-.3*p.agg&&!(m.own&&m.ask_e===G.rd)){if(m.own&&!G.sim){m.ask_e=G.rd;const r=await ask(`おまかせ：追い込まれている。戦場から退く？（${escRate(m)}%）`,[{id:'y',b:'退く',s:'手番を使う。成功すると戦闘終了（両者生き残る）'},{id:'n',k:'atk',b:'戦い続ける',s:'このまま任せる'},{id:'me',b:'自分で操作する',s:'このターンから自分で選ぶ'}]);if(r==='y'){await flee(m);return}if(r==='me'){m.ai=false;draw();return playerTurn(m,o)}}else{await flee(m);return}}await aiMove(m,o,p);if(G.over)return;
  const done=new Set(),buffs=async now=>{for(let i=0;i<5&&!G.over;i++){const mv=mpVal(m,o,p),bn=Math.max(0,...atkList(m,o).map(x=>est(m,o,x,shotsOf(m,o,x))));
    const c=m.c.acts.filter(a=>a.kind==='buff'&&can(m,o,a)&&!done.has(a.name)&&(now||a.fx.turns||!(a.fx.dmgPlus||a.fx.dieUp||a.fx.hitUp||a.fx.evaUp))).map(a=>[a,buffVal(m,o,a,p,mv,bn)*(1+p.rand*(rnd()*2-1))]).filter(x=>x[1]>.8).sort((x,y)=>y[1]-x[1])[0];
    if(!c)break;done.add(c[0].name);pbLog(m,o,c[0]);if(chant(m,c[0])){if(c[1]>Math.max(3,chooseAtk(m,o,p,mv)[1]*.8)){await doAtk(m,o,c[0]);m.chanted=1;return}continue}await buff(m,c[0]);await wait(400);if(m.formEnd)break}};
  for(const a of m.c.acts.filter(a=>a.kind==='ally'&&can(m,o,a)&&!m.bt[a.name]))if(mates(m).some(t=>t.hp<t.max*.6))await useAlly(m,a);
  await buffs(false);if(G.over)return;if(m.formEnd){m.formEnd=0;return}if(m.chanted){m.chanted=0;return}
  const mv=mpVal(m,o,p);let [atk,s]=chooseAtk(m,o,p,mv);
  const h=m.c.acts.filter(a=>a.kind==='heal'&&can(m,o,a)).map(a=>{const miss=a.heal.res==='hp'?m.max-m.hp:m.c.mp-m.mp,g=Math.min(avg(a.heal.f),miss)*Math.min(1,rate(m,a.rate)/100);
    const w=a.heal.res==='hp'?(.3+p.caution)*(m.hp<m.max*.3?2.5:m.hp<m.max*.5?1.5:.5):Math.max(mv,.2);return[a,g*w+(a.fx.cleanse?cleanseVal(m,o):0)-cost(m,a)*mv+sgHeal(m,o)]}).sort((x,y)=>y[1]-x[1])[0];
  const kill=atk&&(expDmg(m,o,atk)-arm(o,atk))>=effHP(o,atk);
  const hurt=h&&(h[0].heal.res==='mp'?m.mp<m.c.mp*.3:m.hp<m.max*(.3+.3*p.caution)||h[0].fx.cleanse&&cleanseVal(m,o)>=15);
  if(h&&hurt&&!kill&&h[1]>Math.max(s,2)){await buff(m,h[0]);return}
  const aim=m.c.acts.find(x=>x.kind==='aim');
  if(aim&&atk&&can(m,o,aim)&&!kill&&m.hp>m.max*.4){const b=withS(m,{fx:{turns:1,sure:1},stateName:'_aim'},()=>est(m,o,atk));if(b>2*est(m,o,atk)*(1+p.agg*.3)){await buff(m,aim);return}}
  if(atk||flOK(m,o)){if(!(atk&&!ready(m,atk)))await buffs(true);if(G.over)return;const [b,bs]=chooseAtk(m,o,p,mpVal(m,o,p));if(b)atk=b;
    if(flOK(m,o)){const fs=avg(m.c.flurry.f)*Math.max(...flList(m,o).map(y=>est(m,o,flAct(m,y))));if(!atk||fs>bs){await flurry(m,o);return}}
    if(atk&&can(m,o,atk)){atk=await mcPick(m,o,atk,p);pbLog(m,o,atk);await doAtk(m,o,atk)}}else{m.pass=(m.pass||0)+1;log(has(m,'noAtk')?`${esc(m.c.name)}は守りに徹した（攻撃不可）`:`${esc(m.c.name)}は様子を見た`)}}
const why=(m,o,a)=>{if(a.kind==='atk'&&m.noAtkT)return'この手番は攻撃できない';if(a.kind==='atk'&&far(m,o)&&rng(o,a)==='melee')return'遠いので届かない（間合いを詰める）';if(a.fx.mpAll&&m.mp<=0||cost(m,a)>mpAvail(m))return`MPが足りない（必要${cost(m,a)}・残り${mpAvail(m)}）`;
  if(a.once&&m.used[a.name]||a.uses&&(m.used[a.name]||0)>=a.uses)return'戦闘中の使用回数を使い切った';if(a.kind==='heal'&&(m.used[a.name]||0)>=HEALMAX)return`回復は戦闘中${HEALMAX}回まで`;if(a.kind==='buff'&&m.bt[a.name])return'このターンはもう使った';
  if(a.kind==='buff'&&a.stateName&&inState(m,a.stateName))return'すでに効いている';if(a.fx.hpBelow&&m.hp>m.max*hpThr(m,a)/100)return`HP${hpThr(m,a)}%以下で使える${a.fx.mitome&&!m.mitome?'（相手を認めればもっと早く）':''}`;if(a.fx.unburn&&!(m.burn>0))return'術式が焼き切れている時だけ使える';if(m.noDom&&DOM(a))return'脳の反転術式の反動で、この戦いでは領域展開を使えない';if(burnt(m,a))return'脳の焼尽で使えない';if(isNP(a)&&boundBy(m))return'捕縛中は宝具を使えない';
  if(a.kind==='atk'&&has(m,'noAtk'))return'この状態では攻撃できない';if(a.kind==='aim'&&m.aim)return'すでに狙いを定めている';if(a.kind==='heal'&&a.heal&&a.heal.res==='hp'&&m.hb>0)return'HP回復を封じられている';if(a.kind==='heal'&&a.heal&&a.heal.res==='hp'&&m.hp>=m.max)return'HPは満タン';
  if(a.kind==='ally')return'味方がいない・使えない状態';if(!needOK(m,a))return'使用条件を満たしていない';if(a.kind==='atk'&&!formula(m,o,a))return a.fx.copy?(a.fx.copyW?'奪える武器がまだない':'コピーできる剣技がまだない'):'この状態では使えない';return'今は使えない'};
const tabOf=a=>a.kind==='atk'?'攻撃':a.kind==='buff'?'バフ':'回復・他';
/* 遠い時に近接技を押すと「詰めて攻撃」（2026-12-08 提案書7）：移動の判定→成功ならそのまま攻撃、失敗なら手番に戻る。ルールは同じで押す回数だけ減る */
const canNear=(m,o,a)=>{if(!far(m,o))return false;const d=dGet(m,o);dSet(m,o,'near');try{return can(m,o,a)}finally{dSet(m,o,d)}};
const cmOK=(m,o,a)=>a.kind==='atk'&&!m.moved&&mvOK(m,o)&&rng(o,a)==='melee'&&canNear(m,o,a);
/* バフのおまかせ（2026-12-09 提案書23のA、作者「バフのお任せかな」）：プレイヤーのバフをCPUと同じ判断（buffVal）で自動で使う。ルールは同じ（MP・判定・持続・1ターン1回）で押す回数だけ減る。
   持続するバフ・守りのバフは手番の始め、そのターン限りの攻撃のバフは攻撃を選んだ後（溜めだけの時は使わない）。戦闘中1回・回数制限・領域・詠唱・本気への移行・攻撃不可・HPを払うバフは自分で選ぶ。設定で「自分で選ぶ」に戻せる */
const abOK=(m,a)=>(a.mp||0)<20&&!/宝具/.test(a.note||'')&&!a.once&&!a.uses&&!DOM(a)&&!chant(m,a)&&!a.fx.form&&!a.fx.noAtk&&!a.fx.hpCost&&!a.fx.selfLost&&!a.fx.loseP;
async function plBuffs(m,o,now){if((m.pbf||OPT.bf)==='self'||G.sim)return;const p=pers(m);
  for(let i=0;i<5&&!G.over;i++){const mv=mpVal(m,o,p),bn=Math.max(0,...atkList(m,o).map(x=>est(m,o,x,shotsOf(m,o,x))));
    const c=m.c.acts.filter(a=>a.kind==='buff'&&can(m,o,a)&&!m.bt[a.name]&&abOK(m,a)&&(now||a.fx.turns||!(a.fx.dmgPlus||a.fx.dieUp||a.fx.hitUp||a.fx.evaUp))).map(a=>[a,buffVal(m,o,a,p,mv,bn)]).filter(x=>x[1]>.8).sort((x,y)=>y[1]-x[1])[0];
    if(!c)break;log(`〔おまかせ〕${esc(c[0].name)}`,'sys2');await buff(m,c[0]);await wait(300)}}
async function playerTurn(m,o){OPT.tab='攻撃';let ab0=0;while(!G.over){o=opp(m);if(!ab0){ab0=1;await plBuffs(m,o,false);if(G.over)return;o=opp(m)}const ops=m.c.acts.filter(a=>a.kind!=='soCounter'&&(a.kind!=='ally'||party())).map(a=>{const np=isNP(a),cm=!can(m,o,a)&&cmOK(m,o,a),dis=!can(m,o,a)&&!cm;
    if(cm)return{id:'__cm:'+a.name,k:a.kind,tab:tabOf(a),b:`［詰めて］${np&&!ready(m,a)?'［溜め］':''}${esc(a.name)}`,s:`詰める${mvRate(m,o)}% → 成功ならそのまま攻撃（失敗なら手番は残る） ・ MP${cost(m,a)}<span class="dsc"> ・ ${esc(desc(m,o,a))}</span>`};
    const fb=famB(o,m,a),s=dis?`<span class="why">${esc(why(m,o,a))}</span>`:`${a.kind==='atk'&&!chant(m,a)?`<span class="ev">期待${Math.round(est(m,o,a,shotsOf(m,o,a)))}</span> ・ `:''}${Math.max(0,a.kind==='atk'?hitR(m,o,a):rate(m,a.rate))}% ・ MP${cost(m,a)}${fb&&OPT.full?` ・ <span class="why">慣れ+${fb}</span>`:''}<span class="dsc"> ・ ${esc(desc(m,o,a))}${fb?`（相手はこの技に慣れて守り+${fb}）`:''}${np&&!ready(m,a)?' ・ このターンは溜めるだけ（次のターンに解放、命中+10）':''}${chant(m,a)?' ・ このターンは詠唱だけ（攻撃の代わり。次のターンに発動）':''}</span>`; /* 技カードは2行（期待・成功率・MP）。説明は「技の説明」で開く（スマホ。提案書3） */
    return{id:a.name,k:a.kind,tab:tabOf(a),dis,b:`${a.kind==='ally'?'［味方へ］':a.kind==='heal'?'［回復］':a.kind==='aim'?'［集中］':np?(ready(m,a)?'［解放］':'［溜め］'):''}${chant(m,a)?'［詠唱］':''}${esc(a.name)}`,s}});
  if(m.c.flurry)ops.push({id:'__fl',k:'atk',tab:'攻撃',dis:!flOK(m,o),b:esc(m.c.flurry.name),s:esc(`領域中のみ・模倣技を${m.c.flurry.f}回、MP0${m.c.flurry.noSo?'・相殺不可':''}で連続発動`)});
  if(!m.moved&&mvOK(m,o))ops.push({id:'__mv',b:far(m,o)?'間合いを詰める':'間合いを離す',s:`${mvRate(m,o)}%<span class="dsc"> ・ 手番は使わない</span>`});
  if(party()&&foes(m).length>1)foes(m).forEach(f=>ops.push({id:'__tg:'+G.f.indexOf(f),row:'tg',on:f===o,b:`<span class="sig">${esc(f.c.cls)}</span><span class="tn">${esc(f.c.name)}</span><span class="th">HP${Math.round(f.hp/f.max*100)}% ${far(m,f)?'遠':'近'}${f.charge?' 溜':''}</span>`})); /* 狙い（2026-12-09 作者「だれに技を打つか選べるように」）：敵が2人以上の時だけ。押すと技の期待・成功率がその相手で出し直される */
  if(msOK(m))ops.push({id:'__ms',k:'atk',tab:'回復・他',b:`マスターの援護（${esc(m.msup.name)}）`,s:`1戦1回・手番は使わない<span class="dsc"> ・ ${esc(MSK[m.msup.k]||'')}。使うと戦いの後、マスターが流れ弾を受けることがある</span>`});
  if(m.cs>0&&m.csT!==G.rd)ops.push({id:'__cs',k:'atk',tab:'回復・他',b:`令呪（残り${m.cs}画）`,s:'1ターン1回・手番は使わない'});
  if(escOK(m))ops.push({id:'__esc',tab:'回復・他',b:'戦場から退く',s:`${escRate(m)}% ・ 手番を使う<span class="dsc">。成功すると戦闘終了（両者生き残る）</span>`});
  ops.push({id:'__end',b:'ターン終了',s:'攻撃せずに終える',sd:1});
  let id=await ask(`あなたのターン<span class="hint dsc">移動・バフは各1回、攻撃か回復で終了</span>`,ops,{who:m,coach:'turn',dsc:1});if(id==='__end')return;if(id==='__mv'){await move(m,o);continue}
  if(id.startsWith('__cm:')){id=id.slice(5);await move(m,o);if(G.over)return;const a=m.c.acts.find(x=>x.name===id);if(!a||!can(m,o,a))continue}
  if(id==='__esc'){await flee(m);return}
  if(id==='__ms'){await mSup(m,o);if(G.over)return;continue}
  if(id.startsWith('__tg:')){const f=G.f[+id.slice(5)];if(f&&f.hp>0&&f.team!==m.team)m.tgt=f;draw();continue}
  if(id==='__cs'){const k=await ask(`令呪（残り${m.cs}画）：何を命じる？`,Object.keys(CS).map(k=>({id:k,b:CS[k].b,s:CS[k].s,dis:!csOK(m,k)})).concat([{id:'x',b:'やめる',esc:1}]),{who:m,coach:'cs'});if(k!=='x'){snd('sp');await useCS(m,o,k)}if(G.over)return;continue}if(id==='__fl'){await flurry(m,o);return}const a=m.c.acts.find(x=>x.name===id);
  if(chant(m,a)){await doAtk(m,o,a);return}
  if(a.kind==='ally'){await useAlly(m,a);continue}
  if(a.kind==='buff')await buff(m,a);else if(a.kind==='heal'||a.kind==='aim'){await buff(m,a);return}else{if(ready(m,a)){await plBuffs(m,o,true);if(G.over)return;if(!can(m,o,a))continue}await doAtk(m,o,a);return}}}

/* ---------- ターン進行 ---------- */
/* 全体攻撃の追撃（伏魔御廚子の自動多重斬撃）：敵全員に。MPは1回。互いの領域が残っている（拮抗）なら全員に0、簡易領域の相手には半分（相手ごと） */
async function autoFx(m,o,au){if(!(au.type==='dmg'&&au.fx&&au.fx.aoe&&party()))return autoFx1(m,o,au);
  const F=foes(m);if(au.state&&m.states[au.state]&&m.states[au.state].dom&&F.some(domOn)){log(`<span class="cmd">【${esc(au.key)}】</span> 領域が拮抗——追撃は打ち消された`,'sys2');return}
  if(au.mp){if(m.mp<au.mp)return;m.mp-=au.mp}const t0=m.tgt,a1={...au,mp:0,k:AOEK()};
  for(const f of F){if(G.over)break;if(f.hp<=0)continue;m.tgt=f;await autoFx1(m,f,a1)}m.tgt=t0&&t0.hp>0?t0:m.tgt}
async function autoFx1(m,o,au){if((au.type==='dmg'||au.type==='drain')&&au.state&&m.states[au.state]&&m.states[au.state].dom&&domOn(o)){log(`<span class="cmd">【${esc(au.key)}】</span> 領域が拮抗——追撃は打ち消された`,'sys2');return} /* 互いの領域が残っている（拮抗）間は、領域の追撃も消える。刀剣乱舞・攻撃MP0などバフの部分は残る（2026-12-09 作者） */
  if(au.mp){if(m.mp<au.mp)return;m.mp-=au.mp}
  if(au.type==='dmg'){const k={fx:au.fx||{}},ar=arm(o,k),r=roll(au.f);let v=Math.max(0,Math.floor(r.t*(au.k||1))-ar);const ds=au.state&&m.states[au.state]&&m.states[au.state].dom&&domSup(m);if(ds){v=Math.floor(v/2);log('必中が打ち消され、半分を防いだ','ok')}const mul=prod(m,'vuln')*prod(o,'cut');if(mul!==1)v=Math.floor(v*mul);
    log(`<span class="cmd">【${esc(au.key)}】</span>${au.fx&&au.fx.aoe&&party()?` → ${esc(o.c.name)}`:''} ${r.s} − 装甲${ar}${mul!==1?` ×${+mul.toFixed(2)}`:''} ＞ <b>${v}</b>`,'dmg');const d=damage(o,v,k);if(d>0&&has(m,'drain'))heal(m,{f:String(Math.floor(d/2)),res:'hp'});return}
  if(au.type==='drain'){const r=roll(au.f),v=Math.min(o.mp,r.t);o.mp-=v;log(`<span class="cmd">【${esc(au.key)}】</span> ${r.s} ＞ ${esc(o.c.name)}のMP −${v}`,'ok');if(v>0)heal(m,{f:String(v),res:m.hp<m.max?'hp':'mp'});return}
  if(au.type==='hp'&&(m.hp>=m.max||m.hb>0)||au.type==='mp'&&m.mp>=m.c.mp)return;
  log(`<span class="cmd">【${esc(au.key)}】</span>`);heal(m,{f:au.f,res:au.type},au.x2&&stateLike(m,au.x2)?2:1)}
/* 山場A（新しい戦闘、docs/battle2.md 2.3）：宝具を溜めた側の次の手番の始めに、両者が伏せて選ぶ（自滅の宝具＝ステラは山場にしない）。
   溜め側 S撃つ／K迎え撃つ／T溜め続ける、相手 B崩す／M守る／R退く。崩すは次の自分の手番の攻撃の代わり（ymSkip）。守る・退くは手番を使わない（2026-12-07 自律作業） */
/* 読み勝ちの報酬（作者「報酬あげ」2026-12-07）：読み勝った側はこの山場（山場Bはそのターン）の攻撃×1.3、読み負けた側に隙15。AI.ymWin で倍率を変えられる */
const YMW=()=>window.AI&&AI.ymWin!=null?AI.ymWin:1.3;
/* 主導権（2026-12-09 作者「Aで」、提案書24の案A）：読み負けた側は次の自分の手番を失う（行動不能1回と同じ扱い。山場で動いた分の手番とは別に数える）。AI.ymInit=false で外せる
   天井（相手の手が分かる時の得）+10.7→+16.9%、癖を完全に読む得 +2.6→+3.7%、勝率の幅は変わらず */
const YMI=()=>!(window.AI&&AI.ymInit===false);
function ymWin(w,l){if(YMI()){l.stun=Math.max(l.stun||0,1);log(`主導権：${esc(w.c.name)}が流れを掴んだ——${esc(l.c.name)}は次の手番を失う`,'sp')}if(YMW()<=1)return;w._ymW=YMW();l.gap=Math.max(l.gap||0,15);log(`読み勝ち：${esc(w.c.name)}の攻撃×${YMW()}、${esc(l.c.name)}に隙（防御−15）`,'sp')}
const YM={S:'撃つ',K:'迎え撃つ',T:'溜め続ける',B:'崩す',M:'守る',R:'退く'};
const YMD={S:'溜めた宝具を解放する（守りを固められると通りにくい）',K:'溜めたまま踏み込みに備える。踏み込まれたらカウンター。そうでなければ次の手番で撃つ',T:'溜めを続け、次の手番で威力+30%の解放。踏み込まれると崩れる',
  B:'踏み込んで攻撃し、溜めを崩しに行く。迎え撃たれると返される',M:'守りを固める（宝具への防御+40。続けて選ぶと+20→0）。溜め続けられると無駄になる',R:'間合いを離す（宝具への防御+15）。溜め続けの上乗せを許さない。大負けはしない'};
const YSW={S:['退く・崩す','守る'],K:['崩す','—（守る・退くなら次の手番で撃つ）'],T:['守る','崩す'],B:['溜め続ける','迎え撃つ'],M:['撃つ','溜め続ける'],R:['—（大負けしない）','撃つ'],
  F:['しのぐ','守る'],P:['捨て身','しのぐ'],W:['捨て身','しのぐ'],X:['—（殴り合い）','見る'],G:['とどめ','見る'],H:['詰める・見る','とどめ']};
const YR={SB:'崩しの一撃を受けても宝具は止まらない',SM:'守りを固めて宝具を受け止める',SR:'退きかけたところへ宝具',KB:'踏み込みを迎え撃つ',KM:'互いに構えたまま',KR:'間合いが開いた',TB:'溜めの最中に踏み込まれた',TM:'守りの間に溜めを深めた',TR:'退かれ、溜めは保つだけ',
  FX:'捨て身と止めの殴り合い',FG:'守りに止めを阻まれる',FH:'しのぐ間もなく止め',PX:'捨て身を落ち着いて受ける',PG:'守りの上から削る',PH:'しのいで持ち直す',WX:'捨て身を見切る',WG:'互いに出方をうかがう',WH:'様子を見る間に持ち直す'};
const YWN={SM:2,KB:1,TB:2,TM:1,FG:2,FH:1,WX:1,WH:2}; // 読み勝ち：1＝溜め側・追う側、2＝相手（どの手にも勝ち負けがある三すくみ）
/* 山場の選択欄の小さな表（2026-12-08 提案書4）：自分の手×相手の手。左＝溜め側・追う側から見た結果（ガイドの表と同じ） */
const YT={SB:'やや得',SM:'負け',SR:'やや得',KB:'勝ち',KM:'−',KR:'−',TB:'負け',TM:'勝ち',TR:'−',FX:'殴り合い',FG:'負け',FH:'勝ち',PX:'やや得',PG:'削る',PH:'回復される',WX:'勝ち',WG:'−',WH:'負け'};
const YTI={'勝ち':'負け','負け':'勝ち','やや得':'やや損','削る':'削られる','回復される':'回復'};
const ymTbl=(rows,cols,isC)=>{const mine=isC?rows:cols,th=isC?cols:rows,cell=(x,y)=>{const t=YT[isC?x+y:y+x]||'−',v=isC?t:(YTI[t]||t);return`<td class="${v==='勝ち'?'w':v==='負け'?'l':''}">${v}</td>`};
  return`<table class="ymt"><thead><tr><th>あなた＼相手</th>${th.map(y=>`<th>${YM[y]}</th>`).join('')}</tr></thead><tbody>${mine.map(x=>`<tr><th>${YM[x]}</th>${th.map(y=>cell(x,y)).join('')}</tr>`).join('')}</tbody></table>`};
const dscB=()=>`<button type="button" class="btn small dscb" aria-pressed="${OPT.dsc?'true':'false'}" aria-label="技・選択肢の説明を${OPT.dsc?'隠す':'表示'}">${OPT.dsc?'説明を隠す':'説明'}</button>`; // スマホで説明（.dsc）を開閉する
const ymS=k=>`<span class="dsc">${YMD[k]}<br></span>強い：${YSW[k][0]}　弱い：${YSW[k][1]}`; // 山場の選択肢の説明（じゃんけんの相性。ガイドの表と同じ）
const ymG=o=>Math.max(0,40-20*(o.ymMc||0)); // 山場Aの「守る」の上乗せ。続けて選ぶと +40→+20→0（2026-12-08 作者「A」。守るの一択を崩す）
const qBest=(x,y)=>atkList(x,y).filter(a=>!isNP(a)).sort((p,q)=>est(x,y,q)-est(x,y,p))[0];
function ymPay(m,o){const a=m.charge.a,N=est(m,o,a)*(m._pw||1),qa=qBest(o,m),A=qa?est(o,m,qa):0,
  Cn=Math.max(0,...m.c.acts.filter(x=>x.kind==='atk'&&cost(m,x)===0&&formula(m,o,x)).map(x=>expDmg(m,o,x)*.6));
  const C=N*.6; // 溜めを残す価値（次の山場で撃てる。崩される危険の分だけ割り引く）
  return{S:{B:N-A,M:N*(1-.65*ymG(o)/40),R:N*.6},K:{B:Cn+A*.5+C,M:C,R:C*.9},T:{B:-A-N*.5-threat(o,m)*.25,M:C*1.3,R:C}}}
function eqMix(P,rows,cols){const rc={},cc={};rows.forEach(x=>rc[x]=0);cols.forEach(y=>cc[y]=0);let r=rows[0],c=cols[0];const I=200;
  for(let i=0;i<I;i++){rc[r]++;cc[c]++;let bv=-1e9,cv=1e9;for(const x of rows){const v=cols.reduce((t,y)=>t+P[x][y]*cc[y],0);if(v>bv){bv=v;r=x}}for(const y of cols){const v=rows.reduce((t,x)=>t+P[x][y]*rc[x],0);if(v<cv){cv=v;c=y}}}
  return[rows.map(x=>rc[x]/I),cols.map(y=>cc[y]/I)]}
/* 山場の癖（心眼が読む）：役割ごとの回数 yhC/yhD と、役割をまたいだ「攻める手（撃つ・崩す・とどめ・捨て身）を選ぶ割合」yhA。減衰0.85 */
const YAGG='SBFX';
function ymMem(x,k,c){const h=x[k]||(x[k]={});for(const z in h)h[z]*=.85;h[c]=(h[c]||0)+1;const a=x.yhA||(x.yhA={a:0,n:0});a.a=a.a*.85+(YAGG.includes(c)?1:0);a.n=a.n*.85+1}
function ymRead(me,isC,P,rows,cols,op,w){const own=isC?rows:cols,oth=isC?cols:rows,h=(isC?op.yhD:op.yhC)||{},A=op.yhA||{a:0,n:0},tot=oth.reduce((t,k)=>t+(h[k]||0),0);
  if(tot+A.n*.5<1)return w;const[pr,pc]=eqMix(P,rows,cols),e=isC?pc:pr,ag=(A.a+.4)/(A.n+1),ia=oth.findIndex(k=>YAGG.includes(k)),re=e.reduce((t,v,i)=>t+(i===ia?0:v),0)||1;
  const q0=oth.map((k,i)=>ia<0?e[i]:i===ia?ag:(1-ag)*e[i]/re),K=2,q=oth.map((k,i)=>((h[k]||0)+K*q0[i])/(tot+K)); // 役割の回数＋役割をまたいだ傾向（事前）
  const ev=own.map(x=>oth.reduce((t,y,j)=>t+q[j]*(isC?P[x][y]:-P[y][x]),0)),bi=ev.indexOf(Math.max(...ev)),tv=q.reduce((t,v,j)=>t+Math.abs(v-e[j]),0)/2,c=Math.min(.85,(tot+A.n*.5)/4)*Math.min(1,tv/(window.AI&&AI.ymTv||.15)); // 均衡からのずれ（tv）が小さければ読まない
  return w.map((v,i)=>v*(1-c)+(i===bi?c*w.reduce((a,b)=>a+b,0):0))}
function ymAI(me,isC,P,rows,cols,op){const own=isC?rows:cols,p=pers(me);if(own.length===1)return own[0];if(me.bias){const b=own.find(k=>me.bias.includes(k));if(b&&rnd()<.7)return b} // 検証用：山場で癖のある相手（tools/b2.js BIAS）
  if(p.noGap&&rnd()<.8)return isC?(own.includes('S')?'S':own[0]):(own.includes('B')?'B':own[0]); // ヘラクレスは撃つ・崩すが8割（2026-12-08 自律作業：毎回同じで読まれていた。残り2割は普通に混ぜる）
  if(lvOf(me)===0)return own[Math.floor(rnd()*own.length)];
  const[pr,pc]=eqMix(P,rows,cols);let w=(isC?pr:pc).slice();const tl=isC?{S:p.agg,K:(p.caution+p.trick)/2,T:(1-p.caution)/2}:{B:p.agg,M:p.caution,R:p.trick*.5+p.caution*.3};
  w=w.map((v,i)=>v*(.6+.8*(tl[own[i]]||0))+.04);if(isC&&slowed(me,p)&&own.includes('T'))w[own.indexOf('T')]+=.6; // 慢心は溜め続けがち（読まれやすい）
  w=ymTend(me,isC,own,op,w); // 山場の癖（状況×性格。AI.ymSit・AI.ymTr）
  if(lvOf(me)>=2)w=ymRead(me,isC,P,rows,cols,op,w); // 心眼：相手の山場の癖を読む
  const t=w.reduce((a,b)=>a+b,0);let r=rnd()*t;for(let i=0;i<own.length;i++){r-=w[i];if(r<=0)return own[i]}return own[own.length-1]}
/* 山場の癖（2026-12-09 作者「状況×キャラの性格で山場の選択を変える。明言しない裏設定」）。データは js/ai.js の AI.ymSit（共通の状況）・AI.ymTr（キャラ固有）
   選択肢の気質 YDIM。前の山場の結果（_ymL）・HP（_ymHp）・蘇生の残り（_ymGl）を覚えておき、状況に使う。表の混ぜ方に最大 AI.ymK まで混ぜる */
const YDIM={S:'攻',B:'攻',F:'攻',X:'攻',M:'守',G:'守',R:'引',H:'引',K:'構',W:'構',T:'欲',P:''};
const YHN={攻:'は前のめりになっている',守:'は身構えている',引:'は退き際を探っている',構:'は何かを待っている',欲:'は余裕を見せている'};
const glN=x=>(x.gl||[]).reduce((t,n)=>t+(n>0?n:0),0);
function ymCtx(me,op,isC,own){const sk=(x,n)=>Object.keys(x.states).some(k=>k.includes(n)&&x.states[k].left>0),nb=x=>Object.keys(x.states).filter(k=>!k.startsWith('P:')&&x.states[k].left>0).length+(x.shield>0?1:0),L=me._ymL,g=glN(me);
  return{hp:me.hp/me.max,ohp:op.hp/op.max,mp:me.c.mp?me.mp/me.c.mp:0,rd:G.rd,near:!far(me,op),st:n=>sk(me,n),ost:n=>sk(op,n),oname:op.c.name,ocls:op.c.cls,
    role:isC?(own.indexOf('S')>=0||own.indexOf('K')>=0||own.indexOf('T')>=0?'C':'F'):(own.indexOf('B')>=0||own.indexOf('M')>=0||own.indexOf('R')>=0?'D':'X'),
    serious:!!me.serious,gl:g,rev:me._ymGl!=null&&g<me._ymGl,lost:!!(L&&L.r<0),won:!!(L&&L.r>0),hit:me._ymHp!=null?Math.max(0,(me._ymHp-me.hp)/me.max):0,
    oNP:!!op.charge||op.c.acts.some(a=>a.kind==='atk'&&isNP(a)&&can(op,me,a)),big:op.max>=me.max*1.3,small:op.max<=me.max*.75,oBuff:nb(op),myBuff:nb(me),gap:(me.gap||0)>0,stk:me.stk||0,charge:!!op.charge}}
function ymTend(me,isC,own,op,w){if(!window.AI||!AI.ymSit||lvOf(me)===0)return w;const p=pers(me),c=ymCtx(me,op,isC,own),S={};let why='';
  const add=d=>{for(const k in d)S[k]=(S[k]||0)+(+d[k]||0)};
  for(const x of AI.ymSit){let v=0;try{v=+x.if(c)}catch(e){v=0}if(v>0){const d=x.d(p);for(const k in d)S[k]=(S[k]||0)+d[k]*v}}
  if(c.lost&&me._ymL.d)S[me._ymL.d]=(S[me._ymL.d]||0)+p.agg*1.0-p.trick*1.0-p.caution*.5; // 読み負けの後：意地で同じ手／姑息・慎重なら逆張り
  if(c.won&&me._ymL.d)S[me._ymL.d]=(S[me._ymL.d]||0)+.6*(1-p.caution); // 読み勝ちの後：調子に乗って同じ手
  for(const x of (AI.ymTr&&AI.ymTr[me.c.name])||[]){let ok=false;try{ok=!!x.if(c)}catch(e){ok=false}if(ok){add(x.d);if(!why)why=x.why||''}}
  me._ymHp=me.hp;me._ymGl=c.gl;
  const sc=own.map(x=>S[YDIM[x]]||0),mx=Math.max(...sc);if(mx<=.2)return w;
  const t=sc.map(v=>Math.max(.05,1+v)),tt=t.reduce((a,b)=>a+b,0),ww=w.reduce((a,b)=>a+b,0)||1,k=Math.min(AI.ymK||.6,.25*mx);
  const r=w.map((v,i)=>(1-k)*v/ww+k*t[i]/tt);
  const bi=sc.indexOf(mx),dm=YDIM[own[bi]];if(!G.sim&&dm&&r[bi]>=.5&&hum(op)&&rnd()<.6)log(`〔気配〕${esc(me.c.name)}${YHN[dm]}`,'sys2'); // 明言しない匂わせ（6割）
  me._ymWhy=why;return r}
function ymLast(x,c,w){x._ymL={d:YDIM[c]||'',r:w===x?1:w?-1:0}}
const ymHint=h=>{if(!h)return'相手の山場の癖はまだ読めない';const k=Object.keys(h).sort((x,y)=>h[y]-h[x])[0];return h[k]>=1.5?`相手は山場で「${YM[k]}」が多い`:'相手の山場の癖はまだ読めない'};
const YM1=()=>!(window.AI&&AI.ym1===false); // 山場Aは溜め1回につき1回（false で以前の「3回目は撃つだけ」）
async function yamaA(m,o){const a=m.charge.a;m.charge.n=(m.charge.n||0)+1;const rows=m.charge.n>=3?['S']:['S','K','T'];
  const cols=['M'];if(qBest(o,m))cols.unshift('B');if(!binds(m,o)&&!far(m,o))cols.push('R');else if(far(m,o))cols.push('R');
  const P=ymPay(m,o);log(`〔山場〕${esc(m.c.name)}が「${esc(a.base||a.name)}」を溜めている——${esc(o.c.name)}はどう動く？`,'sp');pop(m,'山場','sp');if(G.tr)G.tr(m,o,'yama','A');
  const ask1=async(me,isC)=>{const own=isC?rows:cols,op=isC?o:m;if(me.ai&&!me.own)return ymAI(me,isC,P,rows,cols,op);
    return ask(`山場：${isC?`溜めた「${esc(a.base||a.name)}」をどうする？`:`${esc(m.c.name)}の宝具の溜めにどう動く？`}<span class="hint">相手には見えない・${ymHint(isC?op.yhD:op.yhC)}</span>`,own.map(k=>({id:k,k:k==='S'||k==='B'?'atk':'',b:YM[k],s:ymS(k)+(k==='M'&&o.ymMc?`<br>続けて守っているので、今回は防御+${ymG(o)}`:'')})),{who:me,coach:'yama',dsc:1,head:`<div class="dsc">${ymTbl(rows,cols,isC)}</div>`})};
  let cc=await ask1(m,true),dc=await ask1(o,false);const gM=ymG(o);o.ymMc=dc==='M'?(o.ymMc||0)+1:0;if(window.AI&&AI.ymOrc){ /* 検証用：心眼が相手の手を知っていたら（天井） */if(lvOf(m)>=2)cc=rows.reduce((b,x)=>P[x][dc]>P[b][dc]?x:b,rows[0]);else if(lvOf(o)>=2)dc=cols.reduce((b,y)=>P[cc][y]<P[cc][b]?y:b,cols[0])}
  ymMem(m,'yhC',cc);ymMem(o,'yhD',dc);
  const w=cc+dc==='SM'&&!gM?null:YWN[cc+dc]===1?m:YWN[cc+dc]===2?o:null; // 読み勝ちはガイドの表どおり（YWN）。守りが続いて上乗せ0なら読み勝ちなし
  log(`〔山場〕${esc(m.c.name)}：${YM[cc]} ／ ${esc(o.c.name)}：${YM[dc]}${dc==='M'&&gM<40?`（守りの上乗せ+${gM}）`:''}——${cc+dc==='SM'&&!gM?'守りを続けすぎて読まれた':YR[cc+dc]||''}${w?` → ${esc(w.c.name)}の読み勝ち`:''}`,w?'sp':'sys2');
  if(w){const l=w===m?o:m;ymWin(w,l);ST(w).yw++;ST(l).yl++;pop(w,'読み勝ち','sp');say(w,'読み勝ち',{o:l,a});say(l,'読み負け',{o:w,a})}else{ST(m).yd++;ST(o).yd++}
  ymLast(m,cc,w);ymLast(o,dc,w);o.ymSkip=dc==='B'?1:0;const hb=async(x,v,fn)=>{if(!v)return fn();x.tmp.hit=(x.tmp.hit||0)+v;try{await fn()}finally{x.tmp.hit-=v}}; // キャラの例外（ymB：崩すの命中+、ymK：迎え撃つのカウンター命中+）
  const qa=async()=>{const q=qBest(o,m);if(q&&!G.over)await hb(o,pers(o).ymB,()=>attack(o,m,q,false,true))};
  const away=async()=>{if(!far(o,m)&&!binds(m,o)){o.moved=0;await move(o,m)}};
  G.ym=1;try{
    if(cc==='S'){if(dc==='B'){m._nobrk=1;await qa();m._nobrk=0}else if(dc==='M')o._guard=gM;else o._guard=15;
      if(!G.over&&m.hp>0&&m.charge&&can(m,o,a))await doAtk(m,o,a);else if(m.charge){m.charge=null;m._pw=0;log('宝具は届かなかった','ng')}
      o._guard=0;if(dc==='R'&&!G.over&&o.hp>0)await away();return true}
    if(cc==='K'){if(dc==='B'){log(`${esc(m.c.name)}は踏み込みを見切った！`,'ok');pop(m,'見切り','ok');await hb(m,pers(m).ymK,()=>counterAtk(m,o))}else if(dc==='R')await away();
      m.charge.rd=G.rd-1;return true}
    if(dc==='B'){await qa();if(m.charge){m.charge=null;m._pw=0;log(`${esc(m.c.name)}の溜めが崩れた！`,'sp');pop(m,'溜め崩し','sp')}m.gap=25;log(`${esc(m.c.name)}に隙ができた（次の手番まで防御−25）`,'ng');return true}
    if(dc==='R'){log(`${esc(o.c.name)}が退き、${esc(m.c.name)}は溜めを保つだけに留めた`,'sys2');await away()}else{m._pw=Math.min(1.6,(m._pw||1)+.3);log(`${esc(m.c.name)}は溜めを続けた（解放の威力×${m._pw.toFixed(1)}）`,'sp')}m.charge.rd=G.rd-1;return true}
  finally{G.ym=0;o._guard=0;m._ymW=o._ymW=0;draw()}}
/* 山場B（2.3）：相手がHP25%以下になったら、追う側の手番の始めに両者が伏せて選ぶ（同じ相手には3ラウンドに1回）。
   追う側 F とどめ（このターンの攻撃×1.3、外すと隙25）／P 詰める（普段どおり）／W 見る（このターンは攻撃しない）
   追われる側 X 捨て身（先に一撃、ただしこのターンは互いに守れない＝見る・とどめの相手も）／G 守る（防御+30）／H しのぐ（最大HP15%回復。とどめには間に合わない）
   追われる側のこの選択は次の自分の手番の代わり */
Object.assign(YM,{F:'とどめ',P:'詰める',W:'見る',X:'捨て身',G:'守る',H:'しのぐ'});
Object.assign(YMD,{F:'このターンの攻撃が×1.3。守りを固められて外すと隙',P:'普段どおり攻める。捨て身の相手を落ち着いて仕留める',W:'相手の出方を見る。捨て身なら空振りさせて攻める。それ以外ならこのターンは攻めない',
  X:'先に一撃。ただしこのターンは自分も守れない（詰められると返される）',G:'守りを固める（防御+30）。とどめを空振りさせる',H:'HPを最大の15%回復してしのぐ。とどめには間に合わない'});
function ybPay(m,o){const b=x=>atkList(m,o).reduce((t,a)=>Math.max(t,x(a)),0),Dm=b(a=>est(m,o,a)),Dmr=b(a=>Math.max(0,expDmg(m,o,a)-arm(o,a))*Math.min(100,hitR(m,o,a))/100),
  q=atkList(o,m).filter(a=>!isNP(a)||ready(o,a)),Do=q.reduce((t,a)=>Math.max(t,est(o,m,a)),0),Dor=q.reduce((t,a)=>Math.max(t,Math.max(0,expDmg(o,m,a)-arm(m,a))*Math.min(100,hitR(o,m,a))/100),0),
  kill=v=>v+(v>=o.hp?o.hp:0),die=v=>v+(v>=m.hp?m.hp:0),Hh=o.max*.15;
  const L=Do*.6; // 守る・しのぐは次の手番を使う（その分の得）
  return{F:{X:kill(Dmr*1.3)-die(Dor),G:kill(Dm*1.3*.5)-threat(o,m)*.25+L,H:kill(Dm*1.3)+L},P:{X:kill(Dmr)-die(Do),G:kill(Dm*.5)+L,H:kill(Math.max(0,Dm-Hh))+L},W:{X:kill(Dm*1.2),G:L,H:L-Hh}}}
async function yamaB(m,o){o.ybRd=G.rd;const rows=['F','P','W'],cols=['G','H'];if(atkList(o,m).length)cols.unshift('X');
  const P=ybPay(m,o);log(`〔山場〕${esc(o.c.name)}は追い詰められている——${esc(m.c.name)}は仕留めにかかるか？`,'sp');pop(o,'山場','sp');if(G.tr)G.tr(m,o,'yama','B');
  const ask1=async(me,isC)=>{const own=isC?rows:cols,op=isC?o:m;if(me.ai&&!me.own)return ymAI(me,isC,P,rows,cols,op);
    return ask(`山場：${isC?`追い詰めた${esc(o.c.name)}をどうする？`:`追い詰められた。どうする？`}<span class="hint">相手には見えない・${ymHint(isC?op.yhD:op.yhC)}</span>`,own.map(k=>({id:k,k:k==='F'||k==='X'?'atk':'',b:YM[k],s:ymS(k)})),{who:me,coach:'yama',dsc:1,head:`<div class="dsc">${ymTbl(rows,cols,isC)}</div>`})};
  let cc=await ask1(m,true),dc=await ask1(o,false);if(window.AI&&AI.ymOrc){ /* 検証用：心眼が相手の手を知っていたら（天井） */if(lvOf(m)>=2)cc=rows.reduce((b,x)=>P[x][dc]>P[b][dc]?x:b,rows[0]);else if(lvOf(o)>=2)dc=cols.reduce((b,y)=>P[cc][y]<P[cc][b]?y:b,cols[0])}
  ymMem(m,'yhC',cc);ymMem(o,'yhD',dc);
  const w=YWN[cc+dc]===1?m:YWN[cc+dc]===2?o:null; // 読み勝ちはガイドの表どおり（YWN）
  log(`〔山場〕${esc(m.c.name)}：${YM[cc]} ／ ${esc(o.c.name)}：${YM[dc]}——${YR[cc+dc]||''}${w?` → ${esc(w.c.name)}の読み勝ち`:''}`,w?'sp':'sys2');
  if(w){const l=w===m?o:m;ymWin(w,l);ST(w).yw++;ST(l).yl++;pop(w,'読み勝ち','sp');say(w,'読み勝ち',{o:l});say(l,'読み負け',{o:w})}else{ST(m).yd++;ST(o).yd++}
  ymLast(m,cc,w);ymLast(o,dc,w);o.ymSkip=1; // 追われる側の選択は次の手番の代わり
  if(cc==='F')m._pw2=1.3;if(cc==='W'&&dc!=='X')m.noAtkT=1;
  if(dc==='G')o._guard=30;
  else if(dc==='X'&&cc==='W'){log(`${esc(m.c.name)}は捨て身を見切った——${esc(o.c.name)}の一撃は空を切る`,'ok');pop(m,'見切り','ok');o._guard=-20} // 見る×捨て身：空振り、そのあと普段どおり攻める
  else if(dc==='X'){o._guard=-100;const q=atkList(o,m).filter(a=>!isNP(a)||ready(o,a)).sort((x,y)=>est(o,m,y)-est(o,m,x))[0];if(q){const g0=m._guard;if(cc!=='P')m._guard=-100;G.ym=1;try{await attack(o,m,q,false,true)}finally{G.ym=0;m._guard=g0||0}}}
  else if(dc==='H'){if(cc==='F')log(`${esc(o.c.name)}はしのごうとしたが、間に合わない！`,'ng');else{const n=Math.round(o.max*.15),h0=o.hp;o.hp=Math.min(o.max,o.hp+n);log(`${esc(o.c.name)}は踏みとどまり、HPを${o.hp-h0}回復した`,'ok');pop(o,'+'+(o.hp-h0),'ok')}}
  draw()}
async function turn(m,o,res){if(res){G.cur=m;await doAtk(m,o,res);if(G.over)return;if(o.hp<=0)o=opp(m);return endTurn(m,o)}if(!m.ai&&!G.sim&&(G.f.some(x=>x.ai)||G.net&&loc(m)))cutIn('my','<small>YOUR TURN</small>あなたのターン',1000); // res：心眼の試し打ち（手番の途中から、決めた攻撃で再開）
  if(party()){if(m.ai||!(m.tgt&&m.tgt.hp>0))m.tgt=pickTarget(m);o=opp(m)}G.cur=m;m.bt={};m.moved=0;m.gap=0;m._guard=0;m.noAtkT=0;m._pw2=0;if(G.tr)G.tr(m,o,'turn',dGet(m,o));say(m,'ターン');m.half=m.halfNext;m.halfNext=0;draw();log(`${esc(m.c.name)}のターン`,'sys');if(m.half)log('反動：このターンの全行動MP半減');
  for(const au of m.c.autos)if(au.start&&(!au.state||inState(m,au.state)))await autoFx(m,o,au);
  for(const sc of m.c.startChecks){const r=ccb(rate(m,sc.rate),sc.name);if(good(r)){m.states[sc.name]={left:2,fx:sc.fx};log(`${esc(sc.name)}：${esc(Palette.labels(sc.fx).join('・'))}`,'ok')}}
  for(const pd of m.pend){m.states[pd.n]={left:1,fx:pd.fx};log(`${esc(pd.n)}：${esc(Palette.labels(pd.fx).join('・'))}`,'ok')}m.pend=[];m.prevAtk=m.atkThis;m.atkThis=null;
  let skip=false;
  if(m.stun>0){m.stun--;m.stunImm=1;skip=true;log(`${esc(m.c.name)}は行動できない`,'ng')}
  else if(party()?foes(m).some(x=>has(x,'stunEach')):has(o,'stunEach')){skip=true;log(`${esc(m.c.name)}は領域の中で行動できない`,'ng')}
  else m.stunImm=0;
  const bd=skip?null:boundBy(m),bk=bd?Object.keys(bd.states).filter(k=>{const s=bd.states[k];return s.left>0&&s.fx.bind&&!s.hold&&(!s.on||s.on===m)}):[];
  if(bd&&bk.some(k=>bd.states[k].noEsc))log(`${esc(m.c.name)}は鎖から逃れられない`,'ng');
  else if(bd){const b=Math.max(m.c.checks.STR||0,m.c.checks.DEX||0)||50,r=ccb(b,`捕縛からの脱出（${esc(bk.join('・'))}・STR/DEX）`);
    if(good(r)){for(const k of bk)delete bd.states[k];log(`${esc(m.c.name)}は捕縛から脱出した`,'ok')}else log(`${esc(m.c.name)}は${esc(bd.c.name)}に縛られたまま（宝具・離脱ができない）`,'ng')}
  if(!skip&&m.ymSkip){m.ymSkip=0;skip=true;log(`${esc(m.c.name)}は山場で動いた（このターンの行動は済んでいる）`,'sys2')}
  if(!skip&&!G.over&&NB()&&!NBX('yama')&&m.charge&&m.charge.a.kind==='atk'&&isNP(m.charge.a)&&!m.charge.a.fx.selfLost&&m.charge.rd<G.rd&&can(m,o,m.charge.a)&&!(o.stun>0)&&o.hp>0){
    if(YM1()&&m.charge.n>0){log(`${esc(m.c.name)}は溜めた「${esc(m.charge.a.base||m.charge.a.name)}」を解放する`,'sp');await doAtk(m,o,m.charge.a);skip=true} /* 山場は溜め1回につき1回。迎え撃つ・溜め続けるの後は、次の手番で必ず撃つ（2026-12-08 提案書5） */
    else if(await yamaA(m,o))skip=true;if(G.over)return;if(o.hp<=0)o=opp(m)}
  if(!skip&&!G.over&&NB()&&!NBX('yama')&&o.hp>0&&o.hp<=o.max*.25&&G.rd-(o.ybRd||-9)>=3&&!(o.stun>0)&&atkList(m,o).length){await yamaB(m,o);if(G.over)return;if(o.hp<=0)o=opp(m)}
  if(!skip&&m.ai&&m.msup){await aiMS(m,o);if(G.over)return;if(o.hp<=0)o=opp(m)}
  if(!skip&&!G.over){if(m.ai)await aiTurn(m,o);else await playerTurn(m,o)}if(G.over)return;if(o.hp<=0)o=opp(m);
  await endTurn(m,o)}
/* MPの自動回復（新しい戦闘、作者案 2026-12-07）：自分のターンの終わりに最大MPの一定割合（AI.mpRg、初期0.1） */
const MPRG=()=>NBX('mp')?0:window.AI&&AI.mpRg!=null?AI.mpRg:.1;
async function endTurn(m,o){if(NB()){G.f.forEach(x=>x._ymW=0);const g=Math.round(m.c.mp*MPRG());if(g>0&&m.hp>0&&m.mp<m.c.mp)m.mp=Math.min(m.c.mp,m.mp+g)}
  for(const au of m.c.autos)if(!au.start&&(!au.state||inState(m,au.state))){await autoFx(m,o,au);if(G.over)return}
  if(m.burn>0)m.burn--;if(m.hb>0)m.hb--;
  for(const [n,s] of Object.entries(m.states)){s.left--;if(s.left<=0){delete m.states[n];if(m.sum&&m.sum.state===n){log(`${esc(m.sum.name)}が消えた`);m.sum=null}const bo=m.c.burnout;if(bo&&bo.state===n){const r=roll(bo.f);m.burn=r.t;log(`<span class="cmd">【${esc(bo.key)}】</span> ${r.s} ＞ ${r.t}ターンの間、術式${m.c.altEva?'と'+esc(m.c.altEva.name):''}が使えない`,'ng')}}}
  if(m.tmp.eva){m.tmp.eva.left--;if(m.tmp.eva.left<=0)delete m.tmp.eva}m.tmp.dmg=[];m.tmp.die=0;m.tmp.hit=0;m.half=0;draw()}
/* プレイヤーの山場の癖は戦いをまたいで覚える（心眼のCPUが読む。localStorage seihai-yh、持ち越すときに半分に減らす） */
const YHK='seihai-yh';function yhLoad(x){if(G.sim||x.ai||G.net)return;try{const d=JSON.parse(localStorage.getItem(YHK)||'null');if(!d)return;const h=o=>Object.fromEntries(Object.entries(o||{}).map(([k,v])=>[k,v*.5]));
  x.yhC=h(d.C);x.yhD=h(d.D);x.yhA={a:(d.A&&d.A.a||0)*.5,n:(d.A&&d.A.n||0)*.5}}catch(e){}}
function yhSave(){if(G.sim||G.net)return;const x=G.f.find(hum);if(!x||!(x.yhA&&x.yhA.n))return;try{localStorage.setItem(YHK,JSON.stringify({C:x.yhC||{},D:x.yhD||{},A:x.yhA}))}catch(e){}}
async function run(){const g=G;g.dd={};G.f.forEach((x,i)=>{if(x.team==null)x.team=i?1:0;if(NB())yhLoad(x)});const srt=[...G.f].sort((a,b)=>b.c.sp-a.c.sp),order=g.first?[g.first,...srt.filter(x=>x!==g.first)]:srt;log(g.first?`${esc(order[0].c.name)}の奇襲！ 先攻を取った`:`${esc(order[0].c.name)}（SP${order[0].c.sp}）が先攻`,'sys');
  if(!g.sim){g.rd=0;const nmT=t=>G.f.filter(x=>x.team===t).map(x=>`<span class="sig">${esc(x.c.cls)}</span>${esc(x.c.name)}`).join('<br>');cutIn('open',`<b>${nmT(0)}</b><i>VS</i><b>${nmT(1)}</b>`,2400);await wait(1800);for(const m of order){say(m,'開戦');await wait(500)}await wait(400)}
  for(let rd=1;!g.over&&G===g&&rd<=(g.maxRd||60);rd++){g.rd=rd;log(`— ラウンド${rd} —`,'sys');if(!g.sim&&rd>1)cutIn('rd',`<small>ROUND</small>${rd}`,1100);for(const m of order){if(g.over)break;if(m.hp<=0||m.fled)continue;await turn(m,opp(m));await wait(250)}}
  if(G!==g)return;
  const tr=t=>{const L=G.f.filter(x=>x.team===t);return L.reduce((u,x)=>u+Math.max(0,x.hp)/x.max+(x.gl||[]).reduce((v,n,i)=>v+n*x.c.guts[i].hp,0)/x.max,0)/L.length},tn=t=>G.f.filter(x=>x.team===t).map(x=>esc(x.c.name)).join('・');
  let wt=upT().length===1?upT()[0]:null,judge=false;
  if(!g.over&&g.maxRd){wt=null;log(`${g.maxRd}ラウンドの小競り合いを終え、両者退いた`,'sys')}
  else if(!g.over){const ts=teams(),r=ts.map(tr),b=Math.max(...r);if(r.filter(x=>x===b).length===1){wt=ts[r.indexOf(b)];judge=true;log(`60ラウンド経過：残りHPの割合で判定（${ts.map((t,i)=>`${tn(t)} ${Math.round(r[i]*100)}%`).join(' 対 ')}）`,'sys')}}
  if(g.retreat){wt=null;judge=false}
  const draw60=wt==null;if(g.sim){g.done(wt,g.rd);return}if(NB())yhSave();
  G.cur=null;draw();log(draw60?(g.retreat?'撤退により決着つかず':g.maxRd&&!g.over?'小競り合い':g.over?'相打ち':'60ラウンドで決着つかず'):`${tn(wt)}の${judge?'判定':''}勝利`,'sys');
  const pl=G.f.find(loc);cutIn(draw60?'drw':!pl||wt===pl.team?'win':'lose',draw60?'<small>DRAW</small>決着つかず':!pl?`<small>WINNER</small>${tn(wt)}`:wt===pl.team?'<small>VICTORY</small>勝利':'<small>DEFEAT</small>敗北',3200);G.cutT=Date.now()+2700; /* 勝利のセリフは決着のカットインが消えてから（以前はカットインに消されるか、重なっていた） */if(wt!=null)G.f.filter(x=>x.team===wt&&x.hp>0).forEach(x=>say(x,'勝利',{o:G.f.find(y=>y.team!==wt)}));snd(!pl||draw60?'page':wt===pl.team?'win':'lose');if(!g.surv&&pl)recBattle(pl.c.name,draw60?'d':wt===pl.team?'w':'l');
  if(g.surv){await ask(draw60?(g.retreat?'撤退':'決着つかず'):`${tn(wt)}の${judge?'判定':''}勝利`,[{id:'n',b:'夜を続ける',k:'main'}],{head:recap()});g.done(wt,g.rd);return}
  if(g.net){const r=await askUI(draw60?'引き分け':`決着：${tn(wt)}の勝利`,[{id:'again',b:'もう一戦',s:'同じ相手と、キャラを選び直して',k:'main'},{id:'quit',b:'対戦をやめる',esc:1}],{head:recap()});netEnd();if(window.Net)Net.after(r);return}
  const r=await ask(draw60?'引き分け':`決着：${tn(wt)}の勝利`,[{id:'again',b:'同じ設定でもう一戦',k:'main'},{id:'menu',b:'キャラ選択に戻る',esc:1},{id:'title',b:'タイトルへ'}],{head:recap()});r==='again'?start():r==='menu'?menu():title()}
function F(c,ai){c={...c,acts:c.acts.slice()};return{c,ai,own:ai?0:1,sum:null,pend:[],prevAtk:null,atkThis:null,lastAct:null,hp:c.hp*OPT.hpMul,max:c.hp*OPT.hpMul,mp:c.mp,shield:c.shield||0,states:Object.fromEntries((c.passives||[]).map(p=>['P:'+p.name,{left:Infinity,fx:p.fx}])),
  cs:OPT.cs?3:0,tmp:{dmg:[]},used:{},bt:{},half:0,halfNext:0,last:null,fat:0,stun:0,stunImm:0,pen:0,aim:0,burn:0,noDom:0,rr:c.reroll?1:0,gl:(c.guts||[]).map(g=>g.max)}}
const lineup=ai=>{const f=[F(ROSTER[OPT.a],ai||OPT.ctl!=='a'),F(ROSTER[OPT.b],ai||OPT.ctl!=='b')];f[0].team=0;f[1].team=1;
  for(const k of ['a2','b2','a3','b3'])if(ROSTER[OPT[k]]){const x=F(ROSTER[OPT[k]],true);x.team=k[0]==='a'?0:1;f.push(x)}return f}; /* 1陣営は最大3人（2026-12-09 作者「上限3人」） */
/* 合言葉の対戦を始める（js/net.js から）。o：me＝この端末の陣営 0/1・seed・names＝[A,B]の名前・opt＝ホストの設定・pref＝各陣営の防御/バフの設定・send */
const mulb=a=>function(){a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
const netIx=n=>ROSTER.findIndex(r=>r.name===n&&!r.custom);
function netStart(o){const ia=netIx(o.names[0]),ib=netIx(o.names[1]);if(ia<0||ib<0)return false;const k0={hpMul:OPT.hpMul,cs:OPT.cs};OPT.hpMul=o.opt.hpMul;OPT.cs=o.opt.cs;
  const f=[F(ROSTER[ia],false),F(ROSTER[ib],false)];OPT.hpMul=k0.hpMul;OPT.cs=k0.cs;f.forEach((x,i)=>{x.team=i;x.pad=o.pref[i].ad;x.pbf=o.pref[i].bf});
  RNGF=mulb(o.seed);G={f,over:false,cur:null,opt:{...OPT,...o.opt,lv:1},net:{me:o.me,seq:0,q:{},wq:{},send:o.send}};
  const c=$('#ctl');c.onclick=null;c.innerHTML='<p class="lead">戦闘開始</p>';$('#board').innerHTML=boardHTML();draw();run();return true}
function netEnd(){RNGF=null;if(G&&G.net){G.net.send=()=>{};G.over=true}}
function start(){RNGF=null;G={f:lineup(false),over:false,cur:null,opt:{...OPT}};
  const c=$('#ctl');c.onclick=null;c.innerHTML=G.f.some(hum)?'<p class="lead">戦闘開始</p>':'<h3>観戦中</h3><p class="lead">AI同士の戦い。決着まで見守る</p>'; /* 準備画面が残ると「戦闘開始」で二重に始まる */
  $('#board').innerHTML=boardHTML();draw();run()}
async function simulate(){const N=500,w=[0,0];let rds=0,q=0,dr=0;$('#simres').innerHTML='<p class="lead">計算中…</p>';await new Promise(r=>setTimeout(r,30));
  for(let i=0;i<N;i++){await new Promise(res=>{G={f:lineup(true),over:false,cur:null,sim:true,opt:{...OPT},done:(k,rd)=>{if(k===null)dr++;else w[k]++;rds+=rd;if(rd<=2)q++;res()}};run()})}
  G=null;const A=[OPT.a,OPT.a2,OPT.a3].filter(i=>ROSTER[i]).map(i=>ROSTER[i].name).join('・'),B=[OPT.b,OPT.b2,OPT.b3].filter(i=>ROSTER[i]).map(i=>ROSTER[i].name).join('・');
  $('#simres').innerHTML=`<div class="card" style="margin-top:12px"><b>AI同士 ${N}戦（HP×${OPT.hpMul}・回避疲労${OPT.fat?'あり':'なし'}）</b><div class="num" style="margin-top:6px">${esc(A)} 勝率 ${(w[0]/N*100).toFixed(1)}% ・ ${esc(B)} 勝率 ${(w[1]/N*100).toFixed(1)}%${dr?` ・ 引き分け ${dr}`:''}<br>平均 ${(rds/N).toFixed(1)}ラウンドで決着 ・ 2ラウンド以内の決着 ${(q/N*100).toFixed(1)}%</div></div>`}

/* ---------- 設定画面 ---------- */
function recHTML(){const r=loadRec(),L=Object.entries(r.c).sort((a,b)=>(b[1].w+b[1].l)-(a[1].w+a[1].l));
  if(!L.length&&!r.sv.runs)return'<p class="num" style="text-align:center">戦績はまだありません</p>';
  return`<h3>戦績</h3>${r.sv.runs?`<p class="num">サバイバル ${r.sv.runs}回 ・ 優勝 ${r.sv.wins}回${r.sv.best?` ・ 最高 ${r.sv.best}位`:''}</p>`:''}${L.length?`<table><thead><tr><th>サーヴァント</th><th>勝</th><th>敗</th><th>勝率</th></tr></thead><tbody>${L.map(([n,c])=>`<tr><td>${esc(n)}</td><td class="r">${c.w}</td><td class="r">${c.l}</td><td class="r">${Math.round(c.w/Math.max(1,c.w+c.l+c.d)*100)}%</td></tr>`).join('')}</tbody></table>`:''}`}
function title(){netEnd();G=null;setBattle(0);if(document.body)document.body.classList.remove('sv');$('#board').innerHTML='';const c=$('#ctl');
  c.innerHTML=`<div class="title"><div class="crest" aria-hidden="true">杯</div><h1>聖杯戦争</h1><span class="en">HOLY GRAIL WAR</span><p class="sub">バトルエンジン ─ ココフォリアのパレットで戦う非公式ファンゲーム</p></div>
  <div class="btns"><button class="btn main" data-p="vs">対戦</button><button class="btn" data-p="net"><b>合言葉で対戦</b><small>2台の端末で同じ合言葉を入れて、人どうしで戦う</small></button><button class="btn" data-p="surv"><b>聖杯戦争サバイバル</b><small>7騎で最後の1騎を目指す（昼の行動→夜の戦闘）</small></button><button class="btn" data-p="add"><b>パレットからキャラを追加</b><small>ココフォリアのパレットを貼り付ける</small></button><button class="btn" data-guide="1"><b>遊び方</b><small>戦闘のルールを11ページで</small></button><button class="btn" data-patch="1"><b>更新履歴 ${window.Patch?Patch.badge():''}</b><small>これまでの変更点</small></button></div>
  <div class="recs">${recHTML()}</div>`;updHud();
  c.onclick=e=>{const t=e.target.closest('[data-p]');if(!t)return;snd('click');c.onclick=null;const p=t.dataset.p;if(p==='vs')menu();else if(p==='net'&&window.Net)Net.open();else if(p==='surv')window.Survival.setup();else editor('')}}
/* キャラの能力をレーダー図に。火力 = 攻撃のダメージ式の期待値の最大。ボスを除いた最大値を外周にする */
const fire=r=>Math.max(0,...r.acts.filter(a=>a.kind==='atk'&&a.dmg).map(a=>avg(a.dmg)||0));
function radar(ch){const ax=[['HP',r=>r.hp],['MP',r=>r.mp],['装甲',r=>r.armor],['SP',r=>r.sp],['回避',r=>r.eva],['火力',fire]],mx=ax.map(([,f])=>Math.max(1,...ROSTER.filter(r=>!r.boss).map(r=>f(r)||0)));
  const pt=(i,v)=>{const t=-Math.PI/2+i*Math.PI/3,R=48*Math.min(1.15,Math.max(0,v));return[(70+R*Math.cos(t)).toFixed(1),(68+R*Math.sin(t)).toFixed(1)]};
  return`<svg class="radar" viewBox="0 0 140 136" role="img" aria-label="${esc(ch.name)}の能力：${ax.map(([n,f])=>n+(Math.round(f(ch))||0)).join('・')}">${[1/3,2/3,1].map(k=>`<polygon points="${ax.map((_,i)=>pt(i,k).join(',')).join(' ')}" fill="none" stroke="#24393e"/>`).join('')}
  <polygon points="${ax.map(([,f],i)=>pt(i,(f(ch)||0)/mx[i]).join(',')).join(' ')}" fill="#c62f4555" stroke="#e9a0ab" stroke-width="1.5"/>${ax.map(([n],i)=>{const[x,y]=pt(i,1.3);return`<text x="${x}" y="${y}" text-anchor="middle" dominant-baseline="middle">${n}</text>`}).join('')}</svg>`}
function detail(i){const r=ROSTER[i];if(!r)return'';const memo=window.AI&&AI.memo&&AI.memo[r.name];
  return`<div class="detail">${radar(r)}<div><div class="row"><span class="sig">${esc(r.cls)}</span><div><h3>${esc(r.name)}</h3><div class="num">HP${r.hp}（×${OPT.hpMul}） MP${r.mp} 装甲${r.armor} SP${r.sp} 回避${r.eva} ・ 技${r.acts.length}</div></div></div>
  ${memo?`<p class="memo">${esc(memo)}</p>`:''}${r.boss?'<span class="chip r">ボス</span><p class="num" style="margin:6px 0 0">ボスは別格の強さ。通常のキャラは1対1ではまず勝てない（3人がかりでも数%〜25%）</p>':''}${r.custom?'<span class="chip">追加</span>':''}<div style="margin-top:8px"><button class="btn small" data-p="edit:${i}" data-s="edit:${i}">パレットの中身</button></div></div></div>`}
let PICK='a',SHOW=null;
/* キャラ選びのクラス絞り込み（2026-12-09 作者「対戦モードをクラスごとに分けて見れる機能」）。CF＝'all'（クラスごとの見出しつきで全部）・クラスの字・'boss'。localStorage seihai-cf */
const CLO='剣弓槍騎術殺狂裁復盾代';let CF=(function(){try{return localStorage.getItem('seihai-cf')||'all'}catch(e){return'all'}})();
const cfKey=r=>r.boss?'boss':r.cls,cfName=k=>k==='all'?'すべて':k==='boss'?'ボス':k;
function cfList(){const ks=[];ROSTER.forEach(r=>{const k=cfKey(r);if(k!=='boss'&&ks.indexOf(k)<0)ks.push(k)});const o=k=>{const i=CLO.indexOf(k);return i<0?99:i};ks.sort((a,b)=>o(a)-o(b));if(ROSTER.some(r=>r.boss))ks.push('boss');return ks}
function cfBar(){const ks=cfList();if(CF!=='all'&&ks.indexOf(CF)<0)CF='all';const cc=window.THEME&&THEME.CC||{};
  return`<div class="cfbar" role="tablist" aria-label="クラスで絞り込む">${['all'].concat(ks).map(k=>{const n=k==='all'?ROSTER.length:ROSTER.filter(r=>cfKey(r)===k).length,c=k==='boss'?'#ff6b7f':cc[k];return`<button class="cft${CF===k?' on':''}" role="tab" aria-selected="${CF===k}" data-p="cf:${k}"${c?` style="--cc:${c}"`:''}>${cfName(k)}<small>${n}</small></button>`}).join('')}</div>`}
function pkBtn(r,i){return`<button class="pk${i===OPT.a||i===OPT.a2||i===OPT.a3?' a':''}${i===OPT.b||i===OPT.b2||i===OPT.b3?' b':''}" data-p="pick:${i}" aria-pressed="${OPT[PICK]===i}" aria-label="${esc(r.name)}${i===OPT.a?'（A）':i===OPT.b?'（B）':i===OPT.a2||i===OPT.a3?'（Aの味方）':i===OPT.b2||i===OPT.b3?'（Bの味方）':''}"><span class="sig">${esc(r.cls)}</span><span class="kp">${nmW(r.name)}</span>${r.boss?'<small>ボス</small>':r.custom?'<small>追加</small>':''}</button>`}
function pkGrid(){if(CF!=='all')return ROSTER.map((r,i)=>cfKey(r)===CF?pkBtn(r,i):'').join('');
  return cfList().map(k=>{const h=ROSTER.map((r,i)=>cfKey(r)===k?pkBtn(r,i):'').join('');return h?`<div class="pkh">${cfName(k)}</div>${h}`:''}).join('')}
const uiOpen=k=>{try{return !!(JSON.parse(localStorage.getItem('seihai-ui'))||{})[k]}catch(e){return false}};
function menu(){netEnd();G=null;setBattle(0);if(document.body)document.body.classList.remove('sv');$('#board').innerHTML='';const c=$('#ctl');const A=ROSTER[OPT.a],B=ROSTER[OPT.b];['a2','b2','a3','b3'].forEach(k=>{if(OPT[k]==null)OPT[k]=-1});if(SHOW===null||!ROSTER[SHOW])SHOW=OPT[PICK]>=0?OPT[PICK]:OPT.a;
  const who=k=>k.length>1?'味方・AI':OPT.ctl===k?'あなた':'AI',lab=k=>k.length>1?k[0].toUpperCase()+'の味方':k.toUpperCase(),slot=(k,r)=>`<div class="slotb${PICK===k?' on':''}" data-p="slot:${k}" role="button" tabindex="0" aria-pressed="${PICK===k}"><span class="num">${lab(k)} ・ ${who(k)}</span>${r?`<span class="sig">${esc(r.cls)}</span><br><b>${esc(r.name)}</b>`:'<span class="sig" style="opacity:.35">＋</span><br><b class="num">なし</b>'}</div>`;
  c.innerHTML=`<div class="row" style="justify-content:space-between"><h2 style="font-size:22px">対戦の準備</h2><span class="lgb"><button class="btn small" data-guide="1">遊び方</button><button class="btn small" data-p="title" data-esc="1">タイトル</button></span></div>
  <div class="slots" style="margin-top:12px">${slot('a',A)}<span class="vs">VS</span>${slot('b',B)}${slot('a2',ROSTER[OPT.a2])}<span class="num" style="text-align:center">味方</span>${slot('b2',ROSTER[OPT.b2])}${slot('a3',ROSTER[OPT.a3])}<span class="num" style="text-align:center">味方</span>${slot('b3',ROSTER[OPT.b3])}</div>
  <p class="num" style="margin:8px 0 0">${lab(PICK)}の枠を選び中：下の印章をタップ${PICK.length>1?'（味方は任意。1陣営3人まで）':''}</p>
  <div class="pkrow"><div class="pkcol">${cfBar()}<div class="pickgrid">${PICK.length>1?`<button class="pk${OPT[PICK]<0?' a':''}" data-p="pick:-1"><span class="sig" style="opacity:.35">－</span>なし</button>`:''}${pkGrid()}</div></div>
  <div class="card pkd">${detail(SHOW)}</div></div>
  <details class="pnl opts" data-ui="menuopts" ${uiOpen('menuopts')?'open':''}><summary><b>設定</b><span class="num">${OPT.ctl==='ai'?'AI同士で観戦':OPT.ctl.toUpperCase()+'を操作'} ・ HP×${OPT.hpMul} ・ 令呪${OPT.cs?'あり':'なし'} ・ 回避疲労${OPT.fat?'あり':'なし'} ・ CPU ${LVN[OPT.lv]}${OPT.ad==='all'?' ・ 防御は毎回選ぶ':''}${OPT.bf==='self'?' ・ バフは自分で選ぶ':''}${RMO()?' ・ 演出は省略中':''}</span></summary>
  <label>操作</label><div class="btns three"><button class="btn pick${OPT.ctl==='a'?' on':''}" data-p="ctl:a"><b>Aを操作</b></button><button class="btn pick${OPT.ctl==='b'?' on':''}" data-p="ctl:b"><b>Bを操作</b></button><button class="btn pick${OPT.ctl==='ai'?' on':''}" data-p="ctl:ai"><b>AI同士で観戦</b></button></div>
  <label>防御</label><div class="btns">${[['big','痛い時だけ選ぶ（標準）','宝具・必中・大きな一撃（最大HPの25%以上）だけ聞く。それ以外はCPUと同じ判断で守る'],['all','毎回選ぶ','攻撃を受けるたびに回避・相殺などを選ぶ']].map(([k,n,d])=>`<button class="btn pick${OPT.ad===k?' on':''}" data-p="ad:${k}"><b>${n}</b><small>${d}</small></button>`).join('')}</div>
  <label>バフ</label><div class="btns">${[['auto','おまかせ（標準）','持続するバフは手番の始め、そのターン限りのバフは攻撃の前に、CPUと同じ判断で自動で使う。MP20以上・戦闘中1回・領域・本気などの大技は自分で選ぶ'],['self','自分で選ぶ','バフを毎回自分で押して使う']].map(([k,n,d])=>`<button class="btn pick${OPT.bf===k?' on':''}" data-p="bf:${k}"><b>${n}</b><small>${d}</small></button>`).join('')}</div>
  <label>演出</label><div class="btns">${[['auto','端末に合わせる（標準）','端末の「動きを減らす」（Androidの「アニメーションを削除」など）がオンなら戦闘の演出を省く'],['on','常に出す','端末の設定に関わらず戦闘の演出を出す']].map(([k,n,d])=>`<button class="btn pick${OPT.mo===k?' on':''}" data-p="mo:${k}"><b>${n}</b><small>${d}</small></button>`).join('')}</div>${RMQ()?'<p class="num" style="margin:6px 0 0">この端末は「動きを減らす」がオンです</p>':''}
  <label>CPUの強さ</label><div class="btns three">${LVN.map((n,i)=>`<button class="btn pick${OPT.lv===i?' on':''}" data-p="lv:${i}"><b>${n}</b><small>${LVS[i]}</small></button>`).join('')}</div>
  <label>バランス調整</label><div class="btns three"><button class="btn pick${OPT.hpMul===2?' on':''}" data-p="hp:2"><b>HP×2</b><small>標準</small></button><button class="btn pick${OPT.hpMul===1?' on':''}" data-p="hp:1"><b>HP×1</b><small>パレットのまま</small></button><button class="btn pick${OPT.hpMul===3?' on':''}" data-p="hp:3"><b>HP×3</b><small>長期戦</small></button><button class="btn pick${OPT.cs?' on':''}" data-p="cs"><b>令呪 ${OPT.cs?'あり':'なし'}</b><small>3画。サバイバルでは常にあり</small></button><button class="btn pick${OPT.fat?' on':''}" data-p="fat"><b>回避疲労 ${OPT.fat?'あり':'なし'}</b><small>回避成功ごとに次の回避−15%</small></button></div>
  <div class="btns" style="margin-top:14px"><button class="btn" data-p="sim"><b>バランス検証</b><small>AI同士500戦して勝率を出す</small></button><button class="btn" data-p="add"><b>パレットからキャラを追加</b><small>ココフォリアのパレットを貼り付ける</small></button></div></details>
  ${RMO()?'<p class="num" style="margin:10px 0 0">端末の「動きを減らす」がオンなので、戦闘の演出を省いています。<button class="btn" data-p="mo:on" style="display:inline-block;width:auto;padding:4px 10px;margin-left:4px"><b>演出を出す</b></button></p>':''}
  <div id="simres"></div><div class="gobar"><button class="btn main" data-p="go">戦闘開始</button></div>`;updHud();
  c.onclick=e=>{const t=e.target.closest('[data-p]');if(!t)return;snd('click');const[p,v]=t.dataset.p.split(':');
    if(p==='go'){c.onclick=null;start()}else if(p==='title'){c.onclick=null;title()}else if(p==='sim')simulate();else if(p==='add')editor('');else if(p==='edit')editor(ROSTER[+v].src);
    else{if(p==='cf'){CF=v;try{localStorage.setItem('seihai-cf',v)}catch(e){}}if(p==='slot'){PICK=v;SHOW=OPT[v]>=0?OPT[v]:SHOW}if(p==='pick'){OPT[PICK]=+v;if(+v>=0)SHOW=+v;if(PICK==='a')PICK='b'}if(p==='ctl')OPT.ctl=v;if(p==='hp')OPT.hpMul=+v;if(p==='fat')OPT.fat=!OPT.fat;if(p==='cs')OPT.cs=!OPT.cs;if(p==='lv'){OPT.lv=+v;try{localStorage.setItem('seihai-lv',v)}catch(e){}}if(p==='ad'){OPT.ad=v;try{localStorage.setItem('seihai-ad',v)}catch(e){}}if(p==='bf'){OPT.bf=v;try{localStorage.setItem('seihai-bf',v)}catch(e){}}if(p==='mo'){OPT.mo=v;moSet();try{localStorage.setItem('seihai-mo',v)}catch(e){}}menu()}}}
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
  <div class="btns" style="margin-top:10px"><button class="btn main" data-e="parse">読み込む</button><button class="btn" data-e="save" id="sv" disabled><b>保存して登録</b><small>このブラウザに保存</small></button><button class="btn" data-e="back" data-esc="1"><b>戻る</b></button></div><div id="rep"></div>`;
  const doParse=()=>{parsed=Palette.parse($('#pt').value);$('#rep').innerHTML=report(parsed)+(cu[parsed.name]?`<div class="btns" style="margin-top:8px"><button class="btn" data-e="del"><b>追加した「${esc(parsed.name)}」を削除</b></button></div>`:'');$('#sv').disabled=false};
  if(src)doParse();
  c.onclick=e=>{const t=e.target.closest('[data-e]');if(!t||t.disabled)return;const p=t.dataset.e;
    if(p==='parse')doParse();else if(p==='back')menu();
    else if(p==='save'){doParse();cu[parsed.name]=$('#pt').value;saveCustom(cu);boot(1)}
    else if(p==='del'){delete cu[parsed.name];saveCustom(cu);boot(1)}}}
/* 読み込みは1つ失敗しても止めない：各ファイルに時間切れ（8秒・1回だけ再試行）、壊れたパレットは飛ばす、進み具合を表示（2026-12-09 作者「キャラを読み込んでいますで止まってる」） */
/* 起動の読み込み：async/await を使わず Promise の連鎖で書く（古い iPad の Safari で、async 関数の中の矢印関数からこのブロックの変数（$・ROSTER など）が見えず止まった。2026-12-09） */
function ftxt(u,opt,k){k=k||0;const ac=window.AbortController?new AbortController():null,tm=setTimeout(function(){if(ac)ac.abort()},8000),o={cache:'no-cache'};if(ac)o.signal=ac.signal;
  return fetch(u,o).then(function(r){if(r.ok===false){if(opt)return'';throw new Error(u+' '+r.status)}return r.text()}).then(function(t){clearTimeout(tm);return t},function(e){clearTimeout(tm);if(k<1)return ftxt(u,opt,k+1);throw e})}
function boot(toMenu){const st={list0:[],texts:[],bad:[],n:0,all:new Map(),done:0},ctl=function(){return document.querySelector('#ctl')};
  function prog(){const c=ctl();if(c&&!st.done)c.innerHTML='<p class="lead">キャラを読み込み中…（'+st.n+'/'+st.list0.length+'）</p>'}
  function fail(e){const c=ctl();if(c)c.innerHTML='<p class="warn">起動でエラーが出ました：'+esc(String(e&&e.message||e))+'</p><button class="btn main" onclick="location.reload()">再読み込み</button>';console.error(e)}
  return ftxt('chars/index.json').then(function(t){st.list0=JSON.parse(t)},function(){st.bad.push('chars/index.json')})
  .then(function(){prog();return Promise.all(st.list0.map(function(f){return ftxt('chars/'+f).then(null,function(){st.bad.push(f);return''}).then(function(t){st.n++;prog();return t})}))})
  .then(function(T){st.texts=T;return Promise.all(st.list0.map(function(f){return ftxt('lines/'+f,1).then(null,function(){return''})}))})
  .then(function(L){const all=st.all;st.texts.forEach(function(t,i){if(!t)return;try{const c=Palette.parse(t);if(L[i])try{c.lines=parseLines(L[i])}catch(e){}all.set(c.name,c)}catch(e){st.bad.push(st.list0[i])}});
    Object.values(loadCustom()).forEach(function(t){try{const c=Palette.parse(t);c.custom=1;all.set(c.name,c)}catch(e){}});
    return Promise.all(Array.from(all.values()).filter(function(c){return c.formFile}).map(function(c){return ftxt('chars/'+c.formFile).then(function(t){c.formCh=Palette.parse(t);c.formCh.lines=c.lines},function(){})}))})
  .then(function(){if(st.bad.length)console.warn('読み込めなかったファイル',st.bad);st.done=1;
    ROSTER=Array.from(st.all.values());if(!ROSTER.length){ctl().innerHTML='<p class="warn">キャラを読み込めませんでした。通信を確かめて再読み込みしてください。</p><button class="btn main" onclick="location.reload()">再読み込み</button>';return}
    OPT.a=Math.min(OPT.a,ROSTER.length-1);OPT.b=Math.min(OPT.b,ROSTER.length-1);toMenu?menu():title()})
  .catch(fail)}
window.Engine={netStart,netEnd,netGot,netIx,askUI,say,parseLines,ROSTER:()=>ROSTER,OPT,F,run,setG:g=>{G=g},getG:()=>G,clashFx,ask,draw,boardHTML,log,esc,menu,title,setBattle,snd,recSurv,pers,$};
window.__test={title,menu,Palette,ROSTER:()=>ROSTER,OPT,F,run,setG:g=>{G=g},boot};
boot();
})();
