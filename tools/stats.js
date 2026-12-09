// 全キャラの戦闘データを並列で集める（総当たり。先手・後手は1戦ごとに入れ替え。ボスは除く）。
// 使い方: node tools/stats.js [1組の試合数=60] [並列数=CPU数] [出力=stats.json]   CS=1 で令呪あり。LV・NB などは league.js と同じく効く
//   FOCUS=名前,名前 で指定キャラの組だけ、PATCH=案.json でパレットの文字列置き換え・AI の設定変更をして測る（修正案の見込み）
//   集めるもの：総合勝率・相性（全組）・平均ラウンド・1戦の与ダメ／被ダメ・宝具の回数・令呪の回数・技ごとの使用回数と与ダメ（使われない技も）
//   出力は JSON（tools/stats.js の集計そのまま）。画面にするのは別
var fs=require('fs'),path=require('path'),os=require('os'),cp=require('child_process');var root=path.join(__dirname,'..');
if(process.argv[2]==='--shard'){
 var els={};var mk=function(){return{innerHTML:'',value:'',scrollTop:0,scrollHeight:0,appendChild:function(){},onclick:null,querySelectorAll:function(){return[]}}};
 global.window=global;global.document={querySelector:function(s){return els[s]||(els[s]=mk())},createElement:function(){return{className:'',innerHTML:''}}};
 global.localStorage={getItem:function(){return null},setItem:function(){}};
 // PATCH=案.json で数値を変えて測る：{"chars":{"aoko.txt":[["元","新"],…]},"app":[["元","新"]],"js":"AI.nbAdj['…']={…};"}（app は js/app.js の置き換え。元の文字列が無ければ止める）
 var PT=process.env.PATCH?JSON.parse(fs.readFileSync(process.env.PATCH,'utf8')):{};
 var rd=function(p){var t=fs.readFileSync(path.join(root,p),'utf8'),m=/^chars\/(.+)$/.exec(p),L=m&&PT.chars&&PT.chars[m[1]];if(L)L.forEach(function(r){if(t.indexOf(r[0])<0)throw new Error('PATCH: '+m[1]+' に「'+r[0]+'」が無い');t=t.split(r[0]).join(r[1])});return t};
 global.fetch=function(p){return Promise.resolve({json:function(){return Promise.resolve(JSON.parse(rd(p)))},text:function(){return Promise.resolve(rd(p))}})};
 // 技の使用（溜めの開始は数えず、実際に撃った1回を数える）と令呪の使用に集計用のフックを差し込む
 var app=fs.readFileSync(path.join(root,'js/app.js'),'utf8');
 var A1='m._mis=0;m._sk=0;await attackL(m,o,a);',A2='async function useCS(m,o,k){';
 if(app.indexOf(A1)<0||app.indexOf(A2)<0)throw new Error('app.js の差し込み位置が見つからない（tools/stats.js を直す）');
 (PT.app||[]).forEach(function(r){if(app.indexOf(r[0])<0)throw new Error('PATCH: app.js に「'+r[0]+'」が無い');app=app.split(r[0]).join(r[1])});
 app=app.replace(A1,'m._mis=0;m._sk=0;var _d0=ST(m).dmg;await attackL(m,o,a);if(G.ta)G.ta(m,a,ST(m).dmg-_d0);').replace(A2,A2+'if(G.tc)G.tc(m,k);');
 eval(fs.readFileSync(path.join(root,'js/palette.js'),'utf8'));eval(fs.readFileSync(path.join(root,'js/ai.js'),'utf8'));if(PT.js)eval(PT.js);eval(app);
 var S=+process.argv[3],K=+process.argv[4],N=+process.argv[5];var ST0=process.env.START?process.env.START.split(',').map(Number):null;/* START=0.7,0.5 で HP7割・MP5割から始める（サバイバルの連戦に近い） */
 setTimeout(function(){var T=window.__test,R=T.ROSTER();T.OPT.hpMul=2;if(process.env.CS==='1')T.OPT.cs=true;
  var ix=R.map(function(r,i){return i}).filter(function(i){return!R[i].boss});var out=[],jobs=[],c=0;
  var FO=process.env.FOCUS?process.env.FOCUS.split(','):null;/* FOCUS=名前,名前 でその組だけ（1キャラ対全員） */
  ix.forEach(function(a){ix.forEach(function(b){if(b>a&&(!FO||FO.indexOf(R[a].name)>=0||FO.indexOf(R[b].name)>=0)&&(c++)%K===S)jobs.push([a,b])})});
  function one(a,b,i){return new Promise(function(res){var s=i%2;var f=[T.F(R[a],true),T.F(R[b],true)];f[0]._rn=R[a].name;f[1]._rn=R[b].name;if(ST0)f.forEach(function(m){m.hp=Math.max(1,Math.round(m.hp*ST0[0]));m.mp=Math.round(m.mp*ST0[1])});
   var rec={tech:{},cs:{}};var g={f:s?f.slice().reverse():f,over:false,sim:true,opt:Object.assign({},T.OPT),
    ta:function(m,x,d){var k=m._rn+'\t'+(x.base||x.name)+'\tatk';var t=rec.tech[k]||(rec.tech[k]={n:0,d:0});t.n++;t.d+=d},
    tr:function(m,o,kind,name){if(kind==='buff'||kind==='heal'||kind==='aim'){var k=m._rn+'\t'+name+'\t'+kind;var t=rec.tech[k]||(rec.tech[k]={n:0,d:0});t.n++}},
    tc:function(m,k){var kk=m._rn+'\t'+k;rec.cs[kk]=(rec.cs[kk]||0)+1},
    done:function(k,r){var st=function(m){return m.st||{dmg:0,taken:0,np:0}};res({w:k===null?-1:(s?1-k:k),r:r||0,s0:st(f[0]),s1:st(f[1]),rec:rec})}};
   T.setG(g);T.run()})}
  var p=Promise.resolve();
  jobs.forEach(function(j){p=p.then(function(){var a=j[0],b=j[1];var o={a:R[a].name,b:R[b].name,n:N,w0:0,w1:0,dr:0,rd:0,long:0,d0:0,d1:0,np0:0,np1:0,tech:{},cs:{}};var q=Promise.resolve();
    for(var i=0;i<N;i++)(function(i){q=q.then(function(){return one(a,b,i).then(function(x){if(x.w===0)o.w0++;else if(x.w===1)o.w1++;else o.dr++;o.rd+=x.r;if(x.r>=40)o.long++;
     o.d0+=x.s0.dmg;o.d1+=x.s1.dmg;o.np0+=x.s0.np;o.np1+=x.s1.np;
     Object.keys(x.rec.tech).forEach(function(k){var t=o.tech[k]||(o.tech[k]={n:0,d:0});t.n+=x.rec.tech[k].n;t.d+=x.rec.tech[k].d});
     Object.keys(x.rec.cs).forEach(function(k){o.cs[k]=(o.cs[k]||0)+x.rec.cs[k]})})})})(i);
    return q.then(function(){out.push(o)})})});
  p.then(function(){process.send(out)})},100);
}else{
 var N=+process.argv[2]||60,K=+process.argv[3]||os.cpus().length,OUT=process.argv[4]||'stats.json';var P=[],left=K,t0=Date.now();
 // 技の一覧（使われない技も出すため）は親で読む
 for(var s=0;s<K;s++)(function(s){var ch=cp.fork(__filename,['--shard',s,K,N]);ch.on('message',function(m){P=P.concat(m);ch.kill();if(--left===0)done()})})(s);
 var done=function(){var C={};function cc(n){return C[n]||(C[n]={name:n,g:0,w:0,dr:0,rd:0,dmg:0,taken:0,np:0,vs:{},tech:{},cs:{}})}
  P.forEach(function(p){var A=cc(p.a),B=cc(p.b);A.g+=p.n;B.g+=p.n;A.w+=p.w0;B.w+=p.w1;A.dr+=p.dr;B.dr+=p.dr;A.rd+=p.rd;B.rd+=p.rd;
   A.dmg+=p.d0;B.dmg+=p.d1;A.taken+=p.d1;B.taken+=p.d0;A.np+=p.np0;B.np+=p.np1;A.vs[p.b]={w:p.w0,n:p.n,rd:p.rd/p.n};B.vs[p.a]={w:p.w1,n:p.n,rd:p.rd/p.n};
   Object.keys(p.tech).forEach(function(k){var z=k.split('\t'),X=cc(z[0]),key=z[1]+'\t'+z[2],t=X.tech[key]||(X.tech[key]={n:0,d:0});t.n+=p.tech[k].n;t.d+=p.tech[k].d});
   Object.keys(p.cs).forEach(function(k){var z=k.split('\t'),X=cc(z[0]);X.cs[z[1]]=(X.cs[z[1]]||0)+p.cs[k]})});
  var res={date:new Date().toISOString(),n:N,cs:process.env.CS==='1',sec:Math.round((Date.now()-t0)/1000),pairs:P.length,chars:Object.keys(C).map(function(k){return C[k]})};
  fs.writeFileSync(OUT,JSON.stringify(res));
  console.log('書き出した '+OUT+'（'+P.length+'組・1組'+N+'戦・'+res.sec+'秒）');
  res.chars.sort(function(x,y){return y.w/y.g-x.w/x.g}).forEach(function(c){console.log('  '+(c.w/c.g*100).toFixed(1)+'% '+c.name+'  '+(c.rd/c.g).toFixed(1)+'R 与'+(c.dmg/c.g).toFixed(0)+' 宝具'+(c.np/c.g).toFixed(2))})}
}
