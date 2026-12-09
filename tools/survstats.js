// サバイバル全自動（全員CPU）をCPUの数だけ並列に回し、キャラごとの出場回数と優勝率を数える。
// 使い方: node tools/survstats.js [回数=200] [並列数=CPU数] [出力=surv.json]   MAP=京都 などでマップを指定（無ければ冬木と京都を交互）
var fs=require('fs'),path=require('path'),os=require('os'),cp=require('child_process');var root=path.join(__dirname,'..');
if(process.argv[2]==='--shard'){
 var els={};var mk=function(){return{innerHTML:'',value:'',scrollTop:0,scrollHeight:0,appendChild:function(){},onclick:null,querySelectorAll:function(){return[]}}};
 global.window=global;global.document={querySelector:function(s){return els[s]||(els[s]=mk())},createElement:function(){return{className:'',innerHTML:''}}};
 global.localStorage={getItem:function(){return null},setItem:function(){}};
 global.fetch=function(p){var f=path.join(root,p);return Promise.resolve({json:function(){return Promise.resolve(JSON.parse(fs.readFileSync(f,'utf8')))},text:function(){return Promise.resolve(fs.readFileSync(f,'utf8'))}})};
 ['js/palette.js','js/ai.js','js/app.js','js/masters.js','js/survival.js'].forEach(function(f){eval(fs.readFileSync(path.join(root,f),'utf8'))});
 var S=+process.argv[3],K=+process.argv[4],N=+process.argv[5];
 setTimeout(function(){var R=Engine.ROSTER(),nb=R.map(function(r,j){return j}).filter(function(j){return!R[j].boss});var maps=JSON.parse(fs.readFileSync(path.join(root,'maps/index.json'),'utf8'));
  var o={ap:{},win:{},n:0,nd:0,days:0,map:{}},p=Promise.resolve();
  for(var i=S;i<N;i+=K)(function(i){p=p.then(function(){var mp=process.env.MAP||maps[i%maps.length];
   return Survival.start({me:nb[i%nb.length],pos:['gosanke','kyokai','seido','ippan'][i%4],auto:true,map:mp}).then(function(){var V=Survival.SV(),al=V.ps.filter(function(q){return q.alive});
    o.n++;o.days+=V.day;V.ps.forEach(function(q){o.ap[q.c.name]=(o.ap[q.c.name]||0)+1});
    if(al.length===1){o.win[al[0].c.name]=(o.win[al[0].c.name]||0)+1}else o.nd++})})})(i);
  p.then(function(){process.send(o)})},150);
}else{
 var N=+process.argv[2]||200,K=+process.argv[3]||os.cpus().length,OUT=process.argv[4]||'surv.json';var T={ap:{},win:{},n:0,nd:0,days:0},left=K,t0=Date.now();
 for(var s=0;s<K;s++)(function(s){var ch=cp.fork(__filename,['--shard',s,K,N]);ch.on('message',function(m){['ap','win'].forEach(function(f){Object.keys(m[f]).forEach(function(k){T[f][k]=(T[f][k]||0)+m[f][k]})});T.n+=m.n;T.nd+=m.nd;T.days+=m.days;ch.kill();if(--left===0)done()})})(s);
 var done=function(){T.date=new Date().toISOString();T.sec=Math.round((Date.now()-t0)/1000);fs.writeFileSync(OUT,JSON.stringify(T));
  console.log('サバイバル '+T.n+'回（決着なし'+T.nd+'・平均'+(T.days/T.n).toFixed(1)+'日・'+T.sec+'秒） 優勝率＝優勝/出場（7騎なので平均14.3%）');
  Object.keys(T.ap).sort(function(a,b){return(T.win[b]||0)/T.ap[b]-(T.win[a]||0)/T.ap[a]}).forEach(function(k){console.log('  '+((T.win[k]||0)/T.ap[k]*100).toFixed(1)+'% '+k+'（'+(T.win[k]||0)+'/'+T.ap[k]+'）')})}
}
