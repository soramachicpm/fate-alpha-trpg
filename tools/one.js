// 1キャラ対全員（ボス除く）の勝率を、定石あり/なしで比べる。使い方: node tools/one.js キャラ名 [1組の試合数]
const fs=require('fs'),path=require('path');const root=path.join(__dirname,'..');
const els={};const mk=()=>({innerHTML:'',value:'',scrollTop:0,scrollHeight:0,appendChild(){},onclick:null});
global.window=global;global.document={querySelector:s=>els[s]||(els[s]=mk()),createElement:()=>({className:'',innerHTML:''})};
global.localStorage={getItem:()=>null,setItem(){}};
global.fetch=async p=>{const f=path.join(root,p);return{json:async()=>JSON.parse(fs.readFileSync(f,'utf8')),text:async()=>fs.readFileSync(f,'utf8')}};
for(const f of ['js/palette.js','js/ai.js','js/app.js'])eval(fs.readFileSync(path.join(root,f),'utf8'));
const name=process.argv[2],N=+process.argv[3]||100;
// 環境変数 SELF=0 でそのキャラの定石だけ外す、OPP=0 で相手の定石だけ外す
if(process.env.PBK)AI.pbScale=+process.env.PBK;if(process.env.SELF==='0')delete AI.playbooks[name];if(process.env.OPP==='0')Object.keys(AI.playbooks).forEach(k=>{if(k!==name)delete AI.playbooks[k]});
setTimeout(async()=>{const T=window.__test,R=T.ROSTER();Object.assign(T.OPT,{hpMul:2});const a=R.findIndex(r=>r.name===name);if(a<0){console.log('キャラが見つからない');return}
 for(const pb of [false,true]){T.OPT.pb=pb;let W=0,G=0;const row=[];
  for(let b=0;b<R.length;b++){if(b===a||R[b].boss)continue;let w=0;
   for(let i=0;i<N;i++)await new Promise(res=>{const s=i%2;const f=[T.F(R[a],true),T.F(R[b],true)];T.setG({f:s?f.reverse():f,over:false,sim:true,opt:{...T.OPT},done:k=>{if(k!==null&&(s?k===1:k===0))w++;res()}});T.run()});
   W+=w;G+=N;row.push(R[b].name.slice(0,4)+Math.round(w/N*100))}
  console.log(`定石${pb?'あり':'なし'} ${name} ${(W/G*100).toFixed(1)}% `+row.join(' '))}},100);
