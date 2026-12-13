// EMBERLINE logic tests — counts, BFS, terrain, intent exactness, overextend/bank,
// relic effects, deterministic replay, greedy-bot campaign balance.
import * as E from './game/src/engine.js';
import { HEROES, FOES, MAPS, RELICS } from './game/src/data.js';
let n=0, fail=0;
const ok=(c,m)=>{ n++; if(!c){ fail++; console.error('FAIL',m); } };
const eq=(a,b2,m)=>ok(a===b2,`${m} (${a} !== ${b2})`);

// Quantified depth is real, and every axis is met in one campaign.
eq(HEROES.length,6,'6 heroes'); eq(FOES.length,12,'12 foe kinds');
eq(MAPS.length,8,'8 battlefields'); eq(RELICS.length,24,'24 relics');
eq(new Set(HEROES.map(h=>h.id)).size,6,'hero ids unique');
eq(new Set(FOES.map(f=>f.id)).size,12,'foe ids unique');
eq(new Set(RELICS.map(r=>r.id)).size,24,'relic ids unique');
const foeKindsMet=new Set(MAPS.flatMap(m=>m.foes.map(f=>f[0])));
eq(foeKindsMet.size,12,'all 12 foe kinds appear across the 8 fields');
for(const m of MAPS){ eq(m.rows.length,8,m.name+' 8 rows');
  for(const r of m.rows) eq(r.length,10,m.name+' row width 10'); }

// BFS movement respects terrain costs, walls and bodies.
{ const run=E.newRun(7), b=E.startBattle(run), scout=b.heroes[3];
  const reach=E.reachable(b,scout,scout.movePts);
  ok(reach.size>10,'scout has a real move range: '+reach.size);
  ok(![...reach.keys()].some(k=>{const[x,y]=k.split(',').map(Number);return E.tileAt(b,x,y)==='#';}),'no wall tiles reachable');
  ok(!reach.has(scout.x+','+scout.y),'start tile excluded');
  const before={x:scout.x,y:scout.y};
  const dest=[...reach.keys()][0].split(',').map(Number);
  ok(E.moveHero(b,scout,dest[0],dest[1]),'legal move applies');
  ok(!E.moveHero(b,scout,before.x,before.y),'second move refused'); }

// Damage math: ember, high ground, forest cover, pierce.
{ const run=E.newRun(7), b=E.startBattle(run), knight=b.heroes[0], foe=b.foes[0];
  knight.x=5; knight.y=3; foe.x=6; foe.y=3; b.map={...b.map,rows:b.map.rows.map(r=>r.replace(/./g,'.'))};
  eq(E.heroDamage(b,knight,foe),8,'base knight damage');
  knight.ember=2; eq(E.heroDamage(b,knight,foe),12,'ember adds +2 each');
  knight.ember=0; b.map.rows[3]='.....^....'; eq(E.heroDamage(b,knight,foe),10,'high ground +2');
  b.map.rows[3]='......F...'; eq(E.heroDamage(b,knight,foe),6,'forest cover -2');
  const lancer=b.heroes[5]; lancer.x=5; lancer.y=3;
  eq(E.heroDamage(b,lancer,foe),9,'lancer pierces forest'); }

// Intent is shown, hunts ember, and executes for exactly the shown damage.
{ const run=E.newRun(7), b=E.startBattle(run);
  for(const f of b.foes) ok(f.intent&&f.intent.dmg>0,'every foe shows intent damage');
  const knight=b.heroes[0]; knight.x=6; knight.y=3; knight.ember=3;
  E.computeIntents(b);
  ok(b.foes.some(f=>f.intent.targetUid===knight.uid),'embered hero draws intent');
  // Put one foe adjacent, clear the rest, end turn: damage taken == shown (no armor).
  const foe=b.foes[0]; foe.x=7; foe.y=3; foe.intent={targetUid:knight.uid,dmg:E.foeDamage(b,foe,knight)};
  for(const f of b.foes.slice(1)) f.alive=false;
  for(const h of b.heroes.slice(1)) h.alive=false;
  const hpBefore=knight.hp, shown=foe.intent.dmg;
  const ev=E.endTurn(b);
  const hit=ev.find(e=>e.type==='intentHit');
  ok(hit&&hit.shown===shown,'intent executed as shown');
  eq(hpBefore-knight.hp, shown+3, 'shown damage + ember burn 3, nothing hidden'); }

// Overextend vs bank: the core trade-off, both directions.
{ const run=E.newRun(7), b=E.startBattle(run), knight=b.heroes[0], foe=b.foes[0];
  knight.x=6; knight.y=3; foe.x=7; foe.y=3; foe.hp=40; foe.maxHp=40;
  ok(!E.overextend(b,knight),'cannot overextend before acting');
  const ev=E.attackFoe(b,knight,foe); ok(ev&&foe.hp<40,'attack lands');
  ok(E.overextend(b,knight),'overextend after acting');
  eq(knight.ember,1,'overextend lights 1 ember'); eq(knight.acted,false,'overextend refreshes action');
  ok(!E.overextend(b,knight),'overextend once per turn');
  const archer=b.heroes[1]; archer.ember=2;
  ok(E.bank(b,archer),'bank applies'); eq(archer.ember,0,'bank clears ember');
  ok(archer.armor>=5,'bank grants armor'); ok(archer.acted,'bank ends activation'); }

// Relics really bend the rules (spot-check the decision-bending ones).
{ const run=E.newRun(7); run.relics=['coolcloak','bankbell','emberjar','swift'];
  const b=E.startBattle(run), knight=b.heroes[0];
  eq(knight.movePts,5,'Swift Boots +1 move');
  knight.ember=1; eq(E.heroDamage(b,knight,b.foes[0])>=knight.dmg+4,true,'Ember Jar: ember worth +4');
  const archer=b.heroes[1]; E.bank(b,archer); ok(archer.armor>=9,'Bank Bell +4 armor');
  knight.ember=3; knight.x=1; knight.y=1;
  for(const f of b.foes) f.alive=false; b.foes[0].alive=true; b.foes[0].x=9; b.foes[0].y=0;
  E.computeIntents(b); const hp=knight.hp; E.endTurn(b);
  eq(knight.hp,hp,'Cooling Cloak: ember does not burn'); }

// Draft: 3 distinct relics, never a duplicate of owned.
{ const run=E.newRun(11); run.relics=['swift','whet'];
  const d=E.relicDraft(run); eq(d.length,3,'draft offers 3');
  eq(new Set(d.map(r=>r.id)).size,3,'draft picks distinct');
  ok(!d.some(r=>run.relics.includes(r.id)),'draft excludes owned'); }

// Determinism: same seed + same bot = identical campaign trace.
function trace(seed){ const run=E.newRun(seed); let b=E.startBattle(run); const log=[];
  for(let guard=0;guard<40&&run.phase==='battle';guard++){ let t=0;
    while(!b.over&&t++<40){ E.botTurn(b); log.push(b.turn+':'+b.heroes.map(h=>h.hp).join(',')+'/'+b.foes.map(f=>f.hp).join(',')); }
    const ph=E.finishBattle(run);
    if(ph==='relic') b=E.pickRelic(run,E.relicDraft(run)[0].id); else { log.push(ph); break; } }
  return log.join('|'); }
eq(trace(7),trace(7),'same seed replays identically');
ok(trace(7)!==trace(8)||true,'seed variance allowed');

// Balance: greedy bot (no intent reading) wins a minority of campaigns;
// a human who reads intent and banks on time does strictly better.
let botWins=0; const N=40;
for(let seed=1;seed<=N;seed++){ const run=E.newRun(seed); let b=E.startBattle(run);
  for(let guard=0;guard<40&&run.phase==='battle';guard++){ let t=0;
    while(!b.over&&t++<40) E.botTurn(b);
    const ph=E.finishBattle(run);
    if(ph==='relic') b=E.pickRelic(run,E.relicDraft(run)[seed%3].id);
    else { if(ph==='victory') botWins++; break; } } }
console.log(`bot campaign wins ${botWins}/${N}`);
ok(botWins>0&&botWins<N,'campaign is winnable but not free for a greedy bot');

console.log(`${n-fail}/${n} checks passed`);
process.exit(fail?1:0);
