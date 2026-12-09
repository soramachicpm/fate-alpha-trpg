// 総当たりをCPUの数だけ並列に回す（25体だと league.js より数倍速い）。先手・後手は1戦ごとに入れ替える。
// 使い方: node tools/pleague.js [1組の試合数=60] [並列数=CPU数]   環境変数 MATCHUP=1 で js/matchup.js も書き出す（tools/matchup.js と同じ形式）
//   出力：総合勝率、85%以上の組、平均30R以上の組。ボスは除く。HP×2・新の戦闘・英霊（LV・NB などの環境変数は league.js と同じく効く）
const fs=require('fs'),path=require('path'),os=require('os'),{fork}=require('child_process');const root=path.join(__dirname,'..');
if(process.argv[2]==='--shard'){
 const els={};const mk=()=>({innerHTML:'',value:'',scrollTop:0,scrollHeight:0,appendChild(){},onclick:null,querySelectorAll:()=>[]});
 global.window=global;global.document={querySelector:s=>els[s]||(els[s]=mk()),createElement:()=>({className:'',innerHTML:''})};
 global.localStorage={getItem:()=>null,setItem(){}};
 global.fetch=async p=>{const f=path.join(root,p);return{json:async()=>JSON.parse(fs.readFileSync(f,'utf8')),text:async()=>fs.readFileSync(f,'utf8')}};
 for(const f of ['js/palette.js','js/ai.js','js/app.js'])eval(fs.readFileSync(path.join(root,f),'utf8'));
 const [S,K,N]=[+process.argv[3],+process.argv[4],+process.argv[5]];
 setTimeout(async()=>{const T=window.__test,R=T.ROSTER();Object.assign(T.OPT,{hpMul:2});if(process.env.CS==="1")T.OPT.cs=true;/* CS=1 で令呪あり（サバイバルに近い） */const ix=R.map((r,i)=>i).filter(i=>!R[i].boss);const out=[];let c=0;
  for(const a of ix)for(const b of ix){if(b<=a)continue;if((c++)%K!==S)continue;const w=[0,0];let rd=0,long=0;
   for(let i=0;i<N;i++)await new Promise(res=>{const s=i%2;const f=[T.F(R[a],true),T.F(R[b],true)];T.setG({f:s?f.slice().reverse():f,over:false,sim:true,opt:{...T.OPT},done:(k,r)=>{rd+=r||0;if(r>=40)long++;if(k!==null)w[s?1-k:k]++;res()}});T.run()});
   out.push({a:R[a].name,b:R[b].name,w0:w[0],w1:w[1],n:N,rd:rd/N,long})}
  process.send(out)},100);
}else{
 const N=+process.argv[2]||60,K=+process.argv[3]||os.cpus().length;let P=[],left=K;const t0=Date.now();
 for(let s=0;s<K;s++){const ch=fork(__filename,['--shard',s,K,N]);ch.on('message',m=>{P=P.concat(m);ch.kill();if(--left===0)done()})}
 function done(){const W={},G={},M={};let rd=0,lg=0,n=0;
  for(const p of P){W[p.a]=(W[p.a]||0)+p.w0;W[p.b]=(W[p.b]||0)+p.w1;G[p.a]=(G[p.a]||0)+p.n;G[p.b]=(G[p.b]||0)+p.n;rd+=p.rd*p.n;lg+=p.long;n+=p.n;
   (M[p.a]=M[p.a]||{})[p.b]=Math.round(p.w0/p.n*100);(M[p.b]=M[p.b]||{})[p.a]=Math.round(p.w1/p.n*100)}
  console.log(`総合勝率（${P.length}組・1組${N}戦・HP×2、${K}並列 ${Math.round((Date.now()-t0)/1000)}秒） 平均${(rd/n).toFixed(1)}R 40R以上${(lg/n*100).toFixed(1)}%`);
  Object.keys(W).sort((x,y)=>W[y]/G[y]-W[x]/G[x]).forEach(k=>console.log(`  ${(W[k]/G[k]*100).toFixed(0).padStart(3)}% ${k}`));
  const ext=P.filter(p=>p.w0/p.n>=.85||p.w1/p.n>=.85).map(p=>`${p.a}${Math.round(p.w0/p.n*100)}-${Math.round(p.w1/p.n*100)}${p.b}`);console.log('85%以上の組',ext.length,ext.join(' '));
  console.log('平均30R以上',P.filter(p=>p.rd>=30).map(p=>`${p.a}×${p.b} ${p.rd.toFixed(0)}R`).join(' / ')||'なし');
  if(process.env.MATCHUP==='1'){fs.writeFileSync(path.join(root,'js/matchup.js'),`// 自動生成（node tools/matchup.js ${N}、${new Date().toISOString().slice(0,10)}）。MATCHUP[自分][相手]＝1対1でHP満タンから戦った時の勝率%（HP×2・英霊）\nwindow.MATCHUP=${JSON.stringify(M)};\n`);console.log('js/matchup.js を書き出した')}}
}
