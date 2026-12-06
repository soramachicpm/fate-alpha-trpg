// AI同士を大量対戦させて勝率を出す。使い方: node tools/sim.js [キャラA番号] [キャラB番号] [試合数]
const fs=require('fs'),path=require('path');const root=path.join(__dirname,'..');
const els={};const mk=()=>({innerHTML:'',value:'',scrollTop:0,scrollHeight:0,appendChild(){},onclick:null});
global.window=global;global.document={querySelector:s=>els[s]||(els[s]=mk()),createElement:()=>({className:'',innerHTML:''})};
global.localStorage={getItem:()=>null,setItem(){}};
global.fetch=async p=>{const f=path.join(root,p);return{json:async()=>JSON.parse(fs.readFileSync(f,'utf8')),text:async()=>fs.readFileSync(f,'utf8')}};
for(const f of ['js/palette.js','js/ai.js','js/app.js'])eval(fs.readFileSync(path.join(root,f),'utf8'));
const [a=0,b=1,N=1000]=process.argv.slice(2).map(Number);
setTimeout(async()=>{const T=window.__test,R=T.ROSTER();console.log('キャラ:',R.map((r,i)=>`${i}:${r.name}`).join(' '));
  for(const [hp,fat] of [[2,false],[1,false],[3,false],[2,true]]){Object.assign(T.OPT,{hpMul:hp,fat,a,b});const w=[0,0];let rd=0,q=0,dr=0;
    for(let i=0;i<N;i++){await new Promise(res=>{T.setG({f:[T.F(R[a],true),T.F(R[b],true)],over:false,sim:true,opt:{...T.OPT},done:(k,r)=>{if(k===null)dr++;else w[k]++;rd+=r;if(r<=2)q++;res()}});T.run()})}
    console.log(`HP×${hp} 回避疲労${fat?'あり':'なし'}: ${R[a].name} ${(w[0]/N*100).toFixed(1)}% / ${R[b].name} ${(w[1]/N*100).toFixed(1)}% ・ 平均${(rd/N).toFixed(1)}R ・ 2R以内${(q/N*100).toFixed(1)}%${dr?` ・ 引分${dr}`:''}`)}},100);
