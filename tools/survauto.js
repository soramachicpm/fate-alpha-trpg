// サバイバルを全自動（全員CPU）で回し、決着なし・決戦・警告・同盟などを数える。使い方: node tools/survauto.js 100
const fs=require('fs'),path=require('path');const root=path.join(__dirname,'..');
const els={};const mk=()=>({innerHTML:'',value:'',scrollTop:0,scrollHeight:0,appendChild(){},onclick:null,querySelectorAll:()=>[]});
global.window=global;global.document={querySelector:s=>els[s]||(els[s]=mk()),createElement:()=>({className:'',innerHTML:''})};
global.localStorage={getItem:()=>null,setItem(){}};
global.fetch=async p=>{const f=path.join(root,p);return{json:async()=>JSON.parse(fs.readFileSync(f,'utf8')),text:async()=>fs.readFileSync(f,'utf8')}};
let src=fs.readFileSync(path.join(root,'js/survival.js'),'utf8').replace(/SV\.news\.push\(/g,'NP(').replace("let SV=null,MAP=null;","let SV=null,MAP=null;const NP=x=>{(global.ALL=global.ALL||[]).push(x);SV.news.push(x)};");
for(const f of ['js/palette.js','js/ai.js','js/app.js','js/masters.js'])eval(fs.readFileSync(path.join(root,f),'utf8'));eval(src);
const N=+process.argv[2]||100,POS=['gosanke','kyokai','seido','ippan'];
setTimeout(async()=>{const R=Engine.ROSTER(),nb=R.map((r,j)=>j).filter(j=>!R[j].boss),N=+process.argv[2]||100;global.ALL=[];let nd=0,fin=0;
 for(let i=0;i<N;i++){await Survival.start({me:nb[i%nb.length],pos:['gosanke','kyokai','seido','ippan'][i%4],auto:true,map:process.env.MAP});const S=Survival.SV();if(S.ps.filter(p=>p.alive).length!==1)nd++;global.DAYS=(global.DAYS||0)+S.day;}
 const A=global.ALL,c=r=>A.filter(x=>r.test(x)).length;
 console.log('決着なし',nd,'決戦告知',c(/最後の決戦の地/),'警告',c(/秘匿を守るよう警告/),'うち魂食い発覚',c(/魂食いが発覚/),'秘匿で討伐令',c(/秘匿を破り続ける/),'令呪剥奪',c(/令呪1画を剥奪/),'証文同盟',c(/自己強制証文/),'聖杯',c(/聖杯に英霊の魂/),'平均日数',(global.DAYS/N).toFixed(1),'戦い',c(/」：.* 対 /),'三つ巴',c(/三つ巴——/),'にらみ合い',c(/にらみ合いのまま/),'遭遇から退く',c(/戦いを避けて退いた/),'逃げ損ね',c(/逃げ切れなかった/),'留守の襲撃',c(/主の留守/),'同盟',c(/手を組んだ|同盟を結んだ/),'裏切り',c(/同盟を破った/),'暗殺の試み',c(/の暗殺|暗殺は失敗/),'魂食い',c(/魔力を吸わせた|魂食い/),'宿敵',c(/^宿敵：/),'復讐',c(/^復讐：/),'本懐',c(/^本懐：/),'最期',c(/^最期：/),'人攫い',c(/^失踪事件/),'結界',c(/^昏睡事件/),'結界で討伐令',c(/結界で街を襲った/),'拒否',c(/命令を拒んだ/),'令呪で従わせ',c(/令呪で.*(従わせ|縛り直)/),'離反',c(/契約を捨て/),'弑逆',c(/マスターを手にかけた/),'噂',c(/^噂：/),'援護の流れ弾',c(/援護に出た/))},150);
