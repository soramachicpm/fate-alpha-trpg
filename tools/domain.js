// 領域の押し合い・簡易領域が起きた回数を数える。使い方: node tools/domain.js [1組の試合数=100]
// 同時展開＝領域を張られた瞬間に領域・簡易領域で迎え撃った回数（2026-12-09）
// 領域・固有結界を持つキャラどうし（＋簡易領域を持つキャラ）の組み合わせで戦わせる
const fs=require('fs'),path=require('path');const root=path.join(__dirname,'..');
const els={};const mk=()=>({innerHTML:'',value:'',scrollTop:0,scrollHeight:0,appendChild(){},onclick:null});
global.window=global;global.document={querySelector:s=>els[s]||(els[s]=mk()),createElement:()=>({className:'',innerHTML:''})};
global.localStorage={getItem:()=>null,setItem(){}};
global.fetch=async p=>{const f=path.join(root,p);return{json:async()=>JSON.parse(fs.readFileSync(f,'utf8')),text:async()=>fs.readFileSync(f,'utf8')}};
let LOG=[];
for(const f of ['js/palette.js','js/ai.js','js/app.js']){let s=fs.readFileSync(path.join(root,f),'utf8');s=s.replace("const log=(h,c='')=>{if(G&&G.sim)return;","const log=(h,c='')=>{if(G&&G.sim){LOG.push(h.replace(/<[^>]+>/g,''));return}");eval(s)}
const N=+process.argv[2]||100;
setTimeout(async()=>{const T=window.__test,R=T.ROSTER();Object.assign(T.OPT,{hpMul:2});const ix=n=>R.findIndex(r=>r.name===n);
 const P=[['アーチャー','乙骨憂太'],['アーチャー','両面宿儺'],['アーチャー','五条悟'],['乙骨憂太','両面宿儺'],['乙骨憂太','五条悟'],['両面宿儺','五条悟'],['伏黒恵','五条悟'],['伏黒恵','乙骨憂太'],['イスカンダル','五条悟'],['イスカンダル','乙骨憂太'],['セイバー','五条悟']];
 for(const [A,B] of P){const a=ix(A),b=ix(B);let w=0,rd=0,cl=0,tie=0,win={},sg=0,half=0,rsp=0;
  for(let i=0;i<N;i++){LOG=[];await new Promise(res=>{T.setG({f:[T.F(R[a],true),T.F(R[b],true)],over:false,sim:true,opt:{...T.OPT},done:(k,r)=>{if(k===0)w++;rd+=r;res()}});T.run()});
   for(const x of LOG){if(/^領域の押し合い/.test(x))cl++;if(/^拮抗/.test(x))tie++;const m=x.match(/^(.+)の領域が押し勝った/);if(m)win[m[1]]=(win[m[1]]||0)+1;if(/^簡易領域：/.test(x))sg++;if(/必中が打ち消され/.test(x))half++;if(/は即座に/.test(x))rsp++}}
  console.log(`${A} 対 ${B}：${A}の勝率${Math.round(w/N*100)}% 平均${(rd/N).toFixed(1)}R ／ 押し合い${cl}（拮抗${tie}・押し勝ち ${Object.entries(win).map(([k,v])=>k+v).join(' ')||'なし'}） 簡易領域${sg} 同時展開${rsp} 自動ダメージ半減${half}`)}},100);
