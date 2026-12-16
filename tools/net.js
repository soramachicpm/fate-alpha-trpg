/* 合言葉の対戦の通し確認（2026-12-16）：2つのブラウザで同じ合言葉を入れ、両方がでたらめにボタンを押して1戦し、両方の戦闘ログが同じか比べる（セリフの行は除く）。
   先に  python3 -m http.server 8765  と、PeerJSのサーバー  npx peer --port 9000 --host 127.0.0.1  を立てる。
   node tools/net.js [合言葉] [Aのキャラ番号] [Bのキャラ番号]。PREF=1 でBの防御/バフを「毎回/自分で」、CS=1 で令呪あり・HP×1、AGAIN=1 で再戦と退出も見る */
const URL='http://127.0.0.1:8765/?peer=127.0.0.1:9000';
const PW=process.argv[2]||'てすと'+Date.now(),CH=[+process.argv[3]||0,+process.argv[4]||1];
(async()=>{const b=await chromium.launch();const errs=[];
 const mk=async(n)=>{const c=await b.newContext({viewport:{width:390,height:800}});if(n==='B'&&process.env.PREF)await c.addInitScript(()=>{localStorage.setItem('seihai-ad','all');localStorage.setItem('seihai-bf','self')});const p=await c.newPage();p.on('pageerror',e=>errs.push(n+':'+e.message));p.on('console',m=>{if(m.type()==='error')errs.push(n+' console:'+m.text())});await p.goto(URL);await p.waitForSelector('[data-p="net"]');return p};
 const A=await mk('A'),B=await mk('B');
 for(const p of [A,B]){await p.click('[data-p="net"]');await p.fill('#netpw',PW);await p.click('[data-n="go"]');await p.waitForTimeout(1500)}
 await A.waitForSelector('[data-n^="pk:"]',{timeout:20000});await B.waitForSelector('[data-n^="pk:"]',{timeout:20000});
 console.log('A:',(await A.textContent('#ctl')).slice(0,80));
 await A.click(`[data-n="pk:${CH[0]}"]`);await B.click(`[data-n="pk:${CH[1]}"]`);await A.waitForTimeout(300);
 if(process.env.CS){await A.click('[data-n="cs"]');await A.click('[data-n="hp:1"]');await A.waitForTimeout(300);console.log('B sees:',(await B.textContent('#ctl')).match(/設定[^H]*HP×\d[^回]*/)[0])}await A.click('[data-n="rd"]');await B.click('[data-n="rd"]');
 await A.waitForSelector('#arena',{timeout:10000});await B.waitForSelector('#arena',{timeout:10000});console.log('battle started');
 // 両方で、出てきたボタンをランダムに押す
 const t0=Date.now();let clicks=[0,0];
 while(Date.now()-t0<600000){let done=0;
  for(const [i,p] of [[0,A],[1,B]]){
   const h=await p.textContent('#ctl');if(/決着|引き分け/.test(h)&&await p.$('#ctl [data-i]')&&/もう一戦/.test(h)){done++;continue}
   const bs=await p.$$('#ctl .btns [data-i]:not([disabled])');if(bs.length){const k=Math.floor(Math.random()*bs.length);try{await bs[k].click({timeout:1000});clicks[i]++}catch(e){}}}
  if(done===2)break;await A.waitForTimeout(150)}
 const lg=async p=>(await p.$$eval('#log p',L=>L.map(x=>x.textContent))).filter(t=>!/「.*」$/.test(t)&&!/〔気配〕/.test(t));
 const la=await lg(A),lb=await lg(B);let diff=-1;for(let i=0;i<Math.max(la.length,lb.length);i++)if(la[i]!==lb[i]){diff=i;break}
 console.log('clicks',clicks,'log lines',la.length,lb.length,'first diff',diff);if(diff>=0)console.log('A:',la.slice(diff-2,diff+3),'\nB:',lb.slice(diff-2,diff+3));
 console.log('A end:',(await A.textContent('#ctl')).slice(0,60));console.log('B end:',(await B.textContent('#ctl')).slice(0,60));
 await A.screenshot({path:'/tmp/nt/A.png'});await B.screenshot({path:'/tmp/nt/B.png'});
 if(process.env.AGAIN){await B.click('#ctl [data-i="0"]');await A.click('#ctl [data-i="0"]');await A.waitForSelector('[data-n^="pk:"]');await B.waitForSelector('[data-n^="pk:"]');console.log('lobby again ok');await B.click('[data-n="stop"]');await A.waitForTimeout(1500);console.log('A after B quit:',(await A.textContent('#ctl')).slice(0,80));console.log('B:',(await B.textContent('#ctl')).slice(0,40))}
 console.log('errors',errs.slice(0,10));await b.close()})();
