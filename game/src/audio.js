// Procedural WebAudio blips — no audio files, no network.
let ctx=null, muted=false;
export function toggleMute(){ muted=!muted; return muted; }
function tone(f,dur=0.12,type='triangle',gain=0.08,slide=0){
  if(muted) return;
  try{ ctx=ctx||new (window.AudioContext||window.webkitAudioContext)();
    const o=ctx.createOscillator(), g=ctx.createGain(), t=ctx.currentTime;
    o.type=type; o.frequency.setValueAtTime(f,t);
    if(slide) o.frequency.exponentialRampToValueAtTime(Math.max(30,f+slide),t+dur);
    g.gain.setValueAtTime(gain,t); g.gain.exponentialRampToValueAtTime(0.0001,t+dur);
    o.connect(g).connect(ctx.destination); o.start(t); o.stop(t+dur);
  }catch(e){/* audio is optional */}
}
export const sfx={
  select:()=>tone(660,0.06,'sine',0.04),
  move:()=>tone(330,0.09,'sine',0.05,120),
  hit:()=>tone(160,0.16,'square',0.07,-90),
  kill:()=>{tone(220,0.2,'sawtooth',0.07,-160); setTimeout(()=>tone(880,0.12,'triangle',0.05),60);},
  ember:()=>tone(520,0.22,'sawtooth',0.05,420),
  bank:()=>tone(440,0.18,'sine',0.06,220),
  hurt:()=>tone(120,0.18,'square',0.07,-50),
  win:()=>[523,659,784,1046].forEach((f,i)=>setTimeout(()=>tone(f,0.22,'triangle',0.07),i*110)),
  lose:()=>[392,330,262,196].forEach((f,i)=>setTimeout(()=>tone(f,0.26,'triangle',0.07),i*130)),
};
