// Gegenstände in vier Kategorien: Trick, Waffe, Ability, Spieler. Jede Kopie wirkt noch einmal.
// Reine Logik, damit sie sich in Node prüfen lässt (tests/items.mjs, tests/run.mjs). Was im Kampf passiert, steht in fps/specials.js.
import { RARITY } from './run.js';

// Wie oft eine Kategorie kommt, hängt von der Quelle ab: In Kisten liegt am häufigsten Trick, beim Händler am häufigsten Waffe und am seltensten Trick.
export const CATS = [
  { id: 'trick', name: 'Trick', col: '#ff8fe2', chest: .45, shop: .16 }, { id: 'weapon', name: 'Weapon', col: '#ff9d5c', chest: .25, shop: .4 },
  { id: 'ability', name: 'Ability', col: '#5fdcff', chest: .15, shop: .22 }, { id: 'player', name: 'Player', col: '#f1dfa8', chest: .15, shop: .22 },
];
const T = 0, W = 1, A = 2, P = 3, it = (cat, rar, name, desc, o) => ({ cat, rar, name, desc, ...o });
// add: Zuschlag je Kopie auf Trick-Boni (IDs aus tricks.js). max: mehr Kopien bringen nichts, dann wird er nicht mehr angeboten.
export const ITEMS = {
  // ---------- Trick ----------
  feather: it(T, 0, 'Feather', 'AIRBORNE, FALLING, DIVE BOMB +10%', { add: { air: .1, fall: .1, dive: .1 } }),
  banana: it(T, 0, 'Banana Peel', 'SLIDE, SLIDE JUMP +10%. Slide 10% longer', { max: 5, add: { slide: .1, slidejump: .1 } }),
  binoculars: it(T, 0, 'Binoculars', 'LONG SHOT +15%', { add: { far: .15 } }),
  knuckles: it(T, 0, 'Brass Knuckles', 'POINT BLANK +15%', { add: { close: .15 } }),
  straw: it(T, 0, 'Last Straw', 'LAST BULLET +20%', { add: { last: .2 } }),
  disc: it(T, 0, 'Lucky Disc', 'SKEET +20%. Flying discs drop more gold', { add: { skeet: .2 } }),
  cowboy: it(T, 0, 'Cowboy Hat', 'HIP FIRE +15%, FULL SPEED +10%', { add: { hip: .15, speed: .1 } }),
  cateyes: it(T, 0, 'Cat Eyes', 'FLICK SHOT +15%', { add: { flick: .15 } }),
  ladder: it(T, 0, 'Step Ladder', 'HIGH GROUND +15%', { add: { high: .15 } }),
  mat: it(T, 0, 'Welcome Mat', 'OPENER +15%', { add: { first: .15 } }),
  gecko: it(T, 1, 'Gecko Gloves', 'WALL RUN, WALL KICK +20%. Longer wall run', { add: { wallrun: .2, wallkick: .2 } }),
  halfpipe: it(T, 1, 'Half Pipe', 'ONE EIGHTY +30%', { add: { spin: .3 } }),
  monocle: it(T, 1, 'Cracked Monocle', 'QUICKSCOPE +35%, NO SCOPE +20%', { add: { quick: .35, noscope: .2 } }),
  piggy: it(T, 1, 'Piggy Bank', 'Trick kill: +1 gold per trick'),
  soles: it(T, 1, 'Bouncy Soles', 'BOUNCE +30%, LAUNCHED +15%', { add: { bounce: .3, launch: .15 } }),
  wax: it(T, 1, 'Board Wax', 'GRIND +30%, BIG AIR, ICE SKATER +20%', { add: { grind: .3, pipe: .2, ice: .2 } }),
  cloak: it(T, 1, "Thief's Cloak", 'BACKSTAB +30%, HELPLESS +20%', { add: { back: .3, helpless: .2 } }),
  gum: it(T, 1, 'Bubble Gum', 'CURVE BALL, PINBALL +25%', { add: { curve: .25, pinball: .25 } }),
  cape: it(T, 1, 'Red Cape', 'COUNTER +30%, REVENGE +25%', { add: { counter: .3, revenge: .25 } }),
  whistle: it(T, 1, 'Pigeon Whistle', 'CLAY PIGEON +30%. Goblins stay in the air longer', { add: { clay: .3 } }),
  kite: it(T, 1, 'Paper Kite', 'HANG TIME +30%. It counts half a second sooner', { add: { hang: .3 } }),
  foot: it(T, 1, "Rabbit's Foot", 'HEAD STREAK +20%. It starts with the 2nd headshot', { add: { heads: .2 } }),
  sweat: it(T, 1, 'Sweatband', 'The trick chain lasts 2 seconds longer', { max: 4 }),
  top: it(T, 2, 'Spinning Top', 'THREE SIXTY +50%', { add: { full: .5 } }),
  shades: it(T, 2, 'Cool Shades', 'COOL GUY +25%, +2 gold when you look away', { add: { cool: .25 } }),
  dentures: it(T, 2, 'Vampire Dentures', 'Kill with 2+ tricks heals 3'),
  mirror: it(T, 2, 'Pocket Mirror', 'BANK SHOT +40%, LONG SHOT +10%', { add: { bank: .4, far: .1 } }),
  racket: it(T, 2, 'Old Racket', 'Projectiles you shoot fly back. PARRY +30%', { add: { parry: .3 } }),
  belt: it(T, 2, 'Black Belt', 'WALL KICK, WALL DANCER +40%', { add: { wallkick: .4, dance: .4 } }),
  blindfold: it(T, 2, 'Blindfold', 'NO SCOPE +45%, HIP FIRE +25%', { add: { noscope: .45, hip: .25 } }),
  kebab: it(T, 2, 'Shish Kebab', 'COLLATERAL +45%. Each enemy hit behind another gives 2 gold', { add: { pierce: .45 } }),
  paint: it(T, 2, 'Fresh Paint', 'Tricks missing from your last 6 kills get +25%'),
  sticky: it(T, 2, 'Sticky Landing', 'Air tricks still count for 0.4 seconds after landing', { max: 3 }),
  fidget: it(T, 2, 'Fidget Spinner', 'The trick reload needs a quarter turn less', { max: 2 }),
  bell: it(T, 3, 'Dinner Bell', 'Every 8th kill throws goblins into the air, then every 7th...', { max: 4 }),
  clap: it(T, 3, 'Slow Clap', 'STYLISH with 3 tricks instead of 4. STYLISH and INSANITY +60%', { add: { combo4: .6, combo6: .6 } }),
  encore: it(T, 3, 'Encore', 'Kill with 4+ tricks: 35% chance that gold and chain link count twice', { max: 4 }),
  tape: it(T, 3, 'Rewind Tape', 'Kill with a THREE SIXTY or SEVEN TWENTY: ability ready at once', { max: 1 }),
  spotlight: it(T, 3, 'Spotlight', 'Each second in the air: all tricks +15%, up to 60%, until you land'),
  skateboard: it(T, 3, 'Golden Skateboard', 'The chain never breaks. A mistake costs only 1 link', { max: 1 }),
  crown: it(T, 4, 'Goblin Crown', 'Each trick chain link gives 5% more damage', { max: 4 }),
  diploma: it(T, 4, 'Trick Diploma', 'Every trick in a hit gets +10% on top'),
  reel: it(T, 4, 'Highlight Reel', 'Your best trick of the room adds half its bonus to every other hit', { max: 2 }),
  showtime: it(T, 4, 'Showtime', 'Kill with 6+ tricks: 5 seconds of double trick bonuses and free ammo', { max: 3 }),
  // ---------- Waffe ----------
  powder: it(W, 0, 'Gunpowder', 'Damage +8%'),
  spring: it(W, 0, 'Oiled Spring', 'Fire rate +6%'),
  rag: it(W, 0, 'Greasy Rag', 'Reload 10% faster'),
  pockets: it(W, 0, 'Deep Pockets', 'Magazine +12%, at least 1 bullet'),
  penny: it(W, 0, 'Lucky Penny', 'Crit chance +3%, up to 75%'),
  whetstone: it(W, 0, 'Whetstone', 'Crit damage +15%'),
  sticker: it(W, 0, 'Bullseye Sticker', 'Headshot damage +10%'),
  rubgrip: it(W, 0, 'Rubber Grip', 'Recoil -12%', { max: 5 }),
  longbarrel: it(W, 0, 'Long Barrel', 'Damage +12% beyond 15 meters'),
  sawedoff: it(W, 0, 'Sawed-Off', 'Damage +12% within 6 meters'),
  coldbarrel: it(W, 0, 'Cold Barrel', 'First shot of a full magazine: +25% damage'),
  kitchen: it(W, 0, 'Kitchen Knife', 'Knife damage +20%'),
  hotbarrel: it(W, 1, 'Hot Barrel', 'Every hit in a row: fire rate +2%, up to 20%. Cools down after 1.5 seconds'),
  slug: it(W, 1, 'Heavy Slug', 'Damage +25%, fire rate -10%', { max: 4 }),
  hair: it(W, 1, 'Hair Trigger', 'Fire rate +18%, damage -6%', { max: 4 }),
  seven: it(W, 1, 'Lucky Seven', 'Every 7th shot deals 80% more damage'),
  spare: it(W, 1, 'Spare Round', '15% chance that a shot costs no ammo', { max: 4 }),
  magnet: it(W, 1, 'Magnet Magazine', 'A kill puts 10% of the magazine back', { max: 5 }),
  match: it(W, 1, 'Matchbox', '12% chance to set enemies on fire'),
  cone: it(W, 1, 'Snow Cone', '12% chance to chill. 4 stacks freeze the enemy'),
  egg: it(W, 1, 'Rotten Egg', '12% chance to poison, up to 5 stacks'),
  guillotine: it(W, 1, 'Guillotine', '+25% damage to enemies below 30% health'),
  bounty: it(W, 1, 'Bounty Note', 'Headshot kill: +2 gold'),
  juggle: it(W, 1, 'Juggling Knife', 'Knife kill reloads your gun and gives +15% damage for 4 seconds'),
  rubber: it(W, 2, 'Rubber Bullets', 'Shots into walls bounce to an enemy', { max: 3 }),
  cracker: it(W, 2, 'Firecracker', '12% chance that a shot becomes a salvo of 3', { max: 5 }),
  drill: it(W, 2, 'Drill Tip', 'Bullets go through 1 more enemy. The next one takes 60% damage', { max: 3 }),
  marble: it(W, 2, 'Glass Marble', 'Hits throw 2 splinters behind the enemy, 25% damage each', { max: 4 }),
  berry: it(W, 2, 'Boom Berry', 'Headshot kills explode: 40% damage within 3 meters'),
  sock: it(W, 2, 'Static Sock', 'Crits jump to a nearby enemy as lightning, 35% damage', { max: 3 }),
  double: it(W, 2, 'Double Tap', '10% chance that a hit counts twice', { max: 5 }),
  leftovers: it(W, 2, 'Leftovers', 'Wasted damage of a kill goes into your next shot, up to +100%'),
  cannon: it(W, 2, 'Cannonball', 'Thick bullets: near misses still hit. Damage +15%'),
  icepick: it(W, 2, 'Ice Pick', 'Frozen enemies shatter when they die: 40% damage and frost around them'),
  bowling: it(W, 3, 'Bowling Ball', 'Kills slam into nearby enemies, 30% damage'),
  golden: it(W, 3, 'Golden Bullet', 'Every 10th hit is a mega crit, then every 9th...', { max: 6 }),
  halo: it(W, 3, 'Halo Rounds', 'Bullets carry an aura: 25% damage to everyone within 1.5 meters of their path'),
  echo: it(W, 3, 'Echo Chamber', 'Every shot repeats itself after 0.3 seconds with 30% damage'),
  side: it(W, 3, 'Side Dish', '25% chance for 2 extra bullets, left and right, 60% damage each', { max: 4 }),
  plug: it(W, 3, 'Bathtub Plug', 'The last bullet pulls enemies within 6 meters together', { max: 3 }),
  cocktail: it(W, 3, 'Goblin Cocktail', '15% chance for fire, frost and poison at once', { max: 4 }),
  meteor: it(W, 4, 'Pocket Meteor', 'Every mega crit calls a meteor: 150% damage within 4 meters'),
  homesick: it(W, 4, 'Homesick Bullets', 'Missed bullets circle you, up to 6. Your next hit sends them all, 40% damage each', { max: 3 }),
  bag: it(W, 4, 'Bottomless Bag', 'After a kill: 2.5 seconds of free ammo and +25% fire rate', { max: 3 }),
  zero: it(W, 4, 'Patient Zero', 'Fire, frost and poison jump from a dying enemy to the 2 nearest', { max: 3 }),
  // ---------- Ability ----------
  coffee: it(A, 0, 'Cold Coffee', 'Ability cooldown -6%, up to -60%'),
  gloves: it(A, 0, 'Big Gloves', 'Ability 10% stronger: farther, higher, wider, longer', { max: 5 }),
  warm: it(A, 0, 'Warm-Up', 'First hit after your ability: +20% damage'),
  cough: it(A, 0, 'Cough Drop', 'Your ability heals 4'),
  tipjar: it(A, 0, 'Tip Jar', 'Kills within 3 seconds after your ability: +2 gold'),
  runstart: it(A, 0, 'Running Start', 'After your ability: 12% faster for 3 seconds', { max: 4 }),
  battery: it(A, 1, 'Spare Battery', 'Ability cooldown -12%, up to -60%'),
  stink: it(A, 1, 'Stink Bomb', 'Your ability leaves a poison cloud for 4 seconds'),
  sauce: it(A, 1, 'Hot Sauce', 'Your ability leaves a fire on the ground for 3 seconds'),
  icecube: it(A, 1, 'Ice Cube', 'Your ability chills everyone within 4 meters twice'),
  hands: it(A, 1, 'Quick Hands', 'Your ability refills half of the magazine', { max: 2 }),
  adrenaline: it(A, 1, 'Adrenaline', 'Every kill takes 0.5 seconds off the cooldown', { max: 4 }),
  doorbell: it(A, 1, 'Doorbell', 'Your ability pushes enemies within 4 meters away'),
  helping: it(A, 2, 'Second Helping', '+1 ability charge', { max: 2 }),
  trickbat: it(A, 2, 'Trick Battery', 'Each trick of a kill takes 0.3 seconds off the cooldown', { max: 4 }),
  jar: it(A, 2, 'Thunder Jar', 'Your ability strikes 3 nearby enemies with lightning, 60% damage'),
  puppet: it(A, 2, 'Straw Goblin', 'Your ability leaves a straw doll. It lures goblins for 3 seconds', { max: 3 }),
  umbrella: it(A, 2, 'Umbrella', 'After your ability: a shield blocks 1 hit for 2 seconds', { max: 3 }),
  hotfeet: it(A, 2, 'Hot Feet', 'After your ability: you leave a trail of fire for 3 seconds'),
  dejavu: it(A, 3, 'Deja Vu', '25% chance that your ability is ready again at once', { max: 4 }),
  energy: it(A, 3, 'Energy Drink', 'After your ability: +35% damage, +20% fire rate for 4 seconds'),
  cauldron: it(A, 3, "Witch's Cauldron", 'Your ability leaves a huge cloud: fire, then frost, then poison'),
  shadow: it(A, 3, 'Shadow Puppet', 'Your ability leaves a shadow for 4 seconds. It copies your shots, 40% damage'),
  vacuum: it(A, 3, 'Vacuum Cleaner', 'Your ability pulls enemies within 7 meters together', { max: 3 }),
  perpetual: it(A, 4, 'Perpetual Motion', 'While you are in the air, the ability recharges 3 times as fast', { max: 1 }),
  spellbook: it(A, 4, 'Stolen Spellbook', 'A second ability on its own key, with 50% more cooldown', { max: 1 }),
  storm: it(A, 4, 'Bottled Storm', 'Your ability spreads fire, frost and poison within 6 meters and loads them into your next magazine', { max: 3 }),
  // ---------- Spieler ----------
  shoes: it(P, 0, 'Running Shoes', 'Move speed +4%, up to 40% with totems'),
  socks: it(P, 0, 'Tall Socks', 'Jump height +8%', { max: 5 }),
  breakfast: it(P, 0, 'Big Breakfast', 'Max health +10'),
  bandaid: it(P, 0, 'Band-Aid', 'Healing starts 0.4 seconds sooner', { max: 5 }),
  skin: it(P, 0, 'Thick Skin', 'You take 4% less damage', { max: 8 }),
  coins: it(P, 0, 'Coin Magnet', 'Gold +8%'),
  coupon: it(P, 0, 'Coupon', 'Trader prices -5%', { max: 6 }),
  grip: it(P, 0, 'Grip Tape', 'Air control +10%', { max: 4 }),
  hopper: it(P, 1, 'Grasshopper Legs', 'Jumps out of a slide go 15% farther', { max: 4 }),
  soap: it(P, 1, 'Soap Bar', 'Slides start 12% faster', { max: 4 }),
  kettle: it(P, 1, 'Tea Kettle', 'Healing 40% faster'),
  key: it(P, 1, 'Skeleton Key', 'Chests cost 10% less', { max: 4 }),
  dice: it(P, 1, 'Loaded Dice', 'One free reroll at every trader', { max: 3 }),
  butter: it(P, 1, 'Slippery Butter', '8% chance to dodge a hit', { max: 4 }),
  chalk: it(P, 1, 'Climbing Chalk', 'A kill at a wall resets your climb and gives +10% speed for 3 seconds', { max: 3 }),
  boots: it(P, 2, 'Spring Boots', '+1 jump in the air', { max: 3 }),
  rocket: it(P, 2, 'Rocket Socks', '+1 dash: press slide in the air', { max: 2 }),
  hat: it(P, 2, 'Umbrella Hat', 'Hold jump to glide', { max: 1 }),
  anvil: it(P, 2, 'Anvil Boots', 'Landing from 4 meters: 80% damage within 3 meters'),
  clover: it(P, 2, 'Four-Leaf Clover', '6% chance that a chest item is one rarity better', { max: 5 }),
  map: it(P, 2, 'Treasure Map', '+1 offer at the trader', { max: 2 }),
  cactus: it(P, 2, 'Cactus Vest', 'Whoever hits you takes 150% damage and trips'),
  wings: it(P, 3, 'Butterfly Wings', 'A kill in the air gives back air jumps and dashes and lifts you up', { max: 1 }),
  guard: it(P, 3, 'Bodyguard', 'The first hit in every room does no damage', { max: 3 }),
  box: it(P, 3, "Magician's Box", '15% chance that a chest holds 2 items', { max: 3 }),
  wallet: it(P, 3, 'Fat Wallet', '+4% damage per 50 gold you carry, up to 32%'),
  moon: it(P, 4, 'Moon Rock', 'Hold jump for 35% less gravity. +1 jump in the air', { max: 1 }),
  phoenix: it(P, 4, 'Phoenix Egg', 'Once per run: rise again with full health and burn everyone around you'),
  comet: it(P, 4, 'Comet Tail', 'Damage +6% per m/s above running speed, up to 60%'),
};
export const count = (list, id) => list.reduce((s, q) => s + (q.id === id), 0);
export const itemInfo = id => ({ id, ...ITEMS[id] });
// Noch nicht freigeschaltet, wird vom Trickbuch gefüllt
export const LOCKED = new Set();
const free = (list, id) => !LOCKED.has(id) && count(list, id) < (ITEMS[id].max ?? Infinity), IDS = Object.keys(ITEMS);
// Ein Gegenstand der Seltenheit, der noch etwas bringt. Erst fällt die Kategorie nach den Chancen der Quelle, dann der Gegenstand.
// Ist in der Stufe nichts mehr übrig, gilt die nächstniedrigere.
export function rollItem(rar, owned = [], rnd = Math.random, taken = [], from = 'chest') {
  for (let r = rar; r >= 0; r--) {
    const pools = CATS.map((c, k) => IDS.filter(id => ITEMS[id].cat === k && ITEMS[id].rar === r && free(owned, id) && !taken.includes(id))), odds = CATS.map((c, k) => pools[k].length ? c[from] : 0), all = odds.reduce((a, b) => a + b, 0); if (!all) continue;
    let q = rnd() * all, k = 0; while (k < odds.length - 1 && (!odds[k] || (q -= odds[k]) > 0)) k++; while (!odds[k]) k--; const pool = pools[k]; return itemInfo(pool[Math.floor(rnd() * pool.length)]);
  }
  return itemInfo('feather');
}

// ---------- Shop ----------
export const OFFERS = 4, SHOP_PRICE = [30, 50, 80, 130, 220];
export const price = (id, owned) => Math.round(SHOP_PRICE[ITEMS[id].rar] * 1.3 ** count(owned, id));
export const rerollPrice = used => 15 + 10 * used;
// least: Mindest-Seltenheit der ersten Plätze, verdient durch den Style-Rang
export function shopOffers(owned, rnd = Math.random, n = OFFERS, least = []) {
  const out = []; for (let k = 0; k < n; k++) { const total = RARITY.reduce((s, q) => s + q.p, 0); let r = rnd() * total, rar = 0; while (rar < RARITY.length - 1 && (r -= RARITY[rar].p) > 0) rar++; out.push(rollItem(Math.max(rar, least[k] ?? 0), owned, rnd, out, 'shop').id); } return out;
}

// ---------- Wirkung ----------
// Fasst alle gesammelten Kopien zu den Werten zusammen, die Kampf, Bewegung, Ability und Händler lesen. 0 heißt immer: wirkt nicht.
// Mehrere Zahlen zu einem Effekt stehen als Liste: [Stärke, Reichweite oder Dauer].
export function perks(list) {
  const n = id => Math.min(count(list, id), ITEMS[id].max ?? Infinity), add = {}, on = (id, f) => { const k = n(id); return k ? f(k) : 0; };
  for (const [id, q] of Object.entries(ITEMS)) if (q.add && n(id)) for (const [k, v] of Object.entries(q.add)) add[k] = (add[k] || 0) + v * n(id);
  return { add,
    // Trick
    all: .1 * n('diploma'), slide: 1 + .1 * n('banana'), grip: 1 + .15 * n('gecko'), piggy: n('piggy'), cool: 2 * n('shades'), heal: 3 * n('dentures'), disc: n('disc'), racket: n('racket'), bell: n('bell') ? 9 - n('bell') : 0, chain: .05 * n('crown'),
    hover: .2 * n('whistle'), hang: n('kite') ? Math.max(1.5, 3 - .5 * n('kite')) : 0, heads: n('foot') ? 2 : 0, chainT: 2 * n('sweat'), kebab: 2 * n('kebab'), fresh: .25 * n('paint'), sticky: .4 * n('sticky'), turn: 1.45 * n('fidget'), combo: n('clap') ? 3 : 0,
    encore: on('encore', k => .15 + .2 * k), rewind: n('tape'), spot: .15 * n('spotlight'), spotMax: .6 * n('spotlight'), board: n('skateboard'), reel: .5 * n('reel'), show: on('showtime', k => 3 + 2 * k),
    // Waffe: feste Werte
    dmg: .08 * n('powder') + .25 * n('slug') - .06 * n('hair') + .15 * n('cannon'), rate: .06 * n('spring') - .1 * n('slug') + .18 * n('hair'), reload: 1 + .1 * n('rag'), mag: .12 * n('pockets'), magMin: n('pockets'), critP: 3 * n('penny'), critX: .15 * n('whetstone'), headX: .1 * n('sticker'), recoil: .12 * n('rubgrip'), thick: .12 * Math.min(3, n('cannon')),
    // Waffe: bedingt und besondere
    long: .12 * n('longbarrel'), short: .12 * n('sawedoff'), cold: .25 * n('coldbarrel'), knife: .2 * n('kitchen'), hot: .02 * n('hotbarrel'), seven: .8 * n('seven'), spare: .15 * n('spare'), magnet: .1 * n('magnet'), fire: .12 * n('match'), frost: .12 * n('cone'), poison: .12 * n('egg'), guillotine: .25 * n('guillotine'), bounty: 2 * n('bounty'), juggle: .15 * n('juggle'),
    bounce: n('rubber') ? .2 + .2 * n('rubber') : 0, salvo: .12 * n('cracker'), drill: n('drill'), marble: on('marble', k => k + 1), berry: .4 * n('berry'), sock: n('sock'), double: .1 * n('double'), left: on('leftovers', k => .5 + .5 * k), pick: .4 * n('icepick'), bowl: .3 * n('bowling'), golden: n('golden') ? 11 - n('golden') : 0,
    halo: on('halo', k => [.15 + .1 * k, 1.2 + .3 * k]), echo: .3 * n('echo'), side: .25 * n('side'), plug: on('plug', k => 4.5 + 1.5 * k), cocktail: .15 * n('cocktail'), meteor: 1.5 * n('meteor'), home: on('homesick', k => 3 + 3 * k), bag: on('bag', k => 1.5 + k), zero: on('zero', k => k + 1),
    // Ability
    cd: Math.min(.6, .06 * n('coffee') + .12 * n('battery')), power: .1 * n('gloves'), warm: .2 * n('warm'), cough: 4 * n('cough'), tip: 2 * n('tipjar'), dash: .12 * n('runstart'), stink: on('stink', k => 2.4 + .6 * k), sauce: on('sauce', k => 2.4 + .6 * k), chill: on('icecube', k => 3 + k), refill: .5 * n('hands'), adren: .5 * n('adrenaline'), push: on('doorbell', k => 3 + k),
    charges: n('helping'), trickbat: .3 * n('trickbat'), jar: on('jar', k => k + 2), decoy: on('puppet', k => 2 + k), shield: n('umbrella'), feet: on('hotfeet', k => 2 + k), deja: on('dejavu', k => .15 + .1 * k), energy: on('energy', k => 2.5 + 1.5 * k), cauldron: on('cauldron', k => 4.8 + 1.2 * k), shadow: on('shadow', k => .2 + .2 * k), vacuum: on('vacuum', k => 5.5 + 1.5 * k), spin: n('perpetual'), second: n('spellbook'), storm: on('storm', k => 4.5 + 1.5 * k),
    // Spieler
    speed: 4 * n('shoes'), high: .08 * n('socks'), hp: 10 * n('breakfast'), wait: .4 * n('bandaid'), armor: .04 * n('skin'), gold: .08 * n('coins'), coupon: .05 * n('coupon'), air: .1 * n('grip'), hop: .15 * n('hopper'), soap: .12 * n('soap'), mend: .4 * n('kettle'), key: .1 * n('key'), dice: n('dice'), dodge: .08 * n('butter'), chalk: .1 * n('chalk'),
    jumps: n('boots') + n('moon'), dashes: n('rocket'), glide: n('hat'), anvil: .8 * n('anvil'), clover: .06 * n('clover'), offers: n('map'), thorns: 1.5 * n('cactus'), wings: n('wings'), guard: n('guard'), box: .15 * n('box'), wallet: on('wallet', k => .16 + .16 * k), moon: n('moon'), phoenix: n('phoenix'), comet: .6 * n('comet'),
  };
}
