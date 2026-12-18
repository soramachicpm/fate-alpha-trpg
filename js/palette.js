/* ココフォリアのチャットパレットを読み込んでキャラデータにする */
window.Palette=(()=>{
const base=n=>n.replace(/\(.*?\)/g,'').trim();
const LABEL={turns:v=>v>=999?'永続':`${v}T持続`,state:v=>`状態「${v}」`,sure:()=>'必中',noEva:()=>'回避不可',antiSure:()=>'必中無効',domGuard:()=>'領域の必中を防ぐ',normalX:v=>`通常攻撃${v}倍`,stock:v=>`1発ごとにストック+1（${v}で次の1発を強化）`,free:()=>'攻撃MP0',halfNext:()=>'次T MP半減',
  evaUp:v=>`回避+${v}`,evaRanged:v=>`対射撃 回避+${v}`,dmgPlus:v=>`ダメージ+${v}`,dieUp:v=>`ダイス毎+${v}`,rateUp:v=>`判定${v>0?'+':''}${v}`,hitUp:v=>`命中+${v}`,
  oppDef:v=>`相手の回避/相殺-${v}`,oppEva:v=>`相手の回避-${v}`,oppSo:v=>`相手の相殺-${v}`,shield:v=>`シールド${v}`,copy:()=>'技コピー',copyW:()=>'武器（剣・飛び道具）を奪う',noSo:()=>'相殺不可',
  ignArmor:()=>'装甲無視',halfArmor:()=>'装甲半減',ignShield:()=>'シールド無視',halfSo:()=>'相殺値半減',execute:v=>`残りHP${v}以下で即死`,
  armorUp:v=>`装甲+${v}`,soUp:v=>`相殺値+${v}`,cut:v=>`被ダメージ×${v}`,vuln:v=>`相手の被ダメージ×${v}`,selfNoEva:()=>'自分は回避不可',aoe:()=>'全体攻撃（敵全員）',aoeR:()=>'その間の射撃は全体攻撃',cutNP:v=>`宝具は×${v}`,nbOnly:()=>'新しい戦闘だけ',heavy:()=>'重い',fast:()=>'速い',brk:()=>'崩し',quick:()=>'溜め不要',noAtk:()=>'その間は攻撃できない',form:()=>'本気モードへ移行',mitome:()=>'相手を認めると使える',meleeImm:()=>'近接攻撃を自動回避',healBlock:v=>`相手のHP回復を${v}T封印`,permBind:v=>`${v.join('・')}は脱出不可で永続`,halfShield:()=>'シールド半減',vsUp:v=>`格上には判定-${v}`,
  heal:v=>`HP${v}回復`,healAct:()=>'回復',mpFull:()=>'MP全回復',mpRegen:v=>`毎ターンMP+${v}`,drain:()=>'与ダメージの半分回復',mpTenth:()=>'MP消費1/10',noFumble:()=>'ファンブル無効',
  stun:v=>`相手${v}T行動不能`,stunEach:()=>'相手は毎ターン行動不能',bind:()=>'捕縛（回避・宝具不可）',dispel:()=>'バフ解除',cleanse:()=>'デバフ解除',
  npHalf:()=>'宝具MP半減',mpAlt:v=>`${v.k}時MP${v.mp}`,hpCost:v=>`使うたびHP-${v}`,regenP:v=>`受けたダメージの${Math.round(v*10)}割を即回復`,unburn:()=>'術式の焼き切れを即回復',domRisk:()=>'2回目は30%で領域展開を失う',mpAll:()=>'全MP消費',selfLost:()=>'使用後に自分はロスト',loseP:v=>`使用後【${v}】消失`,
  ally:()=>'味方用（1対1では使えない）',cover:()=>'味方のダメージを肩代わり',allyArmor:v=>`味方の装甲+${v}`,hpBelow:v=>`HP${v}%以下で使える`,shots:v=>v>=99?'何発でも連射':`最大${v}連射`,spUp:v=>`スペシャル範囲+${v}`,defUp:v=>`回避・相殺+${v}`,aim:()=>'次の攻撃で威力2倍か必中',summon:v=>`${v.name}顕現（HP${v.hp}/MP${v.mp}）`,mpPay:()=>'MP肩代わり',guard:()=>'身代わり',next:()=>'次の自分のターンに効く',jutsuX:v=>`術式ダメージ×${v}`,need:v=>`${v.join('か')}の時だけ使える`,barrier:()=>'完全遮断',infinity:()=>'無下限（未実装）',melee:()=>'近接',ranged:()=>'射撃',missile:()=>'飛び道具',sword:()=>'剣'};
const NOOP=/^(通常攻撃|宝具|毎ターン回復|黒閃|戦闘中.?1回(のみ)?|パッシブ|消費MP\s*\d+.*|毎ターン自動追撃)$/;
function fx(note){
  const f={},un=[];let sm;
  if((sm=note.match(/([^\s:\/\[]+)\[HP\s*(\d+)\s*\/\s*MP\s*(\d+)\]\s*顕現/))){f.summon={name:sm[1],hp:+sm[2],mp:+sm[3]};note=note.replace(sm[0],'')}
  note.replace(/(\d)\/(\d)/g,'$1÷$2').split(/[\/:、。]/).map(s=>s.trim()).filter(Boolean).forEach(seg=>{
    let hit=false;const t=(re,fn)=>{const m=seg.match(re);if(m){fn(m);hit=true;return true}return false};
    if(NOOP.test(seg)){hit=true}
    if(/選べる/.test(seg)){if(/威力2倍/.test(seg))f.aim=1;else un.push(seg);return}
    if(/以外の攻撃を.*無効/.test(seg)){f.infinity=1;return}
    t(/^MP肩代わり$/,()=>f.mpPay=1);t(/^身代わり可?$/,()=>f.guard=1);t(/^(?:補助動作|手番消費なし)$/,()=>{});
    if(/次ターン/.test(seg))f.next=1;t(/術式ダメージ\s*([\d.]+)\s*倍/,m=>f.jutsuX=+m[1]);t(/\d+\s*回まで/,()=>{});
    t(/^※?「?(.+?)」?または縛り必須/,m=>f.need=[m[1]]);t(/より模倣$/,()=>{});t(/「(.+?)」展開中または「(.+?)」使用ターンのみ/,m=>f.need=[m[1],m[2]]);
    t(/消費全MP/,()=>f.mpAll=1);t(/自身.{0,3}ロスト/,()=>f.selfLost=1);t(/【(.+?)】\s*永久消失/,m=>f.loseP=m[1]);
    const stun=t(/毎ターン.*行動不能/,()=>f.stunEach=1)||t(/(?:(\d+)\s*(?:[tT]|ターン))?\s*(?:完全)?(?:行動不能|スタン)/,m=>f.stun=+(m[1]||1));
    if(!stun)t(/(\d+)\s*(?:[tT]|ターン)(?!\s*(?:最大|封印))/,m=>f.turns=+m[1]);
    if(!/脱出不可/.test(seg))t(/永続/,()=>f.turns=999);
    t(/([^\d\s\x00-\x7F「」【】]+?)状態(?!異常)/,m=>{if(!/バフ|無敵|毒/.test(m[1]))f.state=m[1]});
    const sure=t(/領域の必中.*(無効|防)|簡易領域/,()=>f.domGuard=1)||t(/必中攻撃無効/,()=>f.antiSure=1)||t(/必中/,()=>f.sure=1);
    t(/「回避」使用不可/,()=>f.selfNoEva=1)||t(/回避・?宝具不可/,()=>{f.noEva=1;f.bind=1})||(!sure&&t(/回避不可/,()=>f.noEva=1));
    t(/捕縛/,()=>f.bind=1);
    t(/通常攻撃\s*(\d+)\s*倍/,m=>f.normalX=+m[1]);
    t(/ストック\s*(\d+)/,m=>f.stock=+m[1]); // 蒼崎青子の魔弾：使うたびに1つ貯まり、n個で次の1発が強化（2026-12-09 作者）
    t(/MP消費\s*0/,()=>f.free=1);
    t(/次T.*MP半減/,()=>f.halfNext=1);
    t(/最大\s*(\d+)\s*連射/,m=>f.shots=+m[1])||t(/任意回数連射/,()=>f.shots=99);
    t(/スペシャル発生率\s*\+\s*(\d+)/,m=>f.spUp=+m[1]);
    t(/完全遮断/,()=>f.barrier=1);
    t(/回避・相殺に?\s*\+\s*(\d+)/,m=>f.defUp=+m[1])||t(/飛び道具回避\s*\+\s*(\d+)/,m=>f.evaRanged=+m[1])||t(/回避\s*\+\s*(\d+)/,m=>f.evaUp=+m[1]);
    t(/^近接$/,()=>f.melee=1);t(/^射撃$/,()=>f.ranged=1);t(/^飛び道具$/,()=>f.missile=1);t(/^剣$/,()=>f.sword=1);
    t(/ダメ(?:ージ)?ダイス\s*\+\s*(\d+)(?![D\d])/i,m=>f.dieUp=+m[1])||t(/ダメ(?:ージ)?(?:ダイス)?に?\s*\+\s*(\d+D\d+|\d+)/i,m=>f.dmgPlus=m[1].toUpperCase());
    t(/判定\s*\+\s*(\d+)/,m=>f.rateUp=+m[1]);
    t(/命中\s*\+\s*(\d+)/,m=>f.hitUp=+m[1]);
    t(/回避.{0,3}相殺(?:判定)?\s*-\s*(\d+)/,m=>f.oppDef=+m[1])||t(/回避[^+\-]{0,14}-\s*(\d+)/,m=>f.oppEva=+m[1])||t(/相殺[^+\-]{0,14}-\s*(\d+)/,m=>f.oppSo=+m[1]);
    t(/(?:耐久|シールド)\s*(\d+)/,m=>f.shield=+m[1]);
    t(/コピー/,()=>f.copy=1);t(/武器を?(?:奪|拾|掴)/,()=>{f.copy=1;f.copyW=1}); // ナイト・オブ・オーナー：剣だけでなく飛び道具も
    t(/相殺不可|相殺を?[^\/]{0,12}?(?:無視|一切)/,()=>f.noSo=1);
    t(/装甲[^\/]*?(?:無視|一切)/,()=>f.ignArmor=1)||t(/装甲値?\s*半減/,()=>f.halfArmor=1);
    t(/シールド[^\/]*?(?:無視|一切|無効)/,()=>f.ignShield=1);
    t(/相殺値は?半減/,()=>f.halfSo=1);
    t(/残りHPが?\s*(\d+)\s*以下.*即死/,m=>f.execute=+m[1]);
    t(/相殺値\s*\+\s*(\d+)/,m=>f.soUp=+m[1])||t(/装甲\s*\+\s*(\d+)/,m=>f.armorUp=+m[1]);
    t(/^宝具は\s*1÷(\d+)$/,m=>f.cutNP=1/+m[1])||t(/最終ダメージを\s*1÷(\d+)/,m=>f.cut=1/+m[1])||t(/(?:敵攻撃|ダメージ)半(?:減|分カット)/,()=>f.cut=.5);
    t(/被ダメージ\s*([\d.]+)\s*倍/,m=>f.vuln=+m[1]);
    t(/味方一人/,()=>f.ally=1);t(/全体攻撃/,()=>f.aoe=1);t(/射撃は敵全員に/,()=>f.aoeR=1);t(/味方ダメージ肩代わり/,()=>f.cover=1);t(/味方装甲\s*\+\s*(\d+)/,m=>f.allyArmor=+m[1]);t(/攻撃不可/,()=>f.noAtk=1);t(/^新戦闘$/,()=>f.nbOnly=1);t(/^重い$/,()=>f.heavy=1);t(/^速い$/,()=>f.fast=1);t(/^崩し$/,()=>f.brk=1);t(/溜め不要/,()=>f.quick=1);t(/本気モードへ移行/,()=>f.form=1);t(/相手を認め/,()=>f.mitome=1);t(/近接攻撃を自動回避/,()=>f.meleeImm=1);t(/^(.+?)(?:搭乗|展開)中のみ(?:使用可)?$/,m=>f.need=[m[1]]);t(/HP回復(?:効果)?を\s*(\d+)\s*T封印/,m=>f.healBlock=+m[1]);t(/脱出不可で永続\((.+?)\)$/,m=>f.permBind=m[1].split(/[・、,]/));t(/装甲・シールド半減/,()=>{f.halfArmor=1;f.halfShield=1});t(/格上には判定\s*-\s*(\d+)/,m=>f.vsUp=+m[1]);
    t(/HPを?\s*(\d+D\d+(?:\+\d+)?)\s*(?:自動)?回復/i,m=>f.heal=m[1].toUpperCase())||t(/自己回復|自身のHP回復|急速(?:回復|再生)|自己修復|即時(?:回復|再生)/,()=>f.healAct=1);
    t(/HP\s*(\d+)\s*%以下(?:で|のみ|の時)?(?:発動|使用)?/,m=>f.hpBelow=+m[1]);
    t(/MP全回復/,()=>f.mpFull=1)||t(/MP\s*(\d+)\s*(?:自動)?回復/,m=>f.mpRegen=+m[1]);
    t(/MP\s*(\d+)\s*消費/,m=>f.mpUse=+m[1]);
    t(/与えたダメージの半分.*回復/,()=>f.drain=1);
    t(/MP消費を?\s*1÷10/,()=>f.mpTenth=1);
    t(/ファンブル.*通常の?失敗/,()=>f.noFumble=1);
    t(/(?:^|[^デ])バフ[^\/]*?(?:解除|無効)/,()=>f.dispel=1);
    t(/(?:デバフ|状態異常)[^\/]*?(?:解除|無効)/,()=>f.cleanse=1);
    t(/宝具消費\s*(?:50%|半減)/,()=>f.npHalf=1);
    t(/(\S+?)時\s*MP\s*(\d+)/,m=>f.mpAlt={k:m[1],mp:+m[2]});
    t(/使用毎HP\s*(\d+)\s*減少/,m=>f.hpCost=+m[1]);
    t(/受けたダメージの\s*(\d+)\s*割を?(?:即座に|即時)?回復/,m=>f.regenP=+m[1]/10);t(/自身の全判定\s*-\s*(\d+)/,m=>f.rateUp=-m[1]);t(/焼き切れを即(?:時)?(?:回復|リセット)/,()=>f.unburn=1);t(/領域展開を失う/,()=>f.domRisk=1); // 五条のオート反転術式・脳の反転術式（2026-12-09）
    if(!hit)un.push(seg);
  });
  f.unknown=un;return f}
/* HP0で耐える・蘇生（戦闘続行・十二の試練 など） */
function guts(name,rate,note){const g={name,rate,hp:1,max:1,pen:0,over:0};let m;
  if((m=note.match(/HP\s*(\d+)\s*で(?:耐える|蘇生)/)))g.hp=+m[1];
  if((m=note.match(/最大\s*(\d+)/)))g.max=+m[1];
  if((m=note.match(/判定すべてに\s*-\s*(\d+)/)))g.pen=+m[1];
  if((m=note.match(/オーバーキル\s*(\d+)\s*毎/)))g.over=+m[1];
  return g}
function parse(src){
  const text=String(src).normalize('NFKC');
  const ch={name:'',cls:'',hp:0,mp:0,armor:0,sp:0,eva:50,so:80,sd:'1D6',sdVars:{},startChecks:[],reroll:null,altEva:null,swSo:null,burnout:null,boss:0,shield:0,parry:0,checks:{},acts:[],autos:[],passives:[],guts:[],skipped:[],src:String(src)};
  const MAP={名前:'name',クラス:'cls',HP:'hp',MP:'mp',装甲:'armor',SP:'sp',回避:'eva',相殺:'so',シールド:'shield',ボス:'boss',本気:'formFile'};
  let once=false,lastState=null;const dm=[],heals=[];
  for(const raw of text.split(/\r?\n/)){
    const l=raw.trim();if(!l)continue;let m;
    if(l.startsWith('//')){once=/1回/.test(l);continue}
    if(/(^|\s)(HP|名前)\s*:/.test(l)){const re=/(名前|クラス|HP|MP|装甲|SP|回避|相殺|シールド|ボス|本気)\s*:\s*(\S+)/g;let k;while((k=re.exec(l))){const key=MAP[k[1]];ch[key]=(key==='name'||key==='cls'||key==='formFile')?k[2]:(+k[2]||0)}continue}
    if((m=l.match(/^【パッシブ\s*:\s*(.+?)】\s*(?:\((.*)\))?\s*$/))){const p={name:base(m[1]),fx:fx(m[2]||'')};
      if((p.fx.heal||p.fx.mpRegen)&&/ターン(?:終了|開始)時|毎ターン/.test(m[2]||''))ch.autos.push({type:p.fx.heal?'hp':'mp',f:p.fx.heal||String(p.fx.mpRegen),key:p.name,state:null,start:/開始時/.test(m[2]),mp:p.fx.mpUse||0});
      else ch.passives.push(p);continue}
    if((m=l.match(/^CCB<=\s*(\{[^}]*\}|\d+)\s*【(.+?)】\s*(?:\((.*)\))?\s*$/i))){
      const name=m[2],note=m[3]||'';
      if(name==='回避'){if(/^\d+$/.test(m[1]))ch.eva=+m[1];const b=note.match(/MP\s*(\d+)\s*消費で判定\s*\+\s*(\d+)/);if(b)ch.evaBoost={mp:+b[1],v:+b[2]};continue}
      if(/^回避\(.+中\)$/.test(name)){ch.skipped.push(l+'（その状態の判定補正で反映）');continue}
      if(/リストに(?:新規)?追加/.test(note)){ch.mimic={name:base(name),rate:+m[1]||0};continue}
      if(/^(STR|DEX|CON|POW|INT|APP|SIZ|EDU)\s*×|^幸運$/.test(name)){ch.checks[name.replace(/\s*×.*/,'')]=+m[1]||0;continue}
      if(name==='相殺'||/^相殺[・:]/.test(name)){ch.so=+m[1]||80;continue}
      if(name.startsWith('パリィ')){ch.parry=+m[1]||0;continue}
      if(name.startsWith('魔力供給')){ch.skipped.push(l+'（使わない要素）');continue}
      if(/HP\s*0/.test(note)){ch.guts.push(guts(base(name),+m[1]||0,note));continue}
      if(/^毎ターン開始時/.test(note)){ch.startChecks.push({name:base(name),rate:+m[1]||0,fx:fx(note)});continue}
      if(/振り直/.test(note)){ch.reroll={name:base(name),rate:+m[1]||0};continue}
      if(/剣技相殺/.test(name)){ch.swSo={name:base(name),rate:+m[1]||0,mp:+((note.match(/消費MP\s*(\d+)/)||[0,0])[1])};continue} /* 剣技相殺（エミヤ、2026-12-18 作者）：剣の攻撃を投影で相殺。成功で完全相殺、失敗でも80%相殺 */
      if(/特殊回避|完全遮断/.test(note)||/^回避\s*:/.test(name)){ch.altEva={name:base(name.replace(/^回避\s*:\s*/,'')),rate:+m[1]||0,mp:+((note.match(/消費MP\s*(\d+)/)||[0,0])[1]),barrier:/完全遮断/.test(note)};continue}
      const a={name,base:base(name),rate:+m[1]||0,note,mp:+((note.match(/消費MP\s*(\d+)/)||[0,0])[1]),once:once||/戦闘中.?1回/.test(note),uses:+((note.match(/(\d+)\s*回まで/)||[0,0])[1]),fx:fx(note),dmg:null,vars:[]};
      if(a.fx.turns){a.stateName=a.fx.state||a.base;lastState=a.stateName}
      ch.acts.push(a);continue}
    if((m=l.match(/^(\S+?)\s*【(.+?)】\s*(?:\((.*)\))?\s*$/))){
      const f=m[1].replace(/\{装甲\}\+?/,'').toUpperCase(),key=m[2],note=m[3]||'';
      if(/^相殺(?:値)?判定$/.test(key)||/^相殺判定\s*:[^(]*$/.test(key)&&!/宝具/.test(key)){ch.sd=f;continue}
      if((m=key.match(/^相殺判定\s*:?\s*(?:宝具)?\s*\((.+?)時?\)$/))){ch.sdVars[m[1]]=f;continue}
      if(/^相殺判定/.test(key)){ch.skipped.push(l+'（特殊な相殺は未対応）');continue}
      if(key.startsWith('魔力供給')){ch.skipped.push(l+'（使わない要素）');continue}
      if(!/^[0-9+D]+$/.test(f)){ch.skipped.push(l);continue}
      if(/発動回数/.test(key)){const d=ch.acts.filter(x=>/領域展開/.test(x.name)&&x.stateName).pop();ch.flurry={f,name:base(key.replace(/\s*:.*$/,'')),state:d?d.stateName:null,noSo:/相殺不可/.test(note),free:/MP\s*0/.test(note)};continue}
      if(/焼尽|焼き切れ/.test(key)){const d=ch.acts.find(x=>/領域展開/.test(x.name)&&x.stateName);ch.burnout={f,key:base(key),state:d?d.stateName:null};continue}
      if(/回復/.test(key+note)){heals.push({f,key,note,line:l});continue}
      if(/追加ダメージ/.test(key)){dm.push({f,key:key.replace(/追加ダメージ\s*:?\s*/,''),note,line:l,extra:1});continue}
      if(/ターン終了時|自動/.test(key+note)){ch.autos.push({type:'dmg',f,key,state:lastState,fx:fx(note)});continue}
      dm.push({f,key:key.replace(/^ダメージ\s*:\s*/,''),note,line:l,addArmor:/^\{装甲\}/.test(l)});continue}
    ch.skipped.push(l)}
  const alias=x=>(x.name.match(/\((.+)\)/)||x.name.match(/「(.+?)」/)||[])[1],alias2=x=>(x.name.match(/「(.+?)」/)||[])[1],cp=x=>x.replace(/[\s:・]/g,'');
  const find=k=>ch.acts.find(x=>x.name===k)||ch.acts.find(x=>alias(x)===k||alias2(x)===k)||ch.acts.find(x=>x.base===k)||ch.acts.find(x=>x.name.includes(k));
  const merge=(a,note)=>{if(!note||/(?:顕現|展開)中|中は/.test(note))return;const g=fx(note.replace(/^※/,''));for(const k in g)if(k!=='unknown'&&a.fx[k]===undefined)a.fx[k]=g[k];a.fx.unknown.push(...g.unknown)};
  for(const d of dm){
    if(d.extra){const a=ch.acts.find(x=>x.note.includes(d.key))||find(d.key);if(a&&a.dmg)a.crit=d.f;else if(!a)ch.skipped.push(d.line+'（対応する技が見つからない）');continue}
    const vs=d.key.match(/^(.+?)\((?:相手|対)\s*:\s*(.+)\)$/);if(vs){const b=find(vs[1]);if(b){(b.vsVars=b.vsVars||[]).push({names:vs[2].split(/[・、,]/).map(x=>x.trim()).filter(Boolean),f:d.f});continue}}
    const h=d.key.match(/^(.+?)\((\d+)発目\)$/);
    if(h){const a=ch.acts.find(x=>x.base===h[1]||alias(x)===h[1]);if(a){(a.hits=a.hits||[]).push(d.f);if(!a.dmg)a.dmg=d.f;continue}}
    const v=d.key.match(/^(.+?)\((.+)\)$/);let a=ch.acts.find(x=>x.name===d.key)||ch.acts.find(x=>alias(x)===d.key||alias2(x)===d.key),variant=null;
    if(!a&&v){a=ch.acts.find(x=>x.name===v[1]||x.base===v[1]);if(a)variant=v[2]}
    if(!a)a=ch.acts.find(x=>x.base===d.key)||ch.acts.find(x=>x.name.includes(d.key))||ch.acts.find(x=>!x.dmg&&cp(x.name).includes(cp(d.key)));
    if(!a){ch.skipped.push(d.line+'（対応する技が見つからない）');continue}
    if(variant)a.vars.push({state:variant,f:d.f});else if(!a.dmg){a.dmg=d.f;if(d.addArmor)a.addArmor=1;merge(a,d.note)}else ch.skipped.push(d.line+'（ダメージ式が重複）')}
  for(const h of heals){
    const res=/魔力|MP回復/.test(h.key)&&!/HP/.test(h.key)?'mp':'hp',drain=/吸収/.test(h.key),tg=(h.key.match(/:\s*(.+)$/)||[])[1];
    const x2=(h.note.match(/「(.+?)」展開中は効果2倍/)||[])[1]||null;
    if(tg){const a=/^他者/.test(h.key)?ch.acts.find(x=>x.name.includes(tg)&&x.name.includes('他者')):find(tg);
      if(!a){ch.skipped.push(h.line+'（対応する技が見つからない）');continue}
      if(a.fx.turns&&(drain||/毎ターン/.test(a.note)))ch.autos.push({type:drain?'drain':res,f:h.f,key:a.base,state:a.stateName});else a.heal={f:h.f,res};continue}
    if(/ターン(?:終了|開始)時|自動|毎ターン/.test(h.key+h.note)){ch.autos.push({type:res,f:h.f,key:h.key,state:null,x2,start:/開始時/.test(h.note)});continue}
    const fxn=fx(h.note);ch.acts.push({name:h.key,base:h.key,rate:100,note:h.note,mp:+((h.note.match(/消費MP\s*(\d+)/)||[0,0])[1]),once:false,fx:fxn,dmg:null,vars:[],heal:{f:h.f,res}})}
  ch.acts.forEach(a=>{if(!a.heal&&a.fx.heal)a.heal={f:a.fx.heal,res:'hp'};a.kind=/相殺.*成功時.*反撃/.test(a.note)?'soCounter':a.fx.aim?'aim':(a.dmg||a.fx.copy)?'atk':a.fx.ally?'ally':a.heal?'heal':'buff'});
  if(!ch.name)ch.name=ch.acts[0]?ch.acts[0].base:'名無し';
  if(!ch.cls)ch.cls=ch.name[0];
  return ch}
const labels=f=>Object.keys(LABEL).filter(k=>f[k]!==undefined).map(k=>LABEL[k](f[k]));
return{parse,labels}})();
