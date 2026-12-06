/* CPUの立ち回り。キャラ名ごとに定石を書く。nullを返すと汎用AIの攻撃選択に任せる */
window.AI={
 playbooks:{
  'アーチャー':async(m,o,H)=>{
    if(H.inState(m,'アンリミテッドブレイドワークス'))return null;
    if(m.half){if(m.shield<=0)await H.tryB('アイアス');await H.tryB('アンリミテッド');return null}
    const tr=H.A('トレース');if(o.last&&H.avg(o.last.f)>60&&tr&&H.can(tr))return tr;
    const sh=H.A('投影射撃');if(!m.halfNext&&m.mp>=8+15&&sh&&H.can(sh)){H.log('〔定石〕投影射撃で次ターンのMP半減を作る','sys2');return sh}
    return null},
  'セイバー':async(m,o,H)=>{
    if(!H.inState(m,'直感')&&(H.inState(o,'アンリミテッドブレイドワークス')||o.halfNext||m.hp<m.max*.5)){if(o.halfNext)H.log('〔定石〕UBWの気配を読み、直感で備える','sys2');await H.tryB('直感')}
    if(H.inState(m,'聖剣解放'))return H.A('刀剣');
    const fu=H.A('風王結界');
    if(o.shield>0)return fu&&H.can(fu)&&!H.inState(m,'風王結界')?fu:H.A('刀剣');
    if(fu&&!H.inState(m,'風王結界')&&m.mp>=30&&H.can(fu)){H.log('〔定石〕風王結界で回避を削ってから聖剣へ','sys2');return fu}
    const ex=H.A('エクスカリバー');if(ex&&H.can(ex)){if(m.mp>=H.cost(ex)+10)await H.tryB('魔力放出');return ex}
    return null}
 }
};
