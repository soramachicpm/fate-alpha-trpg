/* 聖杯戦争サバイバル。7組（マスター＋サーヴァント）がマップ上の拠点を持ち、昼に行動・夜に出撃して最後の1組を目指す。
   戦闘は js/app.js のエンジン（window.Engine）を使う。マップは maps/*.json（作者が増やせる）
   マスターにもHPがあり、倒されるとサーヴァントは「はぐれ」になる（弓クラスは単独行動で3日もつ）。
   サーヴァントを失ったマスターは教会に保護され、はぐれと再契約すれば戦いに戻れる */
(function(){
const E=()=>window.Engine,$=s=>document.querySelector(s),esc=s=>E().esc(s);
let MAPS=null;
const SVA=()=>{try{return localStorage.getItem('seihai-sva')||'me'}catch(e){return'me'}}; // 夜の戦い：me＝自分で操作／auto＝おまかせ（山場・令呪・退く時だけ選ぶ）
const CNM=()=>{try{return localStorage.getItem('seihai-canon')||'some'}catch(e){return'some'}}; // 原作のマスターの頻度 // maps/index.json の一覧（作者が増やせる。書き方は maps/README.md）
const POS={
  gosanke:{name:'御三家',desc:'自分の屋敷（霊地・工房Lv2）から始まる。屋敷は自分しか使えない',ws:2,mhp:3,asn:10,guard:0,title:'御三家の当主'},
  kyokai:{name:'魔術協会',desc:'外来の魔術師。空いている拠点へ2マス先まで移れる',ws:1,mhp:3,asn:10,guard:0,title:'魔術協会の魔術師'},
  seido:{name:'聖堂教会',desc:'監督役と通じている。毎朝、正体不明の1組の拠点と真名が分かる。代行者は暗殺に強く、しぶとい',ws:1,mhp:4,asn:25,guard:10,title:'聖堂教会の代行者'},
  ippan:{name:'巻き込まれた一般人',desc:'自宅から始まる。工房はなく（Lv0）体も弱いが、同盟を結びやすい',ws:0,mhp:2,asn:0,guard:0,title:'巻き込まれた学生'}};
const SEATS=['gosanke','gosanke','gosanke','kyokai','kyokai','seido','ippan'];
const CLASSES=['剣','弓','槍','騎','術','狂','殺'],IRR=.3,reach=()=>alive().length<=3||full()?99:3; // 残り3組以下・聖杯が満ちた後は街のどこへでも出撃できる
/* 聖杯の刻限（2026-12-08 提案9）：DL夜目に聖杯が満ちる。その夜から全員の拠点が知れ渡り、CPUは籠らずに打って出る */
const DL=7,full=()=>SV&&SV.day>=DL;
const SOLO=3;
const SCSP=.05,SCV=()=>20+Math.floor(Math.random()*16); // 偵察：5%で真名、ふだんは情報値+20〜35
const ENC=15,RDV=5,WIT=10; // 戦った相手+15、さらに1ラウンドごとに+5（最大40）、近くの拠点から目撃+10 // 単独行動（弓クラス）：マスターを失っても消耗しない日数
let SV=null,MAP=null;
const shuffle=a=>{for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
const node=id=>MAP.nodes.find(n=>n.id===id);
const nbr=id=>MAP.edges.filter(e=>e.includes(id)).map(e=>e[0]===id?e[1]:e[0]);
function dist(a){const d={[a]:0},q=[a];while(q.length){const x=q.shift();for(const y of nbr(x))if(d[y]==null){d[y]=d[x]+1;q.push(y)}}return d}
const within=(a,k)=>{const d=dist(a);return MAP.nodes.filter(n=>d[n.id]>0&&d[n.id]<=k)};
const alive=()=>SV.ps.filter(p=>p.alive);
const meP=()=>SV.ps.find(p=>p.me&&p.alive);
const playing=()=>!SV.auto&&!!meP();
const AU=()=>SV.auto||SV.omk>0; // おまかせ中は、あなたの組もCPUが動かす
const mx=p=>Math.round(p.c.hp*E().OPT.hpMul*(1+(p.hpB||0)));
const sn=p=>p.tn?p.c.name:`${p.c.cls}のサーヴァント`,mn=p=>(p.tn?p.c.name:p.c.cls)+'のマスター'; // 真名を知らなければクラスで呼ぶ
const nm=p=>p.me?`${p.c.name}（あなた）`:sn(p);
const baseAt=id=>alive().find(p=>p.base===id);
/* マスターの人物像（js/masters.js が生成）。無ければ昔の立場の値 */
const PM=(p,k)=>p.m?{mhp:p.m.mhp,asn:p.m.asn,guard:p.m.guard,name:p.m.aff.name}[k]:POS[p.pos][k];
const MB=(p,k)=>p.m&&p.m.beh?p.m.beh[k]:.5,MV=p=>p.m?p.m.mv:p.pos==='kyokai'?2:1,LET=p=>p.m?p.m.letter:p.pos==='seido',ALB=p=>p.m?p.m.allyB:p.pos==='ippan'?.2:0;
/* マスター同士の関係（段階2）：理念・願いの相性（Masters.affinity）＋出来事で積もる恨み（SV.rd、マスターごと。教会・再契約をまたいで残る）
   −0.5以下＝宿敵、恨みが−0.5を越えたら復讐を誓う。台詞は masters/parts.txt の【台詞】から、そのマスターの話し方で */
const mOf=p=>p&&!p.stray&&p.m&&p.m.uid?p.m:null;
function relM(a,b){if(!a||!b||a===b)return 0;const k=a.uid+'>'+b.uid;if(SV.af[k]==null)SV.af[k]=Masters.affinity(a,b);return Math.max(-1,Math.min(1,SV.af[k]+(SV.rd[k]||0)))}
const rel=(p,q)=>relM(mOf(p),mOf(q));
const spk=p=>p.me?'あなた':p.known&&p.m?`${p.m.name}（${mn(p)}）`:mn(p),who=q=>q.me?`${q.c.cls}のマスター（あなた）`:mn(q); // 台詞の中では、相手から見た呼び名で（「あいつ」などの独り言の行でも自然に読めるように）
const seen=(...a)=>SV.auto||a.some(p=>p&&(p.me||p.known));
const say=(p,sc,q)=>esc(Masters.line(p.m,sc,{o:q?who(q):''}));
function grudge(p,q,d){const a=mOf(p)||(p&&p.m),b=q&&(mOf(q)||q.m);if(!a||!b||a===b||!a.uid||!b.uid)return;const k=a.uid+'>'+b.uid,was=relM(a,b);SV.rd[k]=(SV.rd[k]||0)+d;
  if(was>-.5&&relM(a,b)<=-.5&&!SV.rv[k]){SV.rv[k]=1;SV.riv[k]=1;if(seen(p,q))SV.news.push(`復讐：${esc(spk(p))}「${say(p,'復讐',q).replace(/^「|」$/g,'')}」`)}}
/* 本懐：宿敵・仇を討ったとき */
function honkai(p,q){if(rel(p,q)>-.5&&!(mOf(p)&&q.m&&relM(p.m,q.m)<=-.5))return;if(seen(p,q))SV.news.push(`本懐：${esc(spk(p))}「${esc(Masters.line(p.m,'本懐',{o:who(q)})).replace(/^「|」$/g,'')}」`)}
/* 宿敵の名乗り：相手を知ったマスターが、どうしても相容れない相手を宿敵と定める（1日2件まで） */
function rivals(){let n=0;for(const p of shuffle(alive().filter(x=>mOf(x))))for(const q of alive().filter(x=>x!==p&&mOf(x))){if(n>=2)return;const k=p.m.uid+'>'+q.m.uid;
    if(SV.riv[k]||!knows(p,q)||rel(p,q)>-.5)continue;SV.riv[k]=1;if(!seen(p,q))continue;n++;SV.news.push(`宿敵：${esc(spk(p))}「${say(p,'宿敵',q).replace(/^「|」$/g,'')}」`)}}
/* 英霊どうしの原作の因縁（2026-12-08、Claude案）：英霊が相手の真名を知ると、一度だけ因縁の報せが出て、マスター同士の関係が少し険しくなる（宿敵になりやすい）。
   報せは、あなたが両方の真名を知っている時だけ（正体を漏らさない）。[英霊, 相手の英霊, 台詞, 関係の変化] */
const SRT=[['スカサハ','クー・フーリン','セタンタ……お前もこの戦いに呼ばれたか。ならば、師として最後まで見届けよう',-.3],
 ['クー・フーリン','スカサハ','師匠まで来てやがるとはな。……上等だ、今度こそ超えてやる',-.3],
 ['エルキドゥ','ギルガメッシュ','……ギル。君もこの戦いに呼ばれていたんだね。なら、また全力でぶつかろう',-.3],
 ['ギルガメッシュ','エルキドゥ','フ、貴様まで呼ばれたか。よかろう、友よ。この戦、退屈はせぬな',-.3],
 ['アルジュナ','カルナ','カルナ……この戦いでこそ、お前との決着をつける',-.3],
 ['カルナ','アルジュナ','アルジュナか。……いいだろう、今度こそ心ゆくまで',-.3],
 ['ジャンヌ・オルタ','ジャンヌ・ダルク','聖女様までいるなんてね。ちょうどいいわ、まとめて燃やしてあげる',-.3],
 ['ジャンヌ・ダルク','ジャンヌ・オルタ','……もう一人の私。あなたの炎は、私が受け止めます',-.3],
 ['ガウェイン','ランスロット','ランスロット卿……。この戦場で、すべてに決着を',-.3],
 ['ランスロット','ガウェイン','■■■……（太陽の騎士を見て、兜の奥が揺れた）',-.3],
 ['宮本武蔵','佐々木小次郎','巌流もこの戦いに……！ これは斬り合わずにはいられないわね',-.3],
 ['佐々木小次郎','宮本武蔵','ほう、あの二刀使いか。待ち合わせには遅れぬようにな',-.3],
 ['衛宮切嗣','言峰綺礼','言峰綺礼……。あの男だけは、確実に殺す',-.3],
 ['言峰綺礼','衛宮切嗣','衛宮切嗣か。ようやく、答えを聞ける時が来たようだ',-.3],
 ['虎杖悠仁','真人','真人……！ 今度こそ、お前を祓う',-.3],
 ['真人','虎杖悠仁','あはは、虎杖悠仁だ。またいっぱい遊ぼうね',-.3],
 ['七海建人','真人','あの呪霊がいる。……時間外になりそうですね',-.3],
 ['伏黒甚爾','伏黒恵','……あいつもいるのか。ま、関係ねえ',-.3],
 ['伏黒恵','伏黒甚爾','……あの男が、どうしてここに',-.3]];
function servTies(){if(!SV.st)SV.st={};for(const[a,b,t,d]of SRT){const p=alive().find(x=>x.c.name===a),q=alive().find(x=>x.c.name===b);if(!p||!q)continue;const k=a+'>'+b;
  if(SV.st[k]||!knowsName(p,q))continue;SV.st[k]=1;grudge(p,q,d);if(SV.auto||(p.me||p.tn)&&(q.me||q.tn))SV.news.push(`因縁：${esc(nm(p))}「${esc(t)}」`)}}
const isRiv=(p,q)=>mOf(p)&&mOf(q)&&rel(p,q)<=-.5;
const canBase=(p,n)=>n.for.length&&(n.for.includes('*')||n.for.includes(p.pos))&&(n.kind!=='manor'||p.home===n.id)&&!alive().some(q=>q!==p&&q.base===n.id);
function recover(p,h,m){p.hp=Math.min(mx(p),p.hp+Math.round(mx(p)*h));p.mp=Math.min(p.c.mp,p.mp+Math.round(p.c.mp*m))}
function learn(p,q){if(p.me)q.known=true;else p.kn.add(q.id)} // 拠点を知る
function nameIt(p,q){if(p===q)return;if(p.me){q.inf=100;if(!q.tn&&!SV.auto&&!q.me){q.tn=true;return true}q.tn=true}else{p.iv[q.id]=100;p.tk.add(q.id)}} // 真名を知る（情報値100）
/* 情報値：相手ごとに0〜100。25で力量（HP・MP）、50で戦い方、75で宝具の気配、100で真名。偵察・遭遇・戦い・目撃・密書・同盟で増える */
const IVS=[[100,'真名'],[75,'宝具の気配'],[50,'戦い方'],[25,'力量'],[0,'クラス']];
const inf=(p,q)=>!p||!q?0:p===q?100:p.me?(q.me?100:q.inf||0):(p.iv[q.id]||0);
const ivName=v=>IVS.find(([t])=>v>=t)[1];
function gain(p,q,v){if(!p||!q||p===q||v<=0)return 0;const b=inf(p,q);if(b>=100)return 0;const a=Math.min(100,Math.round(b+v));if(p.me)q.inf=a;else p.iv[q.id]=a;if(a>=100)nameIt(p,q);return a-b}
/* 自分の得た情報を報せの文にする（段階が上がった時だけ「〜が分かった」） */
function gainMe(q,v){const me=meP();if(!me)return'';const b=inf(me,q),d=gain(me,q,v);if(!d)return'';const a=inf(me,q),up=ivName(a)!==ivName(b);return up?`（${a>=100?`真名は${esc(q.c.name)}！`:ivName(a)+'が分かった'}）`:'（手がかりを得た）'}
const avgF=f=>!f?0:String(f).split('+').reduce((s,t)=>{const x=t.match(/^(\d+)D(\d+)$/i);return s+(x?x[1]*(+x[2]+1)/2:+t||0)},0);
function styleHint(c){const A=c.acts.filter(a=>a.kind==='atk');const me=A.filter(a=>a.fx.melee).length,ra=A.filter(a=>a.fx.ranged).length;
  const s=[me&&!ra?'近接主体':ra&&!me?'射撃主体':me>=ra?'近接寄り（射撃もある）':'射撃寄り（近接もある）'];
  if(c.armor>=8)s.push('守りが堅い');else if(c.eva>=65)s.push('身のこなしが軽い');if(A.some(a=>a.fx.sword))s.push('剣を使う');if(c.guts.length)s.push('しぶとい');return s.join('・')}
function npHint(c){const N=c.acts.filter(a=>a.kind==='atk'&&a.dmg&&(a.mp>=20||/宝具/.test(a.note))).sort((a,b)=>avgF(b.dmg)-avgF(a.dmg));if(!N.length)return'目立つ宝具の気配はない';
  const b=N[0],v=avgF(b.dmg);return`${v>=60?'対城級の':v>=35?'強力な':''}宝具を持つ（${b.fx.melee?'近接':'射撃'}${b.fx.sure||b.fx.noEva?'・必中':''}${N.length>1?`・ほかに${N.length-1}つ`:''}）`}
const knowsName=(p,q)=>p.me?q.tn:p.tk.has(q.id);
const knows=(p,q)=>p.me?q.known:p.kn.has(q.id);
const hearts=(n,m)=>'♥'.repeat(Math.max(0,n))+'♡'.repeat(Math.max(0,m-n));

async function loadMaps(){if(MAPS)return MAPS;let L=['fuyuki.json'];try{L=await(await fetch('maps/index.json',{cache:'no-cache'})).json()}catch(e){}
  MAPS=[];for(const f of L){try{const m=await(await fetch('maps/'+f,{cache:'no-cache'})).json();m.file=f;MAPS.push(m)}catch(e){}}return MAPS}

/* ---------- 準備 ---------- */
async function setup(){const c=$('#ctl'),R=E().ROSTER(),L=R.map((r,i)=>[r,i]).filter(([r])=>!r.boss);$('#board').innerHTML='';
  await loadMaps();if(!MAP)MAP=MAPS[0];
  c.innerHTML=`<h3>聖杯戦争サバイバル</h3><label>舞台</label><div class="btns two">${MAPS.map(m=>`<button class="btn pick${m===MAP?' on':''}" data-map="${esc(m.file)}"><b>${esc(m.name)}</b><small>${esc(m.note)}</small></button>`).join('')}</div>
  <p class="num" style="margin:10px 0 4px">あなたも含め、7人のマスターは毎回ちがう人物として生まれる（年齢・所属・生い立ち・性格・理念・願い・魔術・話し方）。誰になるかは召喚してからのお楽しみ</p>
  <label>原作のマスター</label><div class="btns tri">${[['some','おまかせ','その英霊が出たら半々で'],['all','いつも','その英霊には必ず'],['off','出さない','全員を生成']].map(([k,b,t])=>`<button class="btn pick${CNM()===k?' on':''}" data-cn="${k}"><b>${b}</b><small>${t}</small></button>`).join('')}</div>
  <p class="num" style="margin:2px 0 8px">遠坂凛・衛宮士郎などが、原作の英霊と組んで現れる（あなたがなることも）</p>
  <label>夜の戦い</label><div class="btns two">${[['me','自分で操作','毎ターン技を選ぶ'],['auto','おまかせ','山場・令呪・退く時だけ選ぶ。早送りで進む']].map(([k,b,t])=>`<button class="btn pick${SVA()===k?' on':''}" data-sva="${k}"><b>${b}</b><small>${t}</small></button>`).join('')}</div>
  <p class="num" style="margin:2px 0 8px">戦いの途中でも、ログの上のボタンで切り替えられる</p>
  <label for="svme">召喚するサーヴァント（同じクラスは1騎まで。7騎目はイレギュラー）</label><select id="svme"><option value="-1">ランダム</option>${L.map(([r,i])=>`<option value="${i}">${esc(r.cls)}：${esc(r.name)}</option>`).join('')}</select>
  <div class="btns" style="margin-top:14px"><button class="btn main" data-s="go">召喚する</button><button class="btn" data-s="back" data-esc="1"><b>戻る</b></button></div>`;
  c.onclick=e=>{const vb=e.target.closest('[data-sva]');if(vb){try{localStorage.setItem('seihai-sva',vb.dataset.sva)}catch(x){}c.querySelectorAll('[data-sva]').forEach(x=>x.classList.toggle('on',x===vb));return}const cb=e.target.closest('[data-cn]');if(cb){try{localStorage.setItem('seihai-canon',cb.dataset.cn)}catch(x){}c.querySelectorAll('[data-cn]').forEach(x=>x.classList.toggle('on',x===cb));return}const mb=e.target.closest('[data-map]');if(mb){MAP=MAPS.find(m=>m.file===mb.dataset.map);c.querySelectorAll('[data-map]').forEach(x=>x.classList.toggle('on',x===mb));return}
    const t=e.target.closest('[data-s]');if(!t)return;c.onclick=null;if(t.dataset.s==='back')return E().title();
    const v=+$('#svme').value;start({me:v<0?L[Math.floor(Math.random()*L.length)][1]:v})}}

/* 7騎を選ぶ：剣弓槍騎術狂殺を1騎ずつ（原作の7クラス。あなたの選んだ騎はそのクラスの枠に入る）。
   3割の聖杯戦争ではイレギュラー召喚：7クラスのどれか1つ（あなたのクラス以外）が裁・代など7クラス外の英霊に置き換わる。
   あなたが7クラス外を選んだら、あなたがイレギュラー（7クラスのどれか1つが欠ける）。2026-12-08 作者「提案書20はB」 */
function pickServants(me){const R=E().ROSTER(),pool=R.map((r,i)=>i).filter(i=>!R[i].boss),mine=R[me];
  const out=[me],used=new Set([me]),pick=f=>{const c=shuffle(pool.filter(i=>!used.has(i)&&f(R[i])))[0];if(c!=null){out.push(c);used.add(c)}return c};
  let ks=shuffle(CLASSES.filter(k=>k!==mine.cls));
  if(!CLASSES.includes(mine.cls))ks=ks.slice(0,6);
  else if(Math.random()<IRR&&pool.some(i=>!CLASSES.includes(R[i].cls)&&!used.has(i))){ks=ks.slice(1);pick(r=>!CLASSES.includes(r.cls))}
  for(const k of ks)pick(r=>r.cls===k);
  const rest=shuffle(pool.filter(i=>!used.has(i)));while(out.length<7&&rest.length)out.push(rest.shift());return out.slice(0,7)}

async function start(o){await loadMaps();if(window.Masters)await Masters.load();if(o.map)MAP=MAPS.find(m=>m.file===o.map||m.name===o.map)||MAP;if(!MAP)MAP=MAPS[0];const R=E().ROSTER(),sv=pickServants(o.me);
  /* 7人のマスターを生成（あなたも完全ランダム）。拠点の種類（seat）はマップの都合で 名家3・外来2・教会1・一般1
     原作のマスター：その英霊が召喚されたら、設定の確率（おまかせ50%・いつも・出さない）で決まった人物が現れる。枠が空いていなければ普通に生成 */
  const cp0={some:.5,all:1,off:0}[o.canon||CNM()],cp=cp0!=null?cp0:.5,pool=SEATS.slice(),seats=new Array(sv.length),want=new Array(sv.length);
  const svN=new Set(sv.map(i=>R[i].name)); /* 英霊として出ている人物（言峰綺礼など）は原作のマスターとして重ねて出さない */
  if(window.Masters&&Masters.canonFor)shuffle(sv.map((i,k)=>k)).forEach(k=>{const c=shuffle(Masters.canonFor(R[sv[k]].name).slice())[0];if(!c||svN.has(c.name)||Math.random()>=cp)return;const st=(Masters.P().aff.find(a=>a.name===c.aff)||{}).seat,j=pool.indexOf(st);if(j<0)return;pool.splice(j,1);seats[k]=st;want[k]=c});
  shuffle(pool);for(let k=0;k<sv.length;k++)if(!seats[k])seats[k]=pool.shift();
  const used=new Set(),ms=seats.map((st,k)=>window.Masters?(want[k]?Masters.canon(want[k],used):Masters.gen(st,used)):null);
  const homes={};Object.entries(MAP.homes).forEach(([k,v])=>homes[k]=shuffle(v.slice()));
  SV={af:{},rd:{},riv:{},rv:{},harm:0,mt:[],day:1,auto:!!o.auto,news:[],quiet:0,drop:[],me:{name:ms[0]?ms[0].name:'あなた',pos:seats[0],fate:'pair'},ps:sv.map((i,k)=>{const pos=seats[k],home=homes[pos].shift(),m=ms[k];
    return{id:k,me:k===0,m,name:m?m.name:POS[pos].title,pos,home,base:home,ws:m?m.ws:POS[pos].ws,mhp:m?m.mhp:POS[pos].mhp,c:R[i],alive:true,known:k===0,tn:k===0,kn:new Set(),tk:new Set(),iv:{},inf:0,ally:null,cs:3,hp:R[i].hp*E().OPT.hpMul,mp:R[i].mp,gl:null,serious:0,stray:0}})};
  SV.ps.forEach(p=>p.bd=bondStart(p));
  if(window.Masters&&Masters.ties)for(const t of Masters.ties()){const a=SV.ps.find(p=>p.m&&p.m.name===t.a),b=SV.ps.find(p=>p.m&&p.m.name===t.b);if(a&&b){const k=a.m.uid+'>'+b.m.uid;SV.rd[k]=(SV.rd[k]||0)+t.v}} // 原作の因縁
  const me0=SV.ps[0],mm=me0.m;
  SV.news.push(mm?`聖杯戦争が始まった。あなたは<b>${esc(mm.name)}</b>（${mm.age}歳・${esc(mm.land)}・${esc(mm.aff.name)}）。${esc(mm.bg)}。「${esc(node(me0.base).name)}」に拠点を構え、${esc(R[o.me].name)}を召喚した。${esc(mm.intro)}`
    :`聖杯戦争が始まった。あなたは${esc(PM(me0,'name'))}のマスターとして「${esc(node(me0.base).name)}」に拠点を構え、${esc(R[o.me].name)}を召喚した`);
  return day()}

/* ---------- 画面 ---------- */
function mapSVG(sel,tg){const me=meP(),W=MAP.w,H=MAP.h;
  const marks=id=>alive().filter(p=>p.base===id&&(p.me||p.known||p.ally)).map(p=>p.c.cls).join('');
  return`<svg class="map" viewBox="-10 -10 ${W+20} ${H+24}" role="img" aria-label="${esc(MAP.name)}の地図">
  ${MAP.edges.map(([a,b])=>{const A=node(a),B=node(b);return`<line x1="${A.x}" y1="${A.y}" x2="${B.x}" y2="${B.y}"/>`}).join('')}
  ${MAP.nodes.map(n=>{const m=marks(n.id),mine=me&&me.base===n.id;const t=tg&&tg.has(n.id),bt=(SV.bt||[]).includes(n.id),bq=SV.bounty!=null&&SV.ps[SV.bounty].alive&&SV.ps[SV.bounty].base===n.id&&(SV.ps[SV.bounty].known||SV.ps[SV.bounty].me),al=me&&me.ally&&me.ally.alive&&me.ally.base===n.id,fn=SV.finTold&&finalNode().id===n.id;
    return`${bt?`<text class="btx" x="${n.x-14}" y="${n.y-8}" aria-label="昨夜の戦場">⚔</text>`:''}${fn?`<text class="fnx" x="${n.x}" y="${n.y-28}">★決戦の地</text>`:''}<g class="nd k-${n.kind}${mine?' mine':''}${sel===n.id?' sel':''}${t?' tg':''}${bq?' bq':''}${al?' al':''}${fn?' fn':''}"${t?` data-n="${n.id}" role="button" tabindex="0" aria-label="${esc(n.name)}を選ぶ"`:''}>${t?`<circle class="hit" cx="${n.x}" cy="${n.y}" r="20"/>`:''}<circle cx="${n.x}" cy="${n.y}" r="${n.kind==='city'?6:9}"/>
  <text x="${n.x}" y="${n.y+21}">${esc(n.name)}</text>${m?`<text class="mk" x="${n.x}" y="${n.y-13}">${esc(m)}</text>`:''}${n.ley?`<text class="ley" x="${n.x+12}" y="${n.y+4}">${'◆'.repeat(n.ley)}</text>`:''}</g>`}).join('')}</svg>`}
const grail=()=>SV.ps.filter(p=>!p.alive).length,finalNode=()=>node(MAP.final)||MAP.nodes.filter(n=>n.kind!=='church').sort((a,b)=>b.ley-a.ley)[0];
/* 画面の開閉（朝の報せ・陣営）は localStorage に覚える */
const UIK='seihai-ui',ui=()=>{try{return JSON.parse(localStorage.getItem(UIK))||{}}catch(e){return{}}};
if(document.addEventListener)document.addEventListener('toggle',e=>{const d=e.target;if(!d||!d.dataset||!d.dataset.ui)return;const o=ui();o[d.dataset.ui]=d.open;try{localStorage.setItem(UIK,JSON.stringify(o))}catch(x){}},true);
/* 朝の報せ：種類ごとにアイコンを付け、あなたに関わる報せを目立たせる */
const NK=[[/^(宿敵|復讐|本懐|最期|因縁)：/,'因','rd'],[/^主従：|命令を拒|令呪で.*(従わせ|縛り直)/,'従','gd'],[/^(出会い|噂)：/,'会','tl'],[/^(失踪事件|昏睡事件)：|人々を攫った/,'件','rd'],[/密書|偵察|使い魔/,'偵','tl'],[/討伐令|監督役|警告/,'監','gd'],[/暗殺|傷を負|命を落|命を/,'暗','rd'],[/同盟|証文/,'盟','gd'],[/はぐれ|再契約|保護/,'契','tl'],[/夜|戦い|撃破|脱落|聖杯|退い|撤退/,'戦','rd']];
/* 報せは「今日の1件」を大きく、残りは折りたたむ（2026-12-08 作者承認の提案4）。あなたに関わる・物語が動く報せほど上に */
const NPR=n=>(/あなた/.test(n)?10:0)+(/^敗走：/.test(n)?15:0)-(/^(あなたは休息|工房を強化|拠点を「|3日間)/.test(n)?9:0)+(/討伐令|決戦/.test(n)?6:0)+(/^(宿敵|復讐|本懐|最期|因縁)：/.test(n)?5:0)+(/脱落|勝利|相打ち/.test(n)?4:0)+(/同盟|裏切|奇襲/.test(n)?3:0)+(/真名|密書/.test(n)?2:0)-(/^噂：|警告|起きなかった|おまかせ/.test(n)?3:0);
const nwP=n=>{const k=NK.find(([r])=>r.test(n))||[0,'報',''];return`<p class="nw ${k[2]}${/あなた/.test(n)?' me':''}"><i>${k[1]}</i><span>${n}</span></p>`};
const newsHTML=()=>{const L=SV.news.map((n,i)=>[n,i]).sort((a,b)=>NPR(b[0])-NPR(a[0])||a[1]-b[1]).map(([n])=>n),top=L[0],rest=L.slice(1);
  return`<details class="news pnl" data-ui="news" ${ui().news===false?'':'open'}><summary><h3>${SV.ph==='day'?'今日の出来事':'朝の報せ'}<small>${SV.day}日目 ・ ${SV.news.length}件</small></h3></summary>${SV.over?`<div class="nws all">${L.map(nwP).join('')}</div>`:`<div class="nwt">${nwP(top)}</div>${rest.length?`<details class="nwm" data-ui="nwm" ${ui().nwm?'open':''}><summary>ほかの報せ ${rest.length}件</summary><div class="nws">${rest.map(nwP).join('')}</div></details>`:''}`}</details>`};
function board(sel,tg){if(document.body)document.body.classList.add('sv');const ps=SV.ps,fate=SV.me.fate;let brk=false;const dc=p=>{if(p.alive)return'';const c=p.seen?' dead':' shatter';if(!p.seen)brk=true;p.seen=1;return c};const me=meP();
  const shp=p=>p.me||p.ally||!p.alive||(p.inf||0)>=25||SV.over;const mini=p=>{const kb=shp(p);return`<span class="rs${p.alive?'':' out'}${p.me?' me':''}${p.ally?' al':''}" title="${esc(p.me||p.tn||!p.alive?p.c.name:nm(p))}"><span class="sig${dc(p)}">${esc(p.c.cls)}</span>${p.alive&&kb?`<i style="width:${Math.round(p.hp/mx(p)*100)}%"></i>`:''}</span>`};
  $('#board').innerHTML=`<h3 style="margin:6px 0 8px">${SV.day}日目 ・ ${esc(MAP.name)} <span class="num" style="white-space:nowrap" title="聖杯が満ちると、全員が打って出る">${SV.over?'':full()?'聖杯は満ちた':`あと${DL-SV.day}夜で満ちる`}</span> <span class="num" style="white-space:nowrap" title="脱落した英霊の魂">聖杯 ${'●'.repeat(grail())}${'○'.repeat(Math.max(0,SV.ps.length-1-grail()))}</span>${SV.harm?` <span class="num" style="white-space:nowrap" title="魂食い・人攫い・結界で被害を受けた街の人々">街の被害 ${SV.harm}人</span>`:''}</h3>
  ${SV.news.length?newsHTML():''}
  ${SV.over&&fate&&fate!=='pair'?`<p class="warn">聖杯戦争は終わった。あなたの最終順位は${SV.rank||'?'}位（${ps.length}組中）</p>`:fate==='drop'?'<p class="warn">あなたはサーヴァントを失い、教会に保護されている。はぐれサーヴァントが現れれば再契約できるかもしれない</p>':fate==='dead'?'<p class="warn">あなたは命を落とした</p>':''}
  ${mapSVG(sel,tg)}
  <details class="pnl lg" data-ui="legend" ${ui().legend?'open':''}><summary class="num">地図の見かた</summary><p class="num" style="margin:2px 0 6px">◆＝霊地の強さ ・ 文字＝分かっている拠点のクラス ・ 白い輪＝あなたの拠点 ・ 金の輪＝同盟相手 ・ 赤い輪＝討伐令 ・ ⚔＝昨夜の戦場 ・ 光る輪＝選べる地点（タップ） ・ 教会は戦闘禁止 ・ ♥＝マスターの体力</p></details>
 ${me&&me.m?myCard(me):''}
  <details class="pnl ros" data-ui="roster" ${ui().roster?'open':''}><summary><b>陣営</b><span class="rsl">${ps.map(mini).join('')}</span>${me?`<span class="num">あなた HP${me.hp}/${mx(me)} ・ MP${me.mp} ・ 令呪${me.cs} ・ ${hearts(me.mhp,PM(me,'mhp'))}</span>`:''}</summary>
  <div class="roster">${ps.map(p=>{const sh=p.me||p.tn||!p.alive,kb=p.me||p.known||p.ally||p.met,kb2=p.me||p.known||p.ally,n=node(p.base);
  return`<div class="card row" style="${p.alive?'':'opacity:.7'}"><span class="sig">${esc(p.c.cls)}</span><div style="flex:1"><b>${esc(sh?p.c.name:nm(p))}</b>${p.me?' <span class="chip">あなた</span>':''}${p.ally?` <span class="chip">同盟${p.geis?'（証文）':''}${p.ally.me?'（あなた）':p.me||p.tn&&p.ally.tn?'：'+esc(p.ally.c.name):''}</span>`:''}${p.alive&&p.id===SV.bounty?' <span class="chip r">討伐令</span>':''}${p.serious?' <span class="chip">本気</span>':''}${p.stray&&p.alive&&kb?' <span class="chip r">はぐれ</span>':''}${p.alive?'':' <span class="chip r">脱落</span>'}
  <div class="num">${p.alive&&!sh?` <span class="chip">正体：${(p.inf||0)>=50?'一部判明':'不明'}</span>`:''}${p.alive&&p.warn?` <span class="chip r">警告${p.warn}</span>`:''}${p.alive&&kb?(p.stray?`マスター不在・拠点 ${kb2?esc(n.name):'不明'}`:`${esc(p.name)}${p.m&&p.m.canon?'〔原作〕':''}（${p.m?`${p.m.age}歳・`:''}${esc(PM(p,'name'))}）${hearts(p.mhp,PM(p,'mhp'))}・拠点 ${kb2?esc(n.name)+(p.ws?`（工房Lv${p.ws}）`:''):'不明'}`):p.alive?'拠点 不明':''}</div>
  ${p.m&&!p.me&&!p.stray&&p.alive&&kb?mLine(p):''}
  ${p.alive&&!sh&&(p.inf||0)>=50?`<div class="num">戦い方：${esc(styleHint(p.c))}</div>`:''}${p.alive&&!sh&&(p.inf||0)>=75?`<div class="num">宝具：${esc(npHint(p.c))}</div>`:''}
  ${p.alive&&shp(p)?`<div class="num">HP${p.hp}/${mx(p)} ・ MP${p.mp}/${p.c.mp} ・ 令呪${p.cs}</div><div class="bar hp${p.hp<mx(p)*.3?' low':''}"><i style="width:${p.hp/mx(p)*100}%"></i></div>`:''}</div></div>`}).join('')}</div>
  ${SV.drop.length?`<p class="num" style="margin-top:8px">教会に保護されたマスター：${SV.drop.map(d=>esc(d.me?(d.name==='あなた'?'あなた':d.name+'（あなた）'):d.name)).join('・')}</p>`:''}</details>`;
  if(brk)setTimeout(()=>E().snd('break'),300)}
/* マスターの人物像。あなたは全部、敵は分かった分だけ（拠点が分かれば名前・年齢・所属、情報50で性格、75か同盟で願い） */
function myCard(p){const m=p.m;return`<details class="pnl me-m" data-ui="mym" ${ui().mym===false?'':'open'}><summary><b>あなたのマスター</b>${m.canon?' <span class="chip">原作</span>':''} <span class="num">${esc(m.name)}（${m.age}歳・${esc(m.land)}・${esc(m.aff.name)}）</span></summary>
  <p class="num" style="margin:4px 0">${esc(m.aff.desc)}。${esc(m.bg)}</p>
  <p class="num" style="margin:4px 0">性格：${esc(Masters.traitTxt(m))} ・ 理念：「${esc(m.credo.t)}」 ・ 魔術：${esc(m.magic.name)}（${esc(m.magic.desc)}）${m.evil?' ・ <span class="chip r">邪悪</span>':''}</p>
  <p class="num" style="margin:4px 0">願い：${esc(m.wish.t)}</p><p class="num" style="margin:4px 0">${esc(p.c.name)}との絆：${p.bd}${p.bd<20?' <span class="chip r">離反の危機</span>':p.bd<30?' <span class="chip r">命令を拒むかも（亀裂）</span>':p.bd>=80?' <span class="chip">信頼（暗殺・襲撃に強い）</span>':''}</p><p style="margin:4px 0">${esc(m.intro)}</p>${(()=>{const r=alive().filter(q=>q!==p&&mOf(q)&&mOf(p)&&SV.riv[p.m.uid+'>'+q.m.uid]);return r.length?`<p class="num" style="margin:4px 0">宿敵・仇：${r.map(q=>esc(spk(q))).join('、')}</p>`:''})()}</details>`}
/* あなたとの関係：宣言された宿敵・復讐は常に、相手の気持ち（好意・敵視）は情報値50から */
function relChip(p){const me=meP();if(!me||!mOf(me)||!mOf(p))return'';const k=(a,b)=>a.m.uid+'>'+b.m.uid,c=[];
  if(SV.riv[k(p,me)])c.push(`<span class="chip r">${SV.rv[k(p,me)]?'あなたに復讐を誓う':'あなたを宿敵と見る'}</span>`);if(SV.riv[k(me,p)])c.push(`<span class="chip r">${SV.rv[k(me,p)]?'仇':'あなたの宿敵'}</span>`);
  if(!c.length&&((p.inf||0)>=50||p.ally===me)){const r=rel(p,me);if(r>=.35)c.push('<span class="chip">あなたに好意的</span>');else if(r<=-.2)c.push('<span class="chip r">あなたを敵視</span>')}return c.join(' ')}
function mLine(p){const m=p.m,v=p.inf||0,al=p.ally&&p.ally.me;const a=[];const rc=relChip(p);if(rc)a.push(rc);if(v>=50||al)a.push(`性格：${esc(Masters.traitTxt(m))}`);if(v>=75||al)a.push(`願い：${esc(m.wish.t)}`);
  return a.length?`<div class="num">${a.join(' ・ ')}</div>${al||v>=75?`<div class="num">${esc(m.intro)}</div>`:''}`:''}
/* 地図をタップして選ぶ：選べる地点を光らせ、押すと下の同じ選択肢を押したことにする */
async function mapAsk(title,opts,sel,cfg){const tg=new Set(opts.filter(o=>o.nd&&!o.dis).map(o=>o.nd));board(sel,tg);const bd=$('#board');
  const pick=g=>{const i=opts.findIndex(o=>o.nd===g.dataset.n&&!o.dis),b=i>=0&&$(`#ctl [data-i="${i}"]`);if(b)b.click()};
  bd.onclick=e=>{const g=e.target.closest('[data-n]');if(g)pick(g)};bd.onkeydown=e=>{const g=e.target.closest&&e.target.closest('[data-n]');if(g&&(e.key==='Enter'||e.key===' ')){e.preventDefault();pick(g)}};
  const mp=bd.querySelector('svg.map');if(mp&&mp.scrollIntoView&&!SV.auto)mp.scrollIntoView({block:'start',behavior:'smooth'});
  const r=await ask(`${title}<small class="hint">地図の光る地点をタップ（下からも選べる）</small>`,opts,cfg);bd.onclick=bd.onkeydown=null;bd.querySelectorAll('.tg').forEach(x=>{x.classList.remove('tg');['tabindex','role','data-n'].forEach(k=>x.removeAttribute(k))});return r} // 選んだ後は光を消す（観戦中に光る地点が残っていた）
const ask=(t,o,c)=>E().ask(t,o,c);

/* ---------- マスターの生死 ---------- */
function masterHit(q,d,why,by){q.mhp-=d;SV.news.push(`${why}：${esc(q.me?'あなた':mn(q))}が傷を負った（体力${Math.max(0,q.mhp)}）`);
  if(q.mhp>0)return;SV.news.push(`${esc(q.me?'あなた':mn(q))}は命を落とした。サーヴァントははぐれとなった`);if(q.m&&seen(q,by))SV.news.push(`最期：${esc(spk(q))}「${esc(Masters.line(q.m,'最期')).replace(/^「|」$/g,'')}」——願い「${esc(q.m.wish.t)}」は叶わなかった`);if(by){if(q.ally)grudge(q.ally,by,-.6);honkai(by,q)}
  if(q.me){SV.me.fate='dead';q.me=false;q.known=q.tn=true}if(q.ally){q.ally.ally=null;q.ally=null}q.stray=1;q.strayD=0;q.cs=0;q.ws=0}
function servantDown(p){if(p.ally){p.ally.ally=null;p.ally=null}if(p.stray)return;
  SV.drop.push({name:p.name,pos:p.pos,m:p.m,cs:p.cs,mhp:p.mhp,me:p.me});if(p.me)SV.me.fate='drop'}
async function strays(){for(const p of alive().filter(x=>x.stray)){p.strayD++;
    if(!(p.c.cls==='弓'&&p.strayD<=SOLO)){p.hp-=Math.round(mx(p)*.2);if(p.hp<=0){p.hp=0;p.alive=false;SV.news.push(`はぐれの${esc(nm(p))}は魔力が尽きて消えた`);continue}}
    if(!SV.drop.some(x=>x.ex!==p.c.name)||Math.random()>.6)continue;const d=shuffle(SV.drop.filter(x=>x.ex!==p.c.name)).sort((a,b)=>(b.me&&!SV.auto)-(a.me&&!SV.auto))[0];
    if(d.me&&!SV.auto){board();const r=await ask(`はぐれサーヴァント「${esc(p.c.name)}」（${esc(p.c.cls)}・HP${p.hp}/${mx(p)}）が契約を求めている。再契約する？`,[{id:'y',b:'再契約する',k:'main',s:'令呪1画を授かり、戦いに戻る'},{id:'n',b:'断る'}]);if(r!=='y'){SV.drop=SV.drop.filter(x=>x!==d||(d.no=(d.no||0)+1)<3);continue}}
    SV.drop=SV.drop.filter(x=>x!==d);Object.assign(p,{stray:0,me:!!d.me,name:d.name,pos:d.pos,m:d.m,mhp:Math.max(1,d.mhp),cs:Math.max(1,d.cs),ws:0,met:0});p.bd=bondStart(p);
    if(p.me){SV.me.fate='pair';p.known=p.tn=true;SV.ps.forEach(x=>{if(x!==p&&x.me){x.me=false;x.known=x.tn=true}})} /* 前に倒れたあなたのサーヴァントから「あなた」を外す（2組に付いていた） */SV.news.push(`${esc(d.me?'あなた':d.name)}は、はぐれの${esc(sn(p))}と再契約した`)}}
/* 昼の暗殺：マスター自ら敵マスターを狙う。成功で体力−1、失敗すると40%で返り討ち */
function assassinate(p,q){const r=35+PM(p,'asn')-q.ws*10-GD(q);learn(q,p);bond(p,-8*SVK(p).gi);
  if(Math.random()*100<r){masterHit(q,1,`${p.me?'あなた':esc(mn(p))}の暗殺`,p);grudge(q,p,-.3);return true}
  SV.news.push(`${p.me?'あなたの':'ある'}暗殺は失敗した`);if(Math.random()<.4)masterHit(p,1,'暗殺の失敗、返り討ち',q);return false}

/* ---------- 同盟・裏切り・監督役 ---------- */
const trick=p=>{if(p.m&&!p.stray)return p.m.beh.trick;const P=(window.AI&&AI.persona||{})[p.c.name]||{};return P.trick!=null?P.trick:.3};
const accept=(q,from,b=0)=>!(q.ally&&q.ally!==from)&&!isRiv(q,from)&&Math.random()<b+rel(q,from)*.4+.3+(MB(q,'social')-.5)*.3+.4*(1-q.hp/mx(q))+Math.max(ALB(from),ALB(q))-(alive().length<=3?.3:0);
function ally(a,b,geis){a.ally=b;b.ally=a;a.geis=b.geis=!!geis;learn(a,b);learn(b,a);nameIt(a,b);nameIt(b,a)}
function breakAlly(p,why){const q=p.ally;if(!q)return;p.ally=q.ally=null;p.geis=q.geis=false;if(why)SV.news.push(why)}
/* 同盟相手どうしは毎朝、知っている拠点を教え合う */
function share(){for(const p of alive().filter(x=>x.ally&&x.ally.alive)){const q=p.ally;alive().forEach(r=>{if(r===p)return;if(knows(q,r))learn(p,r);const d=(inf(q,r)-inf(p,r))/2;if(d>0)gain(p,r,d)})}} // 拠点と、情報値の差の半分を教え合う
/* CPUの外交：同盟を持ちかける（相手があなたなら尋ねる）／裏切る（姑息な性格ほど、相手が弱るほど、残りが少ないほど） */
async function diplomacy(){for(const p of shuffle(alive().filter(x=>!x.me&&!x.stray))){if(!p.alive)continue;
    if(p.ally){if(p.geis)continue;const q=p.ally,w=q.hp<mx(q)*.4?.2:0,r=.03+trick(p)*.12+w+(alive().length<=3?.25:0)+Math.max(0,-rel(p,q))*.2;
      if(Math.random()<r*(1.4-MB(p,'honor'))){grudge(q,p,-.8);bond(p,-15*SVK(p).gi);breakAlly(p,q.me?`${esc(mn(p))}が同盟を破った！ 今夜、奇襲に来るかもしれない${p.m?`——${say(p,'裏切り',q)}`:''}`:p.tn&&q.tn||SV.auto?`${esc(nm(p))}のマスターが${esc(nm(q))}との同盟を破った`:'どこかで同盟が崩れたらしい');p.betray=q}continue}
    if(alive().length<=3||Math.random()>.04+.14*MB(p,'social')+(p.hp<mx(p)*.6?.1:0))continue; // 社交的なほど同盟を持ちかける
    const c=alive().filter(q=>q!==p&&!q.ally&&!q.stray&&knows(p,q)&&p.betray!==q&&rel(p,q)>-.2).map(q=>[q,rel(p,q)+Math.random()*.4]).sort((a,b)=>b[1]-a[1]).map(x=>x[0])[0];if(!c)continue;const gs=p.cs>=2&&Math.random()<.4;
    if(c.me&&!AU()){board();const r=await ask(`${esc(mn(p))}（${esc(PM(p,'name'))}）から同盟の申し出が来た${gs?'。令呪1画を賭けた自己強制証文つき':''}${p.m?`<small class="hint">${say(p,'同盟',c)}</small>`:''}`,[{id:'y',b:'受ける',k:'main',s:gs?'証文により、互いに裏切れない（最後の2組で契約は切れる）。戦わず、拠点を教え合い、同じ地点では共闘する':'互いに戦わず、拠点の情報を教え合う。同じ地点では共闘する。裏切られることもある'},{id:'n',b:'断る'}]);
      if(r==='y'){if(gs)p.cs--;ally(p,c,gs);SV.news.push(`${esc(p.c.name)}のマスターと同盟を結んだ${gs?'（自己強制証文）':''}`)}else SV.news.push('同盟の申し出を断った');continue}
    if(accept(c,p,gs?.2:0)){if(gs)p.cs--;ally(p,c,gs);if(SV.auto||p.tn||c.tn||c.me)SV.news.push(`${esc(nm(p))}と${esc(c.me?'あなた':nm(c))}のマスターが手を組んだ${gs?"（自己強制証文）":""}`)}}}
function warnP(p,why){if(!p.alive||p.stray)return;p.warn=(p.warn||0)+1;SV.news.push(`監督役：${why}。${esc(p.me?'あなた':mn(p))}に神秘の秘匿を守るよう警告した（${p.warn}回目）`);
  if(p.warn<2)return;if(SV.bounty==null&&alive().length>3){SV.bounty=p.id;alive().forEach(q=>{if(q!==p){learn(q,p);nameIt(q,p)}});SV.news.push(`監督役が討伐令を出した：秘匿を破り続ける${esc(p.me?'あなたの'+p.c.name:p.c.name)}（拠点「${esc(node(p.base).name)}」）。討ち取った者には令呪1画`)}
  else if(p.cs>0&&SV.bounty!==p.id){p.cs--;SV.news.push(`監督役が${esc(p.me?'あなた':mn(p))}の令呪1画を剥奪した（残り${p.cs}）`)}}
/* 魂食い：一般人から魔力を吸う。MP全回復・HP25%回復。35%で監督役に知られる */
function soulEat(p){p.mp=p.c.mp;p.hp=Math.min(mx(p),p.hp+Math.round(mx(p)*.25));if(p.me)SV.news.push('サーヴァントに街の人々から魔力を吸わせた（MP全回復・HP回復）');SV.harm+=1+Math.floor(Math.random()*3);if(Math.random()<.35)warnP(p,`${p.me?'あなた':esc(sn(p))}の魂食いが発覚した`);deedReact(p,15)}
/* ---------- 段階3：主従の絆・悪事・昼の出会い ----------
   絆（p.bd 0〜100）：英霊の義（悪事を嫌う）とマスターの残酷さの食い違いで始まり、悪事・暗殺・裏切りで下がり、撃破・休息で上がる。
   30未満で義のある英霊は悪事を拒む（令呪で従わせられる）。20未満で離反（義が低ければマスターを手にかける）。80以上は英霊がマスターを守る（暗殺・留守の襲撃に強い） */
const SVK=p=>window.Masters&&Masters.svOf?Masters.svOf(p.c.name):{gi:.5,chu:.5,ki:'忠実'};
function bondStart(p){if(!p.m)return 50;if(p.m.bd0&&Masters.canonFor(p.c.name).some(c=>c.name===p.m.name))return p.m.bd0; // 原作の主従は決まった絆
  const k=SVK(p),d=Math.abs(k.gi-(1-p.m.beh.cruel));return Math.round(Math.max(15,Math.min(85,50+30*(.4-d)+10*(k.chu-.5))))}
const svSay=(p,sc)=>esc(Masters.svLine(p.c.name,sc,{m:p.m?p.m.name:'マスター'}));
const unq=t=>t.replace(/^「|」$/g,'');
const svNm=p=>p.me?p.c.name:sn(p),GD=q=>PM(q,'guard')+(q.bd>=80?10:0);
function bond(p,d){if(!p.m||p.stray||!d)return;const was=p.bd==null?50:p.bd;p.bd=Math.max(0,Math.min(100,Math.round(was+d)));
  if(was>=35&&p.bd<35&&SV.day>1&&seen(p))SV.news.push(`主従：${esc(svNm(p))}と${p.me?'あなた':'そのマスター'}の間に亀裂が走った（絆${p.bd}）`);
  if(was<80&&p.bd>=80&&seen(p))SV.news.push(`主従：${esc(svNm(p))}「${unq(svSay(p,'信頼'))}」`)}
/* 悪事への英霊の反応：義が低い英霊は面白がり、高い英霊は咎める */
function deedReact(p,sev){const k=SVK(p);if(k.gi<.25){bond(p,4);if(seen(p)&&Math.random()<.5)SV.news.push(`主従：${esc(svNm(p))}「${unq(svSay(p,'賛同'))}」`);return}
  if(p.me||SV.auto||(seen(p)&&Math.random()<.4))SV.news.push(`主従：${esc(svNm(p))}「${unq(svSay(p,'反対'))}」`);bond(p,-sev*k.gi)}
const refuses=p=>p.bd<30&&SVK(p).gi>=.5;
/* CPUの命令：拒まれたら、令呪2画以上なら1画で従わせる */
function orderCpu(p){if(!refuses(p))return true;if(p.cs>=2&&Math.random()<.6){p.cs--;bond(p,-10);if(seen(p))SV.news.push(`主従：${esc(mn(p))}が令呪で${esc(svNm(p))}を従わせた——「${unq(svSay(p,'服従'))}」`);return true}
  bond(p,-6);if(seen(p))SV.news.push(`主従：${esc(svNm(p))}がマスターの命令を拒んだ「${unq(svSay(p,'拒否'))}」`);return false}
async function orderMe(me){if(!refuses(me))return true;board();const r=await ask(`${esc(me.c.name)}が命令を拒んだ：${svSay(me,'拒否')}`,[{id:'cs',k:'atk',b:'令呪で従わせる',s:'令呪1画を使う。絆はさらに下がる',dis:me.cs<1},{id:'n',b:'諦める',s:'今日は何もしない'}]);
  if(r!=='cs'){SV.news.push(`${esc(me.c.name)}に命令を拒まれた`);return false}me.cs--;bond(me,-10);SV.news.push(`令呪で${esc(me.c.name)}を従わせた——${svSay(me,'服従')}`);return true}
/* 悪事：人攫い（工房の贄）と結界による大規模な吸収。街に被害が出る（SV.harm）。発覚すると監督役が動く */
const harmAt=(n,txt)=>{SV.harm+=n;SV.news.push(txt.replace('{n}',n))};
function kidnap(p){p.mp=p.c.mp;p.hp=Math.min(mx(p),p.hp+Math.round(mx(p)*.15));if(p.ws<3)p.ws++;const n=3+Math.floor(Math.random()*6),nd=node(p.base);
  harmAt(n,p.me?`工房の贄にするため、街の人々を攫った（{n}人。MP全回復・工房Lv${p.ws}）`:`失踪事件：「${esc(nd.name)}」の周辺で{n}人が行方不明になった`);
  if(Math.random()<.4)warnP(p,`${p.me?'あなた':esc(sn(p))}の人攫いが発覚した`);deedReact(p,25)}
function barrier(p){p.mp=p.c.mp;p.hp=mx(p);const c=shuffle(MAP.nodes.filter(n=>n.kind==='city'))[0]||node(p.base),n=20+Math.floor(Math.random()*41);
  harmAt(n,`昏睡事件：「${esc(c.name)}」一帯で{n}人が意識を失った（ガス漏れ事故として報じられた）${p.me?'——あなたの張った結界だ（HP・MP全回復）':''}`);
  if(Math.random()<.6){const who=p.me?'あなた':esc(sn(p));if(SV.bounty==null&&alive().length>3){p.warn=(p.warn||0)+2;SV.bounty=p.id;alive().forEach(q=>{if(q!==p){learn(q,p);nameIt(q,p)}});SV.news.push(`監督役が討伐令を出した：結界で街を襲った${p.me?'あなたの'+esc(p.c.name):esc(p.c.name)}（拠点「${esc(node(p.base).name)}」）。討ち取った者には令呪1画`)}else{warnP(p,`${who}の結界が発覚した`);warnP(p,`${who}の結界が発覚した`)}}
  deedReact(p,35)}
/* 離反：毎朝、絆が20未満なら。CPUは令呪で縛り直すことがある */
function leaveM(p){if(p.ally){p.ally.ally=null;p.ally=null}SV.drop.push({name:p.name,pos:p.pos,m:p.m,cs:p.cs,mhp:p.mhp,me:p.me,ex:p.c.name});if(p.me){SV.me.fate='drop';p.me=false;p.known=p.tn=true}p.stray=1;p.strayD=0;p.cs=0;p.ws=0}
function mutiny(){for(const p of alive().filter(x=>x.m&&!x.stray)){const k=SVK(p);bond(p,(k.chu-.5)*4-8*Math.max(0,Math.abs(k.gi-(1-p.m.beh.cruel))-.4));if(p.bd>=20)continue; // 忠義な英霊ほど絆が戻り、気性の合わない主従（義のある英霊と残酷なマスター、悪を好む英霊と善良なマスター）は少しずつ心が離れる
    if(!p.me&&p.cs>=1&&Math.random()<.4){p.cs--;bond(p,25);if(seen(p))SV.news.push(`主従：${esc(mn(p))}が令呪で${esc(svNm(p))}を縛り直した——「${unq(svSay(p,'服従'))}」`);continue}
    if(Math.random()>(20-p.bd)/30*(1.2-k.chu)+.05)continue;const kill=k.gi<.4&&Math.random()<.6,who=p.me?'あなた':mn(p);
    SV.news.push(`主従：${esc(svNm(p))}「${unq(svSay(p,kill?'弑逆':'離反'))}」`);
    if(kill)masterHit(p,99,`${esc(svNm(p))}がマスターを手にかけた`);else{SV.news.push(`${esc(svNm(p))}は${esc(who)}との契約を捨て、はぐれとなった`);leaveM(p)}}}
/* 昼の出会い：街でほかのマスターと出くわす。あなたは探る・誘う・挑発する・立ち去るを選ぶ（昼の行動は使わない）。CPUどうしも出会い、相性で打ち解けたり険悪になったりする */
const meetPlace=()=>shuffle(MAP.nodes.filter(n=>n.kind==='city'))[0]||shuffle(MAP.nodes.filter(n=>n.kind!=='church'&&n.kind!=='manor'))[0]||MAP.nodes[0]; // 人目のある街なかで出くわす
async function meetMe(me){const q=shuffle(alive().filter(x=>!x.me&&!x.stray&&x.m&&x!==me.ally))[0];if(!q)return;const pl=meetPlace();q.met=1;gainMe(q,10);gain(q,me,10);board();
  const r=await ask(`昼、「${esc(pl.name)}」で、ひとりの人物と目が合った——${esc(q.m.name)}（${q.m.age}歳・${esc(q.m.aff.name)}）。手の甲に令呪が見える<small class="hint">${say(q,'出会い',me)}</small>`,[
    {id:'probe',ic:'探',b:'探りを入れる',s:'言葉を交わしながら相手を探る。うまくいけば拠点も分かる'},
    {id:'ally',ic:'盟',b:'手を組もうと持ちかける',s:me.ally?'すでに同盟相手がいる':q.ally?'相手はほかの組と同盟中らしい':'その場で同盟を持ちかける（受けてもらいやすい）',dis:!!me.ally||!!q.ally},
    {id:'taunt',ic:'挑',b:'挑発する',k:'atk',s:'怒らせて手の内を深く探る。恨まれ、こちらの拠点を突き止められることもある'},
    {id:'go',ic:'去',b:'立ち去る',s:'何もせず別れる'}],{cls:'cards'});const L=SV.mt,who=`${esc(q.m.name)}（${esc(mn(q))}）`;
  if(r==='probe'){const g=gainMe(q,20);let b='';if(Math.random()<.35+(1-MB(q,'caution'))*.3){learn(me,q);b=`。拠点は「${esc(node(q.base).name)}」と突き止めた`}L.push(`出会い：「${esc(pl.name)}」で${who}を探った${g}${b}`)}
  if(r==='ally'){const ok=accept(q,me,.1);if(ok)ally(me,q,false);L.push(`出会い：「${esc(pl.name)}」で${who}に同盟を持ちかけた——${say(q,ok?'同盟':'拒絶',me)}${ok?'。同盟を結んだ':''}`)}
  if(r==='taunt'){grudge(q,me,-.3);const g=gainMe(q,30);let b='';if(Math.random()<.5){learn(q,me);b='。尾行され、拠点を知られたかもしれない'}L.push(`出会い：「${esc(pl.name)}」で${who}を挑発した——${say(q,'挑発',me)}${g}${b}`)}
  if(r==='go')L.push(`出会い：「${esc(pl.name)}」で${who}とすれ違った`)}
function cpuMeet(){if(Math.random()>.35)return;const [a,b]=shuffle(alive().filter(x=>!x.me&&!x.stray&&x.m));if(!b||a.ally===b)return;const pl=meetPlace(),r=(rel(a,b)+rel(b,a))/2;
  gain(a,b,10);gain(b,a,10);let t='言葉を交わしたらしい';const ka=a.m.uid+'>'+b.m.uid,kb=b.m.uid+'>'+a.m.uid;
  if(r>.15){SV.rd[ka]=(SV.rd[ka]||0)+.1;SV.rd[kb]=(SV.rd[kb]||0)+.1;if(MB(a,'social')>.55){learn(a,b);learn(b,a)}t='打ち解けたらしい'}
  else if(r<-.15){grudge(a,b,-.15);grudge(b,a,-.15);t='険悪な空気になったらしい'}
  if(seen(a,b))SV.news.push(`噂：${esc(spk(a))}と${esc(spk(b))}が「${esc(pl.name)}」で出くわし、${t}`)}
/* 監督役：3日目以降、最も強い組に討伐令。討ち取った組に令呪1画 */
function overseer(){if(SV.bounty!=null&&SV.ps[SV.bounty].alive)return;SV.bounty=null;if(SV.day<3||alive().length<=3||Math.random()>.25)return;
  const t=alive().filter(p=>!p.stray).sort((a,b)=>(b.kills||0)-(a.kills||0)||b.hp/mx(b)-a.hp/mx(a))[0];if(!t)return;SV.bounty=t.id;alive().forEach(p=>{if(p!==t){learn(p,t);nameIt(p,t)}});
  SV.news.push(`監督役が討伐令を出した：${esc(t.me?'あなたの'+t.c.name:t.c.name)}（拠点「${esc(node(t.base).name)}」）。討ち取った者には令呪1画`)}

/* ---------- 昼 ---------- */
/* 昼は「今日の機会」3枚（2026-12-08 作者承認の提案2）：その日の状況から2枚＋「備える」（休息か工房）。ほかの行動は「ほかの行動」から。
   カードには内部の数字ではなく、今夜の戦いで何が変わるかを書く */
function todayCards(me,tg,reach2,movable,foes){const C=[],J=()=>Math.random()*8,sc=me.scd||{};
  if(me.bd<35&&me.cs>=1)C.push({p:100,act:'bind',ic:'令',k:'atk',b:'令呪で縛り直す',s:`${esc(me.c.name)}の心が離れかけている（絆${me.bd}）。令呪1画で繋ぎ止める`});
  const at=tg.slice().sort((a,b)=>isRiv(me,b)-isRiv(me,a)||a.mhp-b.mhp)[0];
  if(at){const r=Math.max(5,35+PM(me,'asn')-at.ws*10-PM(at,'guard'));C.push({p:(at.mhp<=1||isRiv(me,at)?60:28)+J(),act:'asn',t:String(at.id),ic:'暗',k:'atk',b:`${esc(sn(at))}のマスターを暗殺`,s:`体力${hearts(at.mhp,PM(at,'mhp'))}・成功率${r}%。主を失えばサーヴァントは弱っていく。失敗すると返り討ちも`})}
  const al=!me.ally&&alive().length>3&&foes.filter(q=>q.known&&!q.stray&&!q.ally&&!isRiv(q,me)).sort((a,b)=>rel(b,me)-rel(a,me))[0];
  if(al)C.push({p:30+(me.hp<mx(me)*.5?20:0)+J(),act:'ally',t:String(al.id),gk:'n',ic:'盟',b:`${esc(sn(al))}と手を組む`,s:`受けてもらえれば互いに戦わず、知っている拠点を教え合う${rel(al,me)>=.35?'。相手はあなたに好意的':''}`});
  const un=shuffle(reach2.filter(n=>n.kind!=='church'&&!alive().some(q=>q.base===n.id&&(q.me||q.known||q===me.ally))&&!(sc[n.id]>=SV.day-3)))[0];
  if(un)C.push({p:(foes.some(q=>q.known&&!q.stray)?25:55)+J(),act:'scout',t:un.id,ic:'偵',b:`「${esc(un.name)}」を偵察`,s:'誰の拠点か分かれば、今夜その相手を狙える'});
  const dq=tg.filter(q=>!q.tn&&(q.inf||0)<100).sort((a,b)=>(a.inf||0)-(b.inf||0))[0];
  if(dq)C.push({p:22+J(),act:'scout',t:dq.base,ic:'探',b:`${esc(sn(dq))}を詳しく探る`,s:`今は「${ivName(dq.inf||0)}」まで。戦い方や宝具が分かると、勝ち目が読みやすくなる`});
  const mv=movable.filter(n=>n.ley>node(me.base).ley).sort((a,b)=>b.ley-a.ley)[0];
  if(mv)C.push({p:14+J(),act:'mv',t:mv.id,ic:'移',b:`霊地の強い「${esc(mv.name)}」へ移る`,s:'毎朝のMPの戻りが増える。工房はLv0からやり直し'});
  if(MB(me,'cruel')>=.6&&(me.mp<me.c.mp*.5||me.hp<mx(me)*.5))C.push({p:35+J(),act:'evil',t:evilKind(me),ic:'外',k:'atk',b:EVK[evilKind(me)][0],s:`${EVK[evilKind(me)][1]}。${esc(me.c.name)}は${SVK(me).gi<.25?'喜ぶだろう':SVK(me).gi>=.5?'嫌がるだろう':'いい顔はしない'}`});
  const low=me.hp<mx(me)*.6||me.mp<me.c.mp*.5||me.mhp<PM(me,'mhp'),pr=low||me.ws>=3?{act:'rest',ic:'休',b:'休んで立て直す',s:'HPとMPが大きく戻り、マスターの体力も1戻る'}:{act:'ws',ic:'工',b:'工房を固める',s:`拠点で迎え撃つ時の守りが堅くなり、暗殺もされにくくなる（Lv${me.ws}→${me.ws+1}）`};
  const Q=C.sort((a,b)=>b.p-a.p).filter((x,i,A)=>A.findIndex(y=>y.act===x.act)===i).slice(0,2).concat([pr]);return Q.map((x,i)=>({...x,id:'q'+i}))}
/* 外道の策は1つにまとめ、中身はマスターの残酷さと状態で決まる（2026-12-08 提案8） */
const EVK={eat:['魂食い','街の人々から魔力を吸う：MP全回復・HP25%。35%で発覚し警告'],kid:['人攫い（工房の贄）','MP全回復・HP15%・工房Lv+1。数人が行方不明になる。40%で発覚し警告'],bar:['結界で街を呑む','HP・MP全回復。数十人が倒れる。60%で発覚し、即座に討伐令']};
const evilKind=p=>{const c=MB(p,'cruel');return c>=.75&&p.hp<mx(p)*.6?'bar':c>=.6&&p.ws<3?'kid':'eat'};
async function day(){SV.ph='am';if(end())return;const al=alive();
  al.filter(p=>!p.stray).forEach(p=>recover(p,.1,.1+node(p.base).ley*.1));
  await strays();if(end())return;mutiny();if(end())return;share();overseer();await diplomacy();rivals();servTies();cpuMeet();SV.mt=[];
  al.filter(p=>p.alive&&LET(p)&&!p.stray).forEach(p=>{const u=shuffle(alive().filter(q=>q!==p&&!(knows(p,q)&&knowsName(p,q))))[0];if(u){learn(p,u);if(p.me){const g=gainMe(u,50);SV.news.push(`監督役からの密書：${esc(sn(u))}の拠点は「${esc(node(u.base).name)}」${g}`)}else gain(p,u,50)}}); /* 密書は拠点＋情報値50 */
  const me=meP();
  if(SV.omk>0){SV.omk--;const why=!me?'':me.hp<mx(me)*.5?'HPが半分を切った':me.mhp<=1?'マスターの体力が残り1':SV.bounty===me.id?'あなたに討伐令が出た':alive().length<=2?'残り2騎になった':'';
    if(!me)SV.omk=0;else if(why){SV.omk=0;SV.news.push(`${why}ので、おまかせを止めた`)}else if(!SV.omk)SV.news.push('おまかせの3日間が終わった')}
  if(me&&!AU()&&Math.random()<.25)await meetMe(me);
  if(me&&!AU()){board();const foes=alive().filter(p=>!p.me&&p!==me.ally),reach2=within(me.base,2),movable=within(me.base,MV(me)).filter(n=>canBase(me,n)),d=dist(me.base);
    const tg=foes.filter(q=>q.known&&!q.stray&&d[q.base]<=2);
    const BK={id:'__back',b:'やめる',s:'行動を選び直す'};let id,t,gk,full=0;const wh=me.mhp<=1?'<p class="warn">マスターの体力が残り1。暗殺や留守の襲撃で命を落とす。「休息」で回復できる</p>':'';
    for(;;){board();
    if(!full){const Q=todayCards(me,tg,reach2,movable,foes),r=await ask(`${SV.day}日目・昼：今日の機会`,Q.concat([{id:'__all',ic:'他',b:'ほかの行動',s:'すべての行動から選ぶ'}]),{cls:'cards',coach:'day',head:wh});
      if(r==='__all'){full=1;continue}const q=Q.find(x=>x.id===r);id=q.act;t=q.t;gk=q.gk;break}
    id=await ask(`${SV.day}日目・昼：マスターの行動を1つ選ぶ`,[{id:'__q',esc:1,ic:'戻',b:'今日の機会に戻る',s:'3枚のカードから選ぶ'},
      {id:'scout',ic:'偵',b:'使い魔で偵察',s:'2マス先までの地点を1つ調べ、そこを拠点にする組を見つけ、手の内も少し分かる（まれに真名まで）'},
      {id:'rest',ic:'休',b:'休息',s:'HPを最大の40%、MPを60%、マスターの体力を1回復'},
      {id:'ws',ic:'工',b:'工房を強化',s:`拠点での防衛戦で装甲+2/Lv（キャスターは+4）。暗殺もされにくくなる。今Lv${me.ws}`,dis:me.ws>=3},
      {id:'mv',ic:'移',b:'拠点を移す',s:movable.length?`移れる先：${movable.map(n=>n.name).join('・')}（工房はLv0から）`:'移れる拠点がない',dis:!movable.length},
      {id:'asn',ic:'暗',b:'敵マスターを暗殺',k:'atk',s:tg.length?'2マス先までの、拠点の分かっている敵マスターを狙う。失敗すると返り討ちに遭うことも':'狙える相手がいない（偵察で拠点を突き止める）',dis:!tg.length},
      {id:'evil',ic:'外',b:'外道の策',k:'atk',s:`街の人々を糧にする（魂食い・人攫い・結界）。監督役に知られれば警告や討伐令。${esc(me.c.name)}は${SVK(me).gi<.25?'喜ぶだろう':SVK(me).gi>=.5?'嫌がるだろう':'いい顔はしない'}`},
      ...(me.bd<35&&me.cs>=1?[{id:'bind',ic:'令',b:'令呪で縛り直す',k:'atk',s:`離反しかけている${esc(me.c.name)}を令呪1画で繋ぎ止める（絆+25。今${me.bd}）`}]:[]),
      {id:'betray',ic:'裏',b:'同盟を破って奇襲',k:'atk',s:me.geis?'自己強制証文により裏切れない':me.ally?`今夜、${esc(me.ally.c.name)}の拠点「${esc(node(me.ally.base).name)}」を奇襲する（先攻・相手は最初の被弾まで回避−20）`:'同盟相手がいない',dis:!me.ally||me.geis},
      {id:'ally',ic:'盟',b:'同盟を持ちかける',s:'正体の分かっている相手と。成功すれば互いに戦わない。最後の2組で決裂',dis:!!me.ally||!foes.some(p=>p.known&&!p.stray&&!p.ally)}],{cls:'cards',coach:'day',head:wh});t=null;if(id==='__q'){full=0;continue}
    if(id==='scout')t=await mapAsk('どこを偵察する？',reach2.filter(n=>n.kind!=='church').map(n=>({id:n.id,nd:n.id,b:esc(n.name),s:esc(n.tip)})).concat([BK]));
    else if(id==='mv')t=await mapAsk('どこへ移る？',movable.map(n=>({id:n.id,nd:n.id,b:esc(n.name),s:`霊地${'◆'.repeat(n.ley)||'なし'} ・ ${esc(n.tip)}`})).concat([BK]));
    else if(id==='asn')t=await mapAsk('誰を狙う？',tg.map(q=>({id:String(q.id),nd:q.base,k:'atk',b:`${esc(q.c.name)}のマスター`,s:`${esc(PM(q,'name'))}・体力${hearts(q.mhp,PM(q,'mhp'))}・工房Lv${q.ws}・成功率${Math.max(5,35+PM(me,'asn')-q.ws*10-PM(q,'guard'))}%`})).concat([BK]));
    else if(id==='ally'){t=await ask('誰に同盟を持ちかける？',foes.filter(p=>p.known&&!p.stray).map(p=>({id:String(p.id),b:esc(sn(p)),dis:!!p.ally,s:p.ally?'ほかの組と同盟中':`${esc(PM(p,'name'))}・HP${p.hp}/${mx(p)}`})).concat([BK]));
      if(t!=='__back')gk='n';if(0){gk=await ask('どんな同盟にする？',[{id:'n',b:'口約束の同盟',s:'裏切られることもある'},{id:'g',b:'令呪1画を賭けて自己強制証文を結ぶ',s:'互いに裏切れない（最後の2組で切れる）。受けてもらいやすい（+20%）',dis:me.cs<1},BK]);if(gk==='__back')t='__back'}}
    else if(id==='evil'){t=evilKind(me);t=await ask(`外道の策：${EVK[t][0]}`,[{id:t,k:'atk',b:'実行する',s:EVK[t][1]},BK])}
    else if(id==='betray')t=await ask(`${esc(me.ally.c.name)}のマスターとの同盟を破る？`,[{id:'y',k:'atk',b:'同盟を破って奇襲する',s:'今夜、相手の拠点を奇襲する。元には戻せない'},BK]);
    if(t!=='__back')break}
    SV.news=[];SV.ph='day';
    SV.news.push(...SV.mt);SV.mt=[];
    if(id==='rest'){recover(me,.4,.6);me.mhp=Math.min(PM(me,'mhp'),me.mhp+1);bond(me,5);SV.news.push(`あなたは休息し、${esc(me.c.name)}と語らった`)}
    if(id==='bind'){me.cs--;bond(me,25);SV.news.push(`令呪で${esc(me.c.name)}を縛り直した——${svSay(me,'服従')}`)}
    if(id==='omk'){SV.omk=3;SV.news.push('3日間、行動をCPUに任せた')}
    if(id==='ws'){me.ws++;SV.news.push(`工房を強化した（Lv${me.ws}）`)}
    if(id==='scout'){const q=baseAt(t);
      if(q&&q!==me){learn(me,q);const sp=Math.random()<SCSP,was=q.tn;const g=sp?(nameIt(me,q),''):gainMe(q,SCV()+(me.m?me.m.sc:0));SV.news.push(`偵察：「${esc(node(t).name)}」は${esc(sn(q))}（${q.stray?'マスター不在のはぐれ':esc(PM(q,'name'))}）の拠点${sp&&!was?`。使い魔が決定的な場面を見た——真名は${esc(q.c.name)}！`:g}`)}else{SV.news.push(`偵察：「${esc(node(t).name)}」に拠点を構える者はいない`);(me.scd=me.scd||{})[t]=SV.day}}
    if(id==='mv'){me.base=t;me.ws=0;SV.news.push(`拠点を「${esc(node(t).name)}」へ移した`)}
    if(id==='asn'){assassinate(me,SV.ps[+t])}
    if(id==='evil'&&await orderMe(me)){if(t==='eat')soulEat(me);if(t==='kid')kidnap(me);if(t==='bar')barrier(me)}
    if(id==='betray'){const q=me.ally;grudge(q,me,-.8);bond(me,-15*SVK(me).gi);breakAlly(me,`${esc(q.c.name)}のマスターとの同盟を破った`);me.betray=q}
    if(id==='ally'){const q=SV.ps[+t];
      const ok=accept(q,me,gk==='g'?.2:0);if(gk==='g')me.cs--;const ln=q.m?`——${esc(spk(q))}${say(q,ok?'同盟':'拒絶',me)}`:'';if(ok){ally(me,q,gk==='g');SV.news.push(`${esc(sn(q))}のマスターと同盟を結んだ${gk==='g'?'（自己強制証文）':''}${ln}`)}else SV.news.push(`${esc(sn(q))}のマスターは同盟を断った${gk==='g'?'（令呪は失われた）':''}${ln}`)}}
  else if(!(me&&SV.omk>0)){if(!SV.auto&&!SV.skip){board();const r=await ask(`${SV.day}日目：あなたは戦いを見守っている`,[{id:'n',b:'次の日へ',k:'main'},{id:'s',b:'決着まで飛ばす'}]);if(r==='s')SV.skip=1}SV.news=SV.news.filter(n=>/はぐれ|再契約|消えた|密書/.test(n)&&!/命を落とした/.test(n));SV.ph='day'}
  alive().filter(p=>(!p.me||AU())&&!p.stray).forEach(cpuDay);
  return night()}
function cpuDay(p){if(!p.alive||p.stray)return;const om=p.me&&!SV.auto;/* おまかせ中のあなたの組は、暗殺・魂食いをしない *//* 悪事：残酷なマスターほど。人攫い・結界は残酷0.6／0.75以上。とても残酷なら警告を受けても続ける */const cr=MB(p,'cruel'),wok=(p.warn||0)<1||cr>=.75;
  if(!om&&cr>=.6&&wok&&(p.hp<mx(p)*.7||p.mp<p.c.mp*.6)&&Math.random()<(cr-.45)*.8*(1.2-MB(p,'honor'))){const big=cr>=.75&&p.hp<mx(p)*.6&&Math.random()<.5;if(orderCpu(p)){big?barrier(p):kidnap(p)}return}
  if(!om&&p.mp<p.c.mp*.5&&wok&&Math.random()<cr*.6*(1.2-MB(p,'honor'))){if(orderCpu(p))soulEat(p);return}if(p.hp<mx(p)*(.3+.4*MB(p,'caution'))||p.mp<p.c.mp*.3||p.mhp<PM(p,'mhp')-1){recover(p,.4,.6);p.mhp=Math.min(PM(p,'mhp'),p.mhp+1);bond(p,3);if(om)SV.news.push('（おまかせ）休息した');return}
  const r=Math.random(),d=dist(p.base),tg=alive().filter(q=>q!==p&&q!==p.ally&&!q.stray&&knows(p,q)&&d[q.base]<=2).sort((a,b)=>rel(p,a)-rel(p,b))[0];
  if(!om&&tg&&r<(p.m?(p.m.beh.honor>.85?0:.02+.18*(1-p.m.beh.honor)+(p.m.asn>=20?.07:0)+(isRiv(p,tg)?.08:0)):p.pos==='seido'?.25:.1)){assassinate(p,tg);return} // 誇り高いマスターは暗殺しない
  if(r<.45){const t=shuffle(within(p.base,2).filter(n=>n.kind!=='church'))[0],q=t&&baseAt(t.id);let g='';if(q&&q!==p){learn(p,q);if(Math.random()<SCSP)nameIt(p,q);else if(om)g=gainMe(q,SCV()+(p.m?p.m.sc:0));else gain(p,q,SCV()+(p.m?p.m.sc:0))}if(om&&t)SV.news.push(q&&q!==p?`（おまかせ）偵察：「${esc(t.name)}」は${esc(sn(q))}の拠点${g}`:`（おまかせ）偵察：「${esc(t.name)}」に拠点を構える者はいない`)}
  else if(r<.75&&p.ws<3){p.ws++;if(om)SV.news.push(`（おまかせ）工房を強化した（Lv${p.ws}）`)}
  else{const b=within(p.base,MV(p)).filter(n=>canBase(p,n)&&n.ley>node(p.base).ley)[0];if(b){p.base=b.id;p.ws=0;if(om)SV.news.push(`（おまかせ）拠点を「${esc(b.name)}」へ移した`)}else if(p.ws<3){p.ws++;if(om)SV.news.push(`（おまかせ）工房を強化した（Lv${p.ws}）`)}}}

/* ---------- 夜 ---------- */
function cpuDest(p){if(p.betray&&p.betray.alive){p.amb=p.betray;p.betray=null;return p.amb.base}p.betray=null;
  if(!full()&&p.hp<mx(p)*(.35+.3*MB(p,'caution'))&&!p.stray)return p.base;const P=(window.AI&&AI.persona||{})[p.c.name]||{},sa=P.agg!=null?P.agg:.5,agg=p.m&&!p.stray?(sa+p.m.beh.agg)/2:sa; // 夜の出撃はサーヴァントとマスターの好戦性の平均
  if(!full()&&Math.random()>(.3+.5*agg)*(SV.day<=2?.35:SV.day===3?.6:1)+(alive().length<=3?.3:0)+(p.stray?.3:0)+(SV.day>=DL-2?.25:0))return p.base;const d=dist(p.base);
  const sc=q=>q.hp/mx(q)+d[q.base]*.15-(q.id===SV.bounty?.4:0)+rel(p,q)*.4,tg=alive().filter(q=>q!==p&&q!==p.ally&&knows(p,q)&&d[q.base]<=reach()&&node(q.base).kind!=='church').sort((a,b)=>sc(a)-sc(b))[0];if(tg)return tg.base;
  const pt=shuffle(within(p.base,2).filter(n=>n.kind!=='church'&&!baseAt(n.id)))[0];return pt?pt.id:p.base}
/* 夜は「場所」ではなく「相手」を選ぶ（2026-12-08 作者承認の提案3）。知っている敵ごとのカードに勝ち目の目安・討伐令・因縁を出す。
   勝ち目は、あなたに見えている範囲（情報値25でHP）だけで出す目安：HPの割合の差−相手の工房Lv×8%。
   真名を知っていれば、1対1の相性（js/matchup.js、tools/matchup.js で作る）も足す：（勝率−50%）×0.8（2026-12-08 満タンのヘラクレスにも「五分」と出ていた） */
function odds(me,q){if(!(q.tn||(q.inf||0)>=25))return['不明','相手の力量がまだ分からない（偵察・出会いで分かる）'];
  const mu=q.tn&&window.MATCHUP&&MATCHUP[me.c.name]?MATCHUP[me.c.name][q.c.name]:null,r=me.hp/mx(me)-q.hp/mx(q)-q.ws*.08+(mu!=null?(mu-50)/100*.8:0);
  const af=mu==null?'':mu>=60?'・相性は有利':mu<=40?'・相性は不利':'・相性は互角';
  return r>=.2?['高い','こちらが優勢'+af]:r>-.15?['五分','互角'+af]:['低い','相手が優勢'+af]}
async function nightPick(me){const d=dist(me.base),R=reach(),rch=n=>n&&d[n.id]>0&&d[n.id]<=R&&n.kind!=='church';
  const home={id:me.base,nd:me.base,ic:'守',b:`拠点「${esc(node(me.base).name)}」で迎え撃つ`,s:`工房Lv${me.ws}の守りで戦える。来なければ戦いは起きない`};
  const away=me.mhp<=2?`留守にすると、マスター（体力${me.mhp}）が襲われるかもしれない`:'拠点を空ける（工房の守りはない）';
  const foe=alive().filter(q=>!q.me&&q!==me.ally&&q.known&&rch(node(q.base))).sort((a,b)=>(b.id===SV.bounty)-(a.id===SV.bounty)||a.hp/mx(a)-b.hp/mx(b)).map(q=>{const [o,ot]=odds(me,q),rc=relChip(q);
    return{id:q.base,nd:q.base,k:'atk',ic:esc(q.c.cls),b:`${esc(sn(q))}を攻める`,s:`勝ち目：<b>${o}</b>（${ot}）${q.ws?` ・ 相手の工房Lv${q.ws}`:''}${q.id===SV.bounty?' ・ <span class="chip r">討伐令：倒せば令呪1画</span>':''}${rc?' ・ '+rc:''}<br>${away}`}});
  const unk=shuffle(MAP.nodes.filter(n=>rch(n)&&!alive().some(q=>q.base===n.id&&(q.known||q===me.ally||q.me))));
  const pat=unk[0]?[{id:unk[0].id,nd:unk[0].id,ic:'巡',b:`「${esc(unk[0].name)}」を見回る`,s:`まだ誰の拠点か分からない地点。敵に出くわすかもしれない ・ ${away}`}]:[];
  const mapO={id:'__map',ic:'地',b:'地図で行き先を選ぶ',s:'同盟相手の拠点・ほかの地点へ'};
  if(full()&&foe.length){home.dis=true;home.s='聖杯が満ちた。拠点に籠ることは許されない'}
  const id=await mapAsk(`${SV.day}日目・夜：今夜はどうする？`,[home,...foe,...pat,mapO],undefined,{cls:'cards',coach:'night',head:foe.length?'':'<p class="num">攻められる相手をまだ知らない。偵察や出会いで拠点を突き止めると、ここに出る</p>'});
  if(id!=='__map'){board(id);return id}
  const opts=[home].concat(MAP.nodes.filter(rch).map(n=>{const q=baseAt(n.id);return{id:n.id,nd:n.id,k:q&&q.known&&q!==me.ally?'atk':'',b:`${esc(n.name)}へ出撃`,s:q&&(q.known||q===me.ally)?(q===me.ally?'同盟相手の拠点':`${esc(sn(q))}の拠点を攻める（相手に工房Lv${q.ws}の守り）`):esc(n.tip)}}));
  const r=await mapAsk(`${SV.day}日目・夜：サーヴァントをどこへ向かわせる？`,opts,undefined,{head:me.mhp<=2?`<p class="warn">マスターの体力が残り${me.mhp}。拠点を離れて留守を襲われると体力−2</p>`:''});board(r);return r}
async function night(){const al=alive(),me=meP();let mine=me&&me.base;const fin=al.length===2?finalNode():null;
  if(!fin&&full()&&!SV.fullTold){SV.fullTold=1;alive().forEach(p=>alive().forEach(q=>q!==p&&learn(p,q)));SV.news.push(`${SV.day}日目・夜：聖杯が満ちた——監督役が告げる。「今宵より、拠点に籠ることは許されない」。全マスターの拠点が知れ渡り、すべてのサーヴァントが打って出る`)}
  if(fin&&!SV.finTold){SV.finTold=1;SV.news.push(`残り2騎。聖杯は満ちようとしている——監督役が最後の決戦の地を告げた：「${esc(fin.name)}」`)}
  if(fin){if(me&&!AU()){board(fin.id);await ask(`${SV.day}日目・夜：最後の決戦`,[{id:'n',b:`「${esc(fin.name)}」へ向かう`,k:'atk',s:'聖杯を賭けた最後の戦い。退くことはできない'}])}al.forEach(p=>p.dest=fin.id)}
  else if(me&&!AU())mine=await nightPick(me);
  if(me&&!AU()&&me.betray){me.amb=me.betray.alive?me.betray:null;me.betray=null;if(me.amb)mine=me.amb.base}
  if(!fin)al.forEach(p=>p.dest=p.me&&!AU()?mine:p.me&&!SV.auto?p.base:cpuDest(p)); /* おまかせ中の夜は拠点で迎え撃つ */
  if(!fin)for(const p of al.filter(x=>x.ally&&(!x.me||SV.auto)&&x.dest===x.base&&x.hp>=mx(x)*.5)){const q=p.ally,t=baseAt(q.dest);if(q.dest!==q.base&&t&&t!==p&&Math.random()<.5+rel(p,q)*.3)p.dest=q.dest} // 同盟相手の出撃に加勢
  const pairs=[],used=new Set(),ok=(x,y)=>x!==y&&x.ally!==y&&!used.has(x)&&!used.has(y);
  for(const n of MAP.nodes){if(n.kind==='church')continue;const g=shuffle(al.filter(p=>p.dest===n.id));if(g.length<2)continue;
    const def=g.find(p=>p.base===n.id);if(def){const at=g.find(q=>q!==def&&q.amb===def&&ok(def,q))||g.find(q=>q!==def&&ok(def,q));if(at){pairs.push([at,def,n]);used.add(at);used.add(def)}}
    for(const p of g){if(used.has(p))continue;const q=g.find(x=>ok(p,x));if(q){pairs.push([p,q,n]);used.add(p);used.add(q)}}}
  for(const p of al.filter(x=>!used.has(x)&&x.dest!==x.base)){const q=baseAt(p.dest);if(q&&q!==p&&ok(p,q)){pairs.push([p,q,node(p.dest)]);used.add(p);used.add(q);q.back=1}} // 拠点を攻められた組は戻って迎え撃つ
  /* パーティー戦：同じ地点にいる同盟相手は、その戦いに加わる（2対1・2対2） */
  const teams=pairs.map(([x,y,n])=>{const T=[[x],[y]];let ch=1;while(ch){ch=0;for(const p of al){if(used.has(p)||p.dest!==n.id)continue;
      for(const k of [0,1])if(T[k].some(q=>q.ally===p)&&!T[1-k].some(q=>q.ally===p)){T[k].push(p);used.add(p);ch=1;break}}}return[T[0],T[1],n,x,y]});
  /* 主が他所で戦っている拠点に乗り込んだサーヴァントは、マスターを直接狙う（工房Lvごとに−10%） */
  const raids=al.filter(p=>!used.has(p)&&p.dest!==p.base).map(p=>[p,baseAt(p.dest)]).filter(([p,q])=>q&&q!==p&&q!==p.ally&&used.has(q)&&!q.stray&&q.dest!==q.base); // 主が拠点で迎え撃っている時は留守ではない
  const hasMe=t=>t[0].concat(t[1]).some(p=>p.me);teams.sort((u,v)=>hasMe(u)-hasMe(v));
  const nms=T=>T.map(p=>esc(nm(p))).join('・'),dead=T=>T.filter(p=>!p.alive);
  SV.bt=teams.map(t=>t[2].id).concat(raids.map(([p])=>p.dest));
  for(const [A,B,n,x,y] of teams){const am=x.amb===y?x:y.amb===x?y:null;await fight(A,B,n,am);if(am)SV.news.push(`${SV.day}日目・夜：${esc(nm(am))}が元同盟相手を奇襲した`);
    const da=dead(A),db=dead(B),out=da.concat(db),party=A.length+B.length>2;
    SV.news.push(`${SV.day}日目・夜「${esc(n.name)}」：${y.back?'（拠点へ引き返して迎撃）':''}${party?'共闘——':''}${nms(A)} 対 ${nms(B)} → ${da.length===A.length&&db.length===B.length?'相打ち':db.length===B.length?`${nms(A.filter(p=>p.alive))}の勝利`:da.length===A.length?`${nms(B.filter(p=>p.alive))}の勝利`:'決着つかず、両者退いた'}${out.length?`。${nms(out)}は脱落`:''}`);x.back=y.back=0}
  al.forEach(p=>p.amb=null);
  if(SV.skm&&!SV.auto){const t=SV.skm;SV.skm=null;board();await ask(t,[{id:'n',b:'拠点へ戻る',k:'main',s:'戦いの手応えから、相手の手の内が少し分かった'}])}
  while(SV.upq>0&&!SV.auto){SV.upq--;const me2=SV.ps.find(p=>p.me&&p.alive);if(!me2)break;board();const L=shuffle(UPS.filter(u=>!u.ok||u.ok(me2)).slice()).slice(0,3);const r=await ask(`撃破——${esc(me2.c.name)}の霊基が高まる。1つ選ぶ`,L.map(u=>({id:u.id,b:u.b,s:u.s})));upApply(me2,r)}
  if(SV.fl&&!SV.auto){const t=SV.fl;SV.fl=null;board();await ask(t,[{id:'n',b:'拠点へ逃げ帰る',k:'main',s:'次はもう逃げられない'}])}
  for(const [p,q] of raids){if(!p.alive||!q.alive||q.stray)continue;learn(q,p);if(Math.random()*100<70-q.ws*10-GD(q)){masterHit(q,2,`${esc(nm(p))}が主の留守の「${esc(node(q.base).name)}」を襲撃`,p);grudge(q,p,-.3)}else SV.news.push(`${esc(nm(p))}が「${esc(node(q.base).name)}」を襲ったが、工房の守りに阻まれた`)}
  if(!pairs.length&&!raids.length){SV.news.push(`${SV.day}日目・夜：戦いは起きなかった`);if(SV.day>=3&&++SV.quiet>=(SV.day>=DL-2?1:2)){SV.quiet=0;alive().forEach(p=>alive().forEach(q=>q!==p&&learn(p,q)));SV.news.push('監督役が全マスターの拠点を通達した。戦いを促している')}}else SV.quiet=0;
  if(SV.me.fate!=='pair'&&!SV.rank)SV.rank=alive().length+1;
  if(SV.me.fate!=='pair'&&!SV.auto&&SV.told!==SV.me.fate&&alive().length>1){SV.told=SV.me.fate;board();await ask(SV.me.fate==='drop'?'サーヴァントを失った。あなたは教会に保護された':'あなたは命を落とした',[{id:'n',b:SV.me.fate==='drop'?'教会で再起を待つ':'残りの戦いを見届ける',k:'main'}])}
  const gn=grail();if(gn>(SV.gn||0)){SV.news.push(`聖杯に英霊の魂が注がれた（${gn}/${SV.ps.length-1}）`);SV.gn=gn}
  SV.day++;if(SV.day>40){SV.over=true;return}return day()}

/* 撃破すると霊基が強くなる（2026-12-08 提案6。値は提案書17でそろえた：どれも1対1の勝率+5〜7%。命中+5は効き目がなかったのでダメージ+4に）。あなたは3つから1つ選び、CPUは同じ表から無作為に。サバイバルだけ（総合勝率には関係しない） */
const UPS=[{id:'hp',b:'霊基の強化',s:'最大HP+15%（その分HPも回復）'},{id:'dmg',b:'武の冴え',s:'ダメージ+4'},{id:'eva',b:'見切りの冴え',s:'回避+8'},{id:'arm',b:'霊核の守り',s:'装甲+3'},{id:'cs',b:'魔力の結晶',s:'令呪+1画（3画まで）',ok:p=>p.cs<3&&!p.stray}];
function upApply(p,id){const u=p.up||(p.up={});u.n=(u.n||0)+1;if(id==='hp'){const a=mx(p);p.hpB=(p.hpB||0)+.15;p.hp=Math.min(mx(p),p.hp+mx(p)-a)}else if(id==='dmg')u.dmg=(u.dmg||0)+4;else if(id==='eva')u.eva=(u.eva||0)+8;else if(id==='arm')u.arm=(u.arm||0)+3;else if(id==='cs')p.cs++;
  const x=UPS.find(v=>v.id===id);if(p.me&&!SV.auto)SV.news.push(`霊基強化：${esc(p.c.name)}は「${x.b}」を得た（${x.s}）`)}
function grow(p){if(!p.alive)return;if(p.me&&!SV.auto){SV.upq=(SV.upq||0)+1;return}const L=UPS.filter(u=>!u.ok||u.ok(p));upApply(p,L[Math.floor(Math.random()*L.length)].id)}
/* 一度だけの敗走（2026-12-08 作者「負けても一度だけ退けるように。代わりにデメリットを」→「代償を重くして」）：あなたの組が負けた時、1回の聖杯戦争で1回だけ脱落せずに逃げ延びる。
   代償：マスターの体力−1（体力1なら逃げられない）と令呪1画（あれば）、霊基の傷（最大HP−FLC、この聖杯戦争の間ずっと）、相手に真名を知られる、HPは最大のFLH・MPは0で戻る。
   最後の2騎・自滅の宝具（ステラ）・聖杯が満ちた後（7夜目から）は使えない。代償が軽いと優勝率が2倍（12→28%）になったので重くした */
const FLH=.1,FLC=.4,canFlee1=(p,m,g)=>p.me&&!SV.auto&&!SV.esc1&&!m.lost&&!g.final&&!full()&&alive().length>2&&p.mhp>1;
function flee1(p,O){SV.esc1=1;p.hpB=(p.hpB||0)-FLC;p.hp=Math.max(1,Math.round(mx(p)*FLH));p.mp=0;const cs=p.cs>0;if(cs)p.cs--;p.mhp--;O.forEach(q=>nameIt(q,p));
  const t=`敗走：${esc(p.c.name)}は霊核を砕かれる寸前で戦場を離れた（一度きり）。代償に${cs?`令呪1画が消え（残り${p.cs}画）、`:''}あなたも身を挺して庇い体力−1（残り${p.mhp}）。霊基は傷つき（最大HP−${FLC*100}%）、魔力は尽き、相手に真名を知られた`;SV.news.push(t);SV.fl=t}
/* 戦闘：エンジンの1対1。拠点の主には工房の守り（装甲+2/Lv、キャスターは+4/Lv） */
function fighter(p,n,watch){const m=E().F(p.c,!p.me||AU()||SVA()==='auto'||!watch);m.own=p.me&&!AU()&&watch?1:0;m.cs=p.cs;m.max=mx(p);m.hp=p.hp;
  if(p.up&&(p.up.hit||p.up.dmg||p.up.eva||p.up.arm))m.states['P:霊基強化']={left:Infinity,fx:{hitUp:p.up.hit||0,dmgPlus:p.up.dmg||0,evaUp:p.up.eva||0,armorUp:p.up.arm||0}};m.mp=Math.min(p.mp,p.c.mp);if(p.gl)m.gl=p.gl.slice();
  if(p.m&&!p.stray)m.msup={name:p.m.magic.name,k:p.m.magic.sup||'励',who:p.me?'あなた':p.m.name,p:1-.5*MB(p,'caution')}; // 戦場のマスター：1戦1回の援護
  if(p.base===n.id&&p.ws>0)m.states['P:工房（防衛）']={left:Infinity,fx:{armorUp:p.ws*(p.c.cls==='術'?4:2)}};return m}
/* 小競り合い（1〜2日目・5ラウンド）：初めてなら「自分で戦う」を勧める（戦いの練習になる）。選んだら localStorage seihai-skf に覚える */
const SKF=()=>{try{return localStorage.getItem('seihai-skf')==='1'}catch(e){return false}};
async function skAsk(me,ps,TA,n){const O=ps.filter(q=>TA.includes(q)!==TA.includes(me)),f=!SKF();board(n.id);
  const r=await ask(`${SV.day}日目・夜「${esc(n.name)}」：${O.map(q=>esc(sn(q))).join('・')}と鉢合わせた。小競り合い（5ラウンドで両者退く）`,[
    {id:'me',k:'atk',b:f?'自分で戦う（おすすめ）':'自分で戦う',s:f?'戦い方の練習になる。5ラウンドで終わり、ふつうは命までは取られない':'5ラウンドだけ、自分で技を選んで戦う'},
    {id:'auto',b:'自動で済ませる',s:'CPUに任せて、結果だけ見る'}],{cls:'cards'});
  if(r==='me')try{localStorage.setItem('seihai-skf','1')}catch(e){}return r==='auto'}
async function fight(TA,TB,n,amb){const ps0=TA.concat(TB);if(SV.omk>0&&ps0.some(p=>p.me)){SV.omk=0;SV.news.push('敵が来たので、おまかせを止めた')} /* 自分の戦いは自分で */const ps=ps0,sk=SV.day<=2&&alive().length>2,meIn=ps.find(p=>p.me&&!SV.auto),hp0=meIn?meIn.hp:0,skA=sk&&!!meIn&&!AU()?await skAsk(meIn,ps,TA,n):sk,watch=!!meIn&&!AU()&&!skA; /* 1〜2日目の小競り合いは、自分で戦うか自動で済ませるかを選ぶ（2026-12-08 作者「チュートリアルも兼ねてるから選択式に」） */TA.forEach(a=>TB.forEach(b=>{learn(a,b);learn(b,a)}));
  return new Promise(res=>{const M=new Map(),P=new Map(),np=new Set();ps.forEach(p=>{const m=fighter(p,n,watch);m.team=TA.includes(p)?0:1;M.set(p,m);P.set(m,p)});
    ps.forEach(p=>{const m=M.get(p);m.tnk=new Set(ps.filter(q=>M.get(q).team!==m.team&&knowsName(p,q)).map(q=>M.get(q)))});
    const first=amb?M.get(amb):null;if(amb&&amb.amb&&M.get(amb.amb))M.get(amb.amb).fat=20;
    const mask=new Map(watch?ps.filter(q=>!q.me&&!q.tn&&!(meP()&&meP().ally===q)).map(q=>[q.c.name,`${q.c.cls}のサーヴァント`]):[]);
    const onNP=m=>{const p=P.get(m);np.add(p);ps.forEach(q=>{const o=M.get(q);if(o.team===m.team)return;o.tnk.add(m);
        if(nameIt(q,p)&&watch){g.mask.delete(p.c.name);E().log(`真名看破——${esc(p.c.cls)}のサーヴァントの正体は${esc(p.c.name)}！`,'sp');E().say(m,'看破');E().draw()}})};
    const g={f:ps.map(p=>M.get(p)),over:false,cur:null,sim:!watch,surv:true,first,final:alive().length<=2||ps.length===alive().length, /* 残り全員がこの戦いにいれば決戦（自滅の宝具で全滅して勝者なし、を防ぐ） */noEsc:full(),maxRd:sk?5:0, /* 聖杯が満ちた後は退けない（令呪の撤退も） */mask,onNP,opt:{...E().OPT},done:(k,rd)=>{const al0=new Map(ps.map(p=>[p,p.ally]));
      ps.forEach(p=>{const m=M.get(p);p.cs=m.cs;p.hp=Math.min(mx(p),Math.max(0,m.hp));p.mp=Math.max(0,m.mp);p.gl=m.gl;
        if(p.hp<=0||m.lost&&!(g.final&&k===m.team)||(k!=null&&!g.retreat&&m.team!==k)){ /* 最後の決戦を自滅の宝具で制したら、1対1と同じく勝ち（2026-12-08） */if(canFlee1(p,m,g))flee1(p,ps.filter(q=>M.get(q).team!==m.team));else{p.alive=false;servantDown(p)}}});
      /* 援護に出たマスターは身をさらす：相手が生き残っていれば25%で流れ弾（体力−1） */
      for(const [S,O] of [[TA,TB],[TB,TA]])for(const p of S){const m=M.get(p),f=O.filter(q=>q.alive);if(!m.mexp||p.stray||!p.alive||!f.length||Math.random()>=.25)continue;masterHit(p,1,`援護に出た${p.me?'あなた':esc(mn(p))}が流れ弾を受けた`,f[0])}
      /* 戦った相手の情報：出会って+15、1ラウンドごとに+5（最大40） */
      const iv=ENC+Math.min(40,(rd||1)*RDV);let ig='';for(const [S,O] of [[TA,TB],[TB,TA]])S.forEach(a=>O.forEach(b=>{if(a.me&&!SV.auto){const t=gainMe(b,iv);if(t&&b.alive)ig+=`${esc(b.c.cls)}のサーヴァント${t}`}else gain(a,b,iv)}));if(ig)SV.news.push(`戦いで相手を見極めた：${ig}`);
      for(const [S,O] of [[TA,TB],[TB,TA]])for(const q of O.filter(q=>!q.alive)){const p=S.filter(p=>p.alive).sort((u,v)=>(v.me?1:0)-(u.me?1:0))[0];if(!p)continue;
        p.kills=(p.kills||0)+1;bond(p,6);grow(p);honkai(p,q);grudge(q,p,-.5);if(al0.get(q)&&al0.get(q)!==p)grudge(al0.get(q),p,-.4);if(q.id===SV.bounty&&!p.stray){p.cs++;SV.bounty=null;SV.news.push(`討伐令を果たした${esc(nm(p))}のマスターに、監督役から令呪1画が与えられた`)}}
      /* 近くに拠点を持つ組の使い魔が戦いを見ていた：宝具を撃った者の真名が知れる */
      for(const q of alive().filter(q=>!ps.includes(q)&&!q.stray&&dist(q.base)[n.id]<=1)){const seen=[...np].filter(p=>nameIt(q,p));ps.forEach(p=>gain(q,p,WIT));if(q.me&&seen.length)SV.news.push(`使い魔が「${esc(n.name)}」の戦いを目撃した：${seen.map(p=>`${esc(p.c.cls)}のサーヴァントの真名は${esc(p.c.name)}`).join('、')}`)}
      if(n.kind==='city')ps.forEach(p=>warnP(p,`人目のある「${n.name}」で戦った`));
      if(skA&&meIn&&!SV.auto){const O=ps.filter(q=>M.get(q).team!==M.get(meIn).team);SV.skm=`${SV.day}日目・夜「${esc(n.name)}」：${O.map(q=>esc(sn(q))).join('・')}と小競り合いになった。互いに5合ほど打ち合い、${meIn.alive?'両者退いた':'——'}。${esc(meIn.c.name)}のHP ${hp0}→${Math.max(0,meIn.hp)}、相手は${O.map(q=>`${esc(q.c.cls)}（HP${Math.round(q.hp/mx(q)*100)}%）`).join('・')}`}
      E().setG(null);res(k)}};
    E().setG(g);if(watch){$('#board').innerHTML=`<p class="num" style="margin:4px 0 6px">${SV.day}日目・夜 ・ ${esc(n.name)}${g.f.some(m=>m.states['P:工房（防衛）'])?' ・ 拠点の防衛戦':''}${ps.length>2?' ・ 共闘':''}</p>`+E().boardHTML();E().draw()}E().run()})}

function end(){const al=alive();if(al.length===2&&al[0].ally===al[1]){al[0].ally=al[1].ally=null;SV.news.push('残り2組。同盟は決裂した')}
  if(al.length>1)return false;SV.over=true;SV.ps.forEach(p=>p.known=p.tn=true);if(SV.auto)return true;const w=al[0];board();
  E().recSurv(!!(w&&w.me),w&&w.me?1:SV.rank||0);
  if(w){const g=document.createElement('div');g.className='grail';g.setAttribute('role','dialog');g.innerHTML=`<div class="cup"></div><h2>聖杯顕現</h2><p>${w.me?`${esc(SV.me.name)}と${esc(w.c.name)}が、最後の1組として聖杯を手にした`:`聖杯は${esc(w.c.name)}${w.stray?'':'のマスター'}の手に渡った`}</p><p class="num">${SV.day}日目 ・ タップで閉じる</p>`;g.onclick=()=>g.remove();document.body.appendChild(g);E().snd(w.me?'win':'lose')}
  (async()=>{if(w&&w.me){const k=await ask(`満ちた聖杯が目の前にある。何を願う？`,Object.entries(WISH).map(([k,v])=>({id:k,b:v[0],s:v[1]})));document.querySelectorAll('.grail').forEach(g=>g.remove());SV.news.push(WISH[k][2].replace('{s}',esc(w.c.name)).replace('{m}',esc(SV.me.name)));board()}
  ask(w&&w.me?`聖杯を手にした——${esc(SV.me.name)}と${esc(w.c.name)}の勝利`:w&&w.stray?`最後に残ったのは主なきサーヴァント、${esc(w.c.name)}だった`:`聖杯を手にしたのは${w?esc(w.c.name)+'のマスター':'誰もいない'}`,[{id:'again',b:'もう一度召喚する',k:'main'},{id:'menu',b:'タイトルへ',esc:1}]).then(r=>{document.querySelectorAll('.grail').forEach(g=>g.remove());r==='again'?setup():E().title()})})();return true}
const WISH={flesh:['サーヴァントの受肉','英霊を現世に留める','聖杯の光が{s}を包み、英霊は確かな肉体を得た。{m}と{s}の新しい日々が始まる'],
  own:['自分の願いを叶える','万能の願望機に、マスター自身の願いを託す','{m}の願いは聖杯に聞き届けられた。その代償を知る者は、まだいない'],
  break:['聖杯を破壊する','この戦いを二度と繰り返させない','{s}の一撃が聖杯を砕いた。街を覆っていた魔力の霧が晴れ、聖杯戦争は終わりを告げた']};

window.Survival={setup,start,SV:()=>SV};
})();
