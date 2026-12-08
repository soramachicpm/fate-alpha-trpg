// セリフの書式チェック。使い方: node tools/lines.js [ファイル名…]（省略で lines/*.txt 全部）
// 読めない行・知らない場面/条件・どのキャラにも当たらない「相手=」・そのキャラに無い「技=」を出す。最後に場面ごとの行数
const fs=require('fs'),path=require('path');const root=path.join(__dirname,'..');
global.window=global;eval(fs.readFileSync(path.join(root,'js/palette.js'),'utf8'));
const SC=['開戦','ターン','攻撃','溜め','宝具','回避','見切り','被弾','読み勝ち','読み負け','半分','瀕死','踏みとどまり','本気','令呪','看破','味方撃破','撤退','勝利','敗北'];
const FLAG=['決戦','サバイバル','本気','慢心','共闘','1対1'],KEY=['相手クラス','相手','技','味方'];
const idx=JSON.parse(fs.readFileSync(path.join(root,'chars/index.json'),'utf8'));
const pal=f=>{const p=path.join(root,'chars',f);return fs.existsSync(p)?Palette.parse(fs.readFileSync(p,'utf8')):null};
const ROS=idx.map(pal).filter(Boolean),NAMES=ROS.map(c=>c.name),CLS=[...new Set(ROS.map(c=>c.cls))];
const files=process.argv.slice(2).length?process.argv.slice(2).map(f=>path.basename(f)):fs.readdirSync(path.join(root,'lines')).filter(f=>f.endsWith('.txt'));
let bad=0;
for(const f of files){const c=pal(f);const acts=c?[c,...(c.src&&/本気:\s*(\S+)/.test(c.src)?[pal(c.src.match(/本気:\s*(\S+)/)[1]+(/\.txt$/.test(c.src.match(/本気:\s*(\S+)/)[1])?'':'.txt'))]:[])].filter(Boolean).flatMap(x=>x.acts.map(a=>a.name||a.base)):[];
 const out=[],cnt={};if(!c)out.push('chars/ に同じ名前のパレットが無い');
 fs.readFileSync(path.join(root,'lines',f),'utf8').split(/\r?\n/).forEach((raw,i)=>{const s=raw.trim();if(!s||s.startsWith('//'))return;const L=`${i+1}行目`;
  const x=s.match(/^【([^】：:]+)(?:[：:]([^】]*))?】\s*(.+)$/);if(!x){out.push(`${L} 読めない（【場面】セリフ の形にする）：${s.slice(0,30)}`);return}
  const sc=x[1].trim();if(!SC.includes(sc))out.push(`${L} 知らない場面「${sc}」`);else cnt[sc]=(cnt[sc]||0)+1;
  for(const v of (x[2]||'').split(/[、,]/).map(v=>v.trim()).filter(Boolean)){const q=v.match(/^(相手クラス|相手|技|味方)\s*=\s*(.+)$/);
   if(!q){if(!FLAG.includes(v))out.push(`${L} 知らない条件「${v}」${/[=＝]/.test(v)?'（＝は半角の = にする）':''}`);continue}
   const ws=q[2].split('|').map(w=>w.trim());
   for(const w of ws){if((q[1]==='相手'||q[1]==='味方')&&!NAMES.some(n=>n.includes(w)))out.push(`${L} 「${q[1]}=${w}」に当たるキャラがいない`);
    if(q[1]==='相手クラス'&&!CLS.includes(w))out.push(`${L} 「相手クラス=${w}」は無い（${CLS.join('・')}）`);
    if(q[1]==='技'&&c&&!acts.some(n=>n.includes(w)))out.push(`${L} 「技=${w}」がこのキャラの技に無い`)}}});
 bad+=out.length;console.log(`■ ${f}（${c?c.name:'?'}）`+(out.length?'':' 問題なし'));out.forEach(o=>console.log('  '+o));
 const miss=['開戦','宝具','勝利','敗北'].filter(s=>!cnt[s]);console.log('  '+SC.filter(s=>cnt[s]).map(s=>s+cnt[s]).join(' ')+(miss.length?`　（無い：${miss.join('・')}）`:''))}
console.log(bad?`\n要確認 ${bad}件`:'\nすべて問題なし');process.exitCode=bad?1:0;
