// 新しい戦闘（試作、docs/battle2.md）の効き目を測る。使い方: NB=1 node tools/b2.js [1組の試合数=10] （NB=0 で従来の戦闘と比べる）
// 全キャラ総当たり（ボス除く）で、片方だけ「連打CPU」（見切られを気にせず一番強い技を選ぶ m.spam）にして、次を出す：
//  ・連打側の勝率（目標：45%以下＝連打では勝てない）
//  ・技の偏り：1戦で一番多く使った技の割合の平均（低いほど技を散らしている）。通常CPU／連打CPU
//  ・平均ラウンド
const fs=require('fs'),path=require('path');const root=path.join(__dirname,'..');
const els={};const mk=()=>({innerHTML:'',value:'',scrollTop:0,scrollHeight:0,appendChild(){},onclick:null});
global.window=global;global.document={querySelector:s=>els[s]||(els[s]=mk()),createElement:()=>({className:'',innerHTML:''})};
global.localStorage={getItem:()=>null,setItem(){}};
global.fetch=async p=>{const f=path.join(root,p);return{json:async()=>JSON.parse(fs.readFileSync(f,'utf8')),text:async()=>fs.readFileSync(f,'utf8')}};
for(const f of ['js/palette.js','js/ai.js','js/app.js'])eval(fs.readFileSync(path.join(root,f),'utf8'));if(process.env.MC==='0')AI.mc=false;if(process.env.MPRG)AI.mpRg=+process.env.MPRG;if(process.env.YMW)AI.ymWin=+process.env.YMW;if(process.env.ORC)AI.ymOrc=1;if(process.env.YTV)AI.ymTv=+process.env.YTV; // MPRG=MP自動回復の割合、YMW=読み勝ちの倍率
const N=+process.argv[2]||10,BIAS=process.env.BIAS; // BIAS='SBFX' など：片方を山場で癖のある英霊にし、もう片方の英霊／心眼の勝率を比べるif(process.env.FAM)AI.fam=JSON.parse(process.env.FAM); // 例 FAM='{"p":4,"max":12}'
setTimeout(async()=>{const T=window.__test,R=T.ROSTER();Object.assign(T.OPT,{hpMul:2});const idx=R.map((r,i)=>i).filter(i=>!R[i].boss);
 let sw=0,sn=0,rd=0,g=0,YA=0;const BW={},PS={},PERSIST=+process.env.PERSIST||0; // PERSIST=1：癖のある側の山場の癖を同じ組の次の戦いに持ち越す（画面のプレイヤーと同じ。半分に減らす）
const BI={n:[],s:[]},CW={};const t0=Date.now();
 for(const a of idx)for(const b of idx){if(a>=b)continue;
  for(let i=0;i<N;i++)await new Promise(res=>{const f=[T.F(R[a],true),T.F(R[b],true)],sp=f[i%2];if(BIAS){sp.bias=BIAS;sp.lv=1;f[1-i%2].lv=Math.floor(i/2)%2?2:1;const P0=PS[a+':'+b+':'+i%2];if(PERSIST&&P0){const h=o=>Object.fromEntries(Object.entries(o||{}).map(([k,v])=>[k,v*.5]));sp.yhC=h(P0.C);sp.yhD=h(P0.D);sp.yhA={a:P0.A.a*.5,n:P0.A.n*.5}}}else sp.spam=1;const ff=(i>>1)%2?f.slice().reverse():f;const U=new Map(f.map(x=>[x,{}]));
   const tr=(m,o,ev,name)=>{if(ev==='yama')YA++;if(ev==='atk'){const u=U.get(m);if(u)u[name]=(u[name]||0)+1}};
   T.setG({f:ff,over:false,sim:true,opt:{...T.OPT},tr,done:(k,r)=>{g++;rd+=r||0;const w=k===null?null:ff[k];sn++;if(w===sp)sw++;
     for(const m of f){const u=Object.values(U.get(m)),t=u.reduce((x,y)=>x+y,0);if(t>=3)(m.spam?BI.s:BI.n).push(Math.max(...u)/t)}
     const q=CW[sp.c.name]||(CW[sp.c.name]={w:0,n:0});q.n++;if(w===sp)q.w++;if(BIAS&&sp.yhA)PS[a+':'+b+':'+i%2]={C:sp.yhC||{},D:sp.yhD||{},A:sp.yhA};if(BIAS){const me=f[1-i%2],z=BW[me.lv]||(BW[me.lv]={w:0,n:0});z.n++;if(w===me)z.w++}res()}});T.run()})}
 if(BIAS){console.log(`癖のある相手（山場で${BIAS}の手を7割）に：英霊 ${(BW[1].w/BW[1].n*100).toFixed(1)}%（${BW[1].n}戦） ／ 心眼 ${(BW[2].w/BW[2].n*100).toFixed(1)}%（${BW[2].n}戦）`);return}
 const av=x=>x.length?(x.reduce((t,v)=>t+v,0)/x.length*100).toFixed(0)+'%':'-';
 console.log(`== ${T.OPT.nb?'新（試作）':'従来'}の戦闘（${g}戦・${((Date.now()-t0)/1000).toFixed(0)}秒・平均${(rd/g).toFixed(1)}R）`);
 console.log(`山場：1戦あたり ${(YA/g).toFixed(2)}回`);console.log(`連打CPUの勝率 ${(sw/sn*100).toFixed(1)}%（目標45%以下）`);
 console.log(`技の偏り（一番多い技の割合）：通常CPU ${av(BI.n)} ／ 連打CPU ${av(BI.s)}`);
 console.log('連打側の勝率（キャラ別）：'+Object.entries(CW).map(([k,q])=>k.slice(0,5)+Math.round(q.w/q.n*100)).join(' '))},100);
