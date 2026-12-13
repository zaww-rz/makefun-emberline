// EMBERLINE engine — pure deterministic tactics logic (no DOM), unit-tested in Node.
// Twist: foe intent is always shown (target + exact damage) and executed as shown.
// Trade-off: OVEREXTEND (act again, +1 ember: +dmg, foes hunt you, ember burns)
// vs BANK (armor, ember cleared, heal). Chosen every hero, every turn.
import { HEROES, FOES, MAPS, RELICS, TERRAIN, HERO_SPAWNS, W, H } from './data.js';

export function rng(seed){ let s = seed>>>0 || 1; return ()=>{ s=(s*1664525+1013904223)>>>0; return s/4294967296; }; }
export const key=(x,y)=>x+','+y;
export const dist=(a,b)=>Math.abs(a.x-b.x)+Math.abs(a.y-b.y);
export function modsOf(relicIds){ const m={}; for(const id of relicIds){ const r=RELICS.find(r=>r.id===id); if(!r) continue;
  for(const [k,v] of Object.entries(r.mod)) m[k]=(m[k]||0)+v; } return m; }

export function newRun(seed=7){ return { seed, mapIdx:0, relics:[], heroHp:HEROES.map(h=>h.hp), phase:'battle',
  battle:null, wins:0, log:[] }; }

export function startBattle(run){
  const map = MAPS[run.mapIdx], m = modsOf(run.relics);
  const heroes = HEROES.map((h,i)=>({ ...h, side:'hero', uid:'h'+i, x:HERO_SPAWNS[i][0], y:HERO_SPAWNS[i][1],
    maxHp:h.hp+(m.maxHp||0), hp:Math.min(h.hp+(m.maxHp||0), (run.heroHp[i]??h.hp)+(m.maxHp||0)),
    movePts:h.move+(m.move||0), range:h.range+((m.range&&h.range>1)?m.range:0),
    ember:0, armor:0, moved:false, acted:false, overextended:false, banked:false, alive:true }));
  heroes.forEach(h=>{ if(h.hp<=0){ h.hp=Math.ceil(h.maxHp/2); } });
  const foes = map.foes.map(([kind,x,y],i)=>{ const f=FOES.find(f=>f.id===kind);
    const hp=Math.round(f.hp*(1+run.mapIdx*0.14));
    return { ...f, side:'foe', uid:'f'+i, x, y, maxHp:hp, hp, dmg:f.dmg+Math.floor(run.mapIdx/2),
      armor:f.armor||0, alive:true, intent:null }; });
  const b = { map, mapIdx:run.mapIdx, heroes, foes, turn:1, mods:m, revived:false, over:false, won:false, events:[] };
  run.battle=b; run.phase='battle'; computeIntents(b); return b;
}
export const tileAt=(b,x,y)=> (x<0||y<0||x>=W||y>=H)?'#':b.map.rows[y][x];
export const unitAt=(b,x,y)=>[...b.heroes,...b.foes].find(u=>u.alive&&u.x===x&&u.y===y);

// BFS reachable tiles with terrain costs; occupied tiles block (allies pass-through not allowed: simple+fair).
export function reachable(b, u, pts){
  const seen=new Map([[key(u.x,u.y),0]]), q=[[u.x,u.y,0]];
  while(q.length){ const [x,y,c]=q.shift();
    for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){ const nx=x+dx, ny=y+dy;
      if(nx<0||ny<0||nx>=W||ny>=H) continue; const t=tileAt(b,nx,ny);
      let cost=TERRAIN[t].cost; if(u.id==='scout'&&t==='~') cost=1;
      if(cost>=99) continue; const occ=unitAt(b,nx,ny); if(occ&&occ!==u) continue;
      const nc=c+cost; if(nc>pts) continue;
      if(seen.get(key(nx,ny))===undefined||nc<seen.get(key(nx,ny))){ seen.set(key(nx,ny),nc); q.push([nx,ny,nc]); } } }
  seen.delete(key(u.x,u.y)); return seen;
}
// Shortest path (BFS by cost) from u toward a tile adjacent/in-range of target, for foe movement.
function pathToward(b,u,tx,ty,range){
  const prev=new Map([[key(u.x,u.y),null]]), cost=new Map([[key(u.x,u.y),0]]), q=[[u.x,u.y]];
  let best=[u.x,u.y], bestScore=dist(u,{x:tx,y:ty});
  while(q.length){ const [x,y]=q.shift(); const c=cost.get(key(x,y));
    const d=Math.abs(x-tx)+Math.abs(y-ty);
    if(d<bestScore||(d===bestScore&&c<cost.get(key(best[0],best[1])))){ best=[x,y]; bestScore=d; }
    if(d<=range&&!(x===u.x&&y===u.y)) { /* candidate */ }
    for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){ const nx=x+dx,ny=y+dy;
      if(nx<0||ny<0||nx>=W||ny>=H||prev.has(key(nx,ny))) continue;
      const t=tileAt(b,nx,ny); let tc=TERRAIN[t].cost; if(tc>=99) continue;
      const occ=unitAt(b,nx,ny); if(occ&&occ!==u) continue;
      prev.set(key(nx,ny),[x,y]); cost.set(key(nx,ny),c+tc); q.push([nx,ny]); } }
  // Walk the best tile back, then advance up to move points along the path.
  const path=[]; let cur=best; while(cur){ path.unshift(cur); cur=prev.get(key(cur[0],cur[1])); }
  let budget=u.move, pos=[u.x,u.y];
  for(let i=1;i<path.length;i++){ const t=tileAt(b,path[i][0],path[i][1]);
    const c=TERRAIN[t].cost; if(c>budget) break; budget-=c; pos=path[i];
    if(Math.abs(pos[0]-tx)+Math.abs(pos[1]-ty)<=range) break; }
  return pos;
}
// Damage a hero attack would deal (before armor), fully deterministic.
export function heroDamage(b, hero, foe){
  const m=b.mods; let d=hero.dmg+(m.dmg||0)+hero.ember*(2+(m.emberDmg||0));
  const ht=tileAt(b,hero.x,hero.y), ft=tileAt(b,foe.x,foe.y);
  if(ht==='^') d+=2+(m.high||0);
  if(ht==='*') d+=2+(m.shrine||0);
  if(ft==='F'&&!hero.pierce&&hero.id!=='archer') d-=2;
  if(m.lastStand&&hero.hp<=hero.maxHp/2) d+=m.lastStand;
  return Math.max(1,d);
}
// Damage a foe intent will deal (before hero armor), shown to the player verbatim.
export function foeDamage(b, foe, hero){
  const m=b.mods; let d=foe.dmg+(m.foeDmg||0);
  const ft=tileAt(b,foe.x,foe.y), ht=tileAt(b,hero.x,hero.y);
  if(ft==='^') d+=2;
  if(ht==='F'&&!foe.pierce) d-=2+(m.forest||0);
  return Math.max(1,d);
}
// Intent: foes hunt ember. Score = ember*6 - distance; banked heroes are safe with the relic.
export function computeIntents(b){
  for(const foe of b.foes){ if(!foe.alive){ foe.intent=null; continue; }
    let best=null, bestScore=-1e9;
    for(const h of b.heroes){ if(!h.alive) continue;
      if(b.mods.bankSafe&&h.banked) continue;
      const s=h.ember*6-dist(foe,h)+(h.hp<=foe.dmg?3:0);
      if(s>bestScore){ bestScore=s; best=h; } }
    foe.intent = best? { targetUid:best.uid, dmg:foeDamage(b,foe,best) } : null; }
  return b.foes.map(f=>f.intent);
}
function hurt(b,u,amount,events,src){
  let dmg=amount;
  if(u.armor>0&&!(src&&src.pierce)){ const absorbed=Math.min(u.armor,dmg); u.armor-=absorbed; dmg-=absorbed; }
  u.hp-=dmg; events.push({type:'hurt',uid:u.uid,x:u.x,y:u.y,amount:dmg,src:src?src.uid:null});
  if(u.hp<=0){ u.hp=0;
    if(u.side==='hero'&&b.mods.revive&&!b.revived){ b.revived=true; u.hp=8; events.push({type:'revive',uid:u.uid,x:u.x,y:u.y}); }
    else { u.alive=false; events.push({type:'die',uid:u.uid,x:u.x,y:u.y}); } }
  return dmg;
}
export function moveHero(b,hero,x,y){
  if(!hero.alive||hero.moved||b.over) return false;
  if(!reachable(b,hero,hero.movePts).has(key(x,y))) return false;
  hero.x=x; hero.y=y; hero.moved=true; return true;
}
export function attackFoe(b,hero,foe){
  if(!hero.alive||!foe.alive||hero.acted||b.over||dist(hero,foe)>hero.range) return null;
  const events=[]; const dmg=heroDamage(b,hero,foe);
  hurt(b,foe,dmg,events,hero);
  const splash=(hero.splash?3:0)+(b.mods.splash||0);
  if(splash) for(const f of b.foes) if(f.alive&&f!==foe&&dist(f,foe)===1) hurt(b,f,splash,events,hero);
  if(b.mods.lifesteal) hero.hp=Math.min(hero.maxHp,hero.hp+b.mods.lifesteal);
  if(!foe.alive&&hero.ember>0&&b.mods.killHeal) hero.hp=Math.min(hero.maxHp,hero.hp+b.mods.killHeal);
  hero.acted=true; checkEnd(b,events); return events;
}
export function healAlly(b,hero,ally){
  if(hero.id!=='cleric'||hero.acted||!ally.alive||dist(hero,ally)>hero.range) return null;
  const amt=(hero.heal||7)+(b.mods.heal||0);
  ally.hp=Math.min(ally.maxHp,ally.hp+amt); hero.acted=true;
  return [{type:'heal',uid:ally.uid,x:ally.x,y:ally.y,amount:amt}];
}
// OVEREXTEND: act again now, +1 ember (more damage, foes hunt you, burns at turn end).
export function overextend(b,hero){
  if(!hero.alive||hero.overextended||!hero.acted||b.over) return false;
  hero.overextended=true; hero.ember+=1; hero.acted=false;
  if(b.mods.overMove) hero.moved=false;
  computeIntents(b); return true;
}
// BANK: safe end — armor up, ember cleared, small heal. The opposite choice.
export function bank(b,hero){
  if(!hero.alive||hero.acted||b.over) return false;
  hero.armor+= (hero.id==='knight'?7:5)+(b.mods.bankArmor||0);
  hero.ember=0; hero.banked=true; hero.acted=true; hero.moved=true;
  hero.hp=Math.min(hero.maxHp,hero.hp+2+(b.mods.bankHeal||0));
  computeIntents(b); return true;
}
function checkEnd(b,events){
  if(b.foes.every(f=>!f.alive)){ b.over=true; b.won=true; events.push({type:'win'}); }
  else if(b.heroes.every(h=>!h.alive)){ b.over=true; b.won=false; events.push({type:'lose'}); }
}
// End player turn: ember burns, then every foe executes its shown intent exactly.
export function endTurn(b){
  if(b.over) return [];
  const events=[];
  for(const h of b.heroes){ if(!h.alive) continue;
    if(h.ember>0&&!b.mods.noBurn) hurt(b,h,h.ember,events,null);
    if(tileAt(b,h.x,h.y)==='*'&&!b.mods.noShrineBurn) hurt(b,h,1,events,null); }
  checkEnd(b,events); if(b.over) return events;
  for(const foe of b.foes){ if(!foe.alive||b.over) continue;
    const intent=foe.intent; if(!intent) continue;
    const target=b.heroes.find(h=>h.uid===intent.targetUid);
    if(!target||!target.alive) continue;
    if(dist(foe,target)>foe.range){ const [nx,ny]=pathToward(b,foe,target.x,target.y,foe.range);
      if(nx!==foe.x||ny!==foe.y){ events.push({type:'foemove',uid:foe.uid,fx:foe.x,fy:foe.y,x:nx,y:ny}); foe.x=nx; foe.y=ny; } }
    if(dist(foe,target)<=foe.range){
      const shown=intent.dmg; // executed exactly as displayed (armor may absorb)
      hurt(b,target,shown,events,foe);
      if(foe.burn&&target.alive) hurt(b,target,foe.burn,events,foe);
      if(foe.splash) for(const h of b.heroes) if(h.alive&&h!==target&&dist(h,target)===1) hurt(b,h,3,events,foe);
      if(b.mods.thorns&&target.ember>0&&foe.alive) hurt(b,foe,b.mods.thorns,events,target);
      events.push({type:'intentHit',uid:foe.uid,target:target.uid,shown});
    } else events.push({type:'intentMiss',uid:foe.uid,target:target.uid});
    checkEnd(b,events);
  }
  b.turn+=1;
  for(const h of b.heroes){ h.moved=false; h.acted=false; h.overextended=false; h.banked=false; }
  computeIntents(b);
  return events;
}
// After a won battle: draft 1 of 3 relics (seeded, no duplicates), heal squad a little.
export function relicDraft(run){
  const r=rng(run.seed*31+run.mapIdx*7+run.relics.length);
  const pool=RELICS.filter(x=>!run.relics.includes(x.id));
  const picks=[]; while(picks.length<3&&pool.length){ picks.push(pool.splice(Math.floor(r()*pool.length),1)[0]); }
  return picks;
}
export function finishBattle(run){
  const b=run.battle;
  run.heroHp=b.heroes.map(h=>h.alive?Math.min(h.maxHp,h.hp+6):Math.ceil(h.maxHp/2));
  if(b.won){ run.wins+=1; run.phase = run.mapIdx>=MAPS.length-1 ? 'victory' : 'relic'; }
  else run.phase='defeat';
  return run.phase;
}
export function pickRelic(run,id){ if(id) run.relics.push(id); run.mapIdx+=1; return startBattle(run); }
// Greedy bot for balance tests: move into range, attack weakest, overextend for kills, bank when hunted.
export function botTurn(b){
  for(const h of b.heroes){ if(!h.alive||b.over) continue;
    const foes=b.foes.filter(f=>f.alive); if(!foes.length) break;
    let target=foes.sort((a,c)=>a.hp-c.hp)[0];
    if(dist(h,target)>h.range){ const reach=reachable(b,h,h.movePts); let best=null,bd=1e9;
      for(const k of reach.keys()){ const [x,y]=k.split(',').map(Number);
        const d=Math.abs(x-target.x)+Math.abs(y-target.y); if(d<bd){bd=d;best=[x,y];} }
      if(best) moveHero(b,h,best[0],best[1]); }
    const inRange=b.foes.filter(f=>f.alive&&dist(h,f)<=h.range).sort((a,c)=>a.hp-c.hp)[0];
    if(inRange){ attackFoe(b,h,inRange);
      const killable=b.foes.filter(f=>f.alive&&dist(h,f)<=h.range&&heroDamage(b,{...h,ember:h.ember+1},f)>=f.hp)[0];
      if(killable&&overextend(b,h)) attackFoe(b,h,killable); }
    else if(h.hp<h.maxHp*0.4) bank(b,h);
    else h.acted=true;
  }
  return endTurn(b);
}
export { HEROES, FOES, MAPS, RELICS };
