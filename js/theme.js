/* 見た目（ゲームらしさ）：魔術陣の背景・クラスの色・火の粉。ロジックには触れない */
(()=>{
 /* クラスの色（印章の縁・光）。無い字は骨白 */
 const CC={剣:'#6ea4ec',弓:'#ec6a5c',槍:'#4cc8ae',騎:'#eba552',術:'#ad84f0',殺:'#a2b0b6',狂:'#e03a58',裁:'#ecc86c',復:'#c25ad6',盾:'#d0d8e0',代:'#b48c6a'};
 /* 七芒星の魔術陣（7騎＝7つの頂点）。背景とタイトルで使う */
 const mc=(col='#e0c070')=>{const c=100,P=(r,i,n)=>{const t=-Math.PI/2+i*2*Math.PI/n;return[(c+r*Math.cos(t)).toFixed(2),(c+r*Math.sin(t)).toFixed(2)]};
  const star=[...Array(7)].map((_,i)=>P(78,i*3%7,7).join(',')).join(' ');
  const ticks=[...Array(84)].map((_,i)=>{const a=P(92,i,84),b=P(i%7?89:85,i,84);return`<line x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}"/>`}).join('');
  const dots=[...Array(7)].map((_,i)=>{const p=P(78,i,7);return`<circle cx="${p[0]}" cy="${p[1]}" r="4"/>`}).join('');
  const txt='SEVEN · MASTERS · SEVEN · SERVANTS · ONE · GRAIL · ';
  return`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" fill="none" stroke="${col}" stroke-width=".7"><defs><path id="r" d="M100 4a96 96 0 1 1 0 192a96 96 0 1 1 0-192"/></defs><circle cx="100" cy="100" r="98"/><circle cx="100" cy="100" r="92"/><circle cx="100" cy="100" r="78"/><circle cx="100" cy="100" r="40"/><circle cx="100" cy="100" r="34" stroke-dasharray="2 3"/>${ticks}<polygon points="${star}"/>${dots}<text font-family="serif" font-size="5.4" letter-spacing="2.6" fill="${col}" stroke="none"><textPath href="#r">${txt+txt}</textPath></text></svg>`};
 const uri='url("data:image/svg+xml,'+encodeURIComponent(mc())+'")';
 document.documentElement.style.setProperty('--mc',uri);
 /* 背景の層：魔術陣と火の粉 */
 const bg=()=>{if(document.getElementById('bgfx'))return;const d=document.createElement('div');d.id='bgfx';d.setAttribute('aria-hidden','true');
  d.innerHTML='<div class="bgmc"></div>'+[...Array(14)].map((_,i)=>`<i style="left:${(i*37+11)%100}%;animation-delay:${-(i*1.7)%12}s;animation-duration:${9+(i*5)%8}s"></i>`).join('');
  document.body.prepend(d)};
 /* 印章にクラスの色を付ける（描き直しのたびに） */
 let q=0;const paint=()=>{q=0;for(const e of document.querySelectorAll('.sig,.tok')){const k=(e.firstChild&&e.firstChild.nodeType===3?e.firstChild.nodeValue:e.textContent).trim().slice(0,1);const c=CC[k];if(c){if(e.dataset.cc!==k){e.dataset.cc=k;e.style.setProperty('--cc',c)}}}};
 const go=()=>{bg();paint();new MutationObserver(()=>{if(!q)q=requestAnimationFrame(paint)}).observe(document.body,{childList:true,subtree:true})};
 if(document.body)go();else document.addEventListener('DOMContentLoaded',go);
 const MCC={};window.THEME={CC,mc:col=>MCC[col]||(MCC[col]='url("data:image/svg+xml,'+encodeURIComponent(mc(col))+'")')};
})();
