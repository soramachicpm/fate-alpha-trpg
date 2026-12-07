// 全キャラ総当たりの総合勝率。使い方: node tools/league.js [1組あたりの試合数] [HP倍率] [宝具相殺 full|half|off] [fat=回避疲労あり] 環境変数 PB=0 で定石なし
const fs=require('fs'),path=require('path');const root=path.join(__dirname,'..');
const els={};const mk=()=>({innerHTML:'',value:'',scrollTop:0,scrollHeight:0,appendChild(){},onclick:null});
global.window=global;global.document={querySelector:s=>els[s]||(els[s]=mk()),createElement:()=>({className:'',innerHTML:''})};
global.localStorage={getItem:()=>null,setItem(){}};
global.fetch=async p=>{const f=path.join(root,p);return{json:async()=>JSON.parse(fs.readFileSync(f,'utf8')),text:async()=>fs.readFileSync(f,'utf8')}};
for(const f of ['js/palette.js','js/ai.js','js/app.js'])eval(fs.readFileSync(path.join(root,f),'utf8'));
const N=+process.argv[2]||100,hp=+process.argv[3]||2,np=process.argv[4]||'full',fat=process.argv[5]==='fat';
if(process.env.NBADJ)AI.nbAdj=JSON.parse(process.env.NBADJ); // 新しい戦闘のキャラ補正を試す
if(process.env.NBX)AI.nbX=process.env.NBX.split(','); // 新しい戦闘の部品を外す（検証用）
setTimeout(async()=>{const T=window.__test,R=T.ROSTER();Object.assign(T.OPT,{hpMul:hp,fat,np});if(process.env.PB==='0')T.OPT.pb=false;if(process.env.SGK)AI.sgScale=+process.env.SGK;if(process.env.SGL==='0')AI.sgLook=false;if(process.env.PBK)AI.pbScale=+process.env.PBK;const n=R.length,W=R.map(()=>0),G=R.map(()=>0),BW={},BG={};let rows=[];
 for(let a=0;a<n;a++){let row=[];for(let b=0;b<n;b++){if(a===b){row.push('  - ');continue}if(b<a){row.push(null);continue}let w=[0,0];
   for(let i=0;i<N;i++)await new Promise(res=>{T.setG({f:[T.F(R[a],true),T.F(R[b],true)],over:false,sim:true,opt:{...T.OPT},done:(k)=>{if(k!==null)w[k]++;res()}});T.run()});
   row.push(String(Math.round(w[0]/N*100)).padStart(4));if(!R[a].boss&&!R[b].boss){W[a]+=w[0];W[b]+=w[1];G[a]+=N;G[b]+=N}else{const k=R[a].boss?a:b,wk=R[a].boss?w[0]:w[1];BW[k]=(BW[k]||0)+wk;BG[k]=(BG[k]||0)+N}}rows.push(row)}
 for(let a=0;a<n;a++)for(let b=0;b<a;b++)rows[a][b]='   ?';
 console.log('総合勝率（ボスを除く全員と'+N+'戦ずつ, HP×'+hp+', 宝具相殺'+np+(fat?', 回避疲労':'')+'）');R.map((r,i)=>[r.name,W[i]/G[i]]).filter((x,i)=>!R[i].boss).sort((x,y)=>y[1]-x[1]).forEach(([nm,v])=>console.log(' '+(v*100).toFixed(0).padStart(3)+'% '+nm));
 Object.keys(BW).forEach(k=>console.log(' ボス '+R[k].name+'：通常キャラ相手の勝率 '+(BW[k]/BG[k]*100).toFixed(0)+'%'))},100);
