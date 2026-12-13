// EMBERLINE content: 6 heroes x 12 foe kinds x 8 battlefields x 24 relics.
// Every number in the title is counted from these tables by test.mjs.
export const HEROES = [
  { id:'knight', name:'Bram the Knight', short:'KNIGHT', hp:30, dmg:8, move:4, range:1, color:'#ffd166', dark:'#b8860b', shape:'shield', desc:'Sturdy blade. Banks for +7 armor.' },
  { id:'archer', name:'Wren the Archer', short:'ARCHER', hp:20, dmg:7, move:4, range:3, color:'#7bf1a8', dark:'#2f9e5f', shape:'bow', desc:'Range 3. Forest cover does not stop her.' },
  { id:'mage',   name:'Sola the Mage',   short:'MAGE',   hp:18, dmg:9, move:3, range:2, color:'#ff8fa3', dark:'#c2436b', shape:'staff', splash:1, desc:'Ember splash: neighbours take 3.' },
  { id:'scout',  name:'Pip the Scout',   short:'SCOUT',  hp:22, dmg:6, move:6, range:1, color:'#8ecae6', dark:'#3a7ca5', shape:'dagger', desc:'Move 6. Water costs him nothing.' },
  { id:'cleric', name:'Mira the Cleric', short:'CLERIC', hp:22, dmg:5, move:4, range:2, color:'#f1fa8c', dark:'#a8a13a', shape:'cross', heal:7, desc:'Click a wounded ally to heal 7.' },
  { id:'lancer', name:'Vex the Lancer',  short:'LANCER', hp:26, dmg:9, move:5, range:1, color:'#cdb4db', dark:'#7b5ea7', shape:'spear', pierce:true, desc:'Pierces armor and forest cover.' },
];
export const FOES = [
  { id:'imp',     name:'Cinder Imp',    hp:12, dmg:4, move:4, range:1, color:'#ef476f', shape:'horns' },
  { id:'hound',   name:'Ash Hound',     hp:14, dmg:5, move:6, range:1, color:'#f78c6b', shape:'ears' },
  { id:'archer',  name:'Soot Archer',   hp:13, dmg:5, move:3, range:3, color:'#e07a5f', shape:'bow' },
  { id:'brute',   name:'Slag Brute',    hp:30, dmg:8, move:3, range:1, color:'#9d4edd', shape:'horns' },
  { id:'hexer',   name:'Hex Sower',     hp:14, dmg:4, move:3, range:2, color:'#06d6a0', shape:'staff', burn:2 },
  { id:'warden',  name:'Gate Warden',   hp:26, dmg:6, move:3, range:1, color:'#6c757d', shape:'shield', armor:3 },
  { id:'lancer',  name:'Pike Revenant', hp:18, dmg:7, move:5, range:1, color:'#a2d2ff', shape:'spear', pierce:true },
  { id:'bomber',  name:'Keg Runner',    hp:10, dmg:9, move:5, range:1, color:'#ffb703', shape:'round', splash:1 },
  { id:'shade',   name:'Gloam Shade',   hp:16, dmg:6, move:5, range:1, color:'#5a189a', shape:'hood' },
  { id:'oracle',  name:'Ember Oracle',  hp:15, dmg:6, move:3, range:3, color:'#ff70a6', shape:'staff', burn:1 },
  { id:'golem',   name:'Kiln Golem',    hp:40, dmg:9, move:2, range:1, color:'#bc6c25', shape:'round', armor:2 },
  { id:'wardenking', name:'THE EMBER WARDEN', hp:58, dmg:11, move:3, range:2, color:'#d00000', shape:'crown', armor:2, burn:2 },
];
// Terrain chars: . plain  F forest(cover -2 dmg taken)  ^ high(+2 dmg dealt)
// ~ water(cost 2)  # wall(blocked)  * ember shrine(+2 dmg, burns 1/turn end)
export const TERRAIN = {
  '.':{name:'Plain',cost:1}, 'F':{name:'Forest cover',cost:1,cover:2},
  '^':{name:'High ground',cost:2,high:2}, '~':{name:'Water',cost:2},
  '#':{name:'Wall',cost:99}, '*':{name:'Ember shrine',cost:1,shrine:2},
};
// 8 battlefields, 10x8. heroes spawn left column area, foes listed [kind,x,y].
export const MAPS = [
  { name:'1 · Ashford Fields', sky:['#2b3a67','#f4a261'], rows:[
    '....FF....','..F....^..','....~~....','.F..~~..F.','....~~....','..^....F..','....FF....','..........'],
    foes:[['imp',8,1],['imp',8,6],['hound',7,3],['archer',9,4]] },
  { name:'2 · The Drowned Ford', sky:['#1d3557','#a8dadc'], rows:[
    '...~~..F..','..F~~.....','...~~..^..','...~~.....','..^~~..F..','...~~.....','.F.~~...F.','...~~.....'],
    foes:[['hound',8,2],['archer',9,1],['hexer',8,5],['imp',7,4],['imp',8,7]] },
  { name:'3 · Kilnwood', sky:['#3a2e39','#e07a5f'], rows:[
    '.F..FF..F.','..F....F..','F...##...F','....##....','.F......F.','..^....^..','.F..FF..F.','....**....'],
    foes:[['brute',8,3],['archer',9,0],['archer',9,7],['shade',7,4],['imp',8,1]] },
  { name:'4 · Shrine of Sparks', sky:['#432818','#ffb703'], rows:[
    '....**....','..F....F..','.^..##..^.','....##....','..F....F..','....**....','.F......F.','..........'],
    foes:[['hexer',8,2],['warden',7,4],['lancer',8,6],['hound',9,4],['oracle',9,1]] },
  { name:'5 · Gloam Causeway', sky:['#22223b','#9a8c98'], rows:[
    '~~......~~','~~..FF..~~','....FF....','.^......^.','....##....','..F....F..','~~......~~','~~..**..~~'],
    foes:[['shade',8,1],['shade',8,6],['bomber',7,3],['archer',9,4],['brute',8,4],['hound',7,5]] },
  { name:'6 · The Broken Gate', sky:['#370617','#faa307'], rows:[
    '....##....','..F.##.F..','....##....','....**....','.^......^.','....##....','..F.##.F..','....##....'],
    foes:[['warden',7,3],['warden',7,4],['lancer',8,1],['lancer',8,6],['oracle',9,4],['bomber',8,3]] },
  { name:'7 · Kilnheart Approach', sky:['#641220','#e5383b'], rows:[
    '.F..^^..F.','....^^....','..F....F..','...****...','..F....F..','....^^....','.F..^^..F.','..........'],
    foes:[['golem',8,4],['oracle',9,1],['hexer',9,6],['shade',7,2],['shade',7,5],['archer',9,4]] },
  { name:'8 · Throne of the Ember Warden', sky:['#10002b','#ff8500'], rows:[
    '..F....F..','....**....','.^..##..^.','....##....','..F....F..','....**....','.^......^.','..........'],
    foes:[['wardenking',8,4],['golem',8,1],['oracle',9,6],['lancer',7,3],['hexer',9,2],['hound',7,6]] },
];
export const HERO_SPAWNS = [[1,1],[0,3],[1,5],[2,2],[0,6],[2,6]];
// 24 relics: each bends the overextend/bank decision or a core stat.
export const RELICS = [
  {id:'emberjar', name:'Ember Jar', desc:'Overextend adds +2 ember dmg (was +2/ember, now +4)', mod:{emberDmg:2}},
  {id:'coolcloak', name:'Cooling Cloak', desc:'Ember never burns you at turn end', mod:{noBurn:1}},
  {id:'bankbell', name:'Bank Bell', desc:'BANK grants +4 extra armor', mod:{bankArmor:4}},
  {id:'bankfeast', name:'Bank Feast', desc:'BANK also heals 4', mod:{bankHeal:4}},
  {id:'greed', name:'Greedy Spark', desc:'Kills while embered heal 3', mod:{killHeal:3}},
  {id:'swift', name:'Swift Boots', desc:'All heroes +1 move', mod:{move:1}},
  {id:'longbow', name:'Long Sights', desc:'Ranged heroes +1 range', mod:{range:1}},
  {id:'whet', name:'Whetstone', desc:'All heroes +1 damage', mod:{dmg:1}},
  {id:'whet2', name:'Ember Whetstone', desc:'All heroes +2 damage', mod:{dmg:2}},
  {id:'plate', name:'Ash Plate', desc:'All heroes +6 max HP, heal 6', mod:{maxHp:6}},
  {id:'plate2', name:'Kiln Plate', desc:'All heroes +10 max HP, heal 10', mod:{maxHp:10}},
  {id:'secondwind', name:'Second Wind', desc:'First hero to fall each map revives at 8 HP', mod:{revive:1}},
  {id:'forestfriend', name:'Forest Friend', desc:'Forest cover is -4 for your heroes', mod:{forest:2}},
  {id:'highborn', name:'Highborn Banner', desc:'High ground gives +4 damage', mod:{high:2}},
  {id:'shrinekey', name:'Shrine Key', desc:'Shrines give +5 damage, no burn', mod:{shrine:3,noShrineBurn:1}},
  {id:'thorns', name:'Ember Thorns', desc:'Attackers of embered heroes take 3', mod:{thorns:3}},
  {id:'doubletap', name:'Double Tap', desc:'Overextend also refreshes move', mod:{overMove:1}},
  {id:'safebank', name:'Safe Bank', desc:'Banked heroes cannot be intent targets', mod:{bankSafe:1}},
  {id:'intentlens', name:'Intent Lens', desc:'Foe damage shown is -1 (they hesitate)', mod:{foeDmg:-1}},
  {id:'vamp', name:'Cinder Fang', desc:'Hero attacks heal 1', mod:{lifesteal:1}},
  {id:'splashoil', name:'Splash Oil', desc:'All hero attacks splash 2', mod:{splash:2}},
  {id:'medic', name:'Field Medic Kit', desc:'Cleric heals +5; BANK heals +2', mod:{heal:5,bankHeal:2}},
  {id:'laststand', name:'Last Stand Sigil', desc:'Heroes below half HP deal +3', mod:{lastStand:3}},
  {id:'phoenix', name:'Phoenix Feather', desc:'Overextend costs no burn this turn', mod:{noBurn:1,emberDmg:1}},
];
export const W = 10, H = 8;
