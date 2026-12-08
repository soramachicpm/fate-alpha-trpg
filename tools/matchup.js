// 相性表（1対1の勝率）を作り、js/matchup.js に書き出す。サバイバルの夜の「勝ち目」が、真名の分かった相手にだけ使う
// 使い方: node tools/matchup.js [1組あたりの試合数=100]  （HP×2・新の戦闘・英霊。ボスは除く。数分かかる）
const fs=require('fs'),path=require('path');const root=path.join(__dirname,'..');
const els={};const mk=()=>({innerHTML:'',value:'',scrollTop:0,scrollHeight:0,appendChild(){},onclick:null});
global.window=global;global.document={querySelector:s=>els[s]||(els[s]=mk()),createElement:()=>({className:'',innerHTML:''})};
global.localStorage={getItem:()=>null,setItem(){}};
global.fetch=async p=>{const f=path.join(root,p);return{json:async()=>JSON.parse(fs.readFileSync(f,'utf8')),text:async()=>fs.readFileSync(f,'utf8')}};
for(const f of ['js/palette.js','js/ai.js','js/app.js'])eval(fs.readFileSync(path.join(root,f),'utf8'));
const N=+process.argv[2]||100;
setTimeout(async()=>{const T=window.__test,R=T.ROSTER();Object.assign(T.OPT,{hpMul:2});const ix=R.map((r,i)=>i).filter(i=>!R[i].boss),M={};
 for(const a of ix)for(const b of ix){if(b<=a)continue;const w=[0,0];
   for(let i=0;i<N;i++)await new Promise(res=>{T.setG({f:[T.F(R[a],true),T.F(R[b],true)],over:false,sim:true,opt:{...T.OPT},done:k=>{if(k!==null)w[k]++;res()}});T.run()});
   const r=Math.round(w[0]/N*100);(M[R[a].name]=M[R[a].name]||{})[R[b].name]=r;(M[R[b].name]=M[R[b].name]||{})[R[a].name]=100-r}
 fs.writeFileSync(path.join(root,'js/matchup.js'),`// 自動生成（node tools/matchup.js ${N}、${new Date().toISOString().slice(0,10)}）。MATCHUP[自分][相手]＝1対1でHP満タンから戦った時の勝率%（HP×2・英霊）\nwindow.MATCHUP=${JSON.stringify(M)};\n`);console.log('ok',Object.keys(M).length)},100);
