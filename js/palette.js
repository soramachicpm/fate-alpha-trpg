/* ココフォリアのチャットパレットを読み込んでキャラデータにする */
window.Palette=(()=>{
const base=n=>n.replace(/\(.*?\)/g,'').trim();
const LABEL={turns:v=>`${v}T持続`,state:v=>`状態「${v}」`,sure:()=>'必中',antiSure:()=>'必中無効',normalX:v=>`通常攻撃${v}倍`,free:()=>'攻撃MP0',halfNext:()=>'次T MP半減',evaUp:v=>`回避+${v}`,dmgPlus:v=>`ダメージ+${v}`,rateUp:v=>`判定+${v}`,oppDef:v=>`相手の回避/相殺-${v}`,shield:v=>`シールド${v}`,copy:()=>'技コピー',noSo:()=>'相殺不可',mpAll:()=>'全MP消費',selfLost:()=>'使用後に自分はロスト',melee:()=>'近接',ranged:()=>'射撃',evaRanged:v=>`対射撃 回避+${v}`};
function fx(note){
  const f={},un=[];
  note.split(/[\/:]/).map(s=>s.trim()).filter(Boolean).forEach(seg=>{
    let hit=false;const t=(re,fn)=>{const m=seg.match(re);if(m){fn(m);hit=true;return true}return false};
    t(/消費MP\s*\d+/,()=>{});t(/消費全MP/,()=>f.mpAll=1);t(/自身.{0,3}ロスト/,()=>f.selfLost=1);
    t(/(\d+)\s*(?:[tT]|ターン)(?!\s*最大)/,m=>f.turns=+m[1]);
    t(/([^\d\s\x00-\x7F]+?)状態/,m=>f.state=m[1]);
    t(/必中攻撃無効/,()=>f.antiSure=1)||t(/必中/,()=>f.sure=1);
    t(/通常攻撃\s*(\d+)\s*倍/,m=>f.normalX=+m[1]);
    t(/MP消費\s*0/,()=>f.free=1);
    t(/次T.*MP半減/,()=>f.halfNext=1);
    t(/飛び道具回避\s*\+\s*(\d+)/,m=>f.evaRanged=+m[1])||t(/回避\s*\+\s*(\d+)/,m=>f.evaUp=+m[1]);
    t(/^近接$/,()=>f.melee=1);t(/^射撃$/,()=>f.ranged=1);
    t(/ダメージ\s*\+\s*(\d+)/,m=>f.dmgPlus=+m[1]);
    t(/判定\s*\+\s*(\d+)/,m=>f.rateUp=+m[1]);
    t(/回避.{0,3}相殺(?:判定)?\s*-\s*(\d+)|回避\s*-\s*(\d+)/,m=>f.oppDef=+(m[1]||m[2]));
    t(/(?:耐久|シールド)\s*(\d+)/,m=>f.shield=+m[1]);
    t(/コピー/,()=>f.copy=1);
    t(/^通常攻撃$/,()=>{});t(/^戦闘中.?1回$/,()=>{});t(/^戦闘中.?1回$/,()=>{});
    t(/相殺不可/,()=>f.noSo=1);
    if(!hit)un.push(seg);
  });
  f.unknown=un;return f}
function parse(src){
  const text=String(src).normalize('NFKC');
  const ch={name:'',cls:'',hp:0,mp:0,armor:0,sp:0,eva:50,so:80,sd:'1D6',shield:0,parry:0,checks:{},acts:[],autos:[],skipped:[],src:String(src)};
  const MAP={名前:'name',クラス:'cls',HP:'hp',MP:'mp',装甲:'armor',SP:'sp',回避:'eva',相殺:'so',シールド:'shield'};
  let once=false,lastState=null;const dm=[];
  for(const raw of text.split(/\r?\n/)){
    const l=raw.trim();if(!l)continue;let m;
    if(l.startsWith('//')){once=/1回/.test(l);continue}
    if(/(^|\s)(HP|名前)\s*:/.test(l)){const re=/(名前|クラス|HP|MP|装甲|SP|回避|相殺|シールド)\s*:\s*(\S+)/g;let k;while((k=re.exec(l))){const key=MAP[k[1]];ch[key]=(key==='name'||key==='cls')?k[2]:(+k[2]||0)}continue}
    if((m=l.match(/^CCB<=\s*(\{[^}]*\}|\d+)\s*【(.+?)】\s*(?:\((.*)\))?\s*$/i))){
      const name=m[2],note=m[3]||'';
      if(name==='回避'){if(/^\d+$/.test(m[1]))ch.eva=+m[1];continue}
      if(/^(STR|DEX|CON|POW|INT|APP|SIZ|EDU)\s*×|^幸運$/.test(name)){ch.checks[name.replace(/\s*×.*/,'')]=+m[1]||0;continue}
      if(name==='相殺'||/^相殺[・:]/.test(name)){ch.so=+m[1]||80;continue}
      if(name.startsWith('パリィ')){ch.parry=+m[1]||0;continue}
      if(name.startsWith('魔力供給')){ch.skipped.push(l+'（使わない要素）');continue}
      const a={name,base:base(name),rate:+m[1]||0,note,mp:+((note.match(/消費MP\s*(\d+)/)||[0,0])[1]),once:once||/戦闘中.?1回/.test(note),fx:fx(note),dmg:null,vars:[]};
      if(a.fx.turns){a.stateName=a.fx.state||a.base;lastState=a.stateName}
      ch.acts.push(a);continue}
    if((m=l.match(/^(\S+?)\s*【(.+?)】\s*(?:\((.*)\))?\s*$/))){
      const f=m[1].replace(/\{装甲\}\+?/,'').toUpperCase(),key=m[2],note=m[3]||'';
      if(key==='相殺判定'||key==='相殺値判定'||/^相殺判定\s*:[^(]*$/.test(key)&&!/宝具/.test(key)){ch.sd=f;continue}
      if(/^相殺判定/.test(key)){ch.skipped.push(l+'（特殊な相殺は未対応）');continue}
      if(key.startsWith('魔力供給')){ch.skipped.push(l+'（使わない要素）');continue}
      if(!/^[0-9+D]+$/.test(f)){ch.skipped.push(l);continue}
      if(/回復/.test(key+note)){ch.skipped.push(l+'（回復は未対応）');continue}
      if(/ターン終了時|自動/.test(key+note)){ch.autos.push({f,key,state:lastState});continue}
      dm.push({f,key:key.replace(/^ダメージ\s*:\s*/,''),line:l});continue}
    ch.skipped.push(l)}
  for(const d of dm){
    const alias=x=>(x.name.match(/\((.+)\)/)||x.name.match(/「(.+?)」/)||[])[1],alias2=x=>(x.name.match(/「(.+?)」/)||[])[1];
    const h=d.key.match(/^(.+?)\((\d+)発目\)$/);
    if(h){const a=ch.acts.find(x=>x.base===h[1]||alias(x)===h[1]);if(a){(a.hits=a.hits||[]).push(d.f);if(!a.dmg)a.dmg=d.f;continue}}
    const v=d.key.match(/^(.+?)\((.+)\)$/);let a=ch.acts.find(x=>x.name===d.key)||ch.acts.find(x=>alias(x)===d.key||alias2(x)===d.key),variant=null;
    if(!a&&v){a=ch.acts.find(x=>x.name===v[1]||x.base===v[1]);if(a)variant=v[2]}
    const cp=x=>x.replace(/[\s:・]/g,'');
    if(!a)a=ch.acts.find(x=>x.base===d.key)||ch.acts.find(x=>x.name.includes(d.key))||ch.acts.find(x=>!x.dmg&&cp(x.name).includes(cp(d.key)));
    if(!a){ch.skipped.push(d.line+'（対応する技が見つからない）');continue}
    if(variant)a.vars.push({state:variant,f:d.f});else if(!a.dmg)a.dmg=d.f;else ch.skipped.push(d.line+'（ダメージ式が重複）')}
  ch.acts.forEach(a=>a.kind=(a.dmg||a.fx.copy)?'atk':'buff');
  if(!ch.name)ch.name=ch.acts[0]?ch.acts[0].base:'名無し';
  if(!ch.cls)ch.cls=ch.name[0];
  return ch}
const labels=f=>Object.keys(LABEL).filter(k=>f[k]!==undefined).map(k=>LABEL[k](f[k]));
return{parse,labels}})();
