// Spezialtreffer: Je besonderer der Treffer, desto mehr Schaden. Alle Boni eines Treffers werden addiert und ergeben EINEN Faktor.
// Reine Logik ohne Grafik, damit sie sich in Node prüfen lässt (tests/tricks.mjs).
export const RAR = [
  { name: 'Common', col: ['#dcffd6', '#5fe05a'] }, { name: 'Rare', col: ['#b5e2ff', '#3d9bff'] }, { name: 'Epic', col: ['#eac4ff', '#a64dff'] },
  { name: 'Legendary', col: ['#fff6a8', '#ffc021'] }, { name: 'Mythic', col: ['#ffb9b0', '#ff2b3d'] },
];
// n: Name (höchstens 12 Zeichen), b: Bonus (.15 = +15 %), r: Seltenheit, fx: Texteffekte (siehe tricklist.js), c: eigene Farben, d: Erklärung
export const TRICKS = {
  slide: { n: 'SLIDE', b: .15, r: 0, fx: ['slant'], d: 'Hit while sliding' },
  air: { n: 'AIRBORNE', b: .15, r: 0, fx: [], d: 'Hit while jumping' },
  first: { n: 'OPENER', b: .15, r: 0, fx: [], d: 'First hit on an enemy' },
  close: { n: 'POINT BLANK', b: .2, r: 0, fx: [], d: 'Closer than 3 meters' },
  fall: { n: 'FALLING', b: .3, r: 1, fx: ['drop', 'wave'], d: 'Hit while falling' },
  launch: { n: 'LAUNCHED', b: .3, r: 1, fx: ['bounce', 'echo'], d: 'In the air after a jump pad, boost pad or ramp' },
  high: { n: 'HIGH GROUND', b: .2, r: 1, fx: ['bounce'], d: 'You stand well above the enemy' },
  speed: { n: 'FULL SPEED', b: .25, r: 1, fx: ['slant', 'echo'], d: 'Faster than normal running' },
  quick: { n: 'QUICKSCOPE', b: .3, r: 1, fx: ['shine'], d: 'Hit right after aiming' },
  hip: { n: 'HIP FIRE', b: .25, r: 1, fx: ['bounce'], d: 'Not aiming, from more than 15 meters' },
  helpless: { n: 'HELPLESS', b: .3, r: 1, fx: ['wave'], d: 'Enemy is lying on the ground' },
  far: { n: 'LONG SHOT', b: .4, r: 2, fx: ['shine', 'wave'], d: 'Farther than 22 meters' },
  last: { n: 'LAST BULLET', b: .5, r: 2, fx: ['pulse', 'shine'], d: 'Last bullet in the magazine' },
  counter: { n: 'COUNTER', b: .45, r: 2, fx: ['shake', 'shine'], d: 'Enemy is about to strike' },
  slidejump: { n: 'SLIDE JUMP', b: .4, r: 2, fx: ['slant', 'bounce', 'echo'], d: 'Jumped out of a slide' },
  wallrun: { n: 'WALL RUN', b: .5, r: 2, fx: ['slant', 'shine', 'echo'], d: 'Hit while running along a wall' },
  flick: { n: 'FLICK SHOT', b: .35, r: 1, fx: ['slant', 'shine'], d: 'Swung onto the enemy in a blink' },
  hang: { n: 'HANG TIME', b: .45, r: 2, fx: ['wave', 'bounce', 'echo'], d: 'No ground contact for 3 seconds' },
  curve: { n: 'CURVE BALL', b: .4, r: 2, fx: ['wave', 'shine'], c: ['#e6ffd0', '#8aff5a'], d: 'Bullet bent around to the enemy during a trick' },
  heads: { n: 'HEAD STREAK', b: .4, r: 2, fx: ['pulse', 'sparkle'], d: '3 headshots in a row, keeps growing' },
  wallkick: { n: 'WALL KICK', b: .7, r: 3, fx: ['bounce', 'flip', 'echo'], d: 'Hit after jumping off a wall' },
  dance: { n: 'WALL DANCER', b: .9, r: 3, fx: ['bounce', 'flip', 'echo', 'sparkle'], c: ['#ffe0fb', '#ff6adf'], d: '3 or more wall jumps without touching the ground' },
  pierce: { n: 'COLLATERAL', b: .7, r: 3, fx: ['slant', 'shine', 'pulse'], c: ['#fff0b0', '#ff7a2f'], d: 'One bullet through two enemies' },
  pinball: { n: 'PINBALL', b: .4, r: 2, fx: ['bounce', 'shine'], c: ['#d8fbff', '#4dd8ff'], d: 'After a rare trick kill the bullet grazes a close enemy' },
  spin: { n: 'ONE EIGHTY', b: .6, r: 3, fx: ['flip', 'shine', 'sparkle'], d: 'Turned around fast and hit' },
  cool: { n: 'COOL GUY', b: .25, r: 2, fx: ['shine', 'wave', 'sparkle'], d: 'Looked away right after a kill, then hit' },
  clay: { n: 'CLAY PIGEON', b: .6, r: 3, fx: ['bounce', 'shine', 'sparkle'], d: 'Enemy is in the air' },
  // Trick-Elemente der Welten, siehe maps/stunts.js
  bounce: { n: 'BOUNCE', b: .4, r: 2, fx: ['bounce', 'echo'], c: ['#ffd0c4', '#ff5a44'], d: 'In the air after a bounce mushroom' },
  grind: { n: 'GRIND', b: .5, r: 2, fx: ['slant', 'shine', 'echo'], c: ['#d8fbff', '#4fd8ff'], d: 'On a rail or just off it' },
  pipe: { n: 'BIG AIR', b: .6, r: 3, fx: ['bounce', 'flip', 'shine'], c: ['#fff0b0', '#ff9a1f'], d: 'In the air above a halfpipe' },
  ice: { n: 'ICE SKATER', b: .35, r: 2, fx: ['slant', 'shine'], c: ['#ffffff', '#8fe4ff'], d: 'Fast on ice' },
  geyser: { n: 'ERUPTION', b: .5, r: 2, fx: ['fire', 'bounce'], c: ['#fff0a0', '#ff7a1f'], d: 'Thrown up by a geyser' },
  ring: { n: 'RING FLYER', b: .5, r: 2, fx: ['wave', 'echo', 'shine'], c: ['#ffffff', '#b8d8ff'], d: 'Flew through a wind ring' },
  skeet: { n: 'SKEET', b: .5, r: 2, fx: ['bounce', 'shine'], c: ['#fff6a8', '#ffb01f'], d: 'Shot a flying disc' },
  bank: { n: 'BANK SHOT', b: .6, r: 3, fx: ['flip', 'shine', 'echo'], c: ['#d8fbff', '#22c8ff'], d: 'Bullet came off a prism or a wall' },
  gong: { n: 'DINNER BELL', b: .5, r: 3, fx: ['shake', 'shine', 'pulse'], c: ['#fff6a8', '#ffc021'], d: 'Enemy was just hit by the bell' },
  back: { n: 'BACKSTAB', b: .4, r: 2, fx: ['slant', 'shine'], c: ['#f3b8ff', '#d045ff'], d: 'From behind: past a shield or with the knife' },
  parry: { n: 'PARRY', b: .5, r: 3, fx: ['shake', 'shine', 'pulse'], c: ['#ffffff', '#ff6a8a'], d: 'Hit right after shooting a projectile' },
  revenge: { n: 'REVENGE', b: .6, r: 3, fx: ['shake', 'glitch', 'pulse'], c: ['#ff9a8a', '#ff2038'], d: 'This enemy just hurt you' },
  frenzy: { n: 'KILL FRENZY', b: .6, r: 3, fx: ['fire', 'shake', 'pulse'], d: '3 or more kills in a row' },
  noscope: { n: 'NO SCOPE', b: .9, r: 3, fx: ['glitch', 'shine', 'pulse', 'echo'], c: ['#d8fbff', '#22d3ff'], d: 'Sniper hit without using the scope' },
  brink: { n: 'DEATH WISH', b: .7, r: 3, fx: ['glitch', 'shake', 'wave'], c: ['#ffd0d0', '#ff3a5a'], d: 'Less than 30 health' },
  dive: { n: 'DIVE BOMB', b: 1, r: 4, fx: ['drop', 'fire', 'shake', 'echo', 'sparkle'], d: 'Fell more than 2.5 meters' },
  full: { n: 'THREE SIXTY', b: 1.2, r: 4, fx: ['rainbow', 'flip', 'wave', 'shine', 'sparkle'], d: 'Full spin before the hit' },
  seven: { n: 'SEVEN TWENTY', b: 1.8, r: 4, fx: ['rainbow', 'flip', 'wave', 'shine', 'echo', 'sparkle'], d: 'Two full spins before landing' },
  combo4: { n: 'STYLISH', b: .5, r: 3, fx: ['shine', 'wave', 'sparkle', 'echo'], d: '4 trick bonuses at once' },
  combo6: { n: 'INSANITY', b: 1.5, r: 4, fx: ['rainbow', 'shake', 'wave', 'shine', 'echo', 'sparkle', 'pulse'], d: '6 trick bonuses at once' },
};
export const sum = (ids, power = 1, extra = {}) => { const list = ids.map(id => ({ id, ...TRICKS[id], b: (TRICKS[id].b + (extra[id] || 0)) * power })); return { list, mult: 1 + list.reduce((a, t) => a + t.b, 0), top: Math.max(-1, ...list.map(t => t.r)) }; };
// Kommen von allein oder folgen aus den anderen Tricks
const SELF = ['first', 'combo4', 'combo6'];
// Beobachtet den Spieler laufend und beurteilt dann den einzelnen Treffer
export class Tricks {
  constructor() { this.reset(); }
  reset() { this.t = 0; this.turn = []; this.peak = 0; this.drop = 0; this.slid = 9; this.sj = false; this.ads = 9; this.aim = false; this.off = 9; this.heads = 0; this.airT = 0; this.yaw0 = 0; this.was = this.star = null; }
  // pl: { y, vy, ground, slide, sp, yaw, jumped, wall, kicked, kicks, launched, stunt }, dt in echten Sekunden
  update(dt, pl, aim) { this.t += dt; this.pl = pl; if (pl.ground) { this.airT = 0; this.yaw0 = pl.yaw; } else this.airT += dt; if (pl.jumped && this.slid < .25) this.sj = true; if (pl.ground || pl.wall) { this.peak = pl.y; this.sj &&= !pl.ground; } else this.peak = Math.max(this.peak, pl.y); this.drop = pl.ground || pl.wall ? 0 : this.peak - pl.y; this.slid = pl.slide && pl.ground ? 0 : this.slid + dt; if (aim && !this.aim) this.ads = 0; else this.ads += dt; this.off = aim ? 0 : this.off + dt; this.aim = aim; this.turn.push([this.t, pl.yaw]); while (this.turn[0][0] < this.t - 1.2) this.turn.shift(); if (!pl.ground) this.was = { pl, drop: this.drop, sj: this.sj, airT: this.airT, yaw0: this.yaw0, t: this.t }; }
  turned(sec) { const y = this.pl.yaw; let m = 0; for (const [t, a] of this.turn) if (t >= this.t - sec) m = Math.max(m, Math.abs(y - a)); return m; }
  miss() { this.heads = 0; }
  // Wie sehr gerade getrickst wird, 0 bis 1. Je mehr, desto stärker helfen Zielhilfe, Querschläger und Zeitlupe (combat.js).
  get flow() { const p = this.pl; if (!p) return 0; const spin = Math.min(1, this.turned(.6) / 2.6); return Math.min(1, (p.wall ? .65 : p.ground ? (p.slide ? .4 : 0) : .35 + (p.kicked || p.launched || p.stunt || this.sj ? .3 : 0) + (this.drop >= 2 ? .15 : 0)) + (p.sp > 11 ? .15 : 0) + spin * spin * .6); }
  // c: { dist, above, head, ammo, hp, streak, fresh, wind, air, trip, revenge, scoped }   scoped: Waffe hat ein Zielfernrohr
  // extra: Zuschläge aus Gegenständen je Trick-ID, all: Zuschlag auf jeden Trick des Treffers
  // M: Gegenstände, die Regeln ändern. hang, heads, combo: neue Schwellen, sticky: so lange zählen Luft-Tricks nach der Landung (s), fresh: Zuschlag für Tricks, die in recent fehlen, reel: Anteil des besten Tricks im Raum
  check(c, power = 1, extra = {}, all = 0, M = {}) {
    const now = this.pl, q = M.sticky && now.ground && this.was && this.t - this.was.t < M.sticky ? this.was : this, p = q.pl, l = [], on = (id, v) => v && l.push(id); this.heads = c.head ? this.heads + 1 : 0;
    // Von den Luft-Arten zählt nur die beste (Wall-Run ersetzt sie), Rutschsprung kommt zusätzlich dazu
    if (p.wall) l.push('wallrun'); else if (!p.ground) l.push(q.drop >= 2.5 ? 'dive' : p.vy < -3 ? 'fall' : 'air'); on('slide', now.ground && now.slide); on('slidejump', !p.ground && q.sj); on(p.kicks >= 3 ? 'dance' : 'wallkick', !p.ground && !p.wall && p.kicked); on('hang', q.airT > (M.hang || 3)); on('launch', !p.ground && !p.wall && p.launched && !p.stunt); on(p.stunt, p.stunt && !p.wall); on('speed', p.sp > 11);
    on('first', c.fresh); on('close', c.dist < 3); on('far', c.dist > 22); on('high', now.ground && c.above > 2.4); on('last', c.ammo === 0); on('quick', this.aim && this.ads < .35);
    // Kurz nach dem Absetzen zählt es noch nicht als No-Scope
    on('noscope', c.scoped && this.off > .3 && c.dist > 5); on('hip', !c.scoped && this.off > .3 && c.dist > 15); on('helpless', c.trip); on('counter', c.wind && !c.trip); on('clay', c.air); on('skeet', c.skeet); on('bank', c.bank); on('gong', c.gong); on('back', c.back); on('parry', c.parry); on('revenge', c.revenge); on('brink', c.hp < 30); on('frenzy', c.streak >= 3); on('heads', this.heads >= (M.heads || 3));
    on('pierce', c.pierce); on('pinball', c.pin); on('curve', c.curve);
    // In der Luft zählt die Drehung ab dem Absprung, egal wie schnell
    const air = p.ground ? 0 : Math.abs(p.yaw - q.yaw0), seven = air > 12.2, full = !seven && (this.turned(1.2) > 5.9 || air > 5.9), spin = !seven && !full && this.turned(.6) > 2.6; on('seven', seven); on('full', full); on('spin', spin); on('flick', !seven && !full && !spin && this.turned(.25) > 1); on('cool', c.cool); if (l.length >= 6) l.push('combo6'); else if (l.length >= (M.combo || 4)) l.push('combo4');
    const add = {}; for (const id of l) add[id] = (extra[id] || 0) + all; if (add.heads !== undefined) add.heads += Math.min(6, Math.max(0, this.heads - (M.heads || 3))) * .1; if (M.fresh) for (const id of l) if (!SELF.includes(id) && !M.recent?.some(r => r.includes(id))) add[id] += M.fresh;
    const r = sum(l, power, add); if (M.reel) { if (this.star && !l.includes(this.star)) r.mult += TRICKS[this.star].b * M.reel * power; for (const id of l) if (!SELF.includes(id) && TRICKS[id].b > (TRICKS[this.star]?.b || 0)) this.star = id; } return r;
  }
}
