// stumble: Chance, bei einem Krit im Laufen hinzufallen. Ohne Treffer fällt niemand um.
// Gelenke, Trefferkugeln, Werte, Posen und Abgang. Modelle aus tools/enemies.py.
import { step } from './walk.js';
const schlurf = (S, D, H, C) => ({ gibs: [S, D, C, '#ffffff', S], name: 'Shuffle Goblin', hpX: 1, sp: [2.9, 3.4], kb: 1, dmg: 8, push: 0, rad: .7, reach: 2, bar: 2.03, mid: 1, step: 7, coins: 1, stumble: .3, scale: 1,
  pose(e, j, { t, w, c, go, wind, rec, fall }) { const lag = Math.sin(t * this.step - .9), sw = Math.sin(t * 2.3);
    j.ll.rotation.x = -w * .62 * go; j.lr.rotation.x = w * .62 * go; j.kl.rotation.x = .2 + Math.max(0, c) * .9 * go; j.kr.rotation.x = .2 + Math.max(0, -c) * .9 * go;
    j.body.position.y = .875 + Math.abs(c) * .06 * go; j.body.rotation.set(.23 + e.hx * .45 + (1 - go) * Math.sin(t * 2) * .03, w * .16 * go, c * .09 * go);
    // Arme schleifen hinterher, der Kopf wackelt lose
    const back = .34 * go; j.al.rotation.set(-.19 + back + lag * .3 * go + sw * .05, 0, -.1 - Math.abs(lag) * .08 * go); j.ar.rotation.set(-.19 + back - lag * .3 * go - sw * .05, 0, .1 + Math.abs(lag) * .08 * go); j.el.rotation.x = -.1 - Math.max(0, -lag) * .25 * go; j.er.rotation.x = -.1 - Math.max(0, lag) * .25 * go;
    j.head.rotation.set(-.19 + e.hx + c * .07 * go, sw * .12, Math.sin(t * 3.1) * .1 + c * .1 * go);
    if (wind) { j.body.rotation.x = .05 - wind * .25; j.al.rotation.x = j.ar.rotation.x = -.4 - wind * 2.6; j.al.rotation.z = .12; j.ar.rotation.z = -.12; j.el.rotation.x = j.er.rotation.x = -.25; j.head.rotation.x = -.35; } else if (rec > 0) { j.body.rotation.x = .4 + rec * .6; j.al.rotation.x = j.ar.rotation.x = -.42 - rec * .9; }
    // Über die eigenen Arme gestolpert: flach auf dem Bauch, Beine strampeln
    if (fall) { const k = Math.sin(t * 22) * .5 * fall; j.body.rotation.set(.4 - fall * .3, 0, 0); j.al.rotation.set(-2.6 * fall - .4 * (1 - fall), 0, -.6 * fall); j.ar.rotation.set(-2.3 * fall - .4 * (1 - fall), 0, .8 * fall); j.ll.rotation.x = k - .1; j.lr.rotation.x = -k - .1; j.kl.rotation.x = .7 + k; j.kr.rotation.x = .7 - k; j.head.rotation.x = -.75 * fall; } },
  // Normaler Kill: fliegt zappelnd davon und zerplatzt erst dann
  gag: { life: .42, start(e, d) { e.vy = 7.5; e.kx = d.x * 9; e.kz = d.z * 9; }, step(e, q, dt, w) { e.vy -= 20 * dt; e.p.y += e.vy * dt; if (w) { step(w, e.p, e.kx * dt, e.kz * dt, { r: .5, fly: true }); e.p.y = Math.max(e.p.y, w.heightAt(e.p.x, e.p.z)); } else { e.p.x += e.kx * dt; e.p.z += e.kz * dt; } const g = e.g, j = e.j, a = -q * 5.5, m = Math.sin(a) * .9; g.position.set(e.p.x - m * Math.sin(e.yaw), e.p.y + .9 * (1 - Math.cos(a)), e.p.z - m * Math.cos(e.yaw)); g.rotation.x = a; const k = Math.sin(q * 60); j.al.rotation.set(-1.6 + k, 0, -1.1); j.ar.rotation.set(-1.6 - k, 0, 1.1); j.ll.rotation.x = k * .8; j.lr.rotation.x = -k * .8; } },
});
const wampe = (S, D, H, C, T) => ({ gibs: [S, H, C, '#ffffff', T], name: 'Big Belly', hpX: 3, sp: [1.8, 2.1], kb: .3, dmg: 14, push: 15, rad: .79, reach: 2.5, bar: 2.24, mid: 1.1, step: 5.5, coins: 3, stumble: 0, fat: 1, scale: 1.09,
  pose(e, j, { t, w, c, go, wind, rec }) { const b = e.bl, up = Math.max(0, w), dn = Math.max(0, -w);
    j.ll.rotation.x = -w * .7 * go; j.lr.rotation.x = w * .7 * go; j.ll.position.y = .875 + up * .05 * go; j.lr.position.y = .875 + dn * .05 * go; j.body.position.y = .875 + Math.abs(c) * .05 * go; j.kl.rotation.x = .1 + dn * .65 * go; j.kr.rotation.x = .1 + up * .65 * go; j.body.rotation.set(.08 + e.hx * .15, w * .14 * go, c * .13 * go);
    // Bauch hängt an einer eigenen Feder und schwappt bei jedem Treffer und Schritt
    j.belly.scale.set(1 + b * .16, 1 - b * .3, 1 + b * .3); j.belly.position.set(e.bs * .12, .228 + b * .054, .04 + b * .042); j.belly.rotation.z = e.bs * .22; j.head.rotation.set(-.1 + e.hx * .7, Math.sin(t * 1.7) * .12, -c * .12 * go); j.head.position.y = .655 + b * -.04;
    j.al.rotation.set(w * .45 * go - .15, 0, -.12 - Math.abs(c) * .12 * go); j.ar.rotation.set(-w * .45 * go - .15, 0, .12 + Math.abs(c) * .12 * go); j.el.rotation.x = j.er.rotation.x = -.45;
    if (wind) { j.body.rotation.x = -.3 * wind; j.belly.scale.multiplyScalar(1 + wind * .16); j.al.rotation.z = -1.25; j.ar.rotation.z = 1.25; j.al.rotation.x = j.ar.rotation.x = .4 * wind; j.head.rotation.x = -.2; } else if (rec > 0) { j.body.rotation.x = .38 * rec; j.belly.position.z += .21 * rec; j.al.rotation.x = j.ar.rotation.x = .9 * rec; } },
  // Normaler Kill: bläht sich auf wie ein Ballon und platzt
  gag: { life: .34, start(e) { e.puff = true; }, step(e, q) { const s = 1 + q * q * .55, z = Math.sin(q * 70) * .05 * q; e.g.position.set(e.p.x + z, e.p.y + q * q * .7, e.p.z + z); e.g.scale.set(s * 1.05, s * .96, s * 1.05); e.j.belly.scale.setScalar(1 + q * .25); e.j.al.rotation.z = -1.5; e.j.ar.rotation.z = 1.5; e.j.ll.rotation.x = Math.sin(q * 50) * .5; e.j.lr.rotation.x = -e.j.ll.rotation.x; e.mat.emissiveIntensity = q > .55 && Math.sin(q * 45) > 0 ? .6 : 0; } },
});
export const TYPES = { schlurf: schlurf('#5fb53c', '#3f8a2c', '#8fd95e', '#5a3524'), wampe: wampe('#667e32', '#30472a', '#8a9940', '#583523', '#aa8550'), wampeB: wampe('#ea8a4c', '#b85e2c', '#ffc088', '#3f7fd0', '#f4f0dc') };
// In lila Biomen trägt die Wampe Orange, damit sie sich vom Nebel abhebt
export const wampeFor = bio => ['nacht', 'kristall', 'himmel'].includes(bio) ? 'wampeB' : 'wampe';
export const FOES = [['mix', 'Mixed'], ['schlurf', 'Shuffle Goblin'], ['wampe', 'Big Belly'], ['platz', 'Biome enemies']];
// Mischung: überwiegend Goblins, höchstens zwei Wampen gleichzeitig
export function pickFoe(mode, bio, alive, old, rnd = Math.random) { if (mode === 'platz') return old; if (mode === 'schlurf') return 'schlurf'; const w = wampeFor(bio); if (mode === 'wampe') return w; const n = alive.filter(e => e.skin.fat).length; return n < 2 && (alive.length - n >= 2 && !n || rnd() < .22) ? w : 'schlurf'; }


