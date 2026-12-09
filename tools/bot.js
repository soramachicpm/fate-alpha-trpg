// 画面の通しプレイ用ボット（Playwright）。エラー・詰まり・横はみ出しを1行のJSONで出す
// 先にリポジトリの直下で  python3 -m http.server 8765  を起動しておく
// 使い方: node tools/bot.js <scenario> <幅> <高さ> <回数>
// scenario: v1=1対1 / v2=2対2 / v3=3対3 / sf=サバイバル冬木 / sk=サバイバル京都（例: node tools/bot.js sf 390 780 2）
// 環境変数: LS='seihai-lv=0' で設定（localStorage）を入れてから始める。SHOT=1 で画面ごとのスクリーンショット（OUT のフォルダ、既定は一時フォルダ）
//           PRI=正規表現 で、合うボタンを優先して押す（例: PRI='同盟|暗殺|裏切'）
const {chromium}=require('playwright');
const [,,sc='v1',vw='390',vh='780',runs='2']=process.argv;const SMART=!!process.env.SMART;const SEEN=new Set();const HIT={};
const S=(process.env.OUT||require('os').tmpdir())+'/';
const SEL='#ctl button[data-i]:not([disabled]),#ctl button[data-p]:not([disabled]),#ctl button[data-s]:not([disabled])';
(async()=>{const b=await chromium.launch();
for(let run=0;run<+runs;run++){
 const p=await b.newPage({viewport:{width:+vw,height:+vh}});const errs=[];
 await p.addInitScript(()=>{const st=window.setTimeout;window.setTimeout=(f,ms,...a)=>st(f,(ms||0)/6,...a)});
 if(process.env.LS)await p.addInitScript(kv=>{for(const x of kv.split(',')){const [k,v]=x.split('=');localStorage.setItem(k,v)}},process.env.LS); // 例 LS='seihai-lv=0'
 p.on('pageerror',e=>errs.push('PE '+e.message+' '+(e.stack||'').split('\n').slice(1,3).join(' ')));p.on('console',m=>{if(m.type()==='error')errs.push('CE '+m.text())});
 await p.goto('http://localhost:8765/?'+Date.now());await p.waitForFunction(()=>window.Engine&&Engine.ROSTER().length>=14,null,{timeout:20000});await p.waitForTimeout(300);
 const R=await p.evaluate(()=>Engine.ROSTER().map(r=>r.name+(r.boss?'*':'')));
 const pick=()=>{let i;do{i=Math.floor(Math.random()*R.length)}while(R[i].endsWith('*')&&Math.random()<.7);return i};
 let label='';
 if(sc[0]==='v'){await p.click('[data-p="vs"]');await p.waitForTimeout(200);
   const n=sc==='v3'?3:sc==='v2'?2:1,o={a:pick(),b:pick(),a2:n>1?pick():-1,b2:n>1?pick():-1,a3:n>2?pick():-1,b3:n>2?pick():-1};
   await p.evaluate(o=>{Object.assign(Engine.OPT,o);Engine.menu()},o);label=[o.a,o.a2,o.a3,o.b,o.b2,o.b3].filter(x=>x>=0).map(i=>R[i]).join(',');
   await p.click('[data-p="go"]')}
 else{await p.click('[data-p="surv"]');await p.waitForTimeout(400);
   if(sc==='sk')await p.click('[data-map="kyoto.json"]');
   const pos=await p.$$('[data-pos]');if(pos.length)await pos[Math.floor(Math.random()*pos.length)].click(); // 立場の選択は2026-12-07に廃止（マスターは生成）
   await p.selectOption('#svme','-1');await p.click('[data-s="go"]');label=sc}
 let idle=0,steps=0,over=false,stuck=false;const lay=new Set();const t0=Date.now();
 while(Date.now()-t0<300000){await p.waitForTimeout(60);steps++;
   const st=await p.evaluate(SEL=>{const bs=[...document.querySelectorAll(SEL)];
     const h=(document.querySelector('#ctl h3')||{}).innerText||'';const tg=document.querySelectorAll('#board .tg').length;
     const ov=document.documentElement.scrollWidth>innerWidth+2;const bat=document.body.classList.contains('battle');
     const ctl=document.querySelector('#ctl').getBoundingClientRect();const off=bat&&(ctl.bottom>innerHeight+2||document.documentElement.scrollHeight>innerHeight+2);
     return{n:bs.length,txt:bs.map(b=>b.innerText.split('\n')[0]).slice(0,40),h,tg,ov,off}},SEL);
   if(st.ov)lay.add('横はみ出し:'+st.h.slice(0,20));if(st.off)lay.add('戦闘でページがはみ出す:'+st.h.slice(0,20));
   if(process.env.SHOT&&st.n){const key=st.h.replace(/[0-9０-９]+/g,'').replace(/[（(].*$/,'').slice(0,10);if(!SEEN.has(key)&&SEEN.size<30){SEEN.add(key);await p.screenshot({path:S+`shot_${sc}_${vw}_${SEEN.size}.png`});console.log('SHOT',SEEN.size,key)}}
   if(!st.n){idle++;if(idle*60>45000){stuck=true;break}continue}idle=0;
   if(st.txt.some(t=>/もう一戦/.test(t))){over=true;break}
   if(sc[0]==='s'&&st.txt.some(t=>/タイトルへ/.test(t))&&!st.txt.some(t=>/次の日|夜を続ける|見届ける/.test(t))){over=true;await p.screenshot({path:S+`end_${sc}_${vw}_${run}.png`});break}
   if(sc[0]==='s'&&st.txt.some(t=>/決着まで飛ばす/.test(t))){await p.evaluate(()=>{const b=[...document.querySelectorAll('#ctl button')].find(b=>/決着まで飛ばす/.test(b.innerText));b.click()});continue}
   if(st.tg&&Math.random()<.6){const g=await p.$$('#board .tg');await g[Math.floor(Math.random()*g.length)].click({timeout:2000}).catch(async e=>{const still=await p.evaluate(()=>document.querySelectorAll('#board .tg').length>0&&/地図の光る地点/.test((document.querySelector('#ctl')||{}).innerText||'')).catch(()=>false);if(still)lay.add('地図タップ失敗:'+e.message.slice(0,60))});continue} // 押す前に画面が切り替わった時は数えない
   if(process.env.PRI){const re=new RegExp(process.env.PRI);const full=await p.evaluate(SEL=>[...document.querySelectorAll(SEL)].map(b=>b.innerText.replace(/\n/g," ")),SEL);const mi=full.map((t,i)=>re.test(t)?i:-1).filter(i=>i>=0);const k=mi.length?mi[Math.floor(Math.random()*mi.length)]:-1;if(k>=0&&Math.random()<.7){const lb=(full[k].match(re)||[""])[0];HIT[lb]=(HIT[lb]||0)+1;await p.evaluate(([k,SEL])=>{const bs=[...document.querySelectorAll(SEL)];bs[k]&&bs[k].click()},[k,SEL]);continue}}
   if(SMART){const full=await p.evaluate(SEL=>[...document.querySelectorAll(SEL)].map(b=>b.innerText),SEL);
     const ev=full.map((t,i)=>{const m=t.match(/期待(\d+)/);return[m?+m[1]:-1,i]}).sort((x,y)=>y[0]-x[0]);
     let k=-1;if(ev[0][0]>0&&Math.random()<.8)k=ev[0][1];
     else if(/防御|が来る/.test(st.h))k=0;
     else if(/昼：マスター/.test(st.h)){const pr=['休息','偵察','工房','同盟','暗殺','魂食い','拠点を移す'];const c=pr[Math.floor(Math.random()*pr.length)];k=full.findIndex(t=>t.includes(c))}
     if(k>=0){await p.evaluate(([k,SEL])=>{const bs=[...document.querySelectorAll(SEL)];bs[k]&&bs[k].click()},[k,SEL]);continue}}
   let idx=st.txt.map((t,i)=>[t,i]).filter(([t])=>!/タイトル|キャラ選択|戻る|パレット|中身/.test(t)).map(x=>x[1]);if(!idx.length)idx=[0];
   const k=idx[Math.floor(Math.random()*idx.length)];
   await p.evaluate(([k,SEL])=>{const bs=[...document.querySelectorAll(SEL)];bs[k]&&bs[k].click()},[k,SEL])}
 if(stuck||!over)await p.screenshot({path:S+`stuck_${sc}_${vw}_${run}.png`});
 console.log(JSON.stringify({sc,vw,run,label,over,stuck,steps,sec:Math.round((Date.now()-t0)/1000),errs:[...new Set(errs)].slice(0,5),lay:[...lay].slice(0,6),hit:HIT}));await p.close()}
await b.close()})();
