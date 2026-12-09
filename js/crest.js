/* キャラごとのオリジナル紋章（2026-12-08 作者「それぞれのキャラのオリジナル紋章」）
   原作の絵・公式ロゴ・紋様は写さない。武器や宝具のモチーフ・キャラの色を組み合わせた図案（Claude案、作者が直す前提）。
   印章（.sig・戦闘の帯の .tok）の横にある名前が CREST の名前と完全一致した時だけ紋章にする。
   伏せた真名（「〇のサーヴァント」）は一致しないので、サバイバルで正体が漏れない。クラスの字は右下の小さな札に残す。
   紋章を足す・直す：CREST[名前] = {a:地の色, b:主の色, c:差し色, m:図案(SVG。100×100、中心50,50、半径38の内側), w:説明}
   一覧は crests.html */
(()=>{
 const S=(d,f,s,w=0,x='')=>`<path d="${d}" fill="${f||'none'}"${s?` stroke="${s}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"`:''}${x}/>`;
 const C=(cx,cy,r,f,s,w=0,x='')=>`<circle cx="${cx}" cy="${cy}" r="${r}" fill="${f||'none'}"${s?` stroke="${s}" stroke-width="${w}"`:''}${x}/>`;
 const rot=(n,f)=>[...Array(n)].map((_,i)=>`<g transform="rotate(${i*360/n} 50 50)">${f(i)}</g>`).join('');
 const CREST={
  'アーチャー':{a:'#3a0f0f',b:'#d8dce4',c:'#c8342a',w:'歯車の環と、交差する白黒一対の短剣（剣を投影する弓兵）',
   m:C(50,50,31,0,'#c8342a',3)+rot(12,()=>S('M47 15h6l-1 6h-4z','#c8342a'))+
    [[-38,'#1c1c22','#d8dce4'],[38,'#eef0f4','#7a808c']].map(([r,f,s])=>`<g transform="rotate(${r} 50 50)">${S('M50 18 L55 26 L54 60 L46 60 L45 26Z',f,s,1.6)}${S('M40 60h20v4H40z',s)}${S('M48 64h4v13h-4z',s)}</g>`).join('')},
  'セイバー':{a:'#0f1d3c',b:'#e9d38a',c:'#7fb4f0',w:'まっすぐな剣と、刀身を包む風の渦（見えない剣）',
   m:S('M26 30 Q14 50 26 70','',  '#7fb4f0',3)+S('M74 30 Q86 50 74 70','','#7fb4f0',3)+S('M33 24 Q24 50 33 76','','#7fb4f066',2)+S('M67 24 Q76 50 67 76','','#7fb4f066',2)+
    S('M50 12 L56 22 L56 64 L44 64 L44 22Z','#dfe6f2','#9fb8e0',1.4)+S('M50 18V60','','#9fb8e0',1.2)+S('M33 63 Q50 70 67 63 L67 68 Q50 75 33 68Z','#e9d38a')+S('M47 71h6v12h-6z','#3a5fa8')+C(50,86,4,'#e9d38a')},
  'カルナ':{a:'#3c1208',b:'#f3c64a',c:'#e0502a',w:'日輪と、それを貫く一本の槍（太陽の子・黄金の鎧）',
   m:S('M50 8 L55 22 L52 22 L52 92 L48 92 L48 22 L45 22Z','#e0502a')+rot(12,i=>S(i%2?'M50 20 L53 30 L47 30Z':'M50 14 L54 30 L46 30Z','#f3c64a'))+C(50,50,17,'#f3c64a','#fff3c0',1.5)+C(50,50,10,'#e0502a')},
  'メディア':{a:'#1e1036',b:'#c9a8f5',c:'#f0d27a',w:'三日月と六芒の魔法陣、裏切りの稲妻形の短剣',
   m:C(50,50,33,0,'#c9a8f566',1.5,' stroke-dasharray="3 4"')+S('M60 18 A33 33 0 1 0 60 82 A26 26 0 1 1 60 18Z','#c9a8f5')+
    S('M64 34 L76 54 L52 54Z M64 60 L52 40 L76 40Z','','#f0d27a',1.6)+S('M66 62 L60 72 L66 74 L58 88','','#f0d27a',2.4)},
  'ギルガメッシュ':{a:'#2c1d04',b:'#f2c84b',c:'#c02a2a',w:'王冠と、背後に開く黄金の波紋（宝物庫の門）',
   m:[34,26,18].map((r,i)=>C(50,44,r,0,'#f2c84b'+['33','55','88'][i],1.6)).join('')+
    S('M24 70 L28 40 L40 54 L50 30 L60 54 L72 40 L76 70Z','#f2c84b','#fff0b0',1.2)+S('M24 72h52v8H24z','#c9a032')+C(50,48,4,'#c02a2a')+C(36,60,3,'#c02a2a')+C(64,60,3,'#c02a2a')},
  'クー・フーリン':{a:'#0e2238',b:'#e2364a',c:'#6fe0f0',w:'返しのある紅い槍と、光るルーンの一文字',
   m:`<g transform="rotate(32 50 50)">${S('M50 22V92','','#e2364a',4)}${S('M50 6 L58 24 L50 20 L42 24Z','#e2364a')}${S('M50 30 L58 38 M50 30 L42 38 M50 44 L57 51 M50 44 L43 51','','#e2364a',2.2)}</g>`+
    S('M30 30V74 M30 36 L44 46 M30 48 L44 58','','#6fe0f0',3.4)},
  'ジャンヌ・ダルク':{a:'#2a2410',b:'#f4efe0',c:'#e2c160',w:'十字を掲げた白い御旗（旗を掲げる聖女）',
   m:S('M32 12V90','','#e2c160',3.4)+C(32,11,4,'#e2c160')+S('M34 18 L80 22 Q72 36 80 50 L34 48Z','#f4efe0','#e2c160',1.4)+S('M54 24V44 M46 32H62','','#e2c160',3)},
  'モードレッド':{a:'#2a0c10',b:'#ff4a4a',c:'#cfd4dc',w:'赤い稲妻と、それを囲むぎざぎざの環（赤雷・叛逆）',
   m:rot(16,()=>S('M50 12 L53 18 L47 18Z','#cfd4dc'))+C(50,50,30,0,'#cfd4dc55',1.4)+S('M58 14 L36 54 L50 54 L40 88 L68 42 L53 42 L64 14Z','#ff4a4a','#ffd0c0',1.2)},
  '両面宿儺':{a:'#18080a',b:'#c8142c',c:'#f0e6e0',w:'左右で色の違う円（二つの面）と、それを裂く三本の斬撃',
   m:S('M50 16 A34 34 0 0 0 50 84Z','#2a0a10','#c8142c',2)+S('M50 16 A34 34 0 0 1 50 84Z','#c8142c','#c8142c',2)+
    C(38,42,4,'#c8142c')+C(62,42,4,'#18080a')+[0,12,24].map(d=>S(`M${22+d} ${72-d} L${54+d} ${24-d}`,'','#f0e6e0',2.6)).join('')},
  '乙骨憂太':{a:'#10121c',b:'#eef0f8',c:'#e88aa8',w:'指輪の環と一振りの刀（約束の指輪）',
   m:C(50,50,28,0,'#eef0f8',5)+C(50,22,6,'#e88aa8','#eef0f8',2)+
    `<g transform="rotate(-38 50 50)">${S('M50 10 Q54 40 52 70 L48 70 Q50 40 50 10Z','#cfd6e6','#eef0f8',1)}${S('M42 70h16v4H42z','#e88aa8')}${S('M48 74h4v16h-4z','#2a2e44','#eef0f8',1)}</g>`},
  '英雄王ギルガメッシュ':{a:'#1a1204',b:'#ffd860',c:'#d02828',w:'宝物庫を開く黄金の鍵と、八方に開く門の波紋（慢心を捨てた王）',
   m:rot(8,()=>C(50,14,5,0,'#ffd86088',1.4))+[30,20].map((r,i)=>C(50,50,r,0,'#ffd860'+['44','88'][i],1.6)).join('')+
    S('M50 22 L50 70','','#ffd860',4)+C(50,24,7,0,'#ffd860',3)+S('M50 58h10v4H50z M50 66h8v4H50z','#ffd860')+C(50,24,2.4,'#d02828')},
  '五条悟':{a:'#080c1e',b:'#4aa8ff',c:'#ff4a5a',w:'青と赤の輪が交わる無限の記号（無限・二つの術の合わせ）',
   m:C(50,50,8,'#b46cff',0,0,' opacity=".85"')+S('M50 50 C40 34 18 34 18 50 C18 66 40 66 50 50','','#4aa8ff',6)+S('M50 50 C60 34 82 34 82 50 C82 66 60 66 50 50','','#ff4a5a',6)+C(50,50,3,'#fff')},
  'ヘラクレス':{a:'#1c0c0c',b:'#9aa0a8',c:'#e0303a',w:'十二の灯と、岩を削った大剣（十二の試練）',
   m:rot(12,()=>C(50,14,3.4,'#e0303a'))+S('M42 18 L60 20 L62 32 L58 62 L44 62 L40 32Z','#9aa0a8','#5a6068',1.6)+S('M46 30 L52 36 M54 44 L48 50','','#5a6068',1.4)+S('M38 62h26v5H38z','#5a6068')+S('M47 67h8v16h-8z','#3a2c24')},
  'メドゥーサ':{a:'#1e0c26',b:'#c35ad8',c:'#e8d0f0',w:'とぐろを巻く蛇と、鎖の付いた釘剣',
   m:S('M26 80 C64 82 74 60 50 54 C28 48 34 26 62 24','','#c35ad8',7)+S('M58 27 L63 14 L75 19 L69 28Z','#c35ad8','#c35ad8',2)+C(67,20,1.8,'#e8d0f0')+
    S('M70 46 L76 52 L60 76 L56 72Z','#e8d0f0')+[0,1,2,3].map(i=>C(80-i*2,40-i*7,2.4,0,'#e8d0f0',1.4)).join('')},
  'アーラシュ':{a:'#0e1e34',b:'#ff9a3c',c:'#ffe6a0',w:'山並みを越えて天へ放つ一本の矢と星（大地を割る一射）',
   m:S('M12 80 L32 56 L42 66 L56 46 L88 80Z','#24344c','#4a6080',1.4)+S('M50 86V30','','#ff9a3c',3.4)+S('M50 22 L57 36 L50 32 L43 36Z','#ff9a3c')+S('M44 84 L50 78 L56 84 M44 78 L50 72 L56 78','','#ffe6a0',2)+
    S('M50 4 L52.5 11.5 L60 14 L52.5 16.5 L50 24 L47.5 16.5 L40 14 L47.5 11.5Z','#ffe6a0')},
  '蒼崎青子':{a:'#06122e',b:'#3a8cff',c:'#bfe4ff',w:'時を刻む青い環と、そこから放たれる三つの魔弾（青の魔法使い）',
   m:C(50,50,30,0,'#3a8cff',4)+rot(12,i=>S(i%3?'M49 22h2v5h-2z':'M48 20h4v8h-4z','#bfe4ff'))+
    S('M50 50 L50 30','','#bfe4ff',3)+S('M50 50 L64 58','','#bfe4ff',3)+C(50,50,4,'#3a8cff','#bfe4ff',1.5)+
    [[78,24],[84,44],[72,12]].map(([x,y],i)=>C(x,y,4-i*.8,'#3a8cff','#bfe4ff',1.2)+S(`M${x-4} ${y+4} L${x-14} ${y+14}`,'','#3a8cff88',2)).join('')},
  'アルトリア・オルタ':{a:'#0a0508',b:'#c0182e',c:'#9aa0b0',w:'下へ突き立つ黒い剣と、左右に広がる竜の翼、刀身を走る赤い筋（黒く染まった騎士王）',
   m:S('M50 46 C38 30 22 28 12 36 C20 38 24 44 22 50 C30 46 40 48 50 56Z','#1a0c12','#c0182e',1.4)+S('M50 46 C62 30 78 28 88 36 C80 38 76 44 78 50 C70 46 60 48 50 56Z','#1a0c12','#c0182e',1.4)+
    S('M46 18 L54 18 L54 70 L50 84 L46 70Z','#14141c','#9aa0b0',1.6)+S('M50 24V72','','#c0182e',1.6)+S('M36 22 H64','','#9aa0b0',3.4)+C(50,13,4,'#c0182e','#9aa0b0',1.2)+
    S('M50 86 L44 92 M50 86 L56 92 M50 86V94','','#c0182e88',1.6)},
  '佐々木小次郎':{a:'#141a2a',b:'#9fb4d8',c:'#f0e6c8',w:'月を背に斜めに走る長い刀と、三つの太刀筋（同時に走る三つの斬撃）',
   m:S('M64 20 A20 20 0 1 0 80 44 A16 16 0 1 1 64 20Z','#f0e6c8')+
    S('M20 84 L80 18','','#9fb4d8',3.2)+S('M20 84 L27 77','','#6a5030',5)+S('M25 74 L32 81','','#c8a040',2.4)+
    [0,1,2].map(i=>S(`M${22+i*8} ${40+i*10} Q${50+i*4} ${30+i*14} ${70+i*3} ${56+i*9}`,'','#f0e6c8'+(i===1?'':'aa'),1.8)).join('')},
  '言峰綺礼':{a:'#140d0a',b:'#b48c6a',c:'#ece4d4',w:'祈りの珠の環と、扇に構えた三本の細身の投擲剣（黒鍵を操る代行者）',
   m:C(50,50,33,0,'#b48c6a99',2.2,' stroke-dasharray="1 5"')+[-24,0,24].map(r=>`<g transform="rotate(${r} 50 82)">${S('M50 14 L52.4 20 L52 66 L48 66 L47.6 20Z','#ece4d4','#8c7a64',1)}${S('M41 66h18v3.6H41z','#b48c6a')}${S('M48.4 69.6h3.2v11h-3.2z','#5a4636')}</g>`).join('')+
    S('M50 84v10 M45 88h10','','#b48c6a',2.2)},
  'ディルムッド':{a:'#0e2418',b:'#ff3a5a',c:'#ffd23a',w:'交差する紅と黄の二本の槍と、その間に咲く一輪の薔薇（二槍の騎士）',
   m:[[-35,'#ff3a5a'],[35,'#ffd23a']].map(([r,col])=>`<g transform="rotate(${r} 50 50)">${S('M49 20h2v66h-2z','#c8b890')}${S('M50 8 L55 22 L50 19 L45 22Z',col,col,1)}</g>`).join('')+
    rot(5,()=>S('M50 50 Q44 38 50 32 Q56 38 50 50Z','#c8304a','#ff8098',1))+C(50,50,5,'#ffd23a','#fff2c0',1.2)+S('M30 78 Q50 70 70 78','','#4a8a5a',2.4)},
  '呪腕のハサン':{a:'#120810',b:'#b0203c',c:'#d8ccb8',w:'影から伸びる細く長い腕が掴もうとする心臓と、三本の黒い短刀（呪いの腕の暗殺者）',
   m:S('M50 66 L34 50 A9 9 0 0 1 50 38 A9 9 0 0 1 66 50Z','#b0203c','#ff8090',1.6)+
    S('M14 88 C24 76 26 70 30 62 C33 56 36 54 40 54','','#8a7480',6)+S('M40 54 l4 -6 M40 54 l6 -2 M40 54 l5 2','','#8a7480',2.6)+
    [-40,0,40].map(r=>`<g transform="rotate(${r} 50 50)">`+S('M50 6 L53 18 L50 26 L47 18Z','#d8ccb8')+S('M46 26h8','','#b0203c',2)+'</g>').join('')},
  'イスカンダル':{a:'#2a0a10',b:'#c8303c',c:'#ffd27a',w:'雷をまとう戦車の車輪と、その上に戴く王冠（征服王の進軍）',
   m:C(50,58,24,0,'#ffd27a',4)+C(50,58,5,'#ffd27a')+rot(8,()=>S('M50 58 L50 36','','#ffd27a',2.2)).replace(/50 50/g,'50 58')+
    S('M34 26 L38 14 L44 22 L50 10 L56 22 L62 14 L66 26Z','#ffd27a','#2a0a10',1.2)+
    S('M18 40 L26 50 L21 52 L30 66','','#8fd0ff',2.6)+S('M82 40 L74 50 L79 52 L70 66','','#8fd0ff',2.6)},
  '両儀式':{a:'#0a0c18',b:'#5aa0ff',c:'#dfe8ff',w:'見開いた蒼い眼と、それを断つ一本の死の線、散る椿の花弁',
   m:S('M14 50 Q50 20 86 50 Q50 80 14 50Z','#121a30','#5aa0ff',2.4)+C(50,50,13,'#1c3a80','#9fc4ff',2)+C(50,50,5,'#dfe8ff')+
    S('M20 84 L82 16','','#dfe8ff',2.2)+S('M24 80 L78 20','','#5aa0ff99',1)+
    [[22,26],[78,78],[30,86]].map(([x,y],i)=>S(`M${x} ${y} q4 -6 8 0 q-4 6 -8 0Z`,'#d04060','#ff9ab0',.8)).join('')},
  '伏黒恵':{a:'#07080e',b:'#5a6cff',c:'#d8dcf0',w:'足元の影だまりから立ち上がる狼の影と、それを囲む十の点（影から式神を呼ぶ術師）',
   m:S('M18 72 Q50 62 82 72 Q50 84 18 72Z','#141830','#5a6cff',1.6)+rot(10,i=>C(50,16,i%5?2:3,i%5?'#5a6cff':'#d8dcf0'))+
    S('M36 70 L38 44 L32 30 L42 38 L50 34 L58 38 L68 30 L62 44 L64 70 Q50 60 36 70Z','#1c2040','#d8dcf0',1.6)+
    S('M43 47 L47 49 M57 47 L53 49','','#8fa0ff',2.2)+S('M46 58 L50 62 L54 58','','#d8dcf0',1.4)},
  'ランスロット':{a:'#0a0a14',b:'#6a8cff',c:'#c02030',w:'湖面から立ち上がる黒い剣と、それを包む黒い霧の環（狂える湖の騎士）',
   m:C(50,48,34,0,'#c0203088',3,' stroke-dasharray="5 6"')+S('M50 10 L55 20 L55 58 L45 58 L45 20Z','#1a1a28','#6a8cff',1.8)+S('M50 16V54','','#6a8cff88',1.2)+
    S('M35 58h30v5H35z','#2a2a3a','#6a8cff',1)+S('M39 59.6h7v1.8h-7z M54 59.6h7v1.8h-7z','#c02030')+S('M47 63h6v11h-6z','#3a1a22')+
    S('M16 78 Q24 72 32 78 T48 78 T64 78 T80 78 T88 76','','#6a8cff',2.6)+S('M22 86 Q30 81 38 86 T54 86 T70 86 T80 85','','#6a8cff66',2)},
  'スカサハ':{a:'#1a0a24',b:'#c02848',c:'#c8a8f0',w:'交差する二本の紅い槍と、影の国の門を示す紫のルーンの環',
   m:C(50,50,32,0,'#c8a8f088',1.6)+rot(8,i=>S('M50 16 L53 22 L50 20 L47 22Z','#c8a8f0'))+
    [-30,30].map(r=>`<g transform="rotate(${r} 50 50)">${S('M50 26V90','','#c02848',3.6)}${S('M50 10 L57 28 L50 24 L43 28Z','#c02848')}${S('M50 34 L56 40 M50 34 L44 40','','#c02848',2)}</g>`).join('')+
    S('M50 44 L56 52 L50 60 L44 52Z','#1a0a24','#c8a8f0',2)},
  'エルキドゥ':{a:'#06201a',b:'#3fbf8a',c:'#e8d8a0',w:'天の鎖の輪と、大地から芽吹く若葉（神が造った泥人形）',
   m:rot(12,i=>`<ellipse cx="50" cy="17" rx="3.2" ry="6" fill="none" stroke="#e8d8a0" stroke-width="1.8"${i%2?' transform="rotate(90 50 17)"':''}/>`)+
    S('M28 66 Q50 58 72 66','','#8a6a3a',3)+S('M50 64 V40','','#3fbf8a',2.6)+
    S('M50 46 Q36 40 34 28 Q46 30 50 44Z','#3fbf8a','#e8d8a0',1.2)+S('M50 40 Q62 32 68 22 Q58 22 50 38Z','#3fbf8a','#e8d8a0',1.2)+C(50,68,3,'#e8d8a0')}
 };
 const svg=k=>{const x=CREST[k];return`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><radialGradient id="g" cx="50%" cy="40%" r="62%"><stop offset="0" stop-color="${x.b}" stop-opacity=".22"/><stop offset=".55" stop-color="${x.a}"/><stop offset="1" stop-color="#05060a"/></radialGradient></defs><rect width="100" height="100" fill="url(#g)"/>${C(50,50,46,0,x.b+'44',1)}${x.m}</svg>`};
 const U={};const uri=k=>U[k]||(U[k]='url("data:image/svg+xml,'+encodeURIComponent(svg(k))+'")');
 /* 印章の名前を探す：帯の .tok は戦闘の並び、それ以外はすぐ後ろの文字・名前の要素・親の title */
 const nameOf=e=>{
  if(e.dataset.n)return e.dataset.n;
  if(e.classList.contains('tok')){const i=+(e.id||'').slice(3);const g=window.Engine&&Engine.getG&&Engine.getG();const m=g&&g.f&&g.f[i];if(!m)return'';if(g.mask&&g.mask.has&&g.mask.has(m.c.name))return'';return m.c.name}
  const L=[];let s=e.nextSibling;for(let n=0;s&&n<3;n++,s=s.nextSibling){if(s.nodeType===3)L.push(s.nodeValue.trim());else if(s.nodeType===1){if(/^(B|H3)$/.test(s.tagName)||s.classList.contains('kp'))L.push(s.textContent.trim());const h=s.querySelector&&s.querySelector('h3,b');if(h)L.push(h.textContent.trim())}}
  const p=e.parentElement;if(p&&p.title)L.push(p.title.trim());return L.find(t=>CREST[t])||''};
 let q=0;const paint=()=>{q=0;for(const e of document.querySelectorAll('.sig,.tok')){const k=nameOf(e);
  if(k&&CREST[k]){if(e.dataset.crest!==k){e.dataset.crest=k;e.classList.add('ccr');e.style.setProperty('--crest',uri(k));const t=e.firstChild&&e.firstChild.nodeType===3?e.firstChild.nodeValue:e.textContent;e.dataset.k=t.trim().slice(0,1);if(!e.title&&!e.classList.contains('tok'))e.setAttribute('aria-label',t.trim()+'・'+k)}}
  else if(e.dataset.crest){delete e.dataset.crest;e.classList.remove('ccr');e.style.removeProperty('--crest');e.removeAttribute('aria-label')}}};
 const css=`.sig.ccr,.tok.ccr{position:relative;color:transparent!important;text-shadow:none!important;background:var(--crest) center/cover no-repeat,#0b0c12!important;overflow:visible}
.sig.ccr::after,.tok.ccr::after{content:attr(data-k);position:absolute;right:-5px;bottom:-5px;width:1.05em;height:1.05em;font-size:max(.52em,10px);line-height:1.05em;text-align:center;border-radius:50%;background:#0b0c12;border:1.5px solid var(--cc);color:var(--cc);text-shadow:0 0 4px var(--cc);font-family:"Shippori Mincho B1",serif;font-weight:800;pointer-events:none}
.tok.ccr::after{right:auto;left:-6px}
.detail .sig.ccr{width:60px;height:60px;font-size:24px}
.pk .sig.ccr{width:48px;height:48px}
@media(max-width:480px){.pk .sig.ccr{width:40px;height:40px}}`;
 const go=()=>{const st=document.createElement('style');st.textContent=css;document.head.appendChild(st);paint();new MutationObserver(()=>{if(!q)q=requestAnimationFrame(paint)}).observe(document.body,{childList:true,subtree:true,characterData:true})};
 if(document.body)go();else document.addEventListener('DOMContentLoaded',go);
 window.CREST={list:CREST,svg,uri,paint};
})();
