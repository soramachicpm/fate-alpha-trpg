// CPUの不自然な動きを探す：全組み合わせで「様子を見た」の割合・長期戦・移動回数を数える。使い方: node tools/scan.js [1組の試合数=20]
// 2対2（ランダムな組）: node tools/scan.js 150 party
const fs=require('fs'),path=require('path');const root=path.join(__dirname,'..');
const els={};const mk=()=>({innerHTML:'',value:'',scrollTop:0,scrollHeight:0,appendChild(){},onclick:null});
global.window=global;global.document={querySelector:s=>els[s]||(els[s]=mk()),createElement:()=>({className:'',innerHTML:''})};
global.localStorage={getItem:()=>null,setItem(){}};
global.fetch=async p=>{const f=path.join(root,p);return{json:async()=>JSON.parse(fs.readFileSync(f,'utf8')),text:async()=>fs.readFileSync(f,'utf8')}};
let LOG=[];
for(const f of ['js/palette.js','js/ai.js','js/app.js']){let s=fs.readFileSync(path.join(root,f),'utf8');s=s.replace("const log=(h,c='')=>{if(G&&G.sim)return;","const log=(h,c='')=>{if(G&&G.sim){LOG.push(h.replace(/<[^>]+>/g,''));return}");eval(s)}
const N=+process.argv[2]||20;
setTimeout(async()=>{const T=window.__test,R=T.ROSTER();Object.assign(T.OPT,{hpMul:2,fat:false});T.OPT.kamae=process.env.KM==='1';
 if(process.argv[3]==='party'){const P=R.filter(r=>!r.boss),pk=()=>P[Math.floor(Math.random()*P.length)];let rds=0,long=0,idle=0,turns=0;const L40=[];
   for(let i=0;i<N;i++){const A=[pk(),pk()],B=[pk(),pk()];LOG=[];let rd=0;const f=[...A.map(r=>Object.assign(T.F(r,true),{team:0})),...B.map(r=>Object.assign(T.F(r,true),{team:1}))];
     await new Promise(res=>{T.setG({f,over:false,sim:true,opt:{...T.OPT},done:(w,r)=>{rd=r;res()}});T.run()});rds+=rd;if(rd>=40){long++;L40.push(rd+'R '+A.map(r=>r.name).join('+')+' vs '+B.map(r=>r.name).join('+'))}
     idle+=LOG.filter(x=>/様子を見た/.test(x)).length;turns+=LOG.filter(x=>/のターン$/.test(x)).length}
   console.log('2対2',N,'試合 平均',(rds/N).toFixed(1)+'R','40R以上',long,'様子見率',(idle/turns*100).toFixed(1)+'%');L40.slice(0,10).forEach(x=>console.log(x));return}
 const idx=R.map((r,i)=>i).filter(i=>!R[i].boss),rows=[];
 for(const a of idx)for(const b of idx){if(b<=a)continue;let idle=0,rds=0,long=0,turns=0,moves=0,fail=0;
   for(let k=0;k<N;k++){LOG=[];await new Promise(res=>{T.setG({f:[T.F(R[a],true),T.F(R[b],true)],over:false,sim:true,opt:{...T.OPT},done:()=>res()});T.run()});
     const L=LOG,rd=L.filter(x=>/— ラウンド\d+ —/.test(x)).length;rds+=rd;if(rd>=40)long++;
     idle+=L.filter(x=>/様子を見た/.test(x)).length;turns+=L.filter(x=>/のターン$/.test(x)).length;moves+=L.filter(x=>/間合いを(詰め|離)/.test(x)).length;fail+=L.filter(x=>/間合いは変わらない/.test(x)).length}
   rows.push({p:R[a].name+'×'+R[b].name,idle:+(idle/turns*100).toFixed(1),rd:+(rds/N).toFixed(1),long,mv:+(moves/N).toFixed(1)})}
 rows.sort((x,y)=>y.idle-x.idle);console.log('様子見率の高い組');rows.slice(0,12).forEach(r=>console.log(JSON.stringify(r)));
 rows.sort((x,y)=>y.rd-x.rd);console.log('長い組');rows.slice(0,8).forEach(r=>console.log(JSON.stringify(r)));
 const t=rows.reduce((s,r)=>s+r.idle,0)/rows.length;console.log('平均様子見率',t.toFixed(1),'%')},100);
