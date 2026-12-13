// EMBERLINE — every hero you overextend lights the enemy's next move:
// 6 heroes x 12 foe kinds x 8 battlefields x 24 relics.
// Canvas render + input. Logic lives in engine.js (deterministic, Node-tested).
import * as E from './engine.js';
import { MAPS, RELICS, W, H } from './data.js';
import { sfx, toggleMute } from './audio.js';

const cv=document.getElementById('game'), ctx=cv.getContext('2d');
const VW=1280, VH=800, TILE=78, BX=36, BY=104; // board origin
const q=new URLSearchParams(location.search);
const seed=Number(q.get('seed')||7), shot=q.get('shot');
let run=E.newRun(seed), b=E.startBattle(run);
let sel=b.heroes[0], hover=null, msg='Click a hero, then a blue tile to move. Red arrows = foe intent: exact damage, next turn.';
let particles=[], floaters=[], trauma=0, hitstop=0, t0=performance.now(), frozen=false, draft=null, banner='';

function resize(){ const s=Math.min(innerWidth/VW,innerHeight/VH);
  cv.width=VW*devicePixelRatio*s; cv.height=VH*devicePixelRatio*s;
  cv.style.width=(VW*s)+'px'; cv.style.height=(VH*s)+'px';
  cv.style.margin=((innerHeight-VH*s)/2)+'px auto'; }
addEventListener('resize',resize); resize();

const px=x=>BX+x*TILE, py=y=>BY+y*TILE;
function burst(x,y,color,n=16){ for(let i=0;i<n;i++){ const a=Math.random()*6.28, v=40+Math.random()*160;
  particles.push({x:px(x)+TILE/2,y:py(y)+TILE/2,vx:Math.cos(a)*v,vy:Math.sin(a)*v-60,life:.7,color,r:2+Math.random()*4}); } }
function floater(x,y,text,color='#fff',big=false){ floaters.push({x:px(x)+TILE/2,y:py(y)+8,text,color,life:1.1,big}); }
function applyEvents(events){ for(const e of events||[]){
  if(e.type==='hurt'){ const u=[...b.heroes,...b.foes].find(u=>u.uid===e.uid);
    floater(e.x,e.y,'-'+e.amount, u&&u.side==='hero'?'#ff6b6b':'#ffe66d', e.amount>=9);
    burst(e.x,e.y, u&&u.side==='hero'?'#ff6b6b':'#ffb703', e.amount>=9?26:14);
    trauma=Math.min(1,trauma+(e.amount>=9?.55:.3)); if(e.amount>=9) hitstop=70;
    (u&&u.side==='hero'?sfx.hurt:sfx.hit)(); }
  if(e.type==='die'){ burst(e.x,e.y,'#ffffff',30); floater(e.x,e.y,'DOWN','#fff',true); sfx.kill(); }
  if(e.type==='heal'){ floater(e.x,e.y,'+'+e.amount,'#7bf1a8'); burst(e.x,e.y,'#7bf1a8',12); }
  if(e.type==='revive'){ floater(e.x,e.y,'REVIVED','#f1fa8c',true); }
  if(e.type==='win'){ sfx.win(); } if(e.type==='lose'){ sfx.lose(); } } }

function afterAction(){ E.computeIntents(b);
  if(b.over){ const ph=E.finishBattle(run);
    if(ph==='relic'){ draft=E.relicDraft(run); banner='FIELD WON — choose 1 relic (or press S to skip)'; }
    else if(ph==='victory') banner='THE EMBER WARDEN FALLS — CAMPAIGN WON! Press R for a new run.';
    else banner='SQUAD DOWN — press T to retry this field, R for a new run.';
    msg=banner; }
  const next=b.heroes.find(h=>h.alive&&!h.acted);
  if(next&&(!sel||sel.acted||!sel.alive)) sel=next; }

function clickTile(x,y){ if(run.phase!=='battle'||b.over) return;
  const u=E.unitAt(b,x,y);
  if(u&&u.side==='hero'){ sel=u; sfx.select();
    msg=`${u.name} — HP ${u.hp}/${u.maxHp} · DMG ${u.dmg} · move ${u.move} · range ${u.range}. ${u.desc}`; return; }
  if(!sel||!sel.alive) return;
  if(u&&u.side==='foe'&&!sel.acted&&E.dist(sel,u)<=sel.range){
    const ev=E.attackFoe(b,sel,u); applyEvents(ev);
    msg=`${sel.short} hits ${u.name}. OVEREXTEND (O) to act again +1 ember — foes will hunt ${sel.short}. Or END TURN (E).`;
    afterAction(); return; }
  if(sel.id==='cleric'&&u&&u.side==='hero') return;
  if(!sel.moved&&E.moveHero(b,sel,x,y)){ sfx.move(); burst(x,y,'#8ecae6',6);
    msg=`${sel.short} moved. Click a foe in red range to attack, BANK (B) for armor, or pick another hero.`;
    afterAction(); return; }
  if(u&&u.side==='foe') msg=`${u.name}: HP ${u.hp}/${u.maxHp} · intent ${u.intent?u.intent.dmg+' dmg':''}. Move into range ${sel.range} first.`;
}
function doOverextend(){ if(sel&&E.overextend(b,sel)){ sfx.ember(); burst(sel.x,sel.y,'#ff8500',22);
  floater(sel.x,sel.y,'EMBER +1','#ff8500',true);
  msg=`${sel.short} OVEREXTENDS: +${2+(b.mods.emberDmg||0)} dmg per ember, but every foe intent now hunts the embered. Ember burns ${sel.ember} HP at turn end — BANK clears it.`;
  afterAction(); } }
function doBank(){ if(sel&&E.bank(b,sel)){ sfx.bank(); burst(sel.x,sel.y,'#a8dadc',16);
  floater(sel.x,sel.y,'BANKED','#a8dadc',true);
  msg=`${sel.short} banks: armor up, ember out. Safe — and the intents swing elsewhere.`; afterAction(); } }
function doEndTurn(){ if(run.phase!=='battle'||b.over) return;
  const ev=E.endTurn(b); applyEvents(ev);
  msg=`Turn ${b.turn}. Intents executed exactly as shown. Embered heroes drew the fire — bank them or feed the flame.`;
  sel=b.heroes.find(h=>h.alive&&!h.acted)||sel; afterAction(); }
function pickDraft(i){ if(run.phase!=='relic') return;
  const r=draft&&draft[i]; b=E.pickRelic(run,r?r.id:null); draft=null; sel=b.heroes[0];
  banner=b.map.name; msg=`${r?r.name+' claimed. ':''}${b.map.name} — read the red intent arrows, then move.`; }

const BUTTONS=[
  {id:'over',label:'🔥 OVEREXTEND (O)',x:880,y:648,w:176,h:44,color:'#e85d04',fn:doOverextend},
  {id:'bank',label:'🛡 BANK (B)',x:1068,y:648,w:176,h:44,color:'#1d7874',fn:doBank},
  {id:'end',label:'END TURN (E) ▶',x:880,y:702,w:364,h:48,color:'#6a040f',fn:doEndTurn},
];
function toGame(e){ const r=cv.getBoundingClientRect();
  return { x:(e.clientX-r.left)/r.width*VW, y:(e.clientY-r.top)/r.height*VH }; }
cv.addEventListener('click',e=>{ const p=toGame(e);
  if(run.phase==='relic'){ for(let i=0;i<3;i++){ const cx=190+i*320;
      if(p.x>cx&&p.x<cx+290&&p.y>300&&p.y<560) pickDraft(i); } return; }
  for(const btn of BUTTONS) if(p.x>btn.x&&p.x<btn.x+btn.w&&p.y>btn.y&&p.y<btn.y+btn.h){ btn.fn(); return; }
  const gx=Math.floor((p.x-BX)/TILE), gy=Math.floor((p.y-BY)/TILE);
  if(gx>=0&&gy>=0&&gx<W&&gy<H){
    // Cleric heal: click wounded ally while cleric selected.
    const u=E.unitAt(b,gx,gy);
    if(sel&&sel.id==='cleric'&&u&&u.side==='hero'&&u!==sel&&!sel.acted&&E.dist(sel,u)<=sel.range){
      applyEvents(E.healAlly(b,sel,u)); msg=`Mira heals ${u.short}.`; afterAction(); return; }
    clickTile(gx,gy); } });
cv.addEventListener('mousemove',e=>{ const p=toGame(e);
  hover={x:Math.floor((p.x-BX)/TILE),y:Math.floor((p.y-BY)/TILE)}; });
addEventListener('keydown',e=>{ const k=e.key.toLowerCase();
  if(k==='o') doOverextend(); else if(k==='b') doBank(); else if(k==='e'||k===' ') doEndTurn();
  else if(k==='m') toggleMute();
  else if(k==='r'){ run=E.newRun(seed+Math.floor(Math.random()*999)); b=E.startBattle(run); sel=b.heroes[0]; draft=null;
    msg='New run. Click a hero, then a blue tile.'; }
  else if(k==='t'&&run.phase==='defeat'){ run.heroHp=b.heroes.map(h=>h.maxHp); b=E.startBattle(run); run.phase='battle'; sel=b.heroes[0]; }
  else if(run.phase==='relic'&&['1','2','3'].includes(k)) pickDraft(Number(k)-1);
  else if(run.phase==='relic'&&k==='s') pickDraft(-1);
  else if(['1','2','3','4','5','6'].includes(k)&&run.phase==='battle'){ const h=b.heroes[Number(k)-1]; if(h&&h.alive) sel=h; }
  if(k===' ') e.preventDefault(); });

// ---------- deterministic screenshot scenes (real renders of this code) ----------
function setupShot(name){
  if(name==='cover'||name==='boss'){
    if(name==='boss'){ run.mapIdx=7; run.relics=['emberjar','bankbell','swift','whet','plate','thorns','coolcloak'];
      run.heroHp=[34,24,22,26,26,30]; b=E.startBattle(run); }
    // Mid-battle: advance heroes, land a hit, overextend one, freeze the juice.
    const knight=b.heroes[0], lancer=b.heroes[5], archer=b.heroes[1];
    knight.x=5; knight.y=3; lancer.x=6; lancer.y=5; archer.x=4; archer.y=2;
    b.heroes[2].x=3; b.heroes[2].y=4; b.heroes[3].x=5; b.heroes[3].y=6; b.heroes[4].x=3; b.heroes[4].y=6;
    const foe=b.foes[0]; foe.x=6; foe.y=3;
    applyEvents(E.attackFoe(b,knight,foe)); E.overextend(b,knight); knight.ember=2;
    lancer.ember=1; E.computeIntents(b); sel=knight; b.turn=3;
    msg='Red arrows = foe intent (exact damage). 🔥 ember = bonus damage, but foes hunt the embered. BANK to cool down.';
    burst(foe.x,foe.y,'#ffb703',26); floater(foe.x,foe.y,'-12','#ffe66d',true);
    floater(knight.x,knight.y,'EMBER +1','#ff8500',true); trauma=.35; frozen=true;
  } else if(name==='map'){ run.mapIdx=4; run.relics=['emberjar','swift','whet']; run.phase='map'; frozen=true; }
  else if(name==='relic'){ run.mapIdx=2; run.relics=['swift']; run.phase='relic'; draft=E.relicDraft(run); frozen=true; }
  // settle particles into a visible frozen frame
  for(const p of particles){ p.x+=p.vx*.18; p.y+=p.vy*.18; }
}
if(shot) setupShot(shot);

// ---------- drawing ----------
function rr(x,y,w,h,r){ ctx.beginPath(); ctx.roundRect(x,y,w,h,r); }
function text(s,x,y,size=16,color='#fff',align='left',bold=false){ ctx.fillStyle=color;
  ctx.font=`${bold?'700 ':''}${size}px system-ui,sans-serif`; ctx.textAlign=align; ctx.fillText(s,x,y); }
const TILE_STYLE={'.':['#7fb069','#5d8a4a'],'F':['#2d6a4f','#1b4332'],'^':['#bc9a6c','#96754a'],
  '~':['#4895ef','#2f6fb8'],'#':['#5a5468','#3c3748'],'*':['#e85d04','#9d3d02']};
function drawTile(x,y,t,now){ const [c1,c2]=TILE_STYLE[t]||TILE_STYLE['.'];
  const g=ctx.createLinearGradient(px(x),py(y),px(x),py(y)+TILE); g.addColorStop(0,c1); g.addColorStop(1,c2);
  ctx.fillStyle=g; ctx.fillRect(px(x)+1,py(y)+1,TILE-2,TILE-2);
  ctx.strokeStyle='rgba(0,0,0,.25)'; ctx.strokeRect(px(x)+1,py(y)+1,TILE-2,TILE-2);
  if((x+y)%2===0){ ctx.fillStyle='rgba(255,255,255,.06)'; ctx.fillRect(px(x)+1,py(y)+1,TILE-2,TILE-2); }
  ctx.fillStyle='rgba(0,0,0,.12)';
  for(let i=0;i<3;i++){ const hx=((x*37+y*17+i*23)%60)+8, hy=((x*13+y*41+i*29)%60)+8;
    ctx.beginPath(); ctx.arc(px(x)+hx,py(y)+hy,2.2,0,6.29); ctx.fill(); }
  const cx=px(x)+TILE/2, cy=py(y)+TILE/2;
  if(t==='F'){ ctx.fillStyle='#123524'; for(const [dx,dy,s] of [[-16,8,20],[14,12,16],[0,-8,24]]){
      ctx.beginPath(); ctx.moveTo(cx+dx,cy+dy-s); ctx.lineTo(cx+dx-s*.6,cy+dy+8); ctx.lineTo(cx+dx+s*.6,cy+dy+8); ctx.fill(); } }
  if(t==='^'){ ctx.fillStyle='rgba(255,255,255,.35)'; ctx.beginPath();
    ctx.moveTo(cx,cy-22); ctx.lineTo(cx-24,cy+18); ctx.lineTo(cx+24,cy+18); ctx.fill(); }
  if(t==='~'){ ctx.strokeStyle='rgba(255,255,255,.55)'; ctx.lineWidth=3; ctx.beginPath();
    for(let i=-1;i<=1;i++){ ctx.moveTo(cx-24,cy+i*14+Math.sin(now/400+x)*2);
      ctx.quadraticCurveTo(cx,cy+i*14-7,cx+24,cy+i*14+Math.sin(now/400+y)*2); } ctx.stroke(); }
  if(t==='#'){ ctx.fillStyle='rgba(255,255,255,.14)'; ctx.fillRect(px(x)+8,py(y)+8,TILE-16,14); }
  if(t==='*'){ const fl=1+Math.sin(now/150+x*2+y)*.15; ctx.fillStyle='#ffd60a';
    ctx.beginPath(); ctx.arc(cx,cy,13*fl,0,6.29); ctx.fill();
    ctx.fillStyle='#ff8500'; ctx.beginPath(); ctx.arc(cx,cy+3,8*fl,0,6.29); ctx.fill();
    text('SHRINE +DMG',cx,py(y)+TILE-5,10,'#fff','center',true); }
}
function drawUnit(u,now){ if(!u.alive) return;
  const cx=px(u.x)+TILE/2, bob=frozen?0:Math.sin(now/350+u.x*2+u.y)*2, cy=py(u.y)+TILE/2+bob;
  ctx.fillStyle='rgba(0,0,0,.35)'; ctx.beginPath(); ctx.ellipse(cx,py(u.y)+TILE-10,24,8,0,0,6.29); ctx.fill();
  if(sel===u){ ctx.strokeStyle='#ffe66d'; ctx.lineWidth=4;
    ctx.beginPath(); ctx.arc(cx,cy,31+Math.sin(now/200)*2,0,6.29); ctx.stroke(); }
  // body: rounded figure, heroes bright + outlined, foes dark with red rim
  const grad=ctx.createLinearGradient(cx,cy-30,cx,cy+30);
  grad.addColorStop(0,u.color); grad.addColorStop(1,u.dark||'#333');
  ctx.fillStyle=grad; ctx.strokeStyle=u.side==='hero'?'#fff':'#d00000'; ctx.lineWidth=u.side==='hero'?3:2.5;
  ctx.beginPath(); ctx.arc(cx,cy-14,15,0,6.29); ctx.fill(); ctx.stroke();          // head
  rr(cx-17,cy,34,30,10); ctx.fill(); ctx.stroke();                                 // torso
  ctx.fillStyle='#1b1b2f'; ctx.beginPath(); ctx.arc(cx-5,cy-16,2.6,0,6.29); ctx.arc(cx+5,cy-16,2.6,0,6.29); ctx.fill();
  // shape glyph = class read at thumbnail size
  ctx.strokeStyle='#fff'; ctx.lineWidth=3.5; ctx.beginPath();
  const s=u.shape;
  if(s==='shield'){ ctx.moveTo(cx+20,cy-4); ctx.lineTo(cx+30,cy); ctx.lineTo(cx+30,cy+16); ctx.lineTo(cx+20,cy+24); ctx.closePath(); }
  else if(s==='bow'){ ctx.arc(cx+22,cy+8,15,-1.2,1.2); ctx.moveTo(cx+22+Math.cos(-1.2)*15,cy+8+Math.sin(-1.2)*15);
    ctx.lineTo(cx+22+Math.cos(1.2)*15,cy+8+Math.sin(1.2)*15); }
  else if(s==='staff'){ ctx.moveTo(cx+22,cy+26); ctx.lineTo(cx+26,cy-18); }
  else if(s==='spear'||s==='dagger'){ ctx.moveTo(cx+14,cy+24); ctx.lineTo(cx+30,cy-16); }
  else if(s==='cross'){ ctx.moveTo(cx+24,cy-6); ctx.lineTo(cx+24,cy+20); ctx.moveTo(cx+16,cy+4); ctx.lineTo(cx+32,cy+4); }
  else if(s==='horns'){ ctx.moveTo(cx-14,cy-24); ctx.quadraticCurveTo(cx-24,cy-36,cx-8,cy-30);
    ctx.moveTo(cx+14,cy-24); ctx.quadraticCurveTo(cx+24,cy-36,cx+8,cy-30); }
  else if(s==='crown'){ ctx.moveTo(cx-14,cy-26); ctx.lineTo(cx-8,cy-38); ctx.lineTo(cx,cy-28);
    ctx.lineTo(cx+8,cy-38); ctx.lineTo(cx+14,cy-26); ctx.closePath(); }
  else if(s==='hood'){ ctx.arc(cx,cy-14,19,3.4,6.0); }
  else if(s==='ears'){ ctx.moveTo(cx-12,cy-24); ctx.lineTo(cx-16,cy-38); ctx.lineTo(cx-4,cy-28);
    ctx.moveTo(cx+12,cy-24); ctx.lineTo(cx+16,cy-38); ctx.lineTo(cx+4,cy-28); }
  ctx.stroke();
  if(s==='staff'){ ctx.fillStyle='#ffd60a'; ctx.beginPath(); ctx.arc(cx+26,cy-20,5,0,6.29); ctx.fill(); }
  // name + HP bar
  text(u.side==='hero'?u.short:u.name.toUpperCase().slice(0,13),cx,py(u.y)+13,11,'#fff','center',true);
  const bw=52; ctx.fillStyle='rgba(0,0,0,.55)'; ctx.fillRect(cx-bw/2,py(u.y)+TILE-16,bw,9);
  ctx.fillStyle=u.hp/u.maxHp>.4?'#7bf1a8':'#ff6b6b';
  ctx.fillRect(cx-bw/2+1,py(u.y)+TILE-15,(bw-2)*Math.max(0,u.hp/u.maxHp),7);
  text(`${u.hp}`,cx,py(u.y)+TILE-7.5,9,'#10101c','center',true);
  if(u.armor>0) text('🛡'+u.armor,cx-26,py(u.y)+26,12,'#a8dadc','center',true);
  if(u.side==='hero'&&u.ember>0){ text('🔥'.repeat(Math.min(3,u.ember)),cx+24,py(u.y)+26,14,'#ff8500','center',true);
    if(u.ember>3) text('x'+u.ember,cx+24,py(u.y)+40,11,'#ff8500','center',true); }
  if(u.side==='hero'&&u.acted&&!u.overextended) text('✓',cx+26,py(u.y)+TILE-20,16,'#7bf1a8','center',true);
}
function drawIntent(now){ for(const foe of b.foes){ if(!foe.alive||!foe.intent) continue;
  const t=b.heroes.find(h=>h.uid===foe.intent.targetUid); if(!t||!t.alive) continue;
  const x1=px(foe.x)+TILE/2,y1=py(foe.y)+TILE/2,x2=px(t.x)+TILE/2,y2=py(t.y)+TILE/2;
  ctx.strokeStyle='rgba(255,45,45,.85)'; ctx.lineWidth=3.5; ctx.setLineDash([8,6]);
  ctx.lineDashOffset=frozen?0:-now/30; ctx.beginPath(); ctx.moveTo(x1,y1); ctx.lineTo(x2,y2); ctx.stroke();
  ctx.setLineDash([]); const a=Math.atan2(y2-y1,x2-x1);
  ctx.fillStyle='#ff2d2d'; ctx.beginPath();
  ctx.moveTo(x2-Math.cos(a)*34,y2-Math.sin(a)*34);
  ctx.lineTo(x2-Math.cos(a-.45)*52,y2-Math.sin(a-.45)*52);
  ctx.lineTo(x2-Math.cos(a+.45)*52,y2-Math.sin(a+.45)*52); ctx.fill();
  const mx=(x1+x2)/2,my=(y1+y2)/2;
  ctx.fillStyle='#d00000'; rr(mx-21,my-13,42,26,8); ctx.fill();
  ctx.strokeStyle='#fff'; ctx.lineWidth=2; ctx.stroke();
  text('⚔'+foe.intent.dmg,mx,my+6,16,'#fff','center',true); } }
function draw(now){
  const sky=b.map.sky, g=ctx.createLinearGradient(0,0,0,VH);
  g.addColorStop(0,sky[0]); g.addColorStop(1,'#14101f'); ctx.fillStyle=g; ctx.fillRect(0,0,VW,VH);
  ctx.fillStyle='rgba(0,0,0,.28)'; ctx.beginPath(); ctx.moveTo(0,150);
  for(let x=0;x<=VW;x+=80) ctx.lineTo(x,110+Math.sin(x/140)*38); ctx.lineTo(VW,0); ctx.lineTo(0,0); ctx.fill();
  const sh=trauma*trauma*14, sx=frozen?sh*.6:(Math.random()-.5)*2*sh, sy=frozen?-sh*.4:(Math.random()-.5)*2*sh;
  ctx.save(); ctx.translate(sx,sy);
  text('EMBERLINE',36,52,44,'#ffd60a','left',true);
  text('Overextend for ember damage — foes hunt the embered. Bank to cool down.',36,80,17,'#f1faee');
  text(`${b.map.name} · TURN ${b.turn}`,852,44,16,'#a8dadc','left',true);
  text('6 heroes × 12 foe kinds × 8 fields × 24 relics',852,66,13,'#ffd60a','left',true);
  text(`Relics: ${run.relics.length?run.relics.slice(0,4).map(id=>RELICS.find(r=>r.id===id).name).join(' · ')+(run.relics.length>4?' +'+(run.relics.length-4)+' more':''):'none yet — win a field to draft'}`,852,86,12,'#cdb4db');
  if(run.phase==='map'){ drawCampaignMap(); ctx.restore(); drawMsg(); return; }
  // board frame
  ctx.fillStyle='rgba(0,0,0,.45)'; rr(BX-10,BY-10,W*TILE+20,H*TILE+20,14); ctx.fill();
  for(let y=0;y<H;y++) for(let x=0;x<W;x++) drawTile(x,y,b.map.rows[y][x],now);
  // move + attack range for selected hero
  if(sel&&sel.alive&&run.phase==='battle'&&!b.over){
    if(!sel.moved){ ctx.fillStyle='rgba(72,149,239,.45)';
      for(const k of E.reachable(b,sel,sel.movePts).keys()){ const [x,y]=k.split(',').map(Number);
        rr(px(x)+5,py(y)+5,TILE-10,TILE-10,10); ctx.fill(); } }
    if(!sel.acted){ ctx.strokeStyle='#ff2d2d'; ctx.lineWidth=3;
      for(const f of b.foes) if(f.alive&&E.dist(sel,f)<=sel.range){ rr(px(f.x)+3,py(f.y)+3,TILE-6,TILE-6,10); ctx.stroke();
        text('⚔'+E.heroDamage(b,sel,f),px(f.x)+TILE/2,py(f.y)+TILE-20,15,'#ffe66d','center',true); } }
    // onboarding arrow: first hero, first turn
    if(b.turn===1&&!sel.moved&&!shot){ const cx=px(sel.x)+TILE/2, cy=py(sel.y)-16+Math.sin(now/220)*6;
      ctx.fillStyle='#ffe66d'; ctx.beginPath(); ctx.moveTo(cx,cy+18); ctx.lineTo(cx-13,cy);
      ctx.lineTo(cx+13,cy); ctx.fill(); text('CLICK BLUE TILE',cx,cy-8,13,'#ffe66d','center',true); } }
  drawIntent(now);
  for(const u of [...b.foes,...b.heroes]) drawUnit(u,now);
  for(const p of particles){ ctx.globalAlpha=Math.max(0,p.life); ctx.fillStyle=p.color;
    ctx.beginPath(); ctx.arc(p.x,p.y,p.r,0,6.29); ctx.fill(); }
  ctx.globalAlpha=1;
  for(const f of floaters){ ctx.globalAlpha=Math.min(1,f.life);
    text(f.text,f.x,f.y,f.big?30:20,f.color,'center',true); }
  ctx.globalAlpha=1;
  drawPanel(now);
  if(run.phase==='relic') drawDraft();
  if(b.over&&(run.phase==='victory'||run.phase==='defeat')){ ctx.fillStyle='rgba(10,6,24,.72)';
    ctx.fillRect(0,300,VW,190); text(banner,VW/2,385,34,'#ffd60a','center',true);
    text(`Fields won ${run.wins}/8 · relics ${run.relics.length} · R new run${run.phase==='defeat'?' · T retry field':''}`,VW/2,430,20,'#fff','center'); }
  ctx.restore(); drawMsg();
}
function drawPanel(now){ const X=852;
  ctx.fillStyle='rgba(16,12,32,.88)'; rr(X-14,92,414,540,14); ctx.fill();
  ctx.strokeStyle='rgba(255,214,10,.4)'; ctx.lineWidth=2; ctx.stroke();
  text('TURN ORDER — your squad, then foe intent',X,122,15,'#ffd60a','left',true);
  b.heroes.forEach((h,i)=>{ const y=140+i*46;
    ctx.fillStyle=sel===h?'rgba(255,214,10,.18)':'rgba(255,255,255,.05)'; rr(X,y-24,386,42,9); ctx.fill();
    ctx.fillStyle=h.color; ctx.beginPath(); ctx.arc(X+20,y-3,13,0,6.29); ctx.fill();
    text(`${i+1} ${h.short}`,X+42,y+3,16,h.alive?'#fff':'#777','left',true);
    text(h.alive?`HP ${h.hp}/${h.maxHp}${h.armor?' 🛡'+h.armor:''}${h.ember?' 🔥'+h.ember:''} ${h.acted?'✓ done':h.moved?'attack!':'move+attack'}`:'DOWN',
      X+380,y+3,14,h.ember?'#ff8500':'#cfe8ef','right'); });
  text('FOE INTENT (executes exactly as shown)',X,432,15,'#ff8fa3','left',true);
  b.foes.filter(f=>f.alive).slice(0,6).forEach((f,i)=>{ const y=458+i*26;
    const t=f.intent&&b.heroes.find(h=>h.uid===f.intent.targetUid);
    text(`${f.name} HP ${f.hp}`,X,y,14,'#f1faee');
    text(t?`⚔ ${f.intent.dmg} → ${t.short}${t.ember?' 🔥':''}`:'—',X+380,y,14,'#ff6b6b','right',true); });
  if(sel) text(`${sel.name}: ${sel.desc}`,X,628,13,'#a8dadc');
  for(const btn of BUTTONS){ ctx.fillStyle=btn.color; rr(btn.x,btn.y,btn.w,btn.h,11); ctx.fill();
    ctx.strokeStyle='rgba(255,255,255,.6)'; ctx.lineWidth=2; ctx.stroke();
    text(btn.label,btn.x+btn.w/2,btn.y+btn.h/2+6,17,'#fff','center',true); }
}
function drawCampaignMap(){ text('THE EMBERLINE — 8 battlefields to the Warden',VW/2,190,34,'#ffd60a','center',true);
  MAPS.forEach((m,i)=>{ const x=110+i*140, y=380+Math.sin(i*1.4)*70;
    ctx.fillStyle=i<run.mapIdx?'#7bf1a8':i===run.mapIdx?'#ffd60a':'rgba(255,255,255,.25)';
    ctx.beginPath(); ctx.arc(x,y,44,0,6.29); ctx.fill();
    text(String(i+1),x,y+12,34,'#14101f','center',true);
    text(m.name.split('· ')[1],x,y+78,14,'#fff','center',true);
    if(i<7){ ctx.strokeStyle='rgba(255,255,255,.5)'; ctx.lineWidth=4; ctx.setLineDash([8,7]);
      ctx.beginPath(); ctx.moveTo(x+46,y); ctx.lineTo(x+94,380+Math.sin((i+1)*1.4)*70); ctx.stroke(); ctx.setLineDash([]); } });
  text('Win a field → draft 1 of 24 relics. Every foe intent is shown before it lands.',VW/2,640,20,'#f1faee','center'); }
function drawDraft(){ ctx.fillStyle='rgba(10,6,24,.82)'; ctx.fillRect(0,0,VW,VH);
  text('FIELD WON — DRAFT 1 RELIC',VW/2,210,40,'#ffd60a','center',true);
  text('Relics bend the overextend / bank decision. S = skip.',VW/2,248,19,'#f1faee','center');
  (draft||[]).forEach((r,i)=>{ const x=190+i*320;
    const g=ctx.createLinearGradient(x,300,x,560); g.addColorStop(0,'#3a2e5c'); g.addColorStop(1,'#1b1435');
    ctx.fillStyle=g; rr(x,300,290,260,18); ctx.fill();
    ctx.strokeStyle='#ffd60a'; ctx.lineWidth=3; ctx.stroke();
    text('✦',x+145,380,54,'#ffd60a','center',true);
    text(r.name,x+145,438,24,'#fff','center',true);
    wrap(r.desc,x+145,478,220,17,'#cfe8ef');
    text('press '+(i+1),x+145,538,15,'#a8dadc','center'); }); }
function wrap(s,cx,y,maxW,size,color){ ctx.font=`${size}px system-ui,sans-serif`;
  const words=s.split(' '); let line='',yy=y;
  for(const w of words){ if(ctx.measureText(line+w).width>maxW){ text(line,cx,yy,size,color,'center'); yy+=size+6; line=''; } line+=w+' '; }
  text(line,cx,yy,size,color,'center'); }
function drawMsg(){ ctx.fillStyle='rgba(10,8,22,.92)'; ctx.fillRect(0,VH-52,VW,52);
  text(msg,36,VH-20,17,'#f1faee');
  document.getElementById('status').textContent=msg; }

let last=performance.now();
function frame(now){ const dt=Math.min(.05,(now-last)/1000); last=now;
  if(!frozen){ if(hitstop>0) hitstop-=dt*1000;
    else { for(const p of particles){ p.x+=p.vx*dt; p.y+=p.vy*dt; p.vy+=300*dt; p.life-=dt; }
      particles=particles.filter(p=>p.life>0);
      for(const f of floaters){ f.y-=42*dt; f.life-=dt; } floaters=floaters.filter(f=>f.life>0);
      trauma=Math.max(0,trauma-dt*1.4); } }
  ctx.setTransform(cv.width/VW,0,0,cv.height/VH,0,0);
  draw(now); requestAnimationFrame(frame); }
requestAnimationFrame(frame);

// Read-only QA hook: Playwright asserts progression through real clicks/keys.
window.__gameState=()=>({ phase:run.phase, map:run.mapIdx+1, turn:b.turn, over:b.over, won:b.won,
  heroes:b.heroes.map(h=>({id:h.id,x:h.x,y:h.y,hp:h.hp,ember:h.ember,armor:h.armor,acted:h.acted,alive:h.alive})),
  foes:b.foes.map(f=>({id:f.id,x:f.x,y:f.y,hp:f.hp,alive:f.alive,intent:f.intent})),
  relics:[...run.relics], sel:sel?sel.id:null });
window.__emberline={ clickTile, doOverextend, doBank, doEndTurn }; // same handlers the mouse uses
