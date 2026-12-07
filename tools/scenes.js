// 原作っぽい場面集：AI同士の全組み合わせを戦わせ、〔定石〕が出た前後のログを集めて docs/scenes.md に書く
// 使い方: node tools/scenes.js [1組の試合数=10]
// 場面の良さ（点）：溜めを崩した・盾で受け止めた・行動不能にした・その一手の後に大ダメージ・その試合に勝った、で加点し、
// 「キャラ×定石」ごとに一番点の高い場面を1つ載せる
const fs=require('fs'),path=require('path');const root=path.join(__dirname,'..');
const els={};const mk=()=>({innerHTML:'',value:'',scrollTop:0,scrollHeight:0,appendChild(){},onclick:null});
global.window=global;global.document={querySelector:s=>els[s]||(els[s]=mk()),createElement:()=>({className:'',innerHTML:''})};
global.localStorage={getItem:()=>null,setItem(){}};
global.fetch=async p=>{const f=path.join(root,p);return{json:async()=>JSON.parse(fs.readFileSync(f,'utf8')),text:async()=>fs.readFileSync(f,'utf8')}};
let LOG=[];
for(const f of ['js/palette.js','js/ai.js','js/app.js']){let s=fs.readFileSync(path.join(root,f),'utf8');
  s=s.replace("const log=(h,c='')=>{if(G&&G.sim)return;","const log=(h,c='')=>{if(G&&G.sim){LOG.push(h.replace(/<[^>]+>/g,'').replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'\"').replace(/&#39;/g,\"'\"));return}");
  // 試合中のセリフもログに残す（場面の雰囲気が分かるように）。SAYP の確率はそのまま
  eval(s)}
const N=+process.argv[2]||10;
const turnOf=x=>{const m=x.match(/^(.+)のターン$/);return m&&m[1]};
const keep=x=>!/^【/.test(x)&&!/^CCB<=/.test(x)&&!/^\d*D\d+/.test(x)&&!/^〔(温存|慢心)〕/.test(x)&&!/^— ラウンド/.test(x)&&x.trim();
function score(W,actor,won){let s=0;for(const x of W){const br=x.match(/^(.+)の溜めが崩された/);if(br)s+=br[1]===actor?-4:4;if(/シールドが\d+を受け止めた/.test(x))s+=3;if(/溜めが途切れた/.test(x))s+=3;if(/行動不能/.test(x))s+=2;
  const h=x.match(/^(.+) HP (\d+) → (\d+)$/);if(h&&h[1]!==actor&&h[2]-h[3]>=30)s+=2;if(h&&h[1]===actor&&h[2]-h[3]>=40)s-=1}return s+(won?2:0)}
setTimeout(async()=>{const T=window.__test,R=T.ROSTER();Object.assign(T.OPT,{hpMul:2,fat:false});
  const idx=R.map((r,i)=>i).filter(i=>!R[i].boss),S={};let games=0;
  for(const a of idx)for(const b of idx){if(b<=a)continue;
    for(let k=0;k<N;k++){LOG=[];let win=null,rds=0;await new Promise(res=>{T.setG({f:[T.F(R[a],true),T.F(R[b],true)],over:false,sim:true,opt:{...T.OPT},done:(w,r)=>{win=w;rds=r;res()}});T.run()});games++;
      const L=LOG,seen=new Set();
      L.forEach((x,i)=>{if(!/^〔定石〕/.test(x))return;let j=i,actor=null;while(j>=0&&!(actor=turnOf(L[j])))j--;if(!actor)return;
        const why=x.replace('〔定石〕',''),key=actor+'｜'+why,opp=actor===R[a].name?R[b].name:R[a].name,won=win!=null&&(win===0?R[a].name:R[b].name)===actor;
        let e=i+1,t=0;while(e<L.length&&t<2){if(turnOf(L[e]))t++;if(t<2)e++}const W=L.slice(j,Math.min(e,L.length));
        const rd=(L.slice(0,i).reverse().find(y=>/— ラウンド\d+ —/.test(y))||'').replace(/[^0-9]/g,'');
        const s=S[key]||(S[key]={actor,why,n:0,games:0,wins:0,best:null,opps:{}});s.n++;s.opps[opp]=(s.opps[opp]||0)+1;
        if(!seen.has(key)){seen.add(key);s.games++;if(won)s.wins++}
        const sc=score(W,actor,won);if(!s.best||sc>s.best.sc)s.best={sc,opp,rd,won,lines:W.filter(keep).slice(0,16)}})}}
  const by={};Object.values(S).forEach(s=>(by[s.actor]=by[s.actor]||[]).push(s));
  let md=`# 原作っぽい場面集（定石が出た場面）\n\n\`node tools/scenes.js ${N}\` で自動生成（AI同士・ボス除く・1組${N}戦・計${games}戦・HP×2）。\n`+
    `「出た試合」は${games}戦のうちその定石が1回以上出た試合数、「勝率」はその試合での勝率。例は、溜めを崩した・盾で受けた・行動不能・大ダメージ・勝利で点を付けて一番高い場面。セリフはClaudeの叩き台。\n`;
  for(const [actor,L] of Object.entries(by).sort()){md+=`\n## ${actor}\n`;
    for(const s of L.sort((x,y)=>y.games-x.games)){const top=Object.entries(s.opps).sort((x,y)=>y[1]-x[1]).slice(0,3).map(([o,n])=>`${o}${n}`).join('・');
      md+=`\n### ${s.why}\n\n出た試合 ${s.games}（${s.n}回）・勝率 ${Math.round(s.wins/Math.max(1,s.games)*100)}%・よく出る相手：${top}\n\n例：対${s.best.opp}・ラウンド${s.best.rd}${s.best.won?'（この試合は勝利）':''}\n\n\`\`\`\n${s.best.lines.join('\n')}\n\`\`\`\n`}}
  fs.writeFileSync(path.join(root,'docs/scenes.md'),md);console.log('docs/scenes.md',Object.keys(S).length,'項目',games,'戦')},100);
