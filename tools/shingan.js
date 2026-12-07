// 心眼の効き目を測る（docs/shingan.md 7章）。使い方: node tools/shingan.js [1組の試合数=20] [キャラ名…]（MODE=対決 で強さだけ、SGK=加点の倍率）
// 英霊（今までのCPU、lv1）同士・心眼（lv2）同士・心眼対英霊で、全キャラ総当たり（ボス除く）を回し、次を出す：
//  ・相手ごとの動きの差：同じキャラが相手ごとに使う技・間合い・作戦の割合がどれだけ違うか（割合の差の平均、0〜1。0＝どの相手にも同じ動き）
//  ・総合勝率・かかった時間、作戦ごとの採用回数と、その作戦で戦い終えた時の勝率
//  ・試し打ち（1戦を仮に回す）の回数と、手を変えた回数（MC=0 で外す）
//  ・心眼対英霊：同じ組み合わせで片方だけ心眼にした時の、心眼側の勝率（強さ）
const fs=require('fs'),path=require('path');const root=path.join(__dirname,'..');
const els={};const mk=()=>({innerHTML:'',value:'',scrollTop:0,scrollHeight:0,appendChild(){},onclick:null});
global.window=global;global.document={querySelector:s=>els[s]||(els[s]=mk()),createElement:()=>({className:'',innerHTML:''})};
global.localStorage={getItem:()=>null,setItem(){}};
global.fetch=async p=>{const f=path.join(root,p);return{json:async()=>JSON.parse(fs.readFileSync(f,'utf8')),text:async()=>fs.readFileSync(f,'utf8')}};
for(const f of ['js/palette.js','js/ai.js','js/app.js'])eval(fs.readFileSync(path.join(root,f),'utf8'));
if(process.env.SGK)AI.sgScale=+process.env.SGK; // 心眼の加点の倍率
if(process.env.SGL==='0')AI.sgLook=false; // 先読みを外す
if(process.env.MC==='0')AI.mc=false; // 試し打ちを外す
if(process.env.MCO)AI.mcOpt=JSON.parse(process.env.MCO); // 例 MCO='{"n":16,"all":1}'
if(process.env.SGX)AI.sgX=process.env.SGX.split(','); // 外す作戦（検証用）
const N=+process.argv[2]||20,only=process.argv.slice(3);
const tv=(a,b)=>{const ks=new Set([...Object.keys(a),...Object.keys(b)]);const sa=Object.values(a).reduce((t,v)=>t+v,0)||1,sb=Object.values(b).reduce((t,v)=>t+v,0)||1;let d=0;for(const k of ks)d+=Math.abs((a[k]||0)/sa-(b[k]||0)/sb);return d/2};
setTimeout(async()=>{const T=window.__test,R=T.ROSTER();Object.assign(T.OPT,{hpMul:2});const idx=R.map((r,i)=>i).filter(i=>!R[i].boss);
 for(const mode of (process.env.MODE?process.env.MODE.split(','):['英霊','心眼','対決'])){const sg=mode!=='英霊';T.OPT.lv=sg?2:1;let hw=0,hn=0;const MCN={};const HW={};const B={},W={},Gm={},PL={},PW={};let rd=0,games=0;const t0=Date.now();
  for(const a of idx)for(const b of idx){if(a>=b)continue;
   for(let i=0;i<N;i++)await new Promise(res=>{const s=i%2,f=[T.F(R[a],true),T.F(R[b],true)];const ff=s?f.slice().reverse():f;if(mode==='対決'){const h=(i>>1)%2;f[0].lv=h?2:1;f[1].lv=h?1:2}
    const tr=(m,o,ev,name)=>{if(ev==='mc'){MCN[name]=(MCN[name]||0)+1;return}const k=m.c.name+'>'+o.c.name,h=B[k]||(B[k]={});const key=ev==='turn'?'@'+name:ev==='plan'?'#'+name:ev+':'+name;h[key]=(h[key]||0)+1;if(ev==='plan'){m._pl=name;(PL[m.c.name]||(PL[m.c.name]={}))[name]=((PL[m.c.name]||{})[name]||0)+1}};
    T.setG({f:ff,over:false,sim:true,opt:{...T.OPT},tr,done:k=>{const G=f;games++;const w=k===null?null:ff[k];
      for(const m of f){if(mode==='対決'&&m.lv===2){hn++;if(w===m)hw++;const q=HW[m.c.name]||(HW[m.c.name]={w:0,n:0});q.n++;if(w===m)q.w++}W[m.c.name]=(W[m.c.name]||0)+(w===m?1:0);Gm[m.c.name]=(Gm[m.c.name]||0)+1;if(m._pl){const q=PW[m._pl]||(PW[m._pl]={w:0,n:0});q.n++;if(w===m)q.w++}}res()}});
    const g0=T.run;g0()})}
  const sec=((Date.now()-t0)/1000).toFixed(0);
  const names=idx.map(i=>R[i].name).filter(n=>!only.length||only.includes(n));const diff={};
  for(const n of names){const os=Object.keys(B).filter(k=>k.startsWith(n+'>'));let t=0,c=0;for(let i=0;i<os.length;i++)for(let j=i+1;j<os.length;j++){t+=tv(B[os[i]],B[os[j]]);c++}diff[n]=c?t/c:0}
  const avgD=Object.values(diff).reduce((t,v)=>t+v,0)/names.length;
  const mcL=`試し打ち：${(MCN.same||0)+(MCN.diff||0)}回（手を変えた${MCN.diff||0}）`;
  if(mode==='対決'){console.log(mcL);console.log(`\n== 心眼対英霊（${games}戦・${sec}秒）：心眼側の勝率 ${(hw/hn*100).toFixed(1)}%`);console.log(Object.entries(HW).map(([k,q])=>k.slice(0,5)+Math.round(q.w/q.n*100)).join(' '));continue}
  console.log(`\n== ${mode}同士（${games}戦・${sec}秒） 相手ごとの動きの差 平均 ${avgD.toFixed(3)}`);
  console.log(names.map(n=>`${n.slice(0,5)} 差${diff[n].toFixed(2)} 勝率${Math.round(W[n]/Gm[n]*100)}`).join(' / '));
  
  if(sg){console.log('作戦（採用回数）：'+names.map(n=>n.slice(0,5)+' '+Object.entries(PL[n]||{}).sort((a,b)=>b[1]-a[1]).map(([k,v])=>k+v).join('・')).join(' / '));
   console.log('戦い終えた時の作戦と勝率：'+Object.entries(PW).map(([k,q])=>`${k} ${q.n}回 ${Math.round(q.w/q.n*100)}%`).join(' / '))}}
},100);
