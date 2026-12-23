import menuArt from './menu-art.js';
// Upgrades: Daten, Werte (S), Belohnung und das Menue auf Tab (Aussehen: upgrades.css, Bilder: tools/menu-art.mjs). Preis = base * grow ^ Stufe

import { MODS, modList, LUCK } from './mods.js';
import { clamp } from './util.js';
import { skills } from './skills.js';
// Belohnung pro besonderer Ernte, z. B. rocket: { rarity: 'Epic', mult: 3 }. Wird aus events.js und looks.js (TIER) gefuellt
export const RARITY = {};

// Was ein Upgrade erhoeht: [Einheit, Beschriftung]
const KIND = {
  carry: ['', 'in hand'], pull: ['%', 'pull speed'], reach: ['m', 'reach'], fly: ['%', 'catch speed'], double: ['%', 'double chance'],
  speed: ['%', 'walk speed'], sprint: ['%', 'run speed'], jump: ['%', 'jump power'], djump: ['', 'air jump'], throw: ['%', 'throw power'], charge: ['%', 'wind-up speed'], aim: ['', 'throw modes'],
  value: ['%', 'coins'], goldChance: ['%', 'royal chance'], goldValue: ['%', 'royal coins'], specChance: ['%', 'event chance'], specValue: ['%', 'event coins'], streak: ['', 'max streak coins'], mods: ['%', 'trait coins'], stack: ['%', 'per extra trait'], tier: ['%', 'better events'], shiny: ['%', 'shiny carrots'], gold: ['%', 'gold carrots'], frost: ['%', 'ice and honey'], magma: ['%', 'magma carrots'], gems: ['%', 'gem carrots'], ghost: ['%', 'ghost carrots'], handCap: ['', 'active boosts'], handPow: ['%', 'boost power'], handEvent: ['%', 'event boosts'], crit: ['%', 'jackpot chance'],
  rim: ['', 'coin bonus'], lining: ['%', 'pipe coins'], pump: ['%', 'pump speed'], motor: ['%', 'feed speed'], range: ['m', 'toss range'], suck: ['%', 'catch range'], magnet: ['m', 'pickup range'],
};
// Reihen: jedes Upgrade gehoert zu einer Art (kind) und gibt je Stufe add dazu, alle derselben Art zaehlen zusammen.
// need = ab wann es erscheint, z. B. 'pull:5 carry:1'. Ohne need ist es von Anfang an da. grow = Preisanstieg je Stufe
const parse = s => (s || '').split(' ').filter(Boolean).map(q => { const [id, n] = q.split(':'); return [id, +n]; });
// COST und STEEP: wie viel teurer Rang II und III sind
const COST = [0, 1, 22, 210], STEEP = [0, 0, .4, 0];
const U = (id, name, desc, add, max, base, need, grow = 1.6) => { const rank = +(id.match(/\d+$/)?.[0] ?? 1); return { id, kind: id.replace(/\d+$/, ''), rank, name, desc, add, max, base: base * COST[rank], grow: grow + STEEP[rank], need: parse(need) }; };
// Sichtbarer Ausbaupfad am Loch: jede Stufe hat einen Namen und einen festen Preis
const T = (id, name, desc, add, tiers, prices, need) => ({ id, kind: id, rank: 1, name, desc, add, max: tiers.length, tiers, prices, need: parse(need) });
// Spaeter kommende Werkzeuge: [Name, Bild]
export const TABS = [
  { id: 'hand', name: 'Hand', icon: 'hand', items: [
    U('pull', 'Strong Wrist', 'Pull carrots faster', 25, 6, 8), U('carry', 'Big Grip', 'Carry one more carrot', 1, 4, 14, '', 2.1),
    U('reach', 'Long Arm', 'Grab from farther away', .5, 4, 12, 'pull:1', 1.8), U('fly', 'Quick Catch', 'Carrots land faster', 25, 4, 12, 'carry:1', 1.8), U('double', 'Double Grab', 'Chance to get a second carrot', 8, 5, 50, 'carry:2', 1.8),
    U('pull2', 'Iron Wrist', 'Pull much faster', 40, 5, 400, 'pull:5'), U('carry2', 'Firm Grip', 'Carry one more carrot, again', 1, 5, 215, 'carry:3', 1.7), U('reach2', 'Longer Arm', 'Grab from even farther', .4, 3, 500, 'reach:4', 1.8),
    U('fly2', 'Magnet Palm', 'Carrots snap into your hand', 50, 4, 500, 'fly:3'), U('double2', 'Twin Harvest', 'Second carrots more often', 10, 4, 2500, 'double:4', 1.8),
    U('pull3', 'Root Ripper', 'Barely touch it and it pops', 75, 4, 6000, 'pull2:4', 1.8), U('carry3', 'Armful', 'Carry five more carrots', 5, 2, 20000, 'carry2:4', 4), U('double3', 'Never Alone', 'Almost always two at once', 5, 4, 20000, 'double2:3', 1.7)] },
  { id: 'player', name: 'Player', icon: 'player', items: [
    U('speed', 'Boots', 'Walk and run faster', 12, 6, 10, '', 1.8), U('sprint', 'Sprint', 'Run faster with Shift', 5, 5, 20, 'speed:1', 1.8), U('jump', 'Springs', 'Jump higher', 15, 4, 20, 'speed:2', 1.8),
    U('throw', 'Strong Throw', 'Throw farther', 25, 5, 15, 'sprint:1', 1.7), U('charge', 'Fast Wind-up', 'Charge throws faster', 30, 4, 15, 'throw:1', 1.8), U('aim', 'Throw Control', 'Press R to throw one, all or a chosen slot', 2, 1, 60, 'carry:1'), U('djump', 'Double Jump', 'Jump again in the air', 1, 1, 250, 'jump:2'),
    U('speed2', 'Trail Boots', 'Walk and run even faster', 12, 5, 450, 'speed:5'), U('sprint2', 'Runner', 'Run even faster', 5, 5, 600, 'sprint:4'), U('jump2', 'Super Springs', 'Jump even higher', 15, 4, 700, 'jump:4'),
    U('throw2', 'Cannon Arm', 'Throw across the field', 40, 4, 400, 'throw:4'), U('charge2', 'Snap Throw', 'Full power in a blink', 50, 4, 400, 'charge:3'), U('djump2', 'Cloud Steps', 'One more jump in the air', 1, 2, 4000, 'djump:1 jump2:2', 3), U('speed3', 'Rocket Boots', 'Fastest legs on the planet', 15, 3, 9000, 'speed2:4', 2)] },
  { id: 'economy', name: 'Economy', icon: 'coins', items: [
    U('value', 'Market Price', 'More coins per carrot', 15, 10, 12, '', 1.95), U('streak', 'Streak Bonus', 'Feed in a row for extra coins', 2, 5, 40, 'value:2', 1.8), U('crit', 'Jackpot', 'Chance that a carrot pays ten times', 1, 5, 400, 'streak:2', 1.8),
    U('value2', 'Farmers Market', 'Many more coins per carrot', 25, 8, 4000, 'value:8'), U('streak2', 'Hot Streak', 'Bigger bonus for feeding in a row', 4, 5, 1000, 'streak:4'), U('crit2', 'Mega Jackpot', 'Jackpots more often', 1, 5, 5000, 'crit:4', 1.8), U('value3', 'Export Deal', 'The whole galaxy wants carrots', 50, 6, 120000, 'value2:6', 1.5)] },
  // Ereignisse beim Ziehen und Eigenschaften der Karotten: haeufiger, besser, wertvoller
  { id: 'rare', name: 'Rarities', icon: 'rare', items: [
    U('specChance', 'Lucky Field', 'Events happen more often', 12, 5, 30, '', 1.8), U('shiny', 'Morning Dew', 'More shiny carrots in the field', 20, 5, 25, '', 1.8),
    U('gold', 'Gold Veins', 'Bigger patches of gold carrots', 12, 5, 50, 'shiny:1', 1.8), U('specValue', 'Collector', 'Event carrots pay more', 12, 5, 45, 'specChance:1', 1.9), U('mods', 'Gem Eye', 'Carrots with a trait pay more', 10, 5, 60, 'shiny:2', 1.7),
    U('tier', 'Rare Breed', 'Rare, epic and legendary events more often', 10, 5, 90, 'specChance:2', 1.8), U('frost', 'Frost and Honey', 'More frozen and honey carrots', 12, 5, 90, 'gold:2', 1.8), U('goldChance', 'Royal Seeds', 'More royal carrots', 1, 5, 120, 'tier:1', 1.7),
    U('magma', 'Hot Soil', 'Bigger magma fields', 15, 4, 200, 'frost:2', 1.8), U('goldValue', 'Crown Jewels', 'Royal carrots pay more', 15, 5, 150, 'goldChance:1'), U('stack', 'Cocktail', 'Bonus for each extra trait on one carrot', 8, 4, 300, 'mods:3', 1.8),
    U('gems', 'Diamond Dust', 'More diamond and rainbow carrots', 20, 5, 350, 'gold:4', 1.8), U('ghost', 'Ghost Lantern', 'More ghost carrots', 20, 4, 450, 'magma:2', 1.8),
    // Hand-Boni (boost.js): erst sinnvoll, wenn man 3 Karotten tragen kann
    U('handCap', 'Good Company', 'More carrots can boost your hand at once', 1, 3, 120, 'carry:2', 2.2), U('handPow', 'Team Spirit', 'Carrots boost each other more', 8, 5, 150, 'handCap:1', 1.8), U('handEvent', 'Star Guest', 'Event carrots boost your hand more', 10, 4, 250, 'handPow:2 specChance:2', 1.8),
    U('handCap2', 'Full House', 'Even more boosts at once', 1, 3, 1200, 'handCap:3 carry2:1', 2), U('handPow2', 'Dream Team', 'Carrots boost each other a lot more', 10, 5, 1200, 'handPow:4', 1.7),
    U('specChance2', 'Enchanted Soil', 'Even more events', 15, 4, 900, 'specChance:4', 1.8), U('shiny2', 'Star Shower', 'Shiny carrots everywhere', 30, 5, 800, 'shiny:4'), U('gold2', 'Golden Hills', 'Whole hills of gold carrots', 15, 5, 1500, 'gold:4', 1.7),
    U('specValue2', 'Museum Piece', 'Event carrots pay a lot more', 18, 5, 1500, 'specValue:4', 1.7), U('mods2', 'Master Jeweler', 'Carrots with a trait pay a lot more', 16, 5, 2000, 'mods:4', 1.7), U('tier2', 'Legend Hunter', 'Even more epic and legendary events', 15, 5, 2500, 'tier:4', 1.7),
    U('goldChance2', 'Royal Garden', 'Even more royal carrots', 1, 5, 1500, 'goldChance:4', 1.7), U('goldValue2', 'Royal Treasury', 'Royal carrots pay a lot more', 20, 5, 2000, 'goldValue:4', 1.7), U('gems2', 'Meteor Shower', 'Gems rain onto the fields', 40, 4, 5000, 'gems:4', 1.8)] },
  { id: 'hole', name: 'Hole', icon: 'hole', items: [
    T('rim', 'Hole', 'Bigger and sturdier, bonus coins per carrot', 1, ['Packed Earth', 'Stone Edging', 'Stone Wall', 'Cut Granite', 'Solid Gold'], [18, 60, 240, 900, 3000]), U('magnet', 'Coin Pickup', 'Collect coins from farther away', 1.5, 5, 10, '', 1.8),
    T('lining', 'Pipe', 'Carrots are worth more', 20, ['Patched Pipe', 'Steel Pipe', 'Brass Pipe', 'Gold Pipe'], [28, 110, 500, 2000], 'rim:1'), T('pump', 'Pump', 'Coins are pumped up faster', 60, ['Unclogged', 'Sealed Joints', 'Clear Glass', 'High Pressure'], [15, 60, 240, 900], 'rim:1'),
    U('motor', 'Quick Feed', 'E throws carrots in faster', 40, 5, 15, 'carry:1', 1.8), U('range', 'Long Toss', 'Use E from farther away', 1, 4, 20, 'motor:1', 1.8), U('suck', 'Updraft', 'Catches thrown carrots from farther', 25, 4, 25, 'throw:1', 1.8),
    U('magnet2', 'Coin Magnet', 'Coins find you across the clearing', 4, 5, 400, 'magnet:4'), U('motor2', 'Rapid Feed', 'E empties your hand in a flash', 80, 5, 600, 'motor:4'), U('range2', 'Sure Shot', 'Feed from even farther', 1.2, 4, 500, 'range:3'), U('suck2', 'Twister', 'A real storm above the hole', 35, 4, 500, 'suck:3'),
    U('pump2', 'Turbo Pump', 'Coins shoot out of the pipe', 80, 4, 2000, 'pump:4'), U('lining2', 'Pipe Polish', 'Every coin comes out shinier', 30, 6, 3500, 'lining:4'), U('rim2', 'Golden Glow', 'Even more bonus coins per carrot', 2, 5, 5000, 'rim:5')] },
  { id: 'fork', name: 'Pitchfork', icon: 'fork', soon: [['Tine Width', 'width'], ['Lever Speed', 'bolt'], ['Reach', 'longer'], ['More Tines', 'fork'], ['Fling', 'throw'], ['Earthquake', 'quake']] },
  { id: 'barrow', name: 'Barrow', icon: 'barrow', soon: [['Tray Size', 'barrow'], ['Push Speed', 'bolt'], ['Suspension', 'jump'], ['Tipping Distance', 'longer'], ['Auto Pickup', 'magnet'], ['Rocket Drive', 'rocket']] },
  { id: 'vacuum', name: 'Vacuum', icon: 'vacuum', soon: [['Suction Power', 'suck'], ['Nozzle Width', 'width'], ['Reach', 'longer'], ['Tank', 'tank'], ['Battery', 'battery'], ['Turbo', 'turbo']] },
  { id: 'tractor', name: 'Tractor', icon: 'tractor', soon: [['Mowing Width', 'width'], ['Speed', 'bolt'], ['Trailer', 'barrow'], ['Grabber Arm', 'claw'], ['Conveyor', 'conveyor'], ['Headlights', 'lamp']] }];

// Nichts ist gesperrt, der Preis fuehrt: alles ausserhalb der Hand startet teuer (DEAR je Rang) und wird je Stufe viel schneller teurer (RUSH).
// Wer es sich leisten will, braucht erst eine staerkere Hand oder spaeter neue Werkzeuge
// Rang II und III der Hand sind dafuer guenstiger (HAND), sie sollen der Weg nach vorn sein
const DEAR = [0, 15, 4, 4], RUSH = .8, HAND = [0, 1, .14, .06]; for (const t of TABS) for (const u of t.items || []) { if (t.id === 'hand') u.base *= HAND[u.rank]; else if (u.prices) u.prices = u.prices.map((p, i) => Math.round(p * DEAR[1] * 1.6 ** i / 10) * 10); else { u.base *= DEAR[u.rank]; u.grow += RUSH; } }
const ALL = TABS.flatMap(t => t.items || []), lv = Object.fromEntries(ALL.map(u => [u.id, 0]));
export const S = {}, LUCKY = new Set(ALL.filter(u => u.kind in LUCK).map(u => u.id));
// Startwerte ohne Upgrades, mit Absicht schwach. Bei Prozenten ist 1 der alte Normalwert, bei reach, range und magnet sind es Meter weniger
const START = { pull: .55, fly: .6, speed: .65, jump: .75, throw: .6, charge: .6, motor: .5, suck: .7, pump: .45, specChance: .7, tier: .7, reach: -1, range: -1, magnet: -3 }, LUCK0 = .6, MOSTLUCK = 2.5;
export function apply() {
  const k = Object.fromEntries(Object.keys(KIND).map(n => [n, 0])), p = n => (START[n] ?? 1) * (1 + k[n] / 100), m = n => START[n] + k[n]; for (const u of ALL) k[u.kind] += u.add * lv[u.id];
  Object.assign(S, {
    carry: 1 + k.carry, pull: p('pull'), reach: m('reach'), fly: p('fly'), double: k.double / 100,
    speed: p('speed'), sprint: p('sprint'), jump: p('jump'), airJumps: k.djump, throw: p('throw'), charge: p('charge'), aim: k.aim > 0, // aim: Wurfart waehlbar (harvest.js)
    value: p('value'), streak: k.streak, crit: k.crit / 100,
    specChance: p('specChance'), specValue: p('specValue'), tier: p('tier'), goldChance: k.goldChance / 100, goldValue: p('goldValue'), mods: p('mods'), stack: k.stack / 100,
    handCap: 2 + k.handCap, handPow: p('handPow'), handEvent: p('handEvent'), // gelesen von boost.js
    motor: p('motor'), range: m('range'), suck: p('suck'), rim: k.rim, lining: p('lining'), pipe: p('pump'), magnet: m('magnet'),
  });
  for (const n in LUCK) LUCK[n] = LUCK0 * (1 + k[n] / 100);
  skills.apply(S, LUCK); // Skill Tree obendrauf
  for (const n in LUCK) LUCK[n] = Math.min(LUCK[n], MOSTLUCK); // Eigenschaften sollen etwas Besonderes bleiben
}
apply();
export const price = u => { const k = S.bargain ? .85 : 1; if (u.prices) return Math.round((u.prices[lv[u.id]] ?? 0) * k); const x = u.base * u.grow ** lv[u.id], r = x < 1000 ? 5 : 10 ** (Math.floor(Math.log10(x)) - 1); return Math.round(Math.round(x / r) * r * k); };
// Sichtbar, sobald die Bedingung einmal erfuellt ist. Wer schon Stufen hat (alter Spielstand), behaelt sie
const shown = u => lv[u.id] > 0 || u.need.every(([id, n]) => lv[id] >= n);
const plus = (u, n) => `+${+n.toFixed(2)}${KIND[u.kind][0]}`, sumOf = u => ALL.reduce((a, x) => a + (x.kind === u.kind ? x.add * lv[x.id] : 0), 0);

// Coins fuer eine geschredderte Karotte. base: Wert nach Groesse, streak: wie viele direkt davor kamen. note(Name, Wert danach) meldet jeden Schritt an die Abrechnung (sale.js)
export function reward(c, base, streak, note) {
  let v = base; note?.('base', v); v += S.rim; note?.('rim', v);
  // Eigenschaften und Ereignis addieren ihre Aufschlaege, Upgrades verstaerken nur diese Aufschlaege und nie den Grundwert
  const v0 = v, mods = modList(c.mod || 0), ev = c.special ? (RARITY[c.special]?.mult ?? 1) - 1 : 0; let sum = 1, tr = 0;
  for (const k of mods) { tr += MODS[k].mult - 1; note?.(k, v0 * (1 + tr)); } sum += tr + ev; if (c.special) note?.('event:' + c.special, v0 * sum);
  if (c.special) { sum += ev * (S.specValue * (c.special === 'royal' ? S.goldValue : 1) - 1); note?.('eventUp', v0 * sum); }
  if (mods.length) { sum += tr * (S.mods * (1 + S.stack * (mods.length - 1)) - 1); note?.('traitUp', v0 * sum); } v = v0 * sum;
  v *= c.hand || 1; note?.('hand', v); // Boni der anderen Karotten in der Hand (boost.js)
  v *= S.value; note?.('value', v); v *= S.lining; note?.('lining', v); v += Math.floor(Math.min(streak, 10) * S.streak * .1); note?.('streak', v);
  if (S.bulk) { v *= 1 + Math.min(streak, 10) * .03; note?.('bulk', v); }
  return v;
}
// Erst im Loch gewuerfelt, damit die Anzeige in der Hand ruhig bleibt
export const jackpot = () => Math.random() < S.crit ? S.bigjack ? 25 : 10 : 1;

const fmt = n => n < 1e6 ? n.toLocaleString('en-US') : `${(Math.floor(n / 1e4) / 100).toLocaleString('en-US')}m`, img = (n, c = '') => `<img class="${c}" src="${menuArt[n]}" alt="" draggable="false">`;
const CHECK = '<svg class="check" viewBox="0 0 20 16" aria-hidden="true"><path d="M3 8.5 8 13 17 3"/></svg>';
const PAGE = 8, ROMAN = ['', '', 'II', 'III'], TOP = { rim2: 'glow', lining2: 'polish', pump2: 'turboPump' }; // Folge-Upgrades am Loch zeigen den fertigen Ausbau
const iconOf = u => u.tiers ? u.id + Math.min(lv[u.id] + 1, u.max) : TOP[u.id] || u.id, tile = (u, pop) => `<div class="tile">${img(iconOf(u), pop ? 'pop' : '')}${u.rank > 1 ? `<b class="rank">${ROMAN[u.rank]}</b>` : ''}</div>`, nameOf = u => u.tiers ? u.tiers[Math.min(lv[u.id], u.max - 1)] : u.name;
const pips = u => `<span class="pips${u.max > 6 ? ' many' : ''}">${'<i class="on"></i>'.repeat(lv[u.id])}${'<i></i>'.repeat(u.max - lv[u.id])}</span>`;

const calm = matchMedia('(prefers-reduced-motion: reduce)');
export class Shop {
  constructor(el, wallet, onChange, onClose) {
    Object.assign(this, { el, wallet, onChange, lv, tab: 'hand', pick: {}, hideMax: false, open: false, page: 0, order: [], fresh: new Set() });
    el.innerHTML = `<div class="stage"><div class="box" data-t="hand" role="dialog" aria-label="Upgrades">
      <aside><div class="info"></div><div class="foot"><button class="all" data-all>Buy all <small>hold</small></button><button class="hide" data-hide aria-pressed="false"><i>${CHECK}</i>Hide maxed</button><div class="pager" hidden><button data-page="-1" aria-label="Previous page"><svg viewBox="0 0 12 16"><path d="M9 2 3 8l6 6"/></svg></button><b></b><button data-page="1" aria-label="Next page"><svg viewBox="0 0 12 16"><path d="M3 2l6 6-6 6"/></svg></button></div></div></aside>
      <main><nav>${TABS.map(x => `<button data-tab="${x.id}" data-t="${x.id}" class="${x.soon ? 'soon' : ''}">${img(x.icon)}<span>${x.name}</span>${x.items ? '<b class="n" hidden></b>' : img('lock', 'lk')}</button>`).join('')}<i class="mark"></i></nav><div class="tray"><div class="sockets">${'<i></i>'.repeat(8)}</div><section></section></div></main>
      <div class="plate">${img('carrot', 'l')}<h2>Upgrades</h2>${img('carrot', 'r')}</div><div class="purse">${img('coin')}<b></b></div><button class="x" data-close aria-label="Close"><svg viewBox="0 0 20 20"><path d="M4 4 16 16M16 4 4 16"/></svg></button></div></div>`;
    const $ = q => el.querySelector(q); this.$ = { stage: $('.stage'), box: $('.box'), purse: $('.purse b'), info: $('.info'), all: $('.all'), hide: $('.hide'), foot: $('.foot'), nav: $('nav'), tray: $('.tray'), grid: $('section'), pager: $('.pager') };
    el.addEventListener('click', e => { const b = e.target.closest('button'), d = b?.dataset, c = e.target.closest('[data-card]');
      if (d && 'close' in d) return onClose(); if (d?.tab) return this.go(d.tab);
      if (d && 'hide' in d) { this.hideMax = !this.hideMax; this.sort(); return this.render(); } if (d?.page) return this.flip(+d.page);
      if (d && 'all' in d) { if (e.detail === 0) this.buyCheapest(); return; } // Tastatur: ein Kauf je Druck
      if (c) this.select(c.dataset.card); if (!d?.buy) return;
      const at = `${b.closest('aside') ? 'aside' : 'section'} [data-buy="${d.buy}"]`, full = b.classList.contains('max');
      if (this.buy(d.buy)) { this.bought(d.buy); $(at)?.focus({ preventScroll: true }); } else if (!full) { b.classList.remove('no'); void b.offsetWidth; b.classList.add('no'); } });
    el.addEventListener('wheel', e => { if (this.open && !e.ctrlKey && Math.abs(e.deltaY) > 3 && !(e.timeStamp - this.wheelT < 260)) { this.wheelT = e.timeStamp; this.flip(Math.sign(e.deltaY)); } }, { passive: true });
    el.addEventListener('pointerover', e => { const c = e.target.closest?.('.card.new'); if (c) this.known(c.dataset.card); });
    this.$.all.addEventListener('pointerdown', e => { if (e.button) return; this.stop(); this.buyCheapest(); this.hold = setInterval(() => this.buyCheapest() || this.stop(), 130); });
    for (const n of ['pointerup', 'pointercancel', 'blur']) addEventListener(n, () => this.stop());
    // Das Menue neigt sich leicht zur Maus, dadurch werden die Ebenen sichtbar
    el.addEventListener('pointermove', e => { if (this.open && !calm.matches) this.tilt(e.clientX / innerWidth * 2 - 1, e.clientY / innerHeight * 2 - 1); });
    addEventListener('resize', () => this.fit());
  }
  // nur was schon freigeschaltet ist
  get items() { return this.seen(TABS.find(t => t.id === this.tab)); }
  seen(t) { return t.items?.filter(shown); }
  // Reihenfolge der Karten: kaufbare zuerst, fertige hinten. Nur beim Oeffnen und Tabwechsel, damit beim Kaufen nichts springt
  sort() { const l = this.items || [], full = u => lv[u.id] >= u.max; this.order = [...l.filter(u => !full(u)), ...(this.hideMax ? [] : l.filter(full))]; this.page = 0; }
  get pages() { return Math.max(1, Math.ceil(this.order.length / PAGE)); }
  known(id) { if (!this.fresh.delete(id)) return; this.$.grid.querySelector(`[data-card="${id}"]`)?.classList.remove('new'); this.refresh(); }
  stop() { clearInterval(this.hold); }
  tilt(x, y) { this.$.box.style.setProperty('--ry', `${(x * 1.2).toFixed(2)}deg`); this.$.box.style.setProperty('--rx', `${(-y * .9).toFixed(2)}deg`); }
  // Entworfen fuer 1140 x 700, wird als Ganzes auf das Fenster skaliert
  fit() { this.$.stage.style.zoom = Math.min(innerWidth / 1140, innerHeight / 700, 1.9); }
  // hidden kommt erst nach dem Zuklappen. this.open gilt sofort, das Spiel laeuft also ohne Wartezeit weiter
  show(on) {
    this.open = on; this.stop(); clearTimeout(this.gone); this.el.inert = !on;
    if (on) { this.el.hidden = false; this.fit(); this.tilt(0, 0); this.sort(); this.render(); void this.el.offsetWidth; } else this.gone = setTimeout(() => { this.el.hidden = true; }, 190);
    this.el.classList.toggle('on', on);
  }
  load(levels) { for (const u of ALL) lv[u.id] = Math.min(u.max, Math.max(0, Math.floor(+levels[u.id]) || 0)); apply(); } // Spielstand
  buy(id) { const u = ALL.find(x => x.id === id); if (!u || lv[id] >= u.max || this.wallet.money < price(u)) return false; const old = new Set(ALL.filter(shown)); this.wallet.money -= price(u); lv[id]++; apply(); this.born = ALL.filter(x => shown(x) && !old.has(x)); for (const x of this.born) this.fresh.add(x.id); this.onChange(id); return true; }
  can(u) { return lv[u.id] < u.max && this.wallet.money >= price(u); }
  buyCheapest() { const u = (this.items || []).filter(x => this.can(x)).sort((a, b) => price(a) - price(b))[0]; if (!u) return false; this.buy(u.id); this.select(u.id, true); this.bought(u.id); return true; }
  total(tab) { return TABS.find(t => t.id === tab).items.reduce((a, u) => a + lv[u.id], 0); }
  button(u) { const full = lv[u.id] >= u.max; return `<button data-buy="${u.id}" class="buy${full ? ' max' : ''}">${full ? `Maxed ${CHECK}` : `<span>Buy</span><em>${img('coin')}${fmt(price(u))}</em>`}</button>`; }
  // Nur was vom Kontostand abhaengt, damit einlaufende Muenzen keinen Klick unterbrechen
  refresh() {
    this.$.purse.textContent = fmt(this.wallet.money);
    for (const b of this.el.querySelectorAll('.info [data-buy], section:not(.ghost) [data-buy]')) { const u = ALL.find(x => x.id === b.dataset.buy), poor = lv[u.id] < u.max && !this.can(u); b.classList.toggle('poor', poor); b.setAttribute('aria-disabled', poor || lv[u.id] >= u.max); }
    for (const t of TABS) if (t.items) { const l = this.seen(t), n = l.filter(u => this.can(u)).length, neu = l.some(u => this.fresh.has(u.id)), b = this.$.nav.querySelector(`[data-tab=${t.id}] .n`); b.textContent = n || '!'; b.hidden = !n && !neu; b.classList.toggle('fresh', neu); }
    const p = this.$.pager; p.hidden = this.pages < 2; p.children[1].textContent = `${this.page + 1}/${this.pages}`; p.children[0].disabled = !this.page; p.children[2].disabled = this.page >= this.pages - 1;
    this.$.all.classList.toggle('poor', !this.items?.some(u => this.can(u)));
  }
  go(id) {
    if (id === this.tab) return; const at = x => TABS.findIndex(t => t.id === x), $ = this.$; this.stop(); const dir = Math.sign(at(id) - at(this.tab)); this.tab = id; this.sort(); this.slide(dir);
  }
  flip(d) { const p = clamp(this.page + d, 0, this.pages - 1); if (p === this.page) return; this.page = p; this.slide(d); }
  slide(dir) {
    const $ = this.$; $.box.style.setProperty('--dir', dir);
    // Die alten Karten verabschieden sich in einer eigenen Ebene, die neuen sind sofort klickbar
    $.tray.querySelectorAll('.ghost').forEach(g => g.remove()); const g = $.grid; g.classList.remove('in'); g.classList.add('ghost'); g.inert = true; setTimeout(() => g.remove(), 150); $.grid = document.createElement('section'); $.grid.className = 'in'; $.tray.append($.grid);
    this.render(true);
  }
  select(id, quiet) { if (this.sel?.id === id) return; this.pick[this.tab] = id; this.sel = ALL.find(u => u.id === id); this.known(id); for (const c of this.$.grid.children) c.classList.toggle('sel', c.dataset.card === id); if (!quiet) { this.info(true); this.refresh(); } }
  bought(id) { const u = ALL.find(x => x.id === id), c = this.$.grid.querySelector(`[data-card="${id}"]`); if (this.hideMax && lv[id] >= u.max) { this.sort(); return this.render(); } if (c) c.innerHTML = this.card(u, true); this.unlock(id); this.info(false, true); this.refresh(); }
  // Neu freigeschaltet: springt in eine leere Mulde, sonst an die Stelle einer fertigen Karte, sonst auf die naechste Seite
  unlock(id) {
    const mine = TABS.find(t => t.id === this.tab).items, g = this.$.grid; let n = 0;
    for (const u of this.born || []) { if (!mine.includes(u)) continue; const from = this.page * PAGE, on = this.order.slice(from, from + PAGE), i = on.findIndex(x => lv[x.id] >= x.max && x.id !== id); let c = null;
      if (on.length < PAGE) { this.order.push(u); c = g.appendChild(document.createElement('div')); } else if (i >= 0) { this.order.push(on[i]); this.order[from + i] = u; c = g.children[i]; } else { this.order.push(u); continue; }
      c.className = 'card new spawn'; c.dataset.card = u.id; c.style.setProperty('--i', n++); c.innerHTML = this.card(u); }
    this.born = null;
  }
  card(u, pop) { const k = lv[u.id], f = k >= u.max; return `${tile(u, pop)}<div class="txt"><h3>${nameOf(u)}</h3><span class="lv">${k}/${u.max}</span><p><b>${plus(u, u.add * (f ? k : 1))}</b> ${KIND[u.kind][1]}</p>${pips(u)}${this.button(u)}</div>`; }
  info(swap, pop) {
    const el = this.$.info, t = TABS.find(x => x.id === this.tab), u = this.sel; el.classList.toggle('swap', !!swap);
    if (!u) { el.innerHTML = `<div class="tile">${img(t.icon)}</div><h3>${t.name}</h3><p></p><div class="stat">${img('lock')}<span>Coming soon</span></div>`; return; }
    const n = lv[u.id], full = n >= u.max, sum = sumOf(u); // links steht die Summe aller Upgrades dieser Art
    el.innerHTML = `<span class="lv">Lv ${n} / ${u.max}</span>${tile(u, pop)}<h3>${nameOf(u)}</h3><p>${u.desc}</p><div class="stat"><div>${sum && !full ? `<s>${plus(u, sum)}</s><svg viewBox="0 0 20 16" aria-label="to"><path d="M2 8h14M10 2l6 6-6 6"/></svg>` : ''}<b>${plus(u, full ? sum : sum + u.add)}</b></div><span>${KIND[u.kind][1]}</span></div>${this.button(u)}`;
  }
  render(swap) {
    const i = TABS.findIndex(x => x.id === this.tab), t = TABS[i], $ = this.$; $.box.dataset.t = t.id; $.nav.style.setProperty('--at', i); if (!swap) $.grid.classList.remove('in');
    for (const b of $.nav.querySelectorAll('button')) { const on = b.dataset.tab === t.id; b.classList.toggle('sel', on); b.setAttribute('aria-pressed', on); }
    $.hide.setAttribute('aria-pressed', this.hideMax); $.foot.hidden = !t.items; const list = t.items && this.order.slice(this.page * PAGE, (this.page + 1) * PAGE);
    this.sel = t.items && (list.find(u => u.id === this.pick[t.id]) || list[0] || this.items[0]);
    $.grid.innerHTML = t.items ? list.map((u, i) => `<div class="card${u === this.sel ? ' sel' : ''}${this.fresh.has(u.id) ? ' new' : ''}" data-card="${u.id}" style="--i:${i}">${this.card(u)}</div>`).join('') || `<div class="done">${img('specValue')}<h3>All maxed</h3></div>`
      : t.soon.map(([n, p], i) => `<div class="card soon" style="--i:${i}"><div class="tile">${img(t.id + '-' + p)}</div><div class="txt"><h3>${n}</h3>${img('lock', 'lk')}</div></div>`).join('');
    this.info(swap); this.refresh();
  }
}
