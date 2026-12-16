/* 合言葉の対戦（2026-12-16 作者「パスワードを入れたら共通のパスワードで別の端末同士で対戦」）
   2台の端末が同じ合言葉を入れると、PeerJS（WebRTC。無料の公開サーバーで相手を見つけるだけ、アカウント不要）でつながる。
   合言葉から部屋のIDを作り、先に入った端末が待ち受け（ホスト＝A）、後の端末がつなぐ（ゲスト＝B）。
   戦闘は両方の端末で同じ種の乱数を使って同じように動かし、各自のキャラの選択（ask）だけを送り合う（app.js の netStart・ask）。
   通信ライブラリは js/peerjs.min.js（peerjs 1.5.5 を古いSafari向けに ES2019 へ変換したもの）。この画面を開いた時だけ読む。
   検証用：?peer=ホスト:ポート で別のPeerJSサーバーを使う（tools/net.js） */
(function(){
var E=function(){return window.Engine};
var PFX='fate-alpha-trpg-v1-';
var peer=null,conn=null,host=false,pass='',me={name:'',ready:false},op={name:'',ready:false,ver:''},hs={hpMul:2,cs:false,fat:false},timer=null,inBattle=false,hb=null,seen=0;
var VER=(function(){var s=document.querySelector('script[src*="app.js"]');var m=s&&s.getAttribute('src').match(/v=(\d+)/);return m?m[1]:'0'})();
function $c(){return document.getElementById('ctl')}
function esc(s){return E().esc(s)}
function snd(k){try{E().snd(k)}catch(e){}}
/* 合言葉 → 部屋のID（英数字だけ）。同じ合言葉なら同じID */
function hash(str,seed){var h=seed>>>0;for(var i=0;i<str.length;i++){h^=str.charCodeAt(i);h=Math.imul(h,16777619)>>>0}return('0000000'+h.toString(16)).slice(-8)}
function roomId(p){var s=String(p).trim();return PFX+hash(s,2166136261)+hash(s,0x9747b28c)}
function loadLib(){if(window.Peer)return Promise.resolve();return new Promise(function(res,rej){var s=document.createElement('script');s.src='js/peerjs.min.js?v='+VER;s.onload=function(){window.Peer?res():rej(new Error('lib'))};s.onerror=function(){rej(new Error('lib'))};document.head.appendChild(s)})}
function popts(){var q=null;try{q=new URLSearchParams(location.search).get('peer')}catch(e){}if(!q)return{debug:0};var p=q.split(':');return{host:p[0],port:+(p[1]||443),path:'/',secure:location.protocol==='https:',debug:0}}
function send(o){try{if(conn&&conn.open)conn.send(o)}catch(e){}}
function stop(){clearTimeout(timer);timer=null;clearInterval(hb);hb=null;try{if(conn)conn.close()}catch(e){}try{if(peer)peer.destroy()}catch(e){}conn=null;peer=null;inBattle=false}

/* ---------- 合言葉を入れる画面 ---------- */
function open(msg){stop();E().setBattle(0);document.body.classList.remove('sv');document.getElementById('board').innerHTML='';var c=$c();
  var last='';try{last=localStorage.getItem('seihai-net')||''}catch(e){}
  c.innerHTML='<div class="row" style="justify-content:space-between"><h2 style="font-size:22px">合言葉で対戦</h2><button class="btn small" data-n="back" data-esc="1">タイトル</button></div>'+
  '<p class="lead">2台の端末で同じ合言葉を入れると、つながって対戦できます。先に入った方がA、後から入った方がBになります。</p>'+
  '<div class="card"><label for="netpw">合言葉</label><input id="netpw" type="text" autocomplete="off" autocapitalize="off" maxlength="40" value="'+esc(last)+'" placeholder="例：ふゆき1234" style="width:100%;box-sizing:border-box;padding:10px;margin:6px 0 10px;border-radius:8px;border:1px solid var(--line);background:#0006">'+
  '<div class="btns"><button class="btn main" data-n="go">つなぐ</button></div>'+(msg?'<p class="warn">'+msg+'</p>':'')+
  '<p class="num" style="margin:10px 0 0">相手に知られにくい合言葉にしてください（同じ合言葉を入れた人とつながります）。通信は端末どうしで直接行い、相手を見つける時だけ公開の無料サーバー（PeerJS）を使います。</p></div>';
  var inp=document.getElementById('netpw');
  c.onclick=function(e){var t=e.target.closest('[data-n]');if(!t)return;snd('click');var k=t.dataset.n;if(k==='back'){c.onclick=null;stop();E().title()}else if(k==='go')go(inp.value)};
  inp.onkeydown=function(e){if(e.key==='Enter')go(inp.value)}}
function status(h,back){var c=$c();E().setBattle(0);document.getElementById('board').innerHTML='';c.onclick=function(e){if(e.target.closest('[data-n="stop"]')){snd('click');open()}};
  c.innerHTML='<h2 style="font-size:22px">合言葉で対戦</h2><p class="lead">'+h+'</p>'+(back===false?'':'<div class="btns"><button class="btn" data-n="stop" data-esc="1">やめる</button></div>')}
function go(p){p=String(p||'').trim();if(!p){open('合言葉を入れてください');return}pass=p;try{localStorage.setItem('seihai-net',p)}catch(e){}
  status('通信の準備中…');loadLib().then(function(){hostTry()},function(){open('通信のしくみを読み込めませんでした。通信を確かめて、もう一度試してください。')})}
function fail(t){stop();open(t)}
/* まず部屋のIDで待ち受けを試す。IDが使われていれば、相手が待っている＝つなぎに行く */
function hostTry(){var id=roomId(pass);peer=new Peer(id,popts());
  peer.on('open',function(){host=true;status('相手を待っています…<br>相手の端末で同じ合言葉「'+esc(pass)+'」を入れてください。')});
  peer.on('connection',function(c){if(conn&&conn.open){try{c.close()}catch(e){}return}setup(c)});
  peer.on('error',function(err){var t=err&&err.type;if(t==='unavailable-id'&&!conn){try{peer.destroy()}catch(e){}peer=null;guestTry(id)}else if(!inBattle&&!conn)fail(errMsg(t));else if(t==='network'||t==='disconnected'){/* 相手を見つけるサーバーとの線が切れただけなら、端末どうしの通信は続く */}})}
function guestTry(id){host=false;peer=new Peer(popts());status('相手が見つかりました。つないでいます…');
  peer.on('open',function(){var c=peer.connect(id,{reliable:true,serialization:'json'});setup(c);timer=setTimeout(function(){if(!(conn&&conn.open))fail('つながりませんでした。相手の端末で一度やめてから、もう一度試してください（ネットワークによってはつながらないことがあります）。')},20000)});
  peer.on('error',function(err){if(!inBattle&&!(conn&&conn.open))fail(errMsg(err&&err.type))})}
function errMsg(t){return t==='peer-unavailable'?'相手が見つかりませんでした。もう一度「つなぐ」を押してください。':t==='browser-incompatible'?'このブラウザは端末どうしの通信に対応していません。':t==='network'||t==='server-error'||t==='socket-error'?'相手を探すサーバーにつながりませんでした。通信を確かめて、もう一度試してください。':'つながりませんでした（'+esc(t||'不明')+'）。もう一度試してください。'}
function setup(c){conn=c;c.on('open',function(){clearTimeout(timer);beat();me.ready=false;op={name:'',ready:false,ver:''};send({t:'hi',v:VER});sel();lobby()});
  c.on('data',recv);
  c.on('close',function(){lost()});c.on('error',function(){lost()})}
function lost(){if(!conn)return;var c0=conn;conn=null;try{c0.close()}catch(e){}clearInterval(hb);hb=null;var wasB=inBattle;inBattle=false;if(wasB){E().netEnd();E().setG(null)}
  if(host&&peer&&!peer.destroyed){me.ready=false;var c=$c();c.onclick=null;status((wasB?'相手との通信が切れました。対戦はここで終わりです。<br>':'相手が抜けました。')+'相手を待っています…（同じ合言葉「'+esc(pass)+'」）')}
  else fail(wasB?'相手との通信が切れました。対戦はここで終わりです。':'相手との通信が切れました。')}

/* 生存確認：3秒ごとに送り、20秒なにも届かなければ切れたとみなす（タブを閉じた相手は WebRTC だけでは気づくのが遅い） */
function beat(){clearInterval(hb);seen=Date.now();hb=setInterval(function(){if(!conn)return;send({t:'ping'});if(Date.now()-seen>20000)lost()},3000)}
window.addEventListener('pagehide',function(){if(conn)send({t:'bye'})});
/* ---------- 待合室：キャラを選んで準備OK ---------- */
function recv(d){seen=Date.now();if(!d||typeof d!=='object')return;if(d.t==='ping')return;
  if(d.t==='pick'){E().netGot(d.s,d.id);return}
  if(d.t==='hi'){op.ver=String(d.v);if(!inBattle)lobby();return}
  if(d.t==='sel'){op.name=d.name||'';op.ready=!!d.ready;op.pref=d.pref;if(d.hs&&!host)hs=d.hs;if(!inBattle)lobby();if(host)maybeStart();return}
  if(d.t==='start'&&!host){begin(d);return}
  if(d.t==='bye'){lost()}}
function pref(){var O=E().OPT;return{ad:O.ad,bf:O.bf}}
function sel(){send({t:'sel',name:me.name,ready:me.ready,pref:pref(),hs:host?hs:null})}
function lobby(){if(!conn||!conn.open)return;var c=$c(),R=E().ROSTER(),ok=op.ver&&op.ver!==VER;E().setBattle(0);document.getElementById('board').innerHTML='';
  if(ok){c.onclick=function(e){if(e.target.closest('[data-n="stop"]')){snd('click');send({t:'bye'});open()}};c.innerHTML='<h2 style="font-size:22px">合言葉で対戦</h2><p class="warn">相手とゲームの版が違います（あなた '+esc(VER)+'・相手 '+esc(op.ver)+'）。両方の端末でページを再読み込みしてから、もう一度つないでください。</p><div class="btns"><button class="btn" data-n="stop" data-esc="1">やめる</button></div>';return}
  if(!op.ver){status('相手とつながりました。準備中…');return}
  var list=R.map(function(r,i){return[r,i]}).filter(function(x){return!x[0].custom});
  var grid=list.map(function(x){var r=x[0];return'<button class="pk'+(r.name===me.name?' a':'')+(r.name===op.name?' b':'')+'" data-n="pk:'+x[1]+'" aria-pressed="'+(r.name===me.name)+'"'+(me.ready?' disabled':'')+'><span class="sig">'+esc(r.cls)+'</span><span class="kp">'+esc(r.name)+'</span>'+(r.boss?'<small>ボス</small>':'')+'</button>'}).join('');
  var slot=function(lab,n,rd){var r=R.filter(function(x){return x.name===n&&!x.custom})[0];return'<div class="slotb"><span class="num">'+lab+(rd?' ・ 準備OK':'')+'</span>'+(r?'<span class="sig">'+esc(r.cls)+'</span><br><b>'+esc(r.name)+'</b>':'<span class="sig" style="opacity:.35">？</span><br><b class="num">選択中</b>')+'</div>'};
  var mine=slot((host?'A':'B')+' ・ あなた',me.name,me.ready),his=slot((host?'B':'A')+' ・ 相手',op.name,op.ready);
  var set=host?'<details class="pnl opts"><summary><b>設定（Aが決める）</b><span class="num">HP×'+hs.hpMul+' ・ 令呪'+(hs.cs?'あり':'なし')+' ・ 回避疲労'+(hs.fat?'あり':'なし')+'</span></summary><div class="btns three">'+
    [1,2,3].map(function(v){return'<button class="btn pick'+(hs.hpMul===v?' on':'')+'" data-n="hp:'+v+'"'+(me.ready?' disabled':'')+'><b>HP×'+v+'</b></button>'}).join('')+
    '<button class="btn pick'+(hs.cs?' on':'')+'" data-n="cs"'+(me.ready?' disabled':'')+'><b>令呪 '+(hs.cs?'あり':'なし')+'</b></button><button class="btn pick'+(hs.fat?' on':'')+'" data-n="fat"'+(me.ready?' disabled':'')+'><b>回避疲労 '+(hs.fat?'あり':'なし')+'</b></button></div></details>'
    :'<p class="num">設定（Aが決める）：HP×'+hs.hpMul+' ・ 令呪'+(hs.cs?'あり':'なし')+' ・ 回避疲労'+(hs.fat?'あり':'なし')+'</p>';
  c.innerHTML='<div class="row" style="justify-content:space-between"><h2 style="font-size:22px">合言葉で対戦</h2><button class="btn small" data-n="stop" data-esc="1">やめる</button></div>'+
    '<p class="num" style="margin:4px 0 8px">つながりました（合言葉「'+esc(pass)+'」）。自分のキャラを選んで「準備OK」。両方そろうと始まります。</p>'+
    '<div class="slots">'+(host?mine+'<span class="vs">VS</span>'+his:his+'<span class="vs">VS</span>'+mine)+'</div>'+set+
    '<div class="pickgrid" style="margin-top:10px">'+grid+'</div>'+
    '<div class="gobar"><button class="btn main" data-n="rd"'+(me.name?'':' disabled')+'>'+(me.ready?'準備OKを取り消す':'準備OK')+'</button></div>';
  c.onclick=function(e){var t=e.target.closest('[data-n]');if(!t||t.disabled)return;snd('click');var p=t.dataset.n.split(':');
    if(p[0]==='stop'){send({t:'bye'});open();return}
    if(p[0]==='pk'){var r=R[+p[1]];if(r)me.name=r.name}
    else if(p[0]==='hp')hs.hpMul=+p[1];else if(p[0]==='cs')hs.cs=!hs.cs;else if(p[0]==='fat')hs.fat=!hs.fat;
    else if(p[0]==='rd'){if(!me.name)return;me.ready=!me.ready}
    sel();lobby();if(host)maybeStart()}}
function maybeStart(){if(!host||inBattle||!me.ready||!op.ready||!me.name||!op.name)return;
  var d={t:'start',seed:(Math.random()*4294967296)>>>0,names:[me.name,op.name],opt:{hpMul:hs.hpMul,cs:hs.cs,fat:hs.fat},pref:[pref(),op.pref||{ad:'big',bf:'auto'}]};send(d);begin(d)}
function begin(d){var ok=E().netIx(d.names[0])>=0&&E().netIx(d.names[1])>=0;if(!ok){send({t:'bye'});fail('相手のキャラがこの端末にありません。両方の端末でページを再読み込みしてください。');return}
  inBattle=true;me.ready=false;op.ready=false;E().netStart({me:host?0:1,seed:d.seed,names:d.names,opt:d.opt,pref:d.pref,send:send})}
/* 決着の後（app.js の run から）：もう一戦なら待合室へ、やめるなら切る */
function after(r){inBattle=false;if(r==='again'&&conn&&conn.open){me.ready=false;sel();lobby()}else{send({t:'bye'});stop();E().title()}}
window.Net={open:open,after:after,_roomId:roomId};
})();
