/* 技ごとの演出（2026-12 作者「宝具・攻撃に原作をイメージした演出を」）。見た目だけでルールには触れない。
   app.js の npFx（宝具・大技）・atkFx（通常の攻撃）・buff から呼ぶ。絵はCSSとSVGの図形だけ（キャラの絵は描かない）
   c = {l:#fxl, W,H:広さ, A:使う側の点, B:相手の点, top:使う側が上, col:クラスの色, m,a,o, snd(k), hit(x), flash()}
   FXV.np(a)／FXV.atk(a) が演出の関数を返す（無ければ汎用）。関数は Promise を返し、終わるまで戦闘が待つ */
(()=>{
const T=ms=>new Promise(r=>setTimeout(r,ms));
const RND=(a,b)=>a+Math.random()*(b-a);
function E(c,html,css,life){const e=document.createElement('div');e.className='fv';if(html)e.innerHTML=html;Object.assign(e.style,css||{});c.l.appendChild(e);setTimeout(()=>e.remove(),life||4000);return e}
const an=(e,kf,dur,dl=0,ease='ease-out')=>e.animate?e.animate(kf,{duration:dur,delay:dl,fill:'both',easing:ease}):null;
const ang=(p,q)=>Math.atan2(q.y-p.y,q.x-p.x)*180/Math.PI,dist=(p,q)=>Math.hypot(q.x-p.x,q.y-p.y);
const at=(p,w,h)=>({left:(p.x-w/2)+'px',top:(p.y-h/2)+'px',width:w+'px',height:h+'px'});
const mid=(p,q,t=.5)=>({x:p.x+(q.x-p.x)*t,y:p.y+(q.y-p.y)*t});
const later=(ms,f)=>setTimeout(f,ms);
/* ---- 部品 ---- */
const glow=(c,p,col,s,dur=600,dl=0,pk=1)=>an(E(c,'',{...at(p,s,s),borderRadius:'50%',background:`radial-gradient(circle,#fff 0,${col} 22%,${col}88 42%,transparent 70%)`,mixBlendMode:'screen'}),[{transform:'scale(.2)',opacity:0},{transform:'scale(1)',opacity:pk,offset:.3},{transform:'scale(1.25)',opacity:0}],dur,dl);
const ring=(c,p,col,s,dur=600,dl=0,w=3,inv)=>an(E(c,'',{...at(p,s,s),borderRadius:'50%',border:`${w}px solid ${col}`,boxShadow:`0 0 14px ${col},inset 0 0 10px ${col}`}),inv?[{transform:'scale(1.2)',opacity:0},{transform:'scale(.05)',opacity:1}]:[{transform:'scale(.08)',opacity:1},{transform:'scale(1)',opacity:0}],dur,dl);
const tint=(c,bg,dur=800,dl=0,pk=1,blend)=>an(E(c,'',{inset:'0',background:bg,mixBlendMode:blend||'normal'}),[{opacity:0},{opacity:pk,offset:.15},{opacity:pk,offset:.8},{opacity:0}],dur,dl);
const beam=(c,p,q,o={})=>{const w=o.w||6,d=dist(p,q)+(o.over||0),col=o.col||'#fff',e=E(c,'',{left:p.x+'px',top:(p.y-w/2)+'px',width:d+'px',height:w+'px',transformOrigin:'0 50%',borderRadius:w+'px',background:o.bg||`linear-gradient(180deg,${col},#fff 35%,#fff 65%,${col})`,boxShadow:`0 0 ${w}px ${col},0 0 ${w*3}px ${col}`});const r=`rotate(${ang(p,q)}deg)`;
  return an(e,[{transform:r+' scale(0,.4)',opacity:1},{transform:r+' scale(1,1)',opacity:1,offset:.18},{transform:r+' scale(1,1.15)',opacity:1,offset:.7},{transform:r+' scale(1,0)',opacity:0}],o.dur||900,o.dl||0)};
const slash=(c,p,o={})=>{const L=o.len||150,w=o.w||4,col=o.col||'#fff',r=`rotate(${(o.a!=null?o.a:-30)}deg)`,e=E(c,'',{left:(p.x-L/2)+'px',top:(p.y-w/2)+'px',width:L+'px',height:w+'px',borderRadius:'50%',background:`linear-gradient(90deg,transparent,${col} 25%,#fff 50%,${col} 75%,transparent)`,boxShadow:`0 0 ${8+w}px ${col}`});
  return an(e,[{transform:r+' scaleX(0)',opacity:1},{transform:r+' scaleX(1)',opacity:1,offset:.35},{transform:r+' scaleX(1.1) scaleY(.3)',opacity:0}],o.dur||320,o.dl||0)};
const proj=(c,p,q,html,o={})=>{const w=o.w||44,h=o.h||10,e=E(c,html,at(p,w,h));const r=`rotate(${(o.r!=null?o.r:ang(p,q))}deg)`,dx=q.x-p.x,dy=q.y-p.y,K=[{transform:`translate(0,0) ${r}`,opacity:0},{opacity:1,offset:.08}];
  if(o.arc){const m=mid(p,q),bx=m.x-p.x+(o.arc*(q.y-p.y))/2.5,by=m.y-p.y-(o.arc*(q.x-p.x))/2.5;K.push({transform:`translate(${bx}px,${by}px) ${r}`,opacity:1,offset:.5})}
  K.push({transform:`translate(${dx}px,${dy}px) ${r}`,opacity:1,offset:.94},{transform:`translate(${dx}px,${dy}px) ${r}`,opacity:0});return an(e,K,o.dur||340,o.dl||0,o.ease||'cubic-bezier(.45,0,.85,.55)')};
const bolt=(c,p,q,col,dl=0,dur=360,wd=3,jit=34)=>{const n=12,L=dist(p,q)||1,nx=-(q.y-p.y)/L,ny=(q.x-p.x)/L,pts=[];for(let i=0;i<=n;i++){const t=i/n,j=i&&i<n?RND(-jit,jit):0;pts.push(`${(p.x+(q.x-p.x)*t+nx*j).toFixed(1)},${(p.y+(q.y-p.y)*t+ny*j).toFixed(1)}`)}
  const P=pts.join(' '),e=E(c,`<svg width="${c.W}" height="${c.H}" style="position:absolute;left:0;top:0;overflow:visible"><polyline points="${P}" fill="none" stroke="${col}" stroke-width="${wd*3}" opacity=".55" stroke-linejoin="round"/><polyline points="${P}" fill="none" stroke="#fff" stroke-width="${wd}" stroke-linejoin="round"/></svg>`,{left:0,top:0,width:c.W+'px',height:c.H+'px',filter:`drop-shadow(0 0 6px ${col})`});
  return an(e,[{opacity:0},{opacity:1,offset:.08},{opacity:.25,offset:.3},{opacity:1,offset:.45},{opacity:0}],dur,dl,'linear')};
const text=(c,t,o={})=>an(E(c,t,{left:0,right:0,top:(o.y!=null?o.y:.4)*c.H+'px',textAlign:'center',font:`800 ${o.size||Math.min(40,c.W/9)}px/1.15 "Shippori Mincho B1",serif`,color:o.col||'#fff6dc',textShadow:`0 0 14px ${o.glow||'#e0c070'},0 0 30px ${o.glow||'#e0c070'},0 3px 0 #000`,letterSpacing:o.ls||'.15em',zIndex:3}),[{opacity:0,transform:'scale(1.5)',filter:'blur(8px)'},{opacity:1,transform:'scale(1)',filter:'blur(0)',offset:.18},{opacity:1,offset:.8},{opacity:0,transform:'scale(1.03)'}],o.dur||1400,o.dl||0);
const sub=(c,t,o={})=>text(c,t,{size:11,ls:'.55em',col:o.col||'#e0c070',glow:'#000',y:o.y!=null?o.y:.4,dur:o.dur,dl:o.dl});
const circ=(c,p,s,col,dur=900,dl=0,tilt='')=>an(E(c,'',{...at(p,s,s),background:`${window.THEME?THEME.mc(col):'none'} center/contain no-repeat`,filter:`drop-shadow(0 0 5px ${col})`}),[{opacity:0,transform:`${tilt} scale(.3) rotate(0)`},{opacity:1,transform:`${tilt} scale(1) rotate(70deg)`,offset:.3},{opacity:1,transform:`${tilt} scale(1) rotate(110deg)`,offset:.8},{opacity:0,transform:`${tilt} scale(1.08) rotate(140deg)`}],dur,dl,'cubic-bezier(.2,.8,.4,1)');
const parts=(c,p,n,o={})=>{for(let i=0;i<n;i++){const t=o.up?RND(-2.4,-.7):RND(0,6.283),R=(o.r||80)*RND(.45,1.1),s=(o.size||4)*RND(.6,1.3),col=o.col||'#fff',e=E(c,'',{...at(p,s,s),borderRadius:'50%',background:col,boxShadow:`0 0 6px ${col}`});const far=`translate(${Math.cos(t)*R}px,${Math.sin(t)*R}px)`;
  an(e,o.inward?[{transform:far,opacity:0},{opacity:1,offset:.4},{transform:'translate(0,0)',opacity:.9}]:[{transform:'translate(0,0)',opacity:1},{transform:far,opacity:0}],(o.dur||650)*RND(.7,1.2),(o.dl||0)+RND(0,o.jit!=null?o.jit:120),o.inward?'ease-in':'ease-out')}};
const boom=(c,p,col,s=180,dl=0)=>{glow(c,p,col,s,700,dl);ring(c,p,col,s*1.3,650,dl+60,4);ring(c,p,'#fff',s*.8,450,dl,2);parts(c,p,18,{col,r:s*.7,dl,dur:700});later(dl,()=>{c.hit(c.o);c.snd('break')})};
const shards=(c,p,n,cols,dl=0)=>{for(let i=0;i<n;i++){const s=RND(8,22),t=RND(0,6.283),R=RND(50,140),e=E(c,'',{...at(p,s,s*1.4),background:`linear-gradient(135deg,${cols[i%cols.length]},#fff8)`,clipPath:'polygon(50% 0,100% 70%,20% 100%)',opacity:.9});an(e,[{transform:'translate(0,0) rotate(0)',opacity:1},{transform:`translate(${Math.cos(t)*R}px,${Math.sin(t)*R+40}px) rotate(${RND(-300,300)}deg)`,opacity:0}],RND(600,900),dl,'cubic-bezier(.2,.7,.4,1)')}};
/* 図形（SVG）。剣・槍・歯車・鎖・目 */
const SW=(b='#e8ecf2',h='#7a5a2a',g='#c8a040')=>`<svg viewBox="0 0 100 20" width="100%" height="100%" preserveAspectRatio="none" style="display:block;overflow:visible"><polygon points="100,10 88,5.5 26,6 26,14 88,14.5" fill="${b}" stroke="#0006" stroke-width=".6"/><line x1="30" y1="10" x2="88" y2="10" stroke="#fff9" stroke-width="1"/><rect x="21" y="1" width="5" height="18" rx="1" fill="${g}"/><rect x="6" y="8" width="15" height="4" fill="${h}"/><circle cx="4" cy="10" r="3.2" fill="${g}"/></svg>`;
const SPEAR=(b='#ff3050',s='#5a0a14')=>`<svg viewBox="0 0 120 16" width="100%" height="100%" preserveAspectRatio="none" style="display:block;overflow:visible"><rect x="0" y="6.5" width="96" height="3" fill="${s}"/><polygon points="120,8 96,2 100,8 96,14" fill="${b}"/><polygon points="96,2 90,0 94,6" fill="${b}"/><polygon points="96,14 90,16 94,10" fill="${b}"/></svg>`;
const ARW=(col='#fff')=>`<svg viewBox="0 0 100 12" width="100%" height="100%" preserveAspectRatio="none" style="display:block;overflow:visible"><line x1="0" y1="6" x2="86" y2="6" stroke="${col}" stroke-width="2.2"/><polygon points="100,6 84,1 88,6 84,11" fill="#fff"/><polygon points="0,6 10,1 14,6 10,11" fill="${col}" opacity=".8"/></svg>`;
const ORB=(col)=>`<i style="display:block;width:100%;height:100%;border-radius:50%;background:radial-gradient(circle at 60% 50%,#fff,${col} 45%,transparent 72%);box-shadow:0 0 14px ${col}"></i>`;
const COMET=(col)=>`<i style="display:block;width:100%;height:100%;border-radius:50% 50% 50% 50%/50%;background:linear-gradient(90deg,transparent,${col}88 40%,${col} 80%,#fff);box-shadow:0 0 18px ${col};clip-path:polygon(0 42%,85% 0,100% 50%,85% 100%,0 58%)"></i>`;
const GEAR=(col,t=14)=>`<svg viewBox="0 0 100 100" width="100%" height="100%"><circle cx="50" cy="50" r="42" fill="none" stroke="${col}" stroke-width="12" stroke-dasharray="${(2*Math.PI*42/t/2).toFixed(2)}"/><circle cx="50" cy="50" r="36" fill="none" stroke="${col}" stroke-width="5"/><circle cx="50" cy="50" r="10" fill="${col}"/>${[0,60,120].map(r=>`<rect x="47" y="14" width="6" height="72" fill="${col}" transform="rotate(${r} 50 50)"/>`).join('')}</svg>`;
const CHAIN=(col='#e0c070')=>`<i style="display:block;width:100%;height:100%;background:repeating-linear-gradient(90deg,transparent 0 2px,${col} 2px 5px,transparent 5px 9px,${col}55 9px 16px);border-radius:3px;box-shadow:0 0 8px ${col}"></i>`;
const EYE=(col)=>`<svg viewBox="0 0 100 50" width="100%" height="100%"><path d="M2 25Q50 -12 98 25Q50 62 2 25Z" fill="#0008" stroke="${col}" stroke-width="3"/><circle cx="50" cy="25" r="14" fill="${col}"/><ellipse cx="50" cy="25" rx="3.5" ry="12" fill="#000"/></svg>`;
const chain=(c,p,q,col,dl=0,dur=900)=>{const w=dist(p,q),e=E(c,CHAIN(col),{left:p.x+'px',top:(p.y-5)+'px',width:w+'px',height:'10px',transformOrigin:'0 50%'});const r=`rotate(${ang(p,q)}deg)`;return an(e,[{transform:r+' scaleX(0)',opacity:1},{transform:r+' scaleX(1)',opacity:1,offset:.3},{transform:r+' scaleX(1)',opacity:1,offset:.85},{transform:r+' scaleX(1)',opacity:0}],dur,dl,'cubic-bezier(.2,.9,.3,1)')};
const portal=(c,p,s,col='#e0c070',dur=900,dl=0)=>an(E(c,'',{...at(p,s,s),borderRadius:'50%',background:`radial-gradient(circle,#fff8 0,${col}55 40%,transparent 66%)`,border:`2px solid ${col}`,boxShadow:`0 0 14px ${col},inset 0 0 12px ${col}`}),[{transform:'scale(0)',opacity:0},{transform:'scale(1)',opacity:1,offset:.25},{transform:'scale(1)',opacity:1,offset:.8},{transform:'scale(.6)',opacity:0}],dur,dl);
/* 使う側の背後の点（相手と反対側）。z：0=使う側、1=相手。y方向は上下 */
const behind=(c,dx,dy)=>({x:c.A.x+dx,y:c.A.y+(c.top?-1:1)*dy});
const toward=(c,k)=>mid(c.A,c.B,k);
const done=ms=>T(ms);
/* ---- 汎用 ---- */
const G={
 slash:(c,col)=>{const p=c.B;slash(c,p,{col:col||c.col,a:RND(-50,-15),len:Math.min(190,c.W*.45),w:5});glow(c,p,col||c.col,70,300,120);later(140,()=>{c.hit(c.o);c.snd('slash')});return done(380)},
 strike:(c,col)=>{const p=c.B;proj(c,toward(c,.55),p,ORB(col||c.col),{w:26,h:26,dur:160});ring(c,p,col||c.col,120,380,150,4);glow(c,p,'#fff',60,260,150);later(160,()=>c.hit(c.o));return done(400)},
 arrow:(c,col)=>{proj(c,c.A,c.B,ARW(col||c.col),{w:70,h:10,dur:300});glow(c,c.B,col||c.col,60,260,280);later(290,()=>c.hit(c.o));return done(440)},
 bolt:(c,col)=>{proj(c,c.A,c.B,ORB(col||c.col),{w:30,h:30,dur:320});boomS(c,c.B,col||c.col,320);return done(560)},
 buff:(c,col)=>{col=col||c.col;ring(c,c.A,col,170,650,0,3);glow(c,c.A,col,150,650,0,.7);parts(c,c.A,10,{col,up:1,r:90,dur:800});return done(0)},
 heal:c=>{glow(c,c.A,'#7ff0b0',150,800,0,.6);parts(c,c.A,16,{col:'#9fffc8',up:1,r:110,dur:1000});return done(0)}};
const boomS=(c,p,col,dl)=>{glow(c,p,col,90,380,dl);ring(c,p,col,110,380,dl,3);later(dl,()=>c.hit(c.o))};
/* ---- 技ごとの演出 ---- */
const C={gold:'#e0c070',red:'#ff3050',blue:'#6ea4ec',cyan:'#7fe8ff',fire:'#ff8a2a',purple:'#b070ff',pink:'#ff6ab0',white:'#f4f8ff',green:'#6fe0a0'};
/* 無限の剣製：夕焼けの荒野、空に歯車、剣が大地に突き刺さる */
function ubw(c,title='無限の剣製',en='UNLIMITED BLADE WORKS',col='#e08a3a',swCol){const H=c.H,W=c.W;c.snd('np');
  tint(c,'linear-gradient(180deg,#1c0a06 0%,#5a1c0c 30%,#c05a22 56%,#f0a050 60%,#3a1a0c 61%,#1a0c06 100%)',2900,0,.96);
  an(E(c,'',{left:0,right:0,top:(H*.6-2)+'px',height:'4px',background:'linear-gradient(90deg,transparent,#ffd890,transparent)',boxShadow:'0 0 24px 6px #ff9a3c'}),[{opacity:0,transform:'scaleX(0)'},{opacity:1,transform:'scaleX(1)',offset:.2},{opacity:1,offset:.8},{opacity:0}],2900);
  [[.16,.14,.30,1],[.82,.1,.36,-1],[.55,.3,.2,1],[.32,.38,.16,-1],[.95,.4,.22,1]].forEach(([x,y,s,d],i)=>{const S=Math.min(W,H*1.6)*s,e=E(c,GEAR('#2a1206'),{...at({x:x*W,y:y*H},S,S),opacity:.85,filter:'drop-shadow(0 0 6px #ff7a2a88)'});an(e,[{opacity:0,transform:'rotate(0)'},{opacity:.85,offset:.2},{opacity:.85,offset:.8},{opacity:0,transform:`rotate(${d*120}deg)`}],2900,150+i*80,'linear')});
  for(let i=0;i<30;i++){const y=RND(.63,.99),k=.5+(y-.6)*2.2,L=Math.min(110,H*.32)*k,x=RND(.02,.98)*W,tl=RND(-28,28),e=E(c,SW(swCol||'#d8dce4','#3a2a1a','#8a6a3a'),{left:(x-L/2)+'px',top:(y*H-L*.2)+'px',width:L+'px',height:(L*.2)+'px',transformOrigin:'85% 50%',filter:'drop-shadow(0 0 3px #ffb060aa) brightness(.9)'});
   an(e,[{transform:`translateY(${-H}px) rotate(${90+tl}deg)`,opacity:0},{opacity:1,offset:.05},{transform:`translateY(0) rotate(${90+tl}deg)`,opacity:1,offset:.14},{transform:`translateY(0) rotate(${90+tl}deg)`,opacity:1,offset:.85},{transform:`translateY(0) rotate(${90+tl}deg)`,opacity:0}],2700,250+i*45,'cubic-bezier(.6,0,1,.6)')}
  later(400,()=>c.snd('slash'));later(900,()=>c.snd('slash'));
  parts(c,{x:W/2,y:H*.62},26,{col:'#ffb060',up:1,r:H*.6,dur:2200,jit:1500,size:3});
  text(c,title,{y:.16,dur:2600,dl:500,col:'#fff1d0',glow:col});sub(c,en,{y:.16+Math.min(40,W/9)/H+.04,dur:2600,dl:650});
  return done(2900)}
/* 偽・螺旋剣：螺旋の剣を矢として番え、空間ごと抉りながら飛ぶ */
function caladbolg(c){const A=c.A,B=c.B;circ(c,A,160,C.cyan,1200);parts(c,A,22,{col:C.cyan,inward:1,r:130,dur:600});
  const bow=E(c,`<svg viewBox="0 0 40 120" width="100%" height="100%"><path d="M30 2Q-8 60 30 118" fill="none" stroke="#111" stroke-width="5"/><path d="M30 2Q-8 60 30 118" fill="none" stroke="#c0d8ff" stroke-width="1.2"/><line x1="30" y1="2" x2="30" y2="118" stroke="#fff" stroke-width=".8"/></svg>`,{...at(A,40,120)});an(bow,[{opacity:0,transform:`rotate(${ang(A,B)+180}deg) scale(.6)`},{opacity:1,transform:`rotate(${ang(A,B)+180}deg) scale(1)`,offset:.3},{opacity:1,offset:.6},{opacity:0}],1100);
  const d=E(c,'<i class="drill"></i>',at(A,120,26));const r=`rotate(${ang(A,B)}deg)`,dx=B.x-A.x,dy=B.y-A.y;
  an(d,[{transform:`translate(0,0) ${r} scaleX(.2)`,opacity:0},{transform:`translate(0,0) ${r} scaleX(1)`,opacity:1,offset:.45},{transform:`translate(${dx}px,${dy}px) ${r}`,opacity:1,offset:.75},{transform:`translate(${dx}px,${dy}px) ${r} scale(.3)`,opacity:0}],1250,0,'cubic-bezier(.7,0,1,.5)');
  later(560,()=>c.snd('slash'));for(let i=0;i<6;i++)ring(c,toward(c,.15+i*.13),C.cyan,60+i*8,420,600+i*45,2);
  beam(c,A,B,{w:4,col:C.cyan,dl:600,dur:500});
  const sp=E(c,'',{...at(B,120,120),borderRadius:'50%',background:`conic-gradient(${C.cyan},transparent 25%,#fff 50%,transparent 75%,${C.cyan})`,mixBlendMode:'screen'});an(sp,[{transform:'scale(.2) rotate(0)',opacity:0},{transform:'scale(1) rotate(1turn)',opacity:1,offset:.4},{transform:'scale(1.8) rotate(2.5turn)',opacity:0}],800,900);
  boom(c,B,'#ffb060',220,1000);later(1000,()=>c.flash());return done(1750)}
function broken(c){proj(c,c.A,c.B,SW(),{w:90,h:18,dur:330});boom(c,c.B,C.fire,200,330);later(330,()=>c.flash());text(c,'壊れた幻想',{y:.42,size:20,dur:900,dl:330,glow:C.fire});return done(950)}
function tracing(c){circ(c,c.A,120,C.cyan,700);for(let i=0;i<3;i++){const p=behind(c,(i-1)*46,40),e=E(c,SW('#7fe8ff22','#7fe8ff55','#7fe8ff88'),{...at(p,90,18),filter:'drop-shadow(0 0 4px #7fe8ff)'});an(e,[{opacity:0,transform:`rotate(${ang(p,c.B)}deg) scaleX(0)`},{opacity:1,transform:`rotate(${ang(p,c.B)}deg) scaleX(1)`,offset:.6},{opacity:0}],520,i*60)}
  return done(380)}
function projShot(c){tracing(c);for(let i=0;i<3;i++){const p=behind(c,(i-1)*46,40);proj(c,p,c.B,SW(),{w:80,h:16,dur:300,dl:380+i*80})}glow(c,c.B,C.cyan,80,300,680);later(680,()=>{c.hit(c.o);c.snd('slash')});return done(900)}
function aias(c){const A=behind(c,0,-50),n=7;c.snd('np');for(let i=0;i<n;i++){const e=E(c,'',{left:(A.x-28)+'px',top:(A.y-100)+'px',width:'56px',height:'100px',transformOrigin:'50% 100%',borderRadius:'50% 50% 50% 50%/60% 60% 40% 40%',background:'radial-gradient(ellipse at 50% 30%,#ffd0e888,#ff6ab044 60%,transparent)',border:'2px solid #ffb0d8',boxShadow:'0 0 18px #ff6ab0,inset 0 0 14px #ffb0d8'});
   an(e,[{transform:`rotate(${i*360/n}deg) scale(0)`,opacity:0},{transform:`rotate(${i*360/n}deg) scale(1)`,opacity:1,offset:.35},{transform:`rotate(${i*360/n+8}deg) scale(1)`,opacity:1,offset:.85},{transform:`rotate(${i*360/n+10}deg) scale(1.1)`,opacity:0}],1500,i*70,'cubic-bezier(.2,1.3,.4,1)')}
  glow(c,A,'#ff9ad0',120,1300,200,.8);return done(1500)}
function dualSlash(c){slash(c,c.B,{col:'#202020',a:-35,w:6});slash(c,c.B,{col:'#f8f8ff',a:35,w:6,dl:110});later(120,()=>{c.hit(c.o);c.snd('slash')});return done(420)}
/* 約束された勝利の剣：光が集まり、黄金の極光が奔る */
function excalibur(c){const A=c.A,B=c.B;parts(c,A,40,{col:'#fff2b0',inward:1,r:Math.min(220,c.W*.5),dur:800,jit:300});
  an(E(c,'',{left:(A.x-10)+'px',top:0,width:'20px',height:c.H+'px',background:'linear-gradient(90deg,transparent,#fff6d0,transparent)',boxShadow:'0 0 40px 14px #e0c07099'}),[{opacity:0,transform:'scaleX(0)'},{opacity:1,transform:'scaleX(1)',offset:.5},{opacity:0,transform:'scaleX(3)'}],900,200);
  later(900,()=>c.snd('np'));beam(c,A,B,{w:Math.min(110,c.W*.24),over:c.H,col:'#e0c070',dl:900,dur:1100});beam(c,A,B,{w:24,over:c.H,col:'#fff',dl:950,dur:900});
  tint(c,'radial-gradient(circle at 50% 50%,#fff6d088,#e0c07044 60%,transparent)',1000,950,1);later(1050,()=>{c.flash();c.hit(c.o)});parts(c,B,30,{col:'#fff2b0',r:180,dl:1050,dur:900});return done(2050)}
function windSword(c,big){for(let i=0;i<(big?5:3);i++){const y=RND(-30,30);an(E(c,'',{left:(c.A.x-70)+'px',top:(c.A.y+y)+'px',width:'140px',height:'2px',background:'linear-gradient(90deg,transparent,#e8f4ff,transparent)',borderRadius:'50%'}),[{transform:`rotate(${RND(0,180)}deg) scaleX(.2)`,opacity:0},{transform:`rotate(${RND(180,400)}deg) scaleX(1)`,opacity:.9,offset:.5},{opacity:0}],450,i*50)}
  if(big){for(let i=0;i<5;i++)ring(c,toward(c,.2+i*.16),'#d8ecff',70+i*14,380,200+i*60,3);glow(c,c.B,'#d8ecff',130,420,520);later(520,()=>c.hit(c.o));return done(800)}
  slash(c,c.B,{col:'#a8d0ff',a:-25,w:5,dl:200});later(220,()=>{c.hit(c.o);c.snd('slash')});return done(520)}
/* 刺し穿つ死棘の槍：因果を逆転させる紅い槍。心臓へ曲がりながら必ず届く */
function gaeBolgHeart(c){const A=c.A,B=c.B;circ(c,A,130,'#ff3050',900);tint(c,'radial-gradient(circle,#5a0010aa,#000a 80%)',1400,0,.8);
  proj(c,A,B,SPEAR(),{w:120,h:16,dur:650,dl:350,arc:.9,ease:'cubic-bezier(.3,0,.7,1)'});later(350,()=>c.snd('slash'));
  later(1000,()=>{for(let i=0;i<14;i++){const t=i*360/14;beamDeg(c,B,t,RND(40,90),'#ff3050',0)}c.hit(c.o);c.flash()});glow(c,B,'#ff3050',140,600,1000);text(c,'因果逆転',{y:.44,size:16,ls:'.5em',dur:900,dl:250,col:'#ffd0d8',glow:'#ff3050'});return done(1650)}
const beamDeg=(c,p,deg,L,col,dl)=>{const e=E(c,'',{left:p.x+'px',top:(p.y-1.5)+'px',width:L+'px',height:'3px',transformOrigin:'0 50%',background:`linear-gradient(90deg,#fff,${col},transparent)`,boxShadow:`0 0 6px ${col}`});an(e,[{transform:`rotate(${deg}deg) scaleX(0)`,opacity:1},{transform:`rotate(${deg}deg) scaleX(1)`,opacity:1,offset:.3},{opacity:0}],520,dl)};
/* 突き穿つ死翔の槍：空へ投げ上げた槍が、無数の鏃となって降り注ぐ */
function gaeBolgFly(c){const A=c.A,B=c.B,up=c.top?c.H+60:-60;proj(c,A,{x:A.x,y:up},SPEAR(),{w:110,h:14,dur:420,r:c.top?90:-90});later(150,()=>c.snd('slash'));
  for(let i=0;i<26;i++){const x=B.x+RND(-c.W*.35,c.W*.35),s={x:x+RND(-40,40),y:c.top?c.H+20:-20},e={x:B.x+RND(-60,60),y:B.y+RND(-25,25)};proj(c,s,e,SPEAR(),{w:70,h:10,dur:300,dl:520+i*28})}
  boom(c,B,'#ff3050',230,1100);later(1100,()=>c.flash());return done(1600)}
function stabs(c,n,col){for(let i=0;i<n;i++){const o={x:c.B.x+RND(-30,30),y:c.B.y+RND(-14,14)};proj(c,toward(c,.6),o,SPEAR(col||'#ff3050'),{w:80,h:10,dur:130,dl:i*90});later(i*90+120,()=>{c.hit(c.o);c.snd('slash')})}return done(n*90+180)}
function rune(c,col=C.fire){const p=behind(c,0,30);an(E(c,'ᚨ',{...at(p,60,60),textAlign:'center',font:'700 48px/60px serif',color:'#fff3d0',textShadow:`0 0 10px ${col},0 0 24px ${col}`}),[{opacity:0,transform:'scale(.4)'},{opacity:1,transform:'scale(1)',offset:.3},{opacity:0,transform:'scale(1.3)'}],600);
  proj(c,p,c.B,ORB(col),{w:40,h:40,dur:330,dl:280});boom(c,c.B,col,140,610);return done(820)}
/* 王の財宝：黄金の波紋から宝具が射出される */
function babylon(c,n=8,big,col=C.gold){const span=Math.min(c.W*.46,220);for(let i=0;i<n;i++){const p=behind(c,RND(-span,span),RND(20,70)),s=big?60:RND(30,46),dl=i*(big?120:70);portal(c,p,s,col,big?900:650,dl);
   proj(c,p,{x:c.B.x+RND(-40,40),y:c.B.y+RND(-18,18)},big?SPEAR('#ffd890','#6a4a10'):SW(),{w:big?120:70,h:big?18:13,dur:big?300:240,dl:dl+180})}
  const end=(n-1)*(big?120:70)+(big?480:420);later((big?480:420),()=>{c.snd('slash')});later(end-120,()=>c.hit(c.o));glow(c,c.B,col,big?160:90,400,end-150);return done(end+80)}
/* 天地乖離す開闢の星：乖離剣の回転が天地を裂く */
function enuma(c){const A=c.A,B=c.B;tint(c,'radial-gradient(circle at 50% 50%,#3a0008,#000 80%)',2500,0,.92);
  const d=E(c,'',{...at(A,70,70),borderRadius:'50%',background:'repeating-conic-gradient(#ff2040 0 12deg,#000 12deg 30deg,#ffb030 30deg 36deg,#000 36deg 60deg)',boxShadow:'0 0 30px #ff2040'});an(d,[{transform:'scale(.2) rotate(0)',opacity:0},{transform:'scale(1) rotate(2turn)',opacity:1,offset:.5},{transform:'scale(1.3) rotate(5turn)',opacity:0}],1300,0,'ease-in');
  for(let i=0;i<5;i++)ring(c,A,i%2?'#ff2040':'#ffb030',120+i*50,900,200+i*120,2,1);later(400,()=>c.snd('np'));
  beam(c,A,B,{w:Math.min(140,c.W*.32),over:c.H,bg:'repeating-linear-gradient(180deg,#ff2040 0 8px,#000 8px 14px,#ffb030 14px 18px,#000 18px 26px)',col:'#ff2040',dl:1100,dur:1200});
  const sp=E(c,'',{left:'50%',top:'50%',width:'80px',height:'80px',margin:'-40px',borderRadius:'50%',background:'conic-gradient(#c62f45,#000,#e0c070,#000,#c62f45)'});an(sp,[{transform:'scale(.2) rotate(0)',opacity:0},{opacity:1,offset:.2},{transform:'scale(14) rotate(3turn)',opacity:0}],1400,1200,'ease-in');
  later(1300,()=>{c.flash();c.hit(c.o);c.snd('break')});later(1700,()=>c.flash());tint(c,'#fff',500,2000,.9);text(c,'天地乖離す',{y:.2,dur:1300,dl:300,col:'#ffd0d0',glow:'#ff2040'});return done(2500)}
function vimana(c){const y=c.A.y+(c.top?40:-40),e=E(c,'<svg viewBox="0 0 160 50" width="100%" height="100%"><path d="M0 25L120 8L160 25L120 42Z" fill="#c8a040" stroke="#fff2b0" stroke-width="2"/><path d="M40 25L90 0L110 25L90 50Z" fill="#2fbf8c99" stroke="#9fffd8"/></svg>',{left:'-170px',top:(y-25)+'px',width:'160px',height:'50px',filter:'drop-shadow(0 0 12px #e0c070)'});
  an(e,[{transform:'translateX(0)',opacity:1},{transform:`translateX(${c.W*.55+170}px)`,opacity:1,offset:.55},{transform:`translateX(${c.W*.55+170}px) translateY(-6px)`,opacity:1,offset:.85},{opacity:0}],1300,0,'cubic-bezier(.2,.8,.3,1)');parts(c,{x:c.W*.55,y},20,{col:'#9fffd8',r:90,dl:600,dur:700});return done(1200)}
function vimanaShot(c){for(let i=0;i<4;i++){const p=behind(c,RND(-60,60),RND(10,40));proj(c,p,c.B,ORB('#9fffd8'),{w:22,h:22,dur:260,dl:i*90})}boomS(c,c.B,'#9fffd8',560);return done(700)}
function heavenChain(c){const B=c.B;c.snd('np');for(let i=0;i<6;i++){const t=i*1.047+RND(-.2,.2),p={x:B.x+Math.cos(t)*Math.min(c.W*.42,190),y:B.y+Math.sin(t)*90};portal(c,p,40,C.gold,1500,i*80);chain(c,p,B,'#e8d8a0',i*80+200,1300)}
  later(500,()=>c.hit(c.o));ring(c,B,C.gold,130,900,600,3,1);return done(1600)}
const eyeAt=(c,p,col,s=90,dur=900,dl=0)=>an(E(c,EYE(col),{...at(p,s,s/2),filter:`drop-shadow(0 0 8px ${col})`}),[{opacity:0,transform:'scaleY(0)'},{opacity:1,transform:'scaleY(1)',offset:.3},{opacity:1,offset:.75},{opacity:0,transform:'scaleY(.1)'}],dur,dl);
function kingPride(c){tint(c,'radial-gradient(circle,#ff204066,#e0c07033 50%,transparent 80%)',1400);ring(c,c.A,C.gold,260,900,0,4);ring(c,c.A,'#ff2040',200,900,150,3);parts(c,c.A,30,{col:C.gold,up:1,r:160,dur:1100});text(c,'本気',{y:.4,dur:1300,col:'#fff1c0',glow:'#ff2040'});return done(1400)}
/* 呪術廻戦の術式 */
function ao(c){const B=c.B;glow(c,B,'#3f8cff',120,900,0,.9);ring(c,B,'#6fb0ff',200,600,0,3,1);ring(c,B,'#6fb0ff',150,600,200,2,1);parts(c,B,26,{col:'#9fd0ff',inward:1,r:130,dur:600});later(500,()=>{c.hit(c.o);c.snd('break')});return done(850)}
function aka(c){glow(c,c.A,'#ff3040',70,400);proj(c,c.A,c.B,ORB('#ff3040'),{w:46,h:46,dur:300,dl:180});boom(c,c.B,'#ff3040',200,480);later(480,()=>c.flash());return done(900)}
function murasaki(c){const A=c.A,B=c.B,sp=60;const L={x:A.x-sp,y:A.y},R={x:A.x+sp,y:A.y};c.snd('np');tint(c,'radial-gradient(circle,#2a0a40aa,#000c 80%)',1900,0,.85);
  proj(c,L,A,ORB('#3f8cff'),{w:44,h:44,dur:600,r:0});proj(c,R,A,ORB('#ff3040'),{w:44,h:44,dur:600,r:0});glow(c,A,'#b070ff',140,500,550);
  later(700,()=>c.snd('slash'));proj(c,A,B,ORB('#c890ff'),{w:150,h:150,dur:500,dl:700,r:0});beam(c,A,B,{w:120,col:'#7a30c0',bg:'linear-gradient(180deg,#b070ff,#1a0030 30%,#000 50%,#1a0030 70%,#b070ff)',over:c.H,dl:750,dur:900});
  later(1150,()=>{c.flash();c.hit(c.o)});tint(c,'#f0e0ff',400,1200,.8);text(c,'虚式「茈」',{y:.18,dur:1400,dl:200,col:'#f0e0ff',glow:'#b070ff'});return done(1900)}
function voidDomain(c){c.snd('np');tint(c,'radial-gradient(circle,#0a1030,#000 70%)',2300,0,.97);for(let i=0;i<70;i++){const p={x:RND(0,c.W),y:RND(0,c.H)},s=RND(1,3),e=E(c,'',{...at(p,s,s),borderRadius:'50%',background:'#fff',boxShadow:'0 0 4px #9fd0ff'});an(e,[{opacity:0},{opacity:1,offset:.3},{opacity:1,offset:.8},{opacity:0,transform:`translate(${(p.x-c.W/2)*.3}px,${(p.y-c.H/2)*.3}px)`}],2000,RND(0,600))}
  for(let i=0;i<5;i++)ring(c,{x:c.W/2,y:c.H/2},'#9fd0ff',Math.max(c.W,c.H)*(.3+i*.25),1800,i*150,1);eyeAt(c,{x:c.W/2,y:c.H/2},'#7fc8ff',120,1700,300);text(c,'無量空処',{y:.12,dur:2000,dl:300,col:'#eaf4ff',glow:'#4f8cff'});later(500,()=>c.hit(c.o));return done(2300)}
function kokusen(c,col='#000'){ring(c,c.B,'#c03050',130,360,0,4);bolt(c,toward(c,.5),c.B,'#c03050',0,360,3,24);bolt(c,c.B,{x:c.B.x+RND(-80,80),y:c.B.y+RND(-50,50)},'#200010',80,300,3,18);glow(c,c.B,'#ff4060',70,280,60);later(80,()=>c.hit(c.o));return done(420)}
function kai(c,n=3,col='#fff'){for(let i=0;i<n;i++)slash(c,{x:c.B.x+RND(-30,30),y:c.B.y+RND(-20,20)},{col,a:RND(-70,70),w:2,len:RND(90,170),dl:i*60,dur:220});later(60,()=>{c.hit(c.o);c.snd('slash')});return done(n*60+240)}
function hachi(c){const B=c.B,s=110;for(let i=0;i<3;i++){slash(c,{x:B.x,y:B.y-s/3+i*s/3},{col:'#ff4050',a:0,w:2,len:s*1.4,dl:i*50,dur:260});slash(c,{x:B.x-s/2+i*s/2,y:B.y},{col:'#ff4050',a:90,w:2,len:s,dl:150+i*50,dur:260})}later(320,()=>{c.hit(c.o);c.snd('slash')});return done(560)}
function sanCut(c){const B=c.B;for(let i=0;i<10;i++)slash(c,{x:B.x+RND(-80,80),y:B.y+RND(-30,30)},{col:'#ffe0e0',a:i%2?RND(20,50):RND(-50,-20),w:2,len:RND(120,220),dl:i*40,dur:240});later(60,()=>c.snd('slash'));later(300,()=>c.hit(c.o));return done(680)}
function worldCut(c){const W=c.W,H=c.H;c.snd('np');tint(c,'#000c',1800,0,.9);text(c,'世界を断つ',{y:.2,dur:1300,dl:0,col:'#fff',glow:'#ff3050'});
  const a=RND(-22,-12);later(700,()=>c.snd('break'));an(E(c,'',{left:(-W*.25)+'px',top:(H/2-3)+'px',width:(W*1.5)+'px',height:'6px',background:'linear-gradient(90deg,transparent,#fff 10%,#fff 90%,transparent)',boxShadow:'0 0 30px 8px #ff3050'}),[{transform:`rotate(${a}deg) scaleX(0)`,opacity:1},{transform:`rotate(${a}deg) scaleX(1)`,opacity:1,offset:.2},{transform:`rotate(${a}deg) scaleX(1) scaleY(.2)`,opacity:1,offset:.6},{opacity:0}],1000,700,'cubic-bezier(.9,0,.1,1)');
  const half=(t)=>{const e=E(c,'',{inset:'0',background:'linear-gradient(180deg,#1a0006,#30000a)',clipPath:t?`polygon(0 0,100% 0,100% ${50+Math.tan(a*Math.PI/180)*50}%,0 ${50-Math.tan(a*Math.PI/180)*50}%)`:`polygon(0 ${50-Math.tan(a*Math.PI/180)*50}%,100% ${50+Math.tan(a*Math.PI/180)*50}%,100% 100%,0 100%)`});an(e,[{opacity:0,transform:'translate(0,0)'},{opacity:.85,offset:.05},{opacity:.85,transform:`translate(${t?-14:14}px,${t?-10:10}px)`,offset:.7},{opacity:0}],900,850)};half(1);half(0);
  later(850,()=>{c.flash();c.hit(c.o)});return done(1800)}
function shrine(c){c.snd('np');tint(c,'radial-gradient(circle at 50% 80%,#6a0010,#1a0004 70%)',2400,0,.95);for(let i=0;i<5;i++){const p={x:c.W*(.1+i*.2),y:c.H*.92},e=E(c,'',{left:(p.x-6)+'px',top:(p.y-c.H*.55)+'px',width:'12px',height:(c.H*.55)+'px',background:'linear-gradient(#2a0004,#000)',borderTop:'3px solid #8a1020'});an(e,[{opacity:0,transform:'scaleY(0)'},{opacity:.8,transform:'scaleY(1)',offset:.3},{opacity:.8,offset:.85},{opacity:0}],2300,0)}
  for(let i=0;i<24;i++)slash(c,{x:RND(0,c.W),y:RND(0,c.H)},{col:'#ffb0b0',a:RND(-80,80),w:2,len:RND(80,200),dl:500+i*60,dur:240});later(600,()=>c.snd('slash'));later(1100,()=>c.hit(c.o));text(c,'伏魔御廚子',{y:.14,dur:2200,dl:200,col:'#ffe0e0',glow:'#c01020'});return done(2400)}
function kamado(c){const p=behind(c,0,30);glow(c,p,C.fire,80,500);proj(c,p,c.B,COMET('#ff8a2a'),{w:110,h:22,dur:420,dl:300});later(720,()=>{c.flash()});boom(c,c.B,'#ff6a1a',280,720);tint(c,'radial-gradient(circle,#ff8a2a99,#a01a0066 50%,transparent)',900,720);parts(c,c.B,40,{col:'#ffb060',up:1,r:220,dl:720,dur:1200});text(c,'開',{y:.3,size:56,dur:900,dl:100,glow:C.fire});return done(1500)}
function rika(c){const A=behind(c,0,-20);c.snd('np');tint(c,'radial-gradient(circle,#2a0a3a99,#000a 80%)',1700,0,.8);
  const e=E(c,'',{...at(A,220,220),borderRadius:'45% 45% 40% 40%',background:'radial-gradient(ellipse at 50% 40%,#1a0020,#0a000ecc 55%,transparent 72%)',boxShadow:'0 0 40px #7a3aa0'});an(e,[{opacity:0,transform:'scale(.3) translateY(40px)'},{opacity:1,transform:'scale(1) translateY(0)',offset:.4},{opacity:1,offset:.8},{opacity:0,transform:'scale(1.1)'}],1700);
  ring(c,A,'#e0e0ff',90,900,500,2);parts(c,A,24,{col:'#b080e0',up:1,r:150,dur:1200,jit:600});text(c,'顕現',{y:.4,dur:1300,dl:300,col:'#f0e0ff',glow:'#7a3aa0'});return done(1700)}
function trueLove(c){c.snd('np');tint(c,'linear-gradient(180deg,#0a0a1a,#1a1030 60%,#0a0814)',2600,0,.95);
  for(let i=0;i<24;i++){const y=RND(.55,.98),k=.5+(y-.55)*2,L=Math.min(100,c.H*.3)*k,x=RND(.03,.97)*c.W,tl=RND(-20,20),e=E(c,SW('#e8ecff','#202030','#606080'),{left:(x-L/2)+'px',top:(y*c.H-L*.18)+'px',width:L+'px',height:(L*.16)+'px',transformOrigin:'85% 50%',filter:'drop-shadow(0 0 4px #b0a0ff)'});an(e,[{transform:`translateY(${-c.H}px) rotate(${90+tl}deg)`,opacity:0},{transform:`translateY(0) rotate(${90+tl}deg)`,opacity:1,offset:.14},{transform:`translateY(0) rotate(${90+tl}deg)`,opacity:1,offset:.85},{opacity:0,transform:`translateY(0) rotate(${90+tl}deg)`}],2400,200+i*50,'cubic-bezier(.6,0,1,.6)')}
  const x=E(c,'',{left:(c.W/2-3)+'px',top:(c.H*.2)+'px',width:'6px',height:(c.H*.5)+'px',background:'#e0e0ff',boxShadow:'0 0 20px #b0a0ff'});an(x,[{opacity:0},{opacity:.7,offset:.3},{opacity:.7,offset:.8},{opacity:0}],2400,300);
  text(c,'真贋相愛',{y:.12,dur:2300,dl:300,col:'#f0f0ff',glow:'#8a70ff'});return done(2600)}
function jugon(c){for(let i=0;i<4;i++)ring(c,c.A,'#c0a0ff',160+i*60,700,i*120,2);text(c,'止まれ',{y:.42,size:30,dur:900,dl:100,col:'#f0e8ff',glow:'#7a3aa0'});later(300,()=>c.hit(c.o));return done(900)}
function cursedBeam(c){glow(c,c.A,'#d8e8ff',90,500);beam(c,c.A,c.B,{w:44,col:'#a0b8ff',over:80,dl:250,dur:700});later(350,()=>{c.hit(c.o);c.flash()});return done(950)}
function easyDomain(c){const e=E(c,'',{...at(c.A,170,170),borderRadius:'50%',border:'2px solid #8ff0e0',background:'radial-gradient(circle,transparent 55%,#8ff0e033)',boxShadow:'0 0 18px #8ff0e0'});an(e,[{transform:'scale(0)',opacity:0},{transform:'scale(1)',opacity:1,offset:.4},{opacity:0}],900);return done(500)}
/* ヘラクレス */
function berserk(c){tint(c,'radial-gradient(circle,#c0102088,transparent 70%)',900);ring(c,c.A,'#ff2040',220,700,0,5);parts(c,c.A,24,{col:'#ff4060',r:150,dur:700});later(100,()=>{c.hit(c.m);c.hit(c.o)});return done(700)}
function axe(c){slash(c,c.B,{col:'#b0a090',a:-60,w:11,len:200,dur:360});glow(c,c.B,'#ff6040',100,360,150);later(160,()=>{c.hit(c.o);c.snd('break');c.flash()});return done(480)}
function roar(c){for(let i=0;i<4;i++)ring(c,c.A,'#ffb0a0',Math.max(c.W,c.H)*.9,700,i*110,4);later(200,()=>{c.hit(c.o);c.hit(c.m)});return done(800)}
function nineLives(c){const B=c.B;c.snd('np');tint(c,'radial-gradient(circle,#40000aaa,#000a)',1500,0,.8);
  for(let i=0;i<9;i++){const a=-90+i*20+RND(-6,6);later(120+i*80,()=>{slash(c,{x:B.x+RND(-20,20),y:B.y+RND(-12,12)},{col:'#ff5040',a,w:9,len:Math.min(240,c.W*.6),dur:300});c.snd('slash');c.hit(c.o)})}
  later(120+9*80,()=>{c.flash()});boom(c,B,'#ff5040',240,120+9*80);text(c,'九',{y:.08,size:44,dur:1200,dl:120,glow:'#ff3020'});return done(1450)}
function grab(c){proj(c,c.A,c.B,ORB('#c09080'),{w:30,h:30,dur:200});ring(c,c.B,'#ffd0b0',160,400,200,6);later(220,()=>{c.hit(c.o);c.snd('break')});return done(460)}
/* ジャンヌ */
function flag(c,thr){if(thr)return(proj(c,c.A,c.B,`<i style="display:block;width:100%;height:100%;background:linear-gradient(90deg,#c8a040,#fff2c0);clip-path:polygon(0 40%,90% 40%,100% 50%,90% 60%,0 60%)"></i>`,{w:90,h:14,dur:180}),boomS(c,c.B,'#fff2c0',180),done(380));
  const e=E(c,`<svg viewBox="0 0 80 60" width="100%" height="100%"><path d="M4 4Q40 -4 76 8L72 34Q40 26 4 32Z" fill="#f4ecd8" stroke="#c8a040" stroke-width="2"/><path d="M40 8V30M30 18H50" stroke="#c8a040" stroke-width="3"/></svg>`,{...at(c.B,90,70),filter:'drop-shadow(0 0 8px #e0c070)'});an(e,[{opacity:0,transform:'rotate(-70deg) translateX(-40px)'},{opacity:1,transform:'rotate(0) translateX(0)',offset:.5},{opacity:0,transform:'rotate(30deg) translateX(20px)'}],420);
  slash(c,c.B,{col:'#fff2c0',a:20,w:6,dl:150});later(180,()=>{c.hit(c.o);c.snd('slash')});return done(460)}
function charge(c){line_dash(c,'#fff2c0');boomS(c,c.B,'#fff2c0',260);return done(480)}
const line_dash=(c,col)=>beam(c,c.A,c.B,{w:10,col,dur:300});
function judgement(c){const B=c.B;c.snd('np');for(let i=0;i<4;i++){const t=i*1.571+.785,p={x:B.x+Math.cos(t)*120,y:B.y+Math.sin(t)*80};chain(c,p,B,'#fff2c0',i*80,1200)}circ(c,B,170,'#ffe8a0',1300,100);text(c,'裁',{y:.38,size:56,dur:1200,dl:200,glow:'#e0c070'});later(400,()=>c.hit(c.o));return done(1300)}
function luminosite(c){const A=c.A;c.snd('np');tint(c,'radial-gradient(circle,#fff6d055,transparent 70%)',1700);
  for(let i=0;i<7;i++){const x=A.x+(i-3)*Math.min(46,c.W*.11);an(E(c,'',{left:(x-4)+'px',top:0,width:'8px',height:c.H+'px',background:'linear-gradient(180deg,transparent,#fff6d0,transparent)',boxShadow:'0 0 20px #e0c070'}),[{opacity:0,transform:'scaleY(0)'},{opacity:.9,transform:'scaleY(1)',offset:.3},{opacity:.6,offset:.8},{opacity:0}],1600,i*60)}
  const e=E(c,'',{...at(A,Math.min(300,c.W*.8),150),borderRadius:'50% 50% 10% 10%',border:'2px solid #ffe8a0',background:'linear-gradient(180deg,#fff6d044,#e0c07022)',boxShadow:'0 0 30px #e0c070,inset 0 0 30px #fff6d0'});an(e,[{opacity:0,transform:'scaleY(0)'},{opacity:1,transform:'scaleY(1)',offset:.4},{opacity:1,offset:.85},{opacity:0}],1600,200);
  text(c,'我が神はここにありて',{y:.1,size:Math.min(26,c.W/13),dur:1500,dl:300});return done(1700)}
function pucelle(c){const A=c.A,B=c.B;c.snd('np');tint(c,'radial-gradient(circle,#ff6a1a55,#3a0800cc 80%)',2100,0,.9);
  for(let i=0;i<14;i++){const x=A.x+RND(-80,80),h=RND(.4,.9)*c.H,e=E(c,'',{left:(x-14)+'px',top:(A.y-h+40)+'px',width:'28px',height:h+'px',borderRadius:'50% 50% 20% 20%',background:'linear-gradient(0deg,#ffd060,#ff6a1a 40%,#c01a10 75%,transparent)',filter:'blur(2px)',mixBlendMode:'screen',transformOrigin:'50% 100%'});an(e,[{transform:'scaleY(0)',opacity:0},{transform:'scaleY(1)',opacity:1,offset:.35},{transform:'scaleY(1.1) skewX(6deg)',opacity:.9,offset:.7},{opacity:0}],1400,i*40)}
  later(500,()=>c.snd('break'));beam(c,A,B,{w:70,col:'#ff6a1a',over:60,dl:1000,dur:800,bg:'linear-gradient(180deg,#ff6a1a,#ffd060 40%,#fff 50%,#ffd060 60%,#ff6a1a)'});boom(c,B,'#ff6a1a',240,1150);later(1150,()=>c.flash());
  parts(c,A,40,{col:'#ffb060',up:1,r:c.H*.7,dur:1500,jit:800});text(c,'紅蓮の聖女',{y:.14,dur:1800,dl:200,col:'#fff0d0',glow:'#ff4010'});return done(2100)}
/* カルナ */
function flameSlash(c,n=1){for(let i=0;i<n;i++){slash(c,{x:c.B.x+RND(-20,20),y:c.B.y+RND(-10,10)},{col:'#ff8a2a',a:RND(-60,-10),w:7,dl:i*90});glow(c,c.B,'#ff8a2a',80,300,i*90+80)}later(100,()=>{c.hit(c.o);c.snd('slash')});return done(n*90+320)}
function brahma(c){const p=behind(c,0,10);glow(c,p,'#ffb040',70,400);beam(c,p,c.B,{w:12,col:'#ff8a2a',over:40,dl:200,dur:500});boom(c,c.B,'#ff8a2a',150,350);return done(750)}
function flameAura(c){ring(c,c.A,'#ff8a2a',190,600,0,4);parts(c,c.A,22,{col:'#ffb040',up:1,r:120,dur:800});return done(0)}
function vasavi(c){const A=c.A,B=c.B,sun=behind(c,0,Math.min(110,c.H*.22));c.snd('np');tint(c,'linear-gradient(180deg,#3a1406,#a0481a 55%,#f0a050)',2600,0,.9);
  const s=E(c,'',{...at(sun,150,150),borderRadius:'50%',background:'radial-gradient(circle,#fff,#ffe080 35%,#ff9a2a 60%,transparent 70%)',boxShadow:'0 0 80px 30px #ffb04088'});an(s,[{opacity:0,transform:'scale(.1)'},{opacity:1,transform:'scale(1)',offset:.35},{opacity:1,transform:'scale(1.05)',offset:.6},{opacity:0,transform:'scale(1.6)'}],2300);
  for(let i=0;i<12;i++)beamDeg(c,sun,i*30,140,'#ffd060',300+i*30);
  later(1100,()=>c.snd('np'));beam(c,sun,B,{w:Math.min(120,c.W*.28),col:'#ffb040',over:c.H,dl:1200,dur:1100,bg:'linear-gradient(180deg,#ff8a2a,#fff6c0 30%,#fff 50%,#fff6c0 70%,#ff8a2a)'});
  later(1300,()=>{c.flash();c.hit(c.o)});tint(c,'#fff8e0',500,1500,.9);text(c,'日輪よ、死に随え',{y:.08,size:Math.min(28,c.W/12),dur:2200,dl:200,col:'#fff6dc',glow:'#ff8a2a'});return done(2600)}
/* メディア */
function lightRain(c){const n=3;for(let i=0;i<n;i++){const p=behind(c,(i-1)*60,30);circ(c,p,50,'#c090ff',500,i*60);proj(c,p,{x:c.B.x+RND(-30,30),y:c.B.y+RND(-15,15)},ORB('#c090ff'),{w:22,h:22,dur:260,dl:200+i*70})}boomS(c,c.B,'#c090ff',470);return done(620)}
function multiCircle(c){for(let i=0;i<5;i++){const t=-Math.PI/2+(i-2)*.6,p=behind(c,Math.sin(t+Math.PI/2)*Math.min(140,c.W*.32),40+Math.abs(i-2)*-10);circ(c,p,70,'#c090ff',900,i*70);beam(c,p,c.B,{w:6,col:'#c090ff',dl:380+i*50,dur:450})}later(450,()=>c.hit(c.o));glow(c,c.B,'#c090ff',130,450,450);return done(950)}
function ruleBreaker(c){const dag=`<svg viewBox="0 0 100 24" width="100%" height="100%"><polyline points="0,12 20,4 32,18 46,4 58,18 72,4 86,18 100,12" fill="none" stroke="url(#rb)" stroke-width="5"/><defs><linearGradient id="rb"><stop offset="0" stop-color="#ff4060"/><stop offset=".3" stop-color="#ffd040"/><stop offset=".6" stop-color="#40e0a0"/><stop offset="1" stop-color="#8060ff"/></linearGradient></defs></svg>`;
  proj(c,c.A,c.B,dag,{w:90,h:22,dur:320});later(320,()=>{c.snd('break');c.hit(c.o);c.flash()});shards(c,c.B,22,['#ff4060','#ffd040','#40e0a0','#8060ff','#ffffff'],320);text(c,'破戒',{y:.42,size:34,dur:900,dl:300,glow:'#b070ff'});return done(1100)}
function bind(c,col='#c090ff'){for(let i=0;i<3;i++)ring(c,c.B,col,150-i*20,600,i*100,3,1);later(300,()=>c.hit(c.o));return done(650)}
/* メドゥーサ */
function bloodFort(c){c.snd('np');tint(c,'radial-gradient(circle,#5a0010cc,#1a0004ee 80%)',2000,0,.9);circ(c,{x:c.W/2,y:c.H/2},Math.min(c.W,c.H)*.95,'#ff2040',1900);eyeAt(c,{x:c.W/2,y:c.H/2},'#ff3050',110,1600,300);text(c,'鮮血神殿',{y:.12,dur:1800,dl:200,col:'#ffe0e0',glow:'#c01020'});return done(2000)}
function mystic(c){eyeAt(c,behind(c,0,10),'#c060ff',90,900);tint(c,'linear-gradient(transparent,#8890a088,transparent)',700,400,.8,'saturation');later(500,()=>c.hit(c.o));text(c,'石化',{y:.42,size:26,dur:700,dl:400,col:'#e0e0e0',glow:'#808080'});return done(950)}
function bellerophon(c){const A=c.A,B=c.B;c.snd('np');tint(c,'radial-gradient(circle,#ffffff22,#000a 80%)',1900,0,.8);circ(c,A,180,'#ff3050',1000);glow(c,A,'#ffffff',160,700,400);
  proj(c,A,B,COMET('#e8f0ff'),{w:200,h:50,dur:550,dl:900,arc:-.7,ease:'cubic-bezier(.5,0,.8,.6)'});for(let i=0;i<8;i++)parts(c,toward(c,i/8),4,{col:'#e8f0ff',r:40,dl:950+i*50,dur:500});
  later(900,()=>c.snd('slash'));later(1450,()=>{c.flash()});boom(c,B,'#e8f0ff',260,1450);text(c,'騎英の手綱',{y:.12,dur:1600,dl:200,col:'#fff',glow:'#ff3050'});return done(1950)}
function chainDagger(c){chain(c,c.A,c.B,'#c0c0d0',0,500);proj(c,c.A,c.B,SW('#d0d0e0','#404050','#808090'),{w:50,h:12,dur:200});later(200,()=>{c.hit(c.o);c.snd('slash')});return done(420)}
function chainBind(c){const B=c.B;for(let i=0;i<3;i++){const t=i*2.09,p={x:B.x+Math.cos(t)*110,y:B.y+Math.sin(t)*60};chain(c,p,B,'#c0c0d0',i*60,700)}later(250,()=>c.hit(c.o));return done(650)}
/* モードレッド */
function redBolt(c,n=1){for(let i=0;i<n;i++)bolt(c,c.A,{x:c.B.x+RND(-20,20),y:c.B.y+RND(-10,10)},'#ff2040',i*90,380);glow(c,c.B,'#ff2040',90,350,80);later(80,()=>{c.hit(c.o);c.snd('break')});return done(n*90+360)}
function clarentBlood(c){const A=c.A,B=c.B;c.snd('np');tint(c,'radial-gradient(circle,#5a0010aa,#000c 80%)',2100,0,.85);for(let i=0;i<8;i++)bolt(c,{x:A.x+RND(-140,140),y:c.top?0:c.H},A,'#ff2040',i*90,320,2);
  glow(c,A,'#ff2040',140,900,200);later(1000,()=>c.snd('np'));beam(c,A,B,{w:Math.min(100,c.W*.24),col:'#ff2040',over:c.H,dl:1000,dur:1000,bg:'linear-gradient(180deg,#ff2040,#ff8090 35%,#fff 50%,#ff8090 65%,#ff2040)'});
  for(let i=0;i<6;i++)bolt(c,A,{x:B.x+RND(-80,80),y:B.y+RND(-40,40)},'#ff2040',1050+i*70,300,2,50);later(1150,()=>{c.flash();c.hit(c.o)});text(c,'我が麗しき父への叛逆',{y:.1,size:Math.min(24,c.W/14),dur:1900,dl:200,col:'#ffe0e0',glow:'#ff2040'});return done(2100)}
function redAura(c){ring(c,c.A,'#ff2040',190,600,0,3);for(let i=0;i<4;i++)bolt(c,c.A,{x:c.A.x+RND(-110,110),y:c.A.y+RND(-60,60)},'#ff2040',i*80,260,2,14);return done(0)}
/* アーラシュ */
function stella(c){const A=c.A,B=c.B,sky={x:A.x,y:c.top?c.H+40:-40};c.snd('np');tint(c,'linear-gradient(180deg,#0a1030,#1a2a50 60%,#3a4a6a)',3000,0,.9);
  glow(c,A,'#d0f0ff',160,900,0);parts(c,A,30,{col:'#d0f0ff',inward:1,r:160,dur:700});beam(c,A,sky,{w:8,col:'#d0f0ff',dl:800,dur:700});later(800,()=>c.snd('slash'));
  later(1600,()=>c.snd('np'));tint(c,'radial-gradient(circle at 50% 50%,#fff,#d0f0ff 40%,#6080c0 70%)',1300,1600,1);for(let i=0;i<5;i++)ring(c,B,'#ffffff',Math.max(c.W,c.H)*1.4,1100,1600+i*120,6);later(1650,()=>{c.flash();c.hit(c.o)});
  text(c,'流星一条',{y:.38,dur:1600,dl:1400,col:'#0a1030',glow:'#ffffff'});return done(3000)}
function rapid(c,n=2){for(let i=0;i<n;i++)proj(c,c.A,{x:c.B.x+RND(-20,20),y:c.B.y+RND(-10,10)},ARW('#b0e0ff'),{w:70,h:10,dur:220,dl:i*100});later(220,()=>c.hit(c.o));glow(c,c.B,'#b0e0ff',70,260,220+(n-1)*100);return done(320+n*100)}
function pin(c){proj(c,c.A,c.B,ARW('#b0e0ff'),{w:70,h:10,dur:260});ring(c,c.B,'#b0e0ff',100,400,260,2,1);later(260,()=>c.hit(c.o));return done(560)}
function aimAt(c){const e=E(c,`<svg viewBox="0 0 100 100" width="100%" height="100%"><circle cx="50" cy="50" r="40" fill="none" stroke="#ff6070" stroke-width="3"/><path d="M50 0V30M50 70V100M0 50H30M70 50H100" stroke="#ff6070" stroke-width="3"/></svg>`,at(c.B,90,90));an(e,[{opacity:0,transform:'scale(2) rotate(-90deg)'},{opacity:1,transform:'scale(1) rotate(0)',offset:.4},{opacity:1,offset:.8},{opacity:0}],900);return done(0)}
function eyeGlint(c,col=C.gold){eyeAt(c,behind(c,0,20),col,70,700);return done(0)}
/* 蒼崎青子：青い魔弾と、時を刻む環（第五魔法） */
const AOB='#3a8cff';
function aoShots(c,n=3){for(let i=0;i<n;i++){const p=behind(c,(i-(n-1)/2)*50,24);proj(c,p,{x:c.B.x+RND(-24,24),y:c.B.y+RND(-12,12)},ORB(AOB),{w:20,h:20,dur:220,dl:i*80})}later(220,()=>c.hit(c.o));boomS(c,c.B,AOB,220+(n-1)*80);return done(320+n*80)}
function aoCannon(c){glow(c,c.A,AOB,90,450);circ(c,behind(c,0,30),70,AOB,700);beam(c,c.A,c.B,{w:34,col:AOB,over:60,dl:300,dur:600});later(380,()=>{c.hit(c.o);c.flash()});return done(950)}
function aoMagic(c){const A=c.A,B=c.B;c.snd('np');tint(c,'radial-gradient(circle,#0a2a6acc,#000d 80%)',2400,0,.85);
  for(let i=0;i<3;i++)ring(c,A,i%2?'#bfe4ff':AOB,120+i*60,1200,i*150,3);circ(c,A,150,AOB,1300,100);parts(c,A,24,{col:'#bfe4ff',inward:1,r:170,dur:800});
  later(1000,()=>c.snd('np'));beam(c,A,B,{w:Math.min(110,c.W*.26),col:AOB,over:c.H,dl:1000,dur:1000,bg:'linear-gradient(180deg,'+AOB+',#9fd0ff 35%,#fff 50%,#9fd0ff 65%,'+AOB+')'});
  later(1150,()=>{c.flash();c.hit(c.o)});text(c,'第五魔法「青」',{y:.1,size:Math.min(26,c.W/12),dur:1900,dl:200,col:'#e6f2ff',glow:AOB});return done(2300)}
/* アルトリア・オルタ：黒い魔力と赤い筋。光を呑む黒の極光（エクスカリバー・モルガン） */
const AAB='#c0182e',AAK='#1a0610';
function aaMorgan(c){const A=c.A,B=c.B;tint(c,'radial-gradient(circle,#2a0010cc,#000e 80%)',2300,0,.9);parts(c,A,40,{col:'#ff4060',inward:1,r:Math.min(220,c.W*.5),dur:800,jit:300});circ(c,A,130,AAB,1000);
  an(E(c,'',{left:(A.x-10)+'px',top:0,width:'20px',height:c.H+'px',background:'linear-gradient(90deg,transparent,#300010,'+AAB+',#300010,transparent)',boxShadow:'0 0 40px 14px #c0182e88'}),[{opacity:0,transform:'scaleX(0)'},{opacity:1,transform:'scaleX(1)',offset:.5},{opacity:0,transform:'scaleX(3)'}],900,200);
  later(900,()=>c.snd('np'));beam(c,A,B,{w:Math.min(120,c.W*.26),over:c.H,col:AAB,dl:900,dur:1100,bg:'linear-gradient(180deg,'+AAK+','+AAB+' 30%,#120008 50%,'+AAB+' 70%,'+AAK+')'});beam(c,A,B,{w:18,over:c.H,col:'#ff6070',dl:950,dur:900});
  later(1050,()=>{c.flash();c.hit(c.o)});parts(c,B,30,{col:'#ff4060',r:180,dl:1050,dur:900});text(c,'約束された勝利の剣',{y:.1,size:Math.min(24,c.W/13),dur:1800,dl:200,col:'#ffd0d8',glow:AAB});return done(2100)}
function aaCharge(c){glow(c,c.A,AAB,100,400);proj(c,c.A,c.B,ORB(AAB),{w:46,h:46,dur:260});later(260,()=>{slash(c,c.B,{col:AAB,a:-30,w:8});slash(c,c.B,{col:'#9aa0b0',a:30,w:5,dl:80});c.hit(c.o);c.snd('slash');c.flash()});ring(c,c.B,AAB,140,420,260,3);return done(720)}
function aaWave(c){proj(c,c.A,c.B,ORB(AAB),{w:60,h:14,dur:280});later(280,()=>{slash(c,c.B,{col:AAB,a:-10,w:6});c.hit(c.o)});return done(500)}
/* 佐々木小次郎：長い刀の一閃と、同時に走る三つの太刀筋（燕返し） */
const KJB='#cfe0ff';
function kjFlow(c,n=2){for(let i=0;i<n;i++)slash(c,c.B,{col:KJB,a:i?30:-30,w:5,dl:i*120});later(130,()=>{c.hit(c.o);c.snd('slash')});return done(300+n*120)}
function tsubame(c){const B=c.B;c.snd('np');tint(c,'radial-gradient(circle,#10183acc,#000d 80%)',1900,0,.8);
  text(c,'秘剣・燕返し',{y:.1,size:Math.min(26,c.W/12),dur:1700,dl:100,col:'#f0e6c8',glow:'#6a88c8'});
  later(700,()=>{[-40,0,40].forEach(a=>slash(c,B,{col:a?KJB:'#ffffff',a,w:8}));c.snd('slash')});
  later(760,()=>{c.flash();c.hit(c.o)});return done(1800)}
/* 言峰綺礼：指の間に挟んだ細身の投擲剣（黒鍵）と、踏み込む拳。奥の手は光の十字が浮かぶ洗礼の詠唱 */
const KRC='#b48c6a',KRW='#ece4d4';
function kKeys(c,n=3,big){for(let i=0;i<n;i++){const p=behind(c,(i-(n-1)/2)*36,16);proj(c,p,{x:c.B.x+RND(-18,18),y:c.B.y+RND(-10,10)},SW(KRW,'#3a2a20','#8c7a64'),{w:big?110:64,h:big?16:9,dur:big?200:240,dl:i*70})}
  const t=(big?200:240)+(n-1)*70;if(big){ring(c,c.B,KRC,150,420,t,5);later(t,()=>{c.hit(c.o);c.snd('break');c.flash()})}else{glow(c,c.B,KRW,60,260,t);later(t,()=>{c.hit(c.o);c.snd('slash')})}return done(t+260)}
function kFist(c,heavy){const p=c.B;proj(c,toward(c,.5),p,ORB(KRC),{w:heavy?40:26,h:heavy?40:26,dur:heavy?140:160});ring(c,p,KRC,heavy?190:120,heavy?520:380,140,heavy?6:4);glow(c,p,'#fff',heavy?100:60,280,140);
  if(heavy){ring(c,p,KRW,260,600,220,2);parts(c,p,14,{col:KRC,r:120,dl:150,dur:600});later(150,()=>{c.hit(c.o);c.snd('break');c.flash()})}else later(160,()=>c.hit(c.o));return done(heavy?620:400)}
function kBaptism(c){const A=c.A,B=c.B;c.snd('np');tint(c,'radial-gradient(circle,#2a1e14cc,#000d 80%)',2300,0,.85);circ(c,B,170,KRW,1500,0);
  const X=E(c,`<svg viewBox="0 0 60 90" width="100%" height="100%"><path d="M26 0h8v26h26v8H34v56h-8V34H0v-8h26z" fill="${KRW}"/></svg>`,{...at(B,90,135),filter:`drop-shadow(0 0 16px ${KRW}) drop-shadow(0 0 30px ${KRC})`});
  an(X,[{opacity:0,transform:'scale(.4) translateY(-40px)'},{opacity:1,transform:'scale(1) translateY(0)',offset:.35},{opacity:1,offset:.75},{opacity:0,transform:'scale(1.6)'}],1800,200);
  parts(c,B,26,{col:KRW,inward:1,r:170,dur:900,dl:200});later(1100,()=>{glow(c,B,KRW,260,700);ring(c,B,KRW,300,700,0,4);c.flash();c.hit(c.o);c.snd('np')});
  text(c,'洗礼詠唱',{y:.1,size:Math.min(26,c.W/12),dur:1900,dl:200,col:'#fbf6ec',glow:KRC});return done(2200)}
/* ディルムッド：紅（魔を断つ）と黄（癒えない傷）の二本の槍 */
const DMR='#ff3a5a',DMY='#ffd23a';
function dmTwin(c,n=2){for(let i=0;i<n;i++){const col=i%2?DMY:DMR,o={x:c.B.x+RND(-26,26),y:c.B.y+RND(-12,12)};proj(c,toward(c,.6),o,SPEAR(col,'#3a1408'),{w:84,h:10,dur:130,dl:i*110});later(i*110+120,()=>{c.hit(c.o);c.snd('slash')})}return done(n*110+180)}
function dmRose(c,col,nm,brk){const A=c.A,B=c.B;glow(c,A,col,90,400);proj(c,toward(c,.4),B,SPEAR(col,'#3a1408'),{w:120,h:14,dur:240,dl:260});later(240,()=>c.snd('slash'));
  later(500,()=>{c.hit(c.o);c.flash()});ring(c,B,col,brk?150:110,520,500,3);if(brk)for(let i=0;i<10;i++)beamDeg(c,B,i*36,RND(30,70),col,520);else glow(c,B,col,120,900,500);
  text(c,nm,{y:.12,size:Math.min(24,c.W/13),dur:1200,dl:100,col:'#fff',glow:col});return done(1000)}
function dmBoth(c){const A=c.A,B=c.B;c.snd('np');tint(c,'radial-gradient(circle,#3a1a08aa,#000b 80%)',1800,0,.8);circ(c,A,120,DMR,900);circ(c,A,90,DMY,900,120);
  [DMR,DMY].forEach((col,i)=>proj(c,behind(c,(i?1:-1)*50,20),B,SPEAR(col,'#3a1408'),{w:130,h:16,dur:380,dl:500+i*120,arc:i?-.4:.4}));
  later(1000,()=>{for(let i=0;i<12;i++)beamDeg(c,B,i*30,RND(50,100),i%2?DMY:DMR,0);c.hit(c.o);c.flash()});ring(c,B,DMY,180,700,1000,3);
  text(c,'双槍・紅黄の薔薇',{y:.1,size:Math.min(24,c.W/13),dur:1600,dl:150,col:'#fff2d0',glow:DMR});return done(1700)}
/* 呪腕のハサン：黒い短刀（ダーク）と、影から伸びる呪いの腕が心臓を掴む（妄想心音） */
const HSB='#b0203c';
const DRK=()=>SW('#1a1a22','#3a2030','#601830');
function hsDarks(c,n=3){for(let i=0;i<n;i++){const p=behind(c,(i-(n-1)/2)*40,18);proj(c,p,{x:c.B.x+RND(-18,18),y:c.B.y+RND(-10,10)},DRK(),{w:46,h:10,dur:200,dl:i*70})}later(200,()=>{c.hit(c.o);c.snd('slash')});return done(300+n*70)}
function hsShade(c){an(E(c,'',{...at(c.A,120,120),borderRadius:'50%',background:'radial-gradient(circle,#000c,#0000 70%)'}),[{opacity:0,transform:'scale(.6)'},{opacity:1,transform:'scale(1.3)',offset:.5},{opacity:0,transform:'scale(1.6)'}],700);return done(0)}
function zabaniya(c){const A=c.A,B=c.B;c.snd('np');tint(c,'radial-gradient(circle,#2a0010cc,#000e 80%)',2200,0,.9);
  parts(c,A,20,{col:'#600018',inward:1,r:150,dur:700});glow(c,A,'#400010',120,800);
  beam(c,A,B,{w:22,col:'#14080c',over:0,dl:600,dur:700,bg:'linear-gradient(180deg,#000,#3a0818 40%,#601830 50%,#3a0818 60%,#000)'});
  const h=E(c,`<svg viewBox="0 0 100 100" width="100%" height="100%"><path d="M50 84 L18 50 A16 16 0 0 1 50 26 A16 16 0 0 1 82 50Z" fill="${HSB}" stroke="#ff8090" stroke-width="3"/></svg>`,at(B,70,70));
  an(h,[{opacity:0,transform:'scale(.4)'},{opacity:1,transform:'scale(1.1)',offset:.35},{opacity:1,transform:'scale(1)',offset:.6},{opacity:0,transform:'scale(.2)'}],1300,600);
  later(1350,()=>{c.flash();c.hit(c.o);c.snd('break')});ring(c,B,HSB,140,500,1350,4);
  text(c,'妄想心音',{y:.1,size:Math.min(26,c.W/12),dur:1800,dl:200,col:'#ffe0e6',glow:HSB});return done(2100)}
/* イスカンダル：雷をまとう戦車の突進と、砂塵の地平に並ぶ軍勢（固有結界） */
const IKG='#ffd27a',IKB='#8fd0ff';
function ikBolts(c,p,n=4,dl=0){for(let i=0;i<n;i++)bolt(c,{x:p.x+RND(-60,60),y:p.y-RND(60,120)},{x:p.x+RND(-20,20),y:p.y+RND(-10,10)},IKB,dl+i*70,320,2.5,22)}
function ikCharge(c,big){const A=c.A,B=c.B,s=big?70:46;glow(c,A,IKG,big?130:90,500);ikBolts(c,A,big?5:3);
  proj(c,A,B,COMET(IKG),{w:s*2.4,h:s,dur:big?520:380,dl:big?250:120,ease:'cubic-bezier(.6,0,.9,.6)'});
  for(let i=0;i<(big?6:3);i++)bolt(c,toward(c,.2+i*.12),toward(c,.32+i*.12),IKB,(big?250:120)+i*60,260,2,18);
  const t=(big?770:500);later(t,()=>{c.hit(c.o);c.snd('break')});glow(c,B,IKG,big?200:110,500,t);ikBolts(c,B,big?6:3,t);if(big){ring(c,B,IKB,240,600,t,4);parts(c,B,22,{col:IKG,r:150,dl:t,dur:700});later(t,()=>c.flash())}
  return done(t+(big?500:260))}
function ikVia(c){c.snd('np');tint(c,'radial-gradient(ellipse at 50% 30%,#2a3a6acc,#05060ae6 80%)',2300,0,.9);circ(c,behind(c,0,30),150,IKG,1200);
  for(let i=0;i<8;i++)bolt(c,{x:RND(0,c.W),y:0},{x:c.A.x+RND(-40,40),y:c.A.y},IKB,i*90,360,3,40);
  text(c,'遥かなる蹂躙制覇',{y:.12,size:Math.min(28,c.W/11),dur:2000,dl:150,col:'#fff4d6',glow:IKG});sub(c,'VIA EXPUGNATIO',{y:.12+Math.min(28,c.W/11)/c.H+.04,dur:2000,dl:300});
  later(800,()=>ikCharge(c,1));return done(2300)}
function ikArmy(c){const W=c.W,H=c.H;c.snd('np');
  tint(c,'linear-gradient(180deg,#5a8ad0 0%,#a8c8e8 40%,#f0d8a0 58%,#c89a58 60%,#8a6030 100%)',3000,0,.95);
  an(E(c,'',{left:0,right:0,top:(H*.6-2)+'px',height:'3px',background:'linear-gradient(90deg,transparent,#fff4c0,transparent)',boxShadow:'0 0 18px 4px #ffd27a'}),[{opacity:0,transform:'scaleX(0)'},{opacity:1,transform:'scaleX(1)',offset:.2},{opacity:1,offset:.85},{opacity:0}],3000);
  for(let r=0;r<3;r++)for(let i=0;i<18;i++){const x=(i+.5)/18*W+RND(-6,6),y=H*(.6+r*.06),h=18+r*8,e=E(c,`<svg viewBox="0 0 10 40" width="100%" height="100%"><line x1="5" y1="0" x2="5" y2="40" stroke="#3a2a18" stroke-width="1.4"/><path d="M5 0 L7.5 6 L2.5 6Z" fill="#e8e0c8"/><rect x="1" y="22" width="8" height="18" rx="2" fill="#2a1e12"/></svg>`,{left:(x-h/8)+'px',top:(y-h)+'px',width:(h/4)+'px',height:h+'px'});
   an(e,[{opacity:0,transform:'translateY(20px)'},{opacity:1,transform:'translateY(0)',offset:.25},{opacity:1,offset:.85},{opacity:0}],2800,200+r*250+i*20)}
  parts(c,{x:W/2,y:H*.62},26,{col:'#f0d8a0',up:1,r:H*.5,dur:2000,jit:1200,size:3});
  text(c,'王の軍勢',{y:.16,dur:2600,dl:500,col:'#fff6dc',glow:IKG});sub(c,'IONIOI HETAIROI',{y:.16+Math.min(40,W/9)/H+.04,dur:2600,dl:650});
  later(400,()=>c.snd('slash'));return done(3000)}
/* 両儀式：蒼い眼の光と、死の線をなぞる一閃 */
const SKB='#5aa0ff';
function skLine(c,w=4){const B=c.B;const e=E(c,`<svg viewBox="0 0 200 200" width="100%" height="100%"><path d="M20 170 L180 30" stroke="#dfe8ff" stroke-width="${w}" stroke-linecap="round"/><path d="M20 170 L180 30" stroke="${SKB}" stroke-width="${w*3}" stroke-opacity=".35" stroke-linecap="round"/></svg>`,at(B,180,180));
  an(e,[{opacity:0,clipPath:'inset(0 100% 0 0)'},{opacity:1,clipPath:'inset(0 0 0 0)',offset:.35},{opacity:1,offset:.7},{opacity:0}],520);later(180,()=>c.hit(c.o));return done(560)}
function skPoint(c){const A=c.A,B=c.B;c.snd('np');tint(c,'radial-gradient(circle,#0a1838cc,#000e 80%)',2000,0,.9);eyeAt(c,behind(c,0,20),SKB,90,900);
  later(700,()=>{ring(c,B,'#dfe8ff',40,500,0,2);ring(c,B,SKB,160,700,120,3)});later(1150,()=>{skLine(c,6);c.flash()});
  text(c,'直死',{y:.12,size:Math.min(30,c.W/10),dur:1700,dl:250,col:'#e6eeff',glow:SKB});return done(1900)}
/* 伏黒恵：足元の影だまりから式神が飛び出す（式神の姿は描かず、影と色で表す） */
const MGB='#5a6cff',MGS='#0a0c1a';
function pool(c,p,w=120,dur=700,dl=0){const e=E(c,'',{left:(p.x-w/2)+'px',top:(p.y-w*.14)+'px',width:w+'px',height:(w*.28)+'px',borderRadius:'50%',background:`radial-gradient(ellipse,${MGS} 40%,${MGB}55 70%,transparent 75%)`,boxShadow:`0 0 14px ${MGB}88`});an(e,[{opacity:0,transform:'scale(.2)'},{opacity:1,transform:'scale(1)',offset:.3},{opacity:1,offset:.75},{opacity:0}],dur,dl);return e}
function mgDog(c){const p=behind(c,0,-10);pool(c,p,110,600);proj(c,p,c.B,COMET('#c8ccff'),{w:70,h:18,dur:200,dl:120});proj(c,p,c.B,COMET('#20243a'),{w:70,h:18,dur:200,dl:200});later(300,()=>{slash(c,c.B,{col:'#e0e4ff',a:-30,w:4,len:90,dur:200});slash(c,c.B,{col:'#e0e4ff',a:30,w:4,len:90,dl:60,dur:200});c.hit(c.o);c.snd('slash')});return done(560)}
function mgNue(c){const p=behind(c,0,60);pool(c,behind(c,0,-10),100,500);glow(c,p,'#ffe680',60,500);bolt(c,p,c.B,'#ffe680',250,360,3,30);bolt(c,p,c.B,'#fff6c0',330,300,2,40);later(300,()=>{c.hit(c.o);c.flash()});return done(700)}
function mgSnake(c){const B=c.B;pool(c,{x:B.x,y:B.y+30},150,1000);for(let i=0;i<3;i++)ring(c,B,i%2?'#8a90c0':MGB,90+i*30,700,150+i*90,4);later(300,()=>{c.hit(c.o);c.snd('break')});return done(800)}
function mgElephant(c){const A=c.A,B=c.B;pool(c,behind(c,0,-10),160,1100);circ(c,A,110,'#6ab0ff',800);beam(c,A,B,{w:70,col:'#5aa0ff',over:40,dl:350,dur:600,bg:'linear-gradient(180deg,#2a60c0,#a0d8ff 45%,#fff 50%,#a0d8ff 55%,#2a60c0)'});later(450,()=>{c.hit(c.o);c.flash();c.snd('break')});parts(c,B,30,{col:'#a0d8ff',r:180,dl:450,dur:900});return done(1100)}
function mgRabbit(c){const A=c.A;pool(c,A,140,900);parts(c,A,28,{col:'#e8eaff',r:160,dur:900,jit:300});return done(0)}
function mgDomain(c){c.snd('np');tint(c,`radial-gradient(circle at 50% 70%,#141a40,${MGS} 60%,#000 90%)`,2600,0,.95);
  for(let i=0;i<14;i++){const x=RND(.04,.96)*c.W,y=RND(.55,.95)*c.H;pool(c,{x,y},RND(80,180),2200,200+i*70)}
  for(let i=0;i<10;i++)ring(c,{x:c.W/2,y:c.H*.75},i%2?'#2a3060':MGB,Math.max(c.W,c.H)*(.3+i*.08),2000,i*120,2);
  text(c,'嵌合暗翳庭',{y:.12,dur:2300,dl:300,col:'#e8ecff',glow:MGB});return done(2600)}
function mgGeneral(c){const A=c.A,B=c.B;c.snd('np');tint(c,'radial-gradient(circle,#1a1a2a,#000 75%)',3000,0,.97);
  sub(c,'布瑠部由良由良',{y:.2,dur:1200,dl:0});
  const wh=E(c,`<svg viewBox="0 0 100 100" width="100%" height="100%"><circle cx="50" cy="50" r="30" fill="none" stroke="#e8e0c0" stroke-width="4"/>${[...Array(8)].map((_,i)=>`<g transform="rotate(${i*45} 50 50)"><path d="M50 20V6" stroke="#e8e0c0" stroke-width="5"/><circle cx="50" cy="5" r="3" fill="#e8e0c0"/></g>`).join('')}<circle cx="50" cy="50" r="6" fill="#e8e0c0"/></svg>`,{...at({x:c.W/2,y:c.H*.32},150,150),filter:'drop-shadow(0 0 12px #fff8d0)'});
  an(wh,[{opacity:0,transform:'scale(.4) rotate(0)'},{opacity:1,transform:'scale(1) rotate(45deg)',offset:.4},{opacity:1,transform:'scale(1) rotate(90deg)',offset:.8},{opacity:0,transform:'scale(1.3) rotate(135deg)'}],2600,600);
  pool(c,A,220,2800,200);later(1200,()=>c.snd('np'));slash(c,B,{col:'#fff8e0',a:-50,w:10,len:Math.min(320,c.W*.8),dl:1700,dur:360});slash(c,B,{col:'#fff8e0',a:20,w:8,len:Math.min(280,c.W*.7),dl:1850,dur:360});
  later(1750,()=>{c.flash();c.hit(c.o)});text(c,'八握剣異戒神将魔虚羅',{y:.62,size:Math.min(24,c.W/13),dur:1800,dl:900,col:'#fff8e0',glow:'#a08040'});return done(3000)}
/* ランスロット：掴んだ物を黒く染めて武器にする・湖の光の剣 */
const LKB='#c02030',LKL='#6a8cff';
function owner(c){ring(c,c.A,LKB,150,500,0,4,1);parts(c,c.A,14,{col:'#401020',inward:1,r:110,dur:420});proj(c,behind(c,0,30),c.B,SW('#1a0a14','#401020',LKB),{w:90,h:18,dur:280,dl:300});glow(c,c.B,LKB,80,300,580);later(580,()=>{c.hit(c.o);c.snd('slash')});return done(800)}
function gunBurst(c){for(let i=0;i<4;i++)proj(c,c.A,{x:c.B.x+RND(-26,26),y:c.B.y+RND(-14,14)},ORB('#ff6040'),{w:10,h:10,dur:160,dl:i*70});later(160,()=>c.hit(c.o));boomS(c,c.B,LKB,160+3*70);return done(500)}
function arondight(c){const A=c.A,B=c.B;c.snd('np');tint(c,'radial-gradient(circle,#0a0a24cc,#000d 80%)',2200,0,.88);parts(c,A,30,{col:'#20102a',r:160,dur:900});
  later(300,()=>c.snd('break'));glow(c,A,LKL,150,900,350);for(let i=0;i<3;i++)ring(c,A,i%2?'#bcd0ff':LKL,110+i*50,900,400+i*120,3);
  for(let i=0;i<5;i++)slash(c,{x:B.x+RND(-30,30),y:B.y+RND(-20,20)},{col:i%2?'#dfe8ff':LKL,a:RND(-70,70),len:Math.min(220,c.W*.5),w:6,dl:1100+i*90});
  later(1150,()=>{c.flash();c.hit(c.o)});text(c,'無毀なる湖光',{y:.12,size:Math.min(28,c.W/11),dur:1800,dl:300,col:'#eef2ff',glow:LKL});return done(2200)}
/* スカサハ：紫のルーンと二本の紅い槍（死翔の槍は二本が空から交差して落ちる） */
const SCB='#c02848',SCR='#c8a8f0';
function scDual(c){for(let i=0;i<2;i++){const o={x:c.B.x+RND(-26,26),y:c.B.y+RND(-12,12)};proj(c,toward(c,.6),o,SPEAR(SCB),{w:80,h:10,dur:130,dl:i*110});later(i*110+120,()=>{c.hit(c.o);c.snd('slash')})}return done(2*110+200)}
function scSpear(c){const A=c.A,B=c.B,up=c.top?c.H+60:-60;circ(c,A,120,SCR,900);tint(c,'radial-gradient(circle,#2a0a3acc,#000c 80%)',2000,0,.85);
  for(let i=0;i<2;i++)proj(c,A,{x:A.x+(i?50:-50),y:up},SPEAR(SCB),{w:110,h:14,dur:420,dl:i*120,r:c.top?90:-90});later(150,()=>c.snd('slash'));
  for(let i=0;i<2;i++){const s={x:B.x+(i?-c.W*.3:c.W*.3),y:c.top?c.H+20:-20};proj(c,s,B,SPEAR(SCB),{w:140,h:16,dur:420,dl:800+i*90})}
  later(1300,()=>{for(let i=0;i<12;i++)beamDeg(c,B,i*30,RND(50,100),SCB,0);c.hit(c.o);c.flash()});ring(c,B,SCR,200,700,1300,3);
  text(c,'死翔の槍',{y:.1,size:Math.min(24,c.W/12),dur:1700,dl:200,col:'#f0e0ff',glow:SCB});return done(2000)}
/* エルキドゥ：大地から芽吹く緑の光と天の鎖（宝具は鎖で繋ぎ止めてから光の楔を打ち込む） */
const EKG='#3fbf8a',EKC='#e8d8a0';
function ekNP(c){const A=c.A,B=c.B;c.snd('np');tint(c,'radial-gradient(circle at 50% 60%,#0a3a2acc,#000d 80%)',2600,0,.9);circ(c,A,140,EKG,1400,0);parts(c,A,22,{col:EKC,inward:1,r:160,dur:800});
  for(let i=0;i<6;i++){const t=i*1.047+RND(-.2,.2),p={x:B.x+Math.cos(t)*Math.min(c.W*.42,190),y:B.y+Math.sin(t)*90};portal(c,p,36,EKG,1500,300+i*70);chain(c,p,B,EKC,500+i*70,1200)}
  later(1200,()=>c.snd('np'));beam(c,A,B,{w:Math.min(90,c.W*.22),col:EKG,over:c.H,dl:1200,dur:900,bg:'linear-gradient(180deg,'+EKG+',#c8ffe0 40%,#fff 50%,#c8ffe0 60%,'+EKG+')'});
  later(1350,()=>{c.flash();c.hit(c.o)});ring(c,B,EKC,200,700,1350,3);text(c,'人よ、神を繋ぎ止めよう',{y:.1,size:Math.min(22,c.W/14),dur:2000,dl:200,col:'#eafff4',glow:EKG});return done(2500)}
/* 2026-12-09 新キャラ30体（Claude案）：宝具・大技は形（k）と色だけ変える汎用の演出 gnp。
   k：beam 光線／rain 降り注ぐ矢弾／slash 連続斬り／stake 地から突き上がる杭／bolt 雷／thrust 連続の突き／wave 広がる音や衝撃／burst 炸裂 */
function gnp(c,o){const A=c.A,B=c.B,col=o.col,c2=o.c2||'#fff',k=o.k;c.snd('np');tint(c,`radial-gradient(circle at 50% 55%,${col}55,#000d 80%)`,2300,0,.9);circ(c,A,130,col,1100,0);parts(c,A,18,{col:c2,inward:1,r:150,dur:700});
  if(k==='beam'){beam(c,A,B,{w:Math.min(80,c.W*.2),col,over:c.H,dl:800,dur:900,bg:`linear-gradient(180deg,${col},${c2} 40%,#fff 50%,${c2} 60%,${col})`});later(950,()=>{c.flash();c.hit(c.o)})}
  else if(k==='rain'){for(let i=0;i<18;i++){const s={x:B.x+RND(-c.W*.35,c.W*.35),y:c.top?c.H+20:-20};proj(c,s,{x:B.x+RND(-40,40),y:B.y+RND(-20,20)},ARW(c2),{w:60,h:8,dur:380,dl:700+i*40})}later(1100,()=>{c.hit(c.o);c.flash()})}
  else if(k==='slash'){for(let i=0;i<(o.n||3);i++)slash(c,B,{col:c2,a:-60+i*40,len:Math.min(200,c.W*.5),w:6,dl:700+i*110});later(800,()=>c.hit(c.o));later(1050,()=>c.flash())}
  else if(k==='stake'){for(let i=0;i<14;i++){const x=B.x+RND(-c.W*.35,c.W*.35),h=RND(60,130),e=E(c,'',{left:(x-5)+'px',top:(B.y+40-h)+'px',width:'10px',height:h+'px',background:`linear-gradient(0deg,#2a1a10,${c2})`,clipPath:'polygon(50% 0,100% 100%,0 100%)',transformOrigin:'50% 100%'});an(e,[{transform:'scaleY(0)'},{transform:'scaleY(1)',offset:.2},{transform:'scaleY(1)',offset:.85},{transform:'scaleY(1)',opacity:0}],1500,700+i*30)}later(800,()=>{c.hit(c.o);c.flash()})}
  else if(k==='bolt'){for(let i=0;i<5;i++)bolt(c,{x:B.x+RND(-80,80),y:c.top?c.H:0},B,c2,700+i*90,420,4,40);later(800,()=>{c.hit(c.o);c.flash()})}
  else if(k==='thrust'){for(let i=0;i<(o.n||3);i++)beam(c,A,B,{w:10,col:c2,dl:600+i*120,dur:300});later(700,()=>c.hit(c.o));later(1000,()=>c.flash())}
  else if(k==='wave'){for(let i=0;i<5;i++)ring(c,A,i%2?c2:col,Math.min(c.W,c.H)*.9,900,600+i*150,4);later(900,()=>{c.hit(c.o);c.flash()})}
  else glow(c,B,col,200,800,800);
  boom(c,B,col,200,k==='burst'?800:1000);ring(c,B,c2,200,700,1000,3);
  text(c,o.t,{y:.1,size:Math.min(22,c.W/(o.t.length>9?16:12)),dur:2000,dl:200,col:'#fff6e8',glow:col});return done(2300)}
const gbuf=(col,c2)=>c=>(ring(c,c.A,col,170,600,0,3),glow(c,c.A,c2||col,130,600,0,.7),done(0));
const gdom=(col,c2,t)=>c=>(c.snd('np'),tint(c,`radial-gradient(circle at 50% 55%,${col}88,#000e 80%)`,1800,0,.95),circ(c,c.A,220,c2,1500,0),text(c,t,{y:.12,size:Math.min(22,c.W/14),dur:1600,dl:150,col:'#fff6e8',glow:col}),done(1700));
const NP2=[
 [/無明三段突き/,c=>gnp(c,{k:'thrust',n:3,col:'#5aa8e8',c2:'#e8f4ff',t:'無明三段突き'})],[/伊舎那大天象/,c=>gnp(c,{k:'slash',n:4,col:'#e06a3a',c2:'#fff0c0',t:'剣轟抜刀・伊舎那大天象'})],
 [/転輪する勝利の剣/,c=>gnp(c,{k:'beam',col:'#ffb020',c2:'#fff4c0',t:'転輪する勝利の剣'})],[/瓦落瓦落/,c=>gnp(c,{k:'burst',col:'#a08060',c2:'#e8d8b0',t:'瓦落瓦落'})],
 [/華の帝政/,c=>gnp(c,{k:'slash',n:3,col:'#e03050',c2:'#ffd060',t:'童女謳う華の帝政'})],[/三千世界/,c=>gnp(c,{k:'rain',col:'#e03020',c2:'#ffb040',t:'三千世界'})],
 [/訴状の矢文/,c=>gnp(c,{k:'rain',col:'#78c040',c2:'#f0e0a0',t:'訴状の矢文'})],[/破壊神の手翳|パーシュパタ/,c=>gnp(c,{k:'beam',col:'#4070ff',c2:'#c0e0ff',t:'破壊神の手翳'})],
 [/祈りの弓|イー・バウ/,c=>gnp(c,{k:'burst',col:'#30a050',c2:'#a0ffb0',t:'祈りの弓'})],[/超新星/,c=>gnp(c,{k:'burst',col:'#c01828',c2:'#ff8090',t:'超新星'})],
 [/極刑王|カズィクル/,c=>gnp(c,{k:'stake',col:'#a01020',c2:'#d8c8a0',t:'極刑王'})],[/遊雲・全力/,c=>gnp(c,{k:'burst',col:'#50a050',c2:'#e0ffe0',t:'遊雲'})],
 [/鮮血魔嬢/,c=>gnp(c,{k:'wave',col:'#ff3070',c2:'#ffd0e0',t:'鮮血魔嬢'})],[/星の穂先・全力|ドロメウス/,c=>gnp(c,{k:'thrust',n:2,col:'#20a0e0',c2:'#f0f8ff',t:'宙駆ける星の穂先'})],
 [/恐慌呼び起こせし魔笛/,c=>gnp(c,{k:'wave',col:'#ff80c0',c2:'#ffe070',t:'恐慌呼び起こせし魔笛'})],[/宝石剣/,c=>gnp(c,{k:'beam',col:'#e83030',c2:'#ffe0f0',t:'宝石剣'})],
 [/花の嵐/,c=>gnp(c,{k:'rain',col:'#d080f0',c2:'#ffe0f8',t:'花の嵐'})],[/極ノ番「隕」/,c=>gnp(c,{k:'burst',col:'#ff5010',c2:'#ffd070',t:'極ノ番「隕」'})],
 [/多重魂・撥体/,c=>gnp(c,{k:'burst',col:'#6080b0',c2:'#c0d8e8',t:'多重魂・撥体'})],[/解体聖母/,c=>gnp(c,{k:'slash',n:5,col:'#404060',c2:'#e04060',t:'解体聖母'})],
 [/无二打/,c=>gnp(c,{k:'burst',col:'#e0a040',c2:'#fff0d0',t:'无二打'})],[/千紫万紅/,c=>gnp(c,{k:'wave',col:'#9040d0',c2:'#f0c0ff',t:'千紫万紅・神便鬼毒'})],
 [/磔刑の雷樹/,c=>gnp(c,{k:'bolt',col:'#40a0ff',c2:'#e0f4ff',t:'磔刑の雷樹'})],[/全霊の拳/,c=>gnp(c,{k:'burst',col:'#202020',c2:'#ff3030',t:'黒閃'})],
 [/虎よ、煌々と/,c=>gnp(c,{k:'thrust',n:3,col:'#7030c0',c2:'#40f0b0',t:'虎よ、煌々と燃え盛れ'})],[/吼え立てよ、我が憤怒/,c=>gnp(c,{k:'stake',col:'#ff6010',c2:'#ffb040',t:'吼え立てよ、我が憤怒'})],
 [/起源弾/,c=>gnp(c,{k:'thrust',n:1,col:'#c08030',c2:'#fff0d0',t:'起源弾'})]];
const ATK2=[[/^ガンド/,c=>G.bolt(c,'#e02030')],[/穿血|血の目潰し/,c=>(beam(c,c.A,c.B,{w:5,col:'#e02838',dur:260}),boomS(c,c.B,'#e02838',200),done(420))],[/苅祓/,c=>G.arrow(c,'#e02838')],
 [/火礫蟲|火山|熱風/,c=>G.bolt(c,'#ff6a20')],[/黒炎/,c=>G.bolt(c,'#8040e0')],[/放電/,c=>(bolt(c,c.A,c.B,'#80d0ff',0,380,3,30),boomS(c,c.B,'#80d0ff',200),done(480))],[/竜の吐息|呪いの炎/,c=>G.bolt(c,'#ff7020')],
 [/宝石魔術/,c=>G.bolt(c,'#e83030')],[/幻術|幻の足止め/,c=>G.bolt(c,'#e8a0f0')],[/毒矢/,c=>G.arrow(c,'#40e070')],[/火縄|銃|機関/,c=>G.arrow(c,'#ffd080')],[/手榴弾/,c=>G.bolt(c,'#ffa040')],
 [/解体用ナイフ|背後からの切りつけ/,c=>G.slash(c,'#c0c8d8')],[/無為転変/,c=>G.strike(c,'#7aa0c8')],[/逕庭拳|渾身の拳/,c=>kokusen(c)],[/十劃呪法/,c=>G.slash(c,'#d8c070')],[/杭の/,c=>G.arrow(c,'#d8c8a0')],
 [/魔術万能攻略書/,c=>G.bolt(c,'#ffe070')],[/神便鬼毒の酒/,c=>G.bolt(c,'#b060e0')],[/天逆鉾/,c=>G.slash(c,'#e0e0e0')],[/陽光の斬撃/,c=>G.slash(c,'#ffd060')]];
const BUFF2=[[/領域展開:蓋棺鉄囲山/,gdom('#ff5010','#ffd070','領域展開 蓋棺鉄囲山')],[/領域展開:自閉円頓裹/,gdom('#405070','#c0d8e8','領域展開 自閉円頓裹')],[/黄金劇場/,gdom('#e8c060','#e03050','招き蕩う黄金劇場')],
 [/理想郷/,gdom('#d080f0','#ffe0f8','永久に閉ざされた理想郷')],[/ナイチンゲール・プレッジ/,gbuf('#f8f8f8','#e04040')],[/小世界/,gbuf('#40c8f0','#f0e0a0')],[/不死戦車/,gbuf('#40c8f0')],[/聖者の数字/,gbuf('#ffd060','#fff4c0')],
 [/^縮地/,gbuf('#5aa8e8')],[/天眼/,c=>eyeGlint(c,'#e06a3a')],[/時間外労働/,gbuf('#d8c070')],[/皇帝特権/,gbuf('#e8c060')],[/^魔王/,gbuf('#e03020','#f0b040')],[/アルカディア/,gbuf('#a8e070')],
 [/顔のない王/,hsShade],[/赤鱗躍動/,gbuf('#e02838')],[/護国の鬼将/,gbuf('#c02030')],[/天与の暴君/,gbuf('#7ad070','#ffffff')],[/カリスマ/,gbuf('#ff5a8a')],[/ヒポグリフ/,gbuf('#ff9ad0')],
 [/霧夜|暗黒霧都/,hsShade],[/圏境/,hsShade],[/鬼種の魔/,gbuf('#b060e0')],[/鋼の看護/,gbuf('#e04040','#f8f8f8')],[/呪力強化|闘志全開/,gbuf('#ff6040')],[/鋼鉄の決意/,gbuf('#9a50e8','#30e0a0')],[/憤怒の焔/,gbuf('#ff6010')],[/固有時制御/,gbuf('#a0a0a8','#e04030')]];
/* 技名（の一部）→ 演出。上から順に探す。np＝大技、atk＝通常の攻撃、buff＝バフ */
const NP=[
 [/人よ、神を繋ぎ止めよう/,ekNP], [/アンリミテッドブレイドワークス/,c=>ubw(c)],[/螺旋剣|カラドボルグ/,caladbolg],[/ロー・アイアス/,aias],
 [/エクスカリバー・モルガン/,aaMorgan],[/約束された勝利の剣/,excalibur],[/刺し穿つ死棘の槍/,gaeBolgHeart],[/突き穿つ死翔の槍/,gaeBolgFly],
 [/天地乖離す開闢の星/,enuma],[/大宝具射出|神話級宝具一斉掃射/,c=>babylon(c,6,1)],[/最大展開/,c=>babylon(c,16)],[/ヴィマーナ\)?$|天翔る王の御座/,vimana],[/天の鎖/,heavenChain],[/王の矜持/,kingPride],
 [/茈/,murasaki],[/無量空処/,voidDomain],[/世界を断つ/,worldCut],[/伏魔御廚子/,shrine],[/竈/,kamado],
 [/射殺す百頭|ナインライブズ/,nineLives],[/リュミノジテ|我が神はここにありて/,luminosite],[/紅蓮の聖女|ラ・ピュセル/,pucelle],[/神明裁決/,judgement],
 [/日輪よ、死に随え|ヴァサヴィ/,vasavi],[/ルールブレイカー|破戒すべき/,ruleBreaker],[/鮮血神殿/,bloodFort],[/騎英の手綱|ベルレフォーン/,bellerophon],
 [/クラレント・ブラッド・アーサー|父への叛逆/,clarentBlood],[/リカ/,rika],[/真贋相愛/,trueLove],[/流星一条|ステラ/,stella],[/第五魔法/,aoMagic],[/燕返し/,tsubame],[/洗礼詠唱/,kBaptism],[/破魔の紅薔薇|ゲイ・ジャルグ/,c=>dmRose(c,DMR,'破魔の紅薔薇',1)],[/必滅の黄薔薇|ゲイ・ボウ/,c=>dmRose(c,DMY,'必滅の黄薔薇')],[/紅黄の薔薇/,dmBoth],[/妄想心音|ザバーニーヤ/,zabaniya],[/遥かなる蹂躙制覇|ヴィア・エクスプグナティオ/,ikVia],[/王の軍勢|アイオニオン・ヘタイロイ/,ikArmy],[/点を穿つ/,skPoint],[/嵌合暗翳庭/,mgDomain],[/魔虚羅/,mgGeneral],[/アロンダイト|無毀なる湖光/,arondight],[/貫き穿つ死翔の槍/,scSpear]];
const ATK=[
 [/大地の武具/,c=>babylon(c,5,0,EKG)],[/変容の刃/,c=>G.slash(c,EKG)],[/大地の楔/,c=>G.strike(c,'#b08a50')], [/壊れた幻想/,broken],[/投影射撃/,projShot],[/トレース・オン/,tracing],[/双剣/,dualSlash],[/風王結界|インビジブル・エア/,c=>windSword(c)],[/風王鉄槌|ストライク・エア/,c=>windSword(c,1)],
 [/二槍の連撃/,c=>dmTwin(c,2)],[/石突の打ち払い/,c=>G.strike(c,DMY)],[/跳び込みの刺突/,c=>stabs(c,1,DMR)],[/二槍の連撃/,scDual],[/原初のルーン/,c=>rune(c,SCR)],[/影の国の踏み込み/,c=>G.strike(c,SCB)],[/^槍術$/,c=>stabs(c,2)],[/刺突の連撃/,c=>stabs(c,5)],[/アンサズ|ルーン/,c=>rune(c)],
 [/宝具の豪雨/,c=>babylon(c,14,1)],[/全門開放/,c=>babylon(c,12)],[/王の財宝.*原典/,c=>babylon(c,6,0,'#ff8060')],[/王の財宝/,c=>babylon(c,7)],[/ヴィマーナ光弾/,vimanaShot],
 [/蒼/,ao],[/赫/,aka],[/体術|領域展延打撃/,c=>kokusen(c)],[/解・散/,sanCut],[/解/,c=>kai(c)],[/捌/,hachi],[/呪力放射/,cursedBeam],[/踏み込み/,c=>(beam(c,c.A,c.B,{w:8,col:'#a0b8ff',dur:240}),G.slash(c,'#c0d0ff'))],
 [/斧剣/,axe],[/巨人の咆哮/,roar],[/掴み投げ/,grab],
 [/聖旗の突撃/,charge],[/旗の石突き/,c=>flag(c,1)],[/聖旗/,c=>flag(c)],
 [/炎槍の連撃/,c=>flameSlash(c,3)],[/炎の一撃/,c=>flameSlash(c)],[/ブラフマーストラ|梵天/,brahma],
 [/光弾雨/,lightRain],[/多重魔法陣/,multiCircle],[/拘束の魔術/,c=>bind(c)],
 [/鎖剣/,chainDagger],[/鎖の拘束/,chainBind],[/ダガー/,c=>G.slash(c,'#ff6ab0')],
 [/赤雷$/,c=>redBolt(c,2)],[/クラレント/,c=>(c.st&&/赤雷/.test(c.st)?redBolt(c,1):G.slash(c,'#ff4050'))],[/喧嘩殺法/,grab],
 [/速射/,c=>rapid(c,2)],[/足止めの矢/,pin],[/狙撃/,c=>rapid(c,1)],[/弓打撃/,c=>G.strike(c,'#b0e0ff')],
 [/・全弾$/,aoCannon],[/^魔弾$/,c=>aoShots(c,1)],[/魔弾の連射/,c=>aoShots(c,3)],[/牽制の弾幕/,c=>aoShots(c,2)],[/大出力の魔弾/,aoCannon],[/魔力を込めた拳/,c=>G.strike(c,AOB)],[/踏み込みの蹴り/,c=>G.strike(c,'#9fd0ff')],
 [/黒の聖剣/,c=>G.slash(c,AAB)],[/黒き暴風の突撃/,aaCharge],[/黒い斬撃波/,aaWave],[/踏み砕く剣圧/,c=>G.strike(c,AAB)],[/ナイト・オブ・オーナー|徒手にて死せず/,owner],[/奪った銃/,gunBurst],[/掴んだ鉄柱/,c=>G.strike(c,'#8a8fa0')],[/黒い甲冑の突進/,c=>G.strike(c,LKB)],[/魔弾の連射/,c=>aoShots(c,3)],[/玉犬/,mgDog],[/鵺/,mgNue],[/大蛇/,mgSnake],[/満象/,mgElephant],[/影からの奇襲/,c=>(pool(c,c.B,120,600),G.strike(c,MGB))],[/呪具/,c=>G.slash(c,'#c8ccff')],[/牽制の弾幕/,c=>aoShots(c,2)],[/大出力の魔弾/,aoCannon],[/魔力を込めた拳/,c=>G.strike(c,AOB)],[/踏み込みの蹴り/,c=>G.strike(c,'#9fd0ff')],
 [/流水の太刀/,c=>kjFlow(c,2)],[/虚の構え/,c=>kjFlow(c,1)],[/物干し竿/,c=>G.slash(c,KJB)],
 [/鉄甲作用/,c=>kKeys(c,1,1)],[/^黒鍵$/,c=>kKeys(c,3)],[/黒鍵の投擲/,c=>kKeys(c,1)],[/猛虎硬爬山/,c=>kFist(c,1)],[/^八極拳$/,c=>kFist(c)],[/震脚/,c=>(ring(c,c.A,KRC,140,400,0,3),kFist(c))],
 [/ダーク投擲/,c=>hsDarks(c,3)],[/影からの投擲/,c=>hsDarks(c,1)],[/背後からの一刺し|^短刀$/,c=>G.slash(c,HSB)],
 [/戦車の蹂躙/,c=>ikCharge(c,0)],[/神牛の雷撃/,c=>(bolt(c,c.A,c.B,IKB,0,380,3,30),boomS(c,c.B,IKB,200),done(480))],[/キュプリオトの剣|覇王の剣閃/,c=>G.slash(c,IKG)],[/王の踏み込み/,c=>G.strike(c,IKG)],
 [/線をなぞる|術の線を断つ/,c=>skLine(c)],[/踏み込みの一閃/,c=>G.slash(c,'#dfe8ff')],[/^ナイフ$/,c=>G.slash(c,'#cfd8ee')],
 [/刀剣/,c=>G.slash(c,c.st&&/聖剣/.test(c.st)?'#ffe080':'#a8d0ff')],[/近接戦闘\(刀\)/,c=>G.slash(c,'#e0e8ff')]];
const BUFF=[[/^天の鎖$/,chainBind],[/^変容/,c=>(ring(c,c.A,EKG,170,600,0,3),done(0))],[/狂化/,berserk],[/魔力放出\(炎\)/,flameAura],[/魔力放出\(黒\)/,c=>(ring(c,c.A,AAB,180,600,0,3),glow(c,c.A,AAK,120,600),done(0))],[/魔力放出\(赫\)|赤雷の騎士|ペディグリー/,redAura],[/魔力放出/,c=>G.buff(c,'#6ea4ec')],[/直感|千里眼/,c=>eyeGlint(c)],
 [/直死の魔眼/,c=>eyeGlint(c,SKB)],[/魔眼/,mystic],[/神威の車輪|ゴルディアス/,c=>(ikBolts(c,c.A,4),ring(c,c.A,IKG,180,600,0,3),done(0))],[/気配遮断/,hsShade],[/脱兎/,mgRabbit],[/原初のルーン/,c=>(ring(c,c.A,SCR,170,600,0,3),done(0))],[/魔境の智慧/,c=>eyeGlint(c,SCR)],[/魔術回路全開/,c=>(ring(c,c.A,AOB,180,600,0,3),done(0))],[/心眼\(偽\)/,c=>eyeGlint(c,KJB)],[/預託令呪/,c=>(G.buff(c,'#e04050'),done(0))],[/強化魔術/,c=>G.buff(c,KRC)],[/全知全能の星/,c=>eyeGlint(c,'#ffd060')],[/簡易領域/,easyDomain],[/呪言/,jugon],[/狙いを定める/,aimAt],[/矢よけの加護/,c=>G.buff(c,'#9fffd8')],[/掌印|呪詩/,c=>(text(c,'掌印',{y:.42,size:28,dur:800,glow:'#c01020'}),ring(c,c.A,'#ff4050',160,700),done(0))]];
NP.unshift(...NP2);ATK.unshift(...ATK2);BUFF.unshift(...BUFF2);
const find=(L,a)=>{const n=a.name||'';for(const[r,f]of L)if(r.test(n))return f;return null};
window.FXV={
 np:a=>find(NP,a),
 atk:a=>{const f=find(ATK,a);if(f)return f;const x=a.fx||{};return x.sword&&x.melee?c=>G.slash(c):x.melee?c=>G.strike(c):x.missile?c=>G.arrow(c):c=>G.bolt(c)},
 buff:a=>find(BUFF,a)||(a.kind==='heal'?G.heal:c=>G.buff(c)),
 G,lib:{glow,ring,tint,beam,slash,proj,bolt,text,circ,parts,boom}};
})();
