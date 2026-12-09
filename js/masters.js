/* マスター生成：masters/parts.txt の部品（名前・所属・生い立ち・性格・理念・願い・魔術・話し方）を組み合わせて、毎回違うマスターを作る。
   性格と理念から行動の傾向（beh：好戦・狡猾・慎重・残酷・誇り・社交、0〜1）を決め、サバイバルのCPUの動きに使う */
(function(){
let P=null;
const rnd=a=>a[Math.floor(Math.random()*a.length)],shuffle=a=>{for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
const clamp=v=>Math.max(0,Math.min(1,v)),BK={好戦:'agg',狡猾:'trick',慎重:'caution',残酷:'cruel',名誉:'honor',社交:'social'};
function parse(txt){const S={};let cur=null;for(const raw of String(txt).split(/\r?\n/)){const l=raw.trim();if(!l||l.startsWith('//'))continue;
    const h=l.match(/^【(.+)】$/);if(h){cur=h[1];S[cur]=S[cur]||[];continue}if(cur)S[cur].push(l)}
  const words=k=>(S[k]||[]).join(' ').split(/\s+/).filter(Boolean),rows=k=>(S[k]||[]).map(l=>l.split('|').map(x=>x.trim()));
  return{sei:{和:words('姓：和'),洋:words('姓：洋')},mei:{和:{男:words('名：和：男'),女:words('名：和：女')},洋:{男:words('名：洋：男'),女:words('名：洋：女')}},land:words('出身：洋'),
    aff:rows('所属').map(([name,desc,seat,age,ws,mhp,asn,guard,mv,origin,mark])=>{const[a0,a1]=(age||'20-50').split('-').map(Number);return{name,desc,seat,age:[a0,a1||a0],ws:+ws||0,mhp:+mhp||2,asn:+asn||0,guard:+guard||0,mv:+mv||1,origin:origin||'両方',letter:/密書/.test(mark||''),allyB:/同盟/.test(mark||'')?.2:0,sex:(mark||'').split('・').find(x=>x==='男'||x==='女')||null}}),
    bg:rows('生い立ち').map(([t,c])=>({t,c:c||''})),
    trait:rows('性格').map(([name,agg,trick,caution,cruel,honor,social,no])=>({name,d:{agg:+agg||0,trick:+trick||0,caution:+caution||0,cruel:+cruel||0,honor:+honor||0,social:+social||0},no:(no||'').split('・').filter(Boolean)})),
    credo:rows('理念').map(([t,o,a,p])=>({t,ord:+o||0,alt:+a||0,pri:+p||0})),
    wish:rows('願い').map(([t,cat,c])=>({t,cat:cat||'',c:c||''})),
    magic:rows('魔術').map(([name,asn,ws,sc,desc,c,sup])=>({name,asn:+asn||0,ws:+ws||0,sc:+sc||0,desc:desc||'',c:c||'',sup:sup||'励'})),
    canon:rows('原作のマスター').map(([name,sv,aff,label,age,sex,org,traits,credo,wish,cat,magic,speech,fp,bg,intro,bd])=>({name,sv,aff,label,age:+age||20,sex:sex||'男',org:org||'和',traits:(traits||'').split('・').filter(Boolean),credo,wish,cat:cat||'',magic,speech,fp,bg:bg||'',intro:intro||'',bd:+bd||0})),
    ties:rows('原作の因縁').map(([a,b,v])=>({a,b,v:+v||0})),
    lines:rows('台詞').map(([sc,st,t])=>({sc,st,t:t||''})),sv:rows('英霊').map(([name,gi,chu,ki])=>({name,gi:+gi,chu:+chu,ki:ki||'忠実'})),svl:rows('英霊の台詞').map(([sc,st,t])=>({sc,st,t:t||''})),
    speech:rows('話し方').map(([name,fm,ff,intro,c])=>({name,fp:{男:fm,女:ff},intro:intro||'',c:c||''}))}}
async function load(){if(P)return P;try{P=parse(await(await fetch('masters/parts.txt',{cache:'no-cache'})).text())}catch(e){P=parse('')}return P}
/* 条件：枠=a,b 所属=a,b 年齢<n 年齢>n 利他>0 利他<0 悪 善（空白区切り、すべて満たす） */
function ok(c,m){if(!c)return true;return c.split(/\s+/).every(t=>{let x;
  if((x=t.match(/^枠=(.+)$/)))return x[1].split(',').includes(m.aff.seat);
  if((x=t.match(/^所属=(.+)$/)))return x[1].split(',').includes(m.aff.name);
  if((x=t.match(/^年齢([<>])(\d+)$/)))return x[1]==='<'?m.age<+x[2]:m.age>+x[2];
  if((x=t.match(/^(利他|秩序|誇り)([<>])(-?[\d.]+)$/))){if(!m.credo)return true;const v=m.credo[{利他:'alt',秩序:'ord',誇り:'pri'}[x[1]]];return x[2]==='<'?v<+x[3]:v>+x[3]}
  if((x=t.match(/^(好戦|狡猾|慎重|残酷|名誉|社交)([<>])([\d.]+)$/))){if(!m.beh)return true;const v=m.beh[BK[x[1]]];return x[2]==='<'?v<+x[3]:v>+x[3]}
  if((x=t.match(/^性格=(.+)$/)))return!!m.traits&&x[1].split(',').some(n=>m.traits.some(u=>u.name===n));
  if(t==='悪')return m.beh?m.beh.cruel>=.65:false;if(t==='善')return m.beh?m.beh.cruel<=.35&&m.credo.alt>0:false;return true})}
const pickSp=(L,m)=>{const c=L.filter(x=>x.c&&ok(x.c,m));return c.length&&Math.random()<.85?rnd(c):rnd(L.filter(x=>!x.c||ok(x.c,m)))};
const pick=(L,m,used)=>{const c=L.filter(x=>ok(x.c,m)&&!(used&&used.has(x.t||x.name)));return c.length?rnd(c):L.length?rnd(L):null};
/* 1人を作る。seat＝拠点の種類。used＝同じ聖杯戦争で重ならせたくないもの（名前・所属・願いなど） */
function gen(seat,used=new Set()){const p=P||parse('');const affs=p.aff.filter(a=>a.seat===seat);const aff=affs.filter(a=>!used.has(a.name)).length?rnd(affs.filter(a=>!used.has(a.name))):rnd(affs.length?affs:p.aff.length?p.aff:[{name:'魔術師',desc:'',seat,age:[20,50],ws:1,mhp:3,asn:10,guard:0,mv:1,origin:'和',letter:false,allyB:0}]);
  const m={aff,age:aff.age[0]+Math.floor(Math.random()*(aff.age[1]-aff.age[0]+1)),gender:aff.sex||(Math.random()<.5?'男':'女')};
  const org=aff.origin==='両方'?(Math.random()<.5?'和':'洋'):aff.origin;m.origin=org;m.land=org==='和'?'日本':rnd(p.land.length?p.land:['欧州']);
  for(let i=0;i<30;i++){const s=rnd(p.sei[org]||['名無し']),g=rnd((p.mei[org]||{})[m.gender]||['某']);m.name=org==='和'?s+g:`${g}・${s}`;if(!used.has(m.name))break}
  /* 性格2つ（相容れないものは組まない） */const T=shuffle(p.trait.slice());m.traits=[];for(const t of T){if(m.traits.length>=2)break;if(m.traits.some(u=>u.no.includes(t.name)||t.no.includes(u.name)))continue;m.traits.push(t)}
  /* 行動の傾向：0.5に性格を足し、理念で少し寄せる */const b=base(m);
  /* 理念は性格に合うものを選びやすく（残酷なら利他が低い、誇り高ければ誇りが高い、狡猾なら秩序が低い） */
  const cs=c=>c.alt*(.5-b.cruel)*2+c.pri*(b.honor-.5)*2-c.ord*(b.trick-.5)+Math.random()*.7;m.credo=(p.credo.length?p.credo:[{t:'',ord:0,alt:0,pri:0}]).slice().sort((x,y)=>cs(y)-cs(x))[0];
  credoBeh(m,b);
  m.bg=(pick(p.bg,m,used)||{t:''}).t;m.wish=pick(p.wish,m,used)||{t:'聖杯を手にする',cat:''};m.magic=pick(p.magic,m)||{name:'なし',asn:0,ws:0,sc:0,desc:''};
  m.speech=pickSp(p.speech,m)||{name:'丁寧',fp:{男:'私',女:'私'},intro:'「{名}です」'};m.fp=m.speech.fp[m.gender];
  m.intro=m.speech.intro.replace(/\{一人称\}/g,m.fp).replace(/\{名\}/g,m.name).replace(/\{願い\}/g,m.wish.t).replace(/\{理念\}/g,m.credo.t);
  m.evil=b.cruel>=.65;m.ws=Math.min(3,aff.ws+m.magic.ws);m.mhp=aff.mhp;m.asn=aff.asn+m.magic.asn;m.guard=aff.guard;m.mv=aff.mv;m.letter=aff.letter;m.allyB=aff.allyB;m.sc=m.magic.sc;
  m.uid=++UID;[m.name,aff.name,m.wish.t,m.bg].forEach(x=>used.add(x));return m}
function base(m){const b={agg:.5,trick:.5,caution:.5,cruel:.5,honor:.5,social:.5};m.traits.forEach(t=>Object.keys(b).forEach(k=>b[k]+=t.d[k]||0));return b}
function credoBeh(m,b){b.cruel-=m.credo.alt*.25;b.social+=m.credo.alt*.15;b.honor+=m.credo.pri*.3;b.trick-=m.credo.ord*.15+m.credo.pri*.1;Object.keys(b).forEach(k=>b[k]=Math.round(clamp(b[k])*100)/100);m.beh=b}
/* 原作のマスター：英霊の名前で引く。決まった人物として作る（数値の作り方は gen と同じ） */
const canonFor=sv=>(P&&P.canon||[]).filter(c=>c.sv===sv);
function canon(c,used=new Set()){const p=P||parse('');const a0=p.aff.find(a=>a.name===c.aff)||p.aff[0]||{seat:'ippan',ws:0,mhp:2,asn:0,guard:0,mv:1,letter:false,allyB:0,desc:''};
  const aff={...a0,name:c.label||a0.name,desc:a0.desc};const m={aff,age:c.age,gender:c.sex,origin:c.org,land:c.org==='和'?'日本':'欧州',name:c.name,canon:true};
  m.traits=c.traits.map(n=>p.trait.find(t=>t.name===n)).filter(Boolean);const b=base(m);
  m.credo=p.credo.find(x=>x.t===c.credo)||{t:c.credo||'',ord:0,alt:0,pri:0};credoBeh(m,b);
  m.bg=c.bg;m.wish={t:c.wish||'聖杯を手にする',cat:c.cat};
  const mg=(c.magic||'').split(':');m.magic=mg.length>1?{name:mg[0],desc:mg[1]||'',asn:+mg[2]||0,ws:+mg[3]||0,sc:+mg[4]||0,sup:mg[5]||'励'}:(p.magic.find(x=>x.name===c.magic)||{name:c.magic||'なし',asn:0,ws:0,sc:0,desc:'',sup:'励'});
  const sp=p.speech.find(x=>x.name===c.speech)||p.speech[0]||{name:'丁寧',fp:{男:'私',女:'私'},intro:''};m.speech=sp;m.fp=c.fp||sp.fp[m.gender];m.intro=c.intro||m.name;
  m.evil=m.beh.cruel>=.65;m.ws=Math.min(3,aff.ws+m.magic.ws);m.mhp=aff.mhp;m.asn=aff.asn+m.magic.asn;m.guard=aff.guard;m.mv=aff.mv;m.letter=aff.letter;m.allyB=aff.allyB;m.sc=m.magic.sc;m.bd0=c.bd||0;
  m.uid=++UID;[m.name,a0.name,m.wish.t,m.bg].forEach(x=>used.add(x));return m}
const ties=()=>(P&&P.ties)||[];
const traitTxt=m=>m.traits.map(t=>t.name).join('・');
/* 相性（aがbをどう見るか、-1〜1）：理念の近さ＋願いのぶつかり＋善悪＋社交性。-0.5以下は宿敵、0.35以上は共感 */
const GRAIL=new Set(['家','根源','蘇生','救済','私欲','変革','回収','復讐']); // 聖杯そのものを欲しがる願い
function wishClash(a,b){if(a===b)return a==='蘇生'||a==='救済'?.15:a==='根源'||a==='私欲'?-.2:0;
  if(a==='破壊'&&GRAIL.has(b))return-.35;if(b==='破壊'&&GRAIL.has(a))return-.3;
  if(a==='回収'&&/私欲|根源|変革/.test(b))return-.25;if(b==='回収'&&/私欲|根源|変革/.test(a))return-.2;
  if(a==='救済'&&b==='私欲')return-.15;if(a==='生存'&&b==='救済')return.1;return 0}
function affinity(a,b){if(!a||!b)return 0;const c=a.credo,d=b.credo;let v=.45-Math.hypot(c.ord-d.ord,c.alt-d.alt,c.pri-d.pri)/2.4*.9;
  v+=wishClash(a.wish.cat,b.wish.cat);if(b.evil&&a.beh.cruel<.4)v-=.35;if(a.evil&&b.evil)v+=.05;if(a.beh.honor>.75&&b.beh.trick>.7)v-=.15;v+=(a.beh.social-.5)*.2;
  return Math.max(-1,Math.min(1,Math.round(v*100)/100))}
/* 場面の台詞（その人の話し方。無ければ * の行） */
function line(m,sc,vars={}){const L=(P&&P.lines)||[];const c=L.filter(x=>x.sc===sc&&x.st===m.speech.name);const t=(c.length?rnd(c):rnd(L.filter(x=>x.sc===sc&&x.st==='*'))||{t:''}).t;
  return t.replace(/\{一人称\}/g,m.fp).replace(/\{相手\}/g,vars.o||'あの者').replace(/\{願い\}/g,m.wish.t)}
let UID=0;
/* 英霊の気質（義・忠・気質）と英霊の台詞。表に無い英霊は中くらい */
const svOf=name=>(P&&P.sv||[]).find(x=>x.name===name)||{name,gi:.5,chu:.5,ki:'忠実'};
function svLine(name,sc,vars={}){const k=svOf(name).ki,L=(P&&P.svl)||[];const c=L.filter(x=>x.sc===sc&&x.st===k);const r=c.length?rnd(c):rnd(L.filter(x=>x.sc===sc&&x.st==='*'));
  return r?r.t.replace(/\{マスター\}/g,vars.m||'マスター'):''}
window.Masters={load,gen,canon,canonFor,ties,parse,traitTxt,affinity,line,svOf,svLine,P:()=>P};
})();
