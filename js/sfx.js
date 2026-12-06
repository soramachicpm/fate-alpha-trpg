/* 効果音。音声ファイルは使わず Web Audio でその場で合成する。SFX.play(名前)・SFX.on（localStorage に保存） */
window.SFX=(()=>{
let ctx=null,on=true;try{on=localStorage.getItem('seihai-sfx')!=='0'}catch(e){}
const ac=()=>{if(!ctx){const C=window.AudioContext||window.webkitAudioContext;if(!C)return null;ctx=new C()}if(ctx.state==='suspended')ctx.resume();return ctx};
// 音の部品：周波数を滑らせるトーンと、ノイズの塊
function tone(f1,f2,t0,dur,type='sine',vol=.18){const c=ac();if(!c)return;const o=c.createOscillator(),g=c.createGain(),t=c.currentTime+t0;
  o.type=type;o.frequency.setValueAtTime(f1,t);o.frequency.exponentialRampToValueAtTime(Math.max(20,f2),t+dur);
  g.gain.setValueAtTime(0.0001,t);g.gain.exponentialRampToValueAtTime(vol,t+.01);g.gain.exponentialRampToValueAtTime(0.0001,t+dur);o.connect(g).connect(c.destination);o.start(t);o.stop(t+dur+.02)}
function noise(t0,dur,vol=.2,freq=1200,q=.8){const c=ac();if(!c)return;const n=Math.floor(c.sampleRate*dur),b=c.createBuffer(1,n,c.sampleRate),d=b.getChannelData(0);
  for(let i=0;i<n;i++)d[i]=(Math.random()*2-1)*(1-i/n);const s=c.createBufferSource(),f=c.createBiquadFilter(),g=c.createGain(),t=c.currentTime+t0;
  s.buffer=b;f.type='bandpass';f.frequency.value=freq;f.Q.value=q;g.gain.value=vol;s.connect(f).connect(g).connect(c.destination);s.start(t)}
const S={
  click:()=>tone(900,700,0,.04,'square',.04),
  dice:()=>{for(let i=0;i<5;i++)noise(i*.055,.03,.12,2400+i*300,4)},
  ok:()=>{tone(660,660,0,.08,'triangle',.12);tone(990,990,.07,.12,'triangle',.12)},
  ng:()=>tone(220,140,0,.18,'triangle',.12),
  sp:()=>[0,1,2,3].forEach(i=>tone(880*Math.pow(1.26,i),880*Math.pow(1.26,i),i*.06,.18,'sine',.1)),
  fb:()=>{tone(300,80,0,.4,'sawtooth',.1);noise(0,.25,.15,400)},
  hit:()=>{noise(0,.12,.35,900);tone(180,60,0,.15,'sine',.25)},
  big:()=>{noise(0,.35,.5,500,.5);tone(120,40,0,.4,'sine',.35);tone(240,80,.02,.3,'sawtooth',.08)},
  slash:()=>noise(0,.15,.3,3000,1.5),
  charge:()=>tone(160,640,0,.7,'sine',.12),
  np:()=>{noise(0,1.2,.25,600,.3);tone(110,440,0,1.1,'sawtooth',.06);[0,1,2].forEach(i=>tone(220*[1,1.25,1.5][i],220*[1,1.25,1.5][i],.4,.9,'triangle',.08))},
  break:()=>{noise(0,.2,.3,4000,2);tone(800,200,0,.2,'square',.05)},
  win:()=>[523,659,784,1047].forEach((f,i)=>tone(f,f,i*.12,.5,'triangle',.12)),
  lose:()=>[392,330,262].forEach((f,i)=>tone(f,f*.98,i*.18,.5,'triangle',.1)),
  page:()=>noise(0,.18,.08,1500,.5)
};
return{get on(){return on},set on(v){on=!!v;try{localStorage.setItem('seihai-sfx',on?'1':'0')}catch(e){}},play(n){if(!on||!S[n])return;try{S[n]()}catch(e){}}};
})();
