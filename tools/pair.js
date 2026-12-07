// 2キャラの対戦を、定石の一部を外して比べる（定石の副作用探し）。使い方: node tools/pair.js キャラA キャラB [試合数]
// 外し方：環境変数 DROP='キャラ名:規則の番号,…'（番号は AI.playbooks の並び順、0から）。DROP='アーチャー:*' でそのキャラの定石を全部外す
const fs=require('fs'),path=require('path');const root=path.join(__dirname,'..');
const els={};const mk=()=>({innerHTML:'',value:'',scrollTop:0,scrollHeight:0,appendChild(){},onclick:null});
global.window=global;global.document={querySelector:s=>els[s]||(els[s]=mk()),createElement:()=>({className:'',innerHTML:''})};
global.localStorage={getItem:()=>null,setItem(){}};
global.fetch=async p=>{const f=path.join(root,p);return{json:async()=>JSON.parse(fs.readFileSync(f,'utf8')),text:async()=>fs.readFileSync(f,'utf8')}};
for(const f of ['js/palette.js','js/ai.js','js/app.js'])eval(fs.readFileSync(path.join(root,f),'utf8'));
const [A,B,n]=process.argv.slice(2),N=+n||200;
(process.env.DROP||'').split(',').filter(Boolean).forEach(d=>{const [k,i]=d.split(':');if(!AI.playbooks[k])return;if(i==='*')delete AI.playbooks[k];else AI.playbooks[k]=AI.playbooks[k].filter((_,j)=>j!==+i)});
setTimeout(async()=>{const T=window.__test,R=T.ROSTER();Object.assign(T.OPT,{hpMul:+process.env.HP||2});const a=R.findIndex(r=>r.name===A),b=R.findIndex(r=>r.name===B);
 let w=0,rd=0;for(let i=0;i<N;i++)await new Promise(res=>{T.setG({f:[T.F(R[a],true),T.F(R[b],true)],over:false,sim:true,opt:{...T.OPT},done:(k,r)=>{if(k===0)w++;rd+=r;res()}});T.run()});
 console.log(`${A} ${(w/N*100).toFixed(0)}% 平均${(rd/N).toFixed(1)}R  DROP=${process.env.DROP||'なし'}`)},100);
