import { THREE, V, clamp } from './util.js';
import { MODS, modList, modMult, baseOf } from './mods.js';
import { TIER } from './looks.js';
import { boostsOf, handCap, pct } from './boost.js';
import { S } from './upgrades.js';
// Anzeige der Karotten in der Hand: eine Karte je Platz mit Bild, Multiplikator und Muenzen, daneben die Summe
const LAYER = 5, PW = 136, PH = 136, fmt = n => (n >= 100 ? Math.round(n) : +n.toFixed(1)).toLocaleString('en-US'), x = n => '×' + +n.toFixed(n < 10 ? 2 : 1);
export const powerOf = m => m < 1.05 ? 0 : m < 1.35 ? 1 : m < 1.75 ? 2 : m < 2.4 ? 3 : m < 3.5 ? 4 : 5; // Rahmenfarbe
export const multOf = c => modMult(c.mod || 0) + TIER[c.tier || 0].mult - 1;
export class Bag {
  constructor(el, har, boost, value) { this.el = el; this.har = har; this.boost = boost; this.value = value; this.map = new Map(); this.queue = []; this.slots = []; el.innerHTML = '<div class="row"></div><div class="sum"><img src="assets/icons/coin.png" alt=""><b></b><small></small></div><div class="hand"><img src="assets/icons/hand.png" alt=""><b></b><div></div></div>'; this.row = el.children[0]; this.sum = el.children[1]; this.hand = el.children[2]; this.cam = new THREE.PerspectiveCamera(23, PW / PH, .05, 12); this.cam.layers.set(LAYER); }
  get total() { return this.har.held.reduce((a, e) => a + this.value(e.c), 0); }
  update(cap, now) { const held = this.har.held, seen = held.filter(e => e.t >= .97 || this.map.has(e.c)).map(e => e.c);
    for (const [c, k] of this.map) if (!seen.includes(c)) { this.map.delete(c); k.remove(); }
    if (cap !== this.cap) { this.cap = cap; this.el.className = cap > 12 ? 'huge' : cap > 6 ? 'big' : ''; } while (this.slots.length < cap) { const s = document.createElement('div'); s.className = 'slot'; this.row.append(s); this.slots.push(s); } while (this.slots.length > Math.max(cap, seen.length)) this.slots.pop().remove();
    seen.forEach((c, i) => { let k = this.map.get(c); if (!k) this.map.set(c, k = this.card(c, now)); if (k.parentNode !== this.slots[i]) this.slots[i]?.append(k); if (k.hot) k.hot.style.setProperty('--h', clamp(c.heat || 0)); const v = fmt(this.value(c)); if (v !== k.v) { if (k.v != null) { k.classList.remove('up'); void k.offsetWidth; k.classList.add('up'); } k.v = v; k.val.textContent = v; } if (k.plus) k.classList.toggle('off', !c.boosts); });
    this.showHand(cap, seen); this.showMode();
    const tot = seen.reduce((a, c) => a + this.value(c), 0), key = `${fmt(tot)}|${seen.length}/${cap}`; if (key !== this.key) { this.key = key; this.sum.children[1].textContent = fmt(tot); this.sum.children[2].textContent = `${seen.length} of ${cap}`; this.sum.classList.toggle('on', cap > 1); this.sum.className = `sum${cap > 1 ? ' on' : ''} p${powerOf(seen.reduce((a, c) => Math.max(a, multOf(c)), 1))}`; this.sum.classList.remove('bump'); void this.sum.offsetWidth; this.sum.classList.add('bump'); } }
  // Welche Karten der naechste Wurf mitnimmt. Die Wurfart selbst steht unten bei den Tasten (hud.js)
  showMode() { const m = S.aim ? this.har.mode : '', on = new Set(m ? this.har.picks.map(e => e.c) : []); for (const [c, k] of this.map) k.classList.toggle('aim', on.has(c)); }
  // Hand-Bonus: Summe und ein Punkt je Platz, den das Hand-Cap erlaubt
  showHand(cap, seen) { const { active, sum, count } = this.boost, n = handCap(), key = `${cap > 1}|${n}|${count}|${pct(sum || 0)}|${active.map(b => b.k)}`; if (key === this.hkey) return; this.hkey = key; this.hand.className = `hand${cap > 1 && count ? ' on' : ''}${count > n ? ' full' : ''}`;
    this.hand.children[1].textContent = pct(sum || 0); this.hand.children[2].innerHTML = Array.from({ length: n }, (_, i) => `<i${active[i] ? ` class="on" style="background:${active[i].css}"` : ''}></i>`).join(''); if (count) { void this.hand.offsetWidth; this.hand.classList.add('bump'); } }
  card(c, now) { const bs = boostsOf(c.mod, c.special, c.tier).reduce((a, b) => a + b.v, 0), m = multOf(c), k = document.createElement('div'), t = TIER[c.tier || 0], dots = modList(c.mod || 0).map(n => `<i style="background:${MODS[n].css}">${x(MODS[n].mult)}</i>`); if (c.tier) dots.unshift(`<i style="background:#${t.color.toString(16).padStart(6, '0')}">${x(t.mult)}</i>`);
    k.className = `card p${powerOf(m)}`; k.innerHTML = `<canvas width="${PW}" height="${PH}"></canvas>${m > 1.05 ? `<em>${x(m)}</em>` : ''}<div class="mods">${dots.join('')}</div><b><img src="assets/icons/coin.png" alt=""><span></span></b>${bs ? `<u><img src="assets/icons/hand.png" alt="">${pct(bs)}</u>` : ''}${baseOf(c.mod || 0) === 'magma' ? '<span class="hot"></span>' : ''}`; k.hot = k.querySelector('.hot'); k.val = k.querySelector('b span'); k.plus = k.querySelector('u'); const g = k.firstChild.getContext('2d'); this.queue.push({ c, g, at: 0 }, { c, g, at: now + .45 }); return k; }
  // Portraet der echten Karotte: eigene Ebene, gleiches Licht, kleiner Ausschnitt der Leinwand. Hoechstens eins pro Bild, vor dem eigentlichen Bild
  paint(renderer, scene, pl, sky, now) { const i = this.queue.findIndex(q => q.at <= now); if (i < 0) return; const { c, g } = this.queue.splice(i, 1)[0], m = c.mesh; if (!m.parent || !this.map.has(c)) return;
    if (!this.lit) { this.lit = true; scene.traverse(o => { if (o.isLight) o.layers.enable(LAYER); }); }
    const u = m.un, keep = { p: m.position.clone(), q: m.quaternion.clone(), s: m.scale.x, st: u.uSt.value, b: u.uBend.value.clone(), l: u.uLeaf.value.clone(), w: u.uWav.value.clone() }, up = pl.up, at = pl.pos.clone().addScaledVector(up, 4), sun = sky.sun.position.clone().sub(sky.sun.target.position).projectOnPlane(up).normalize().applyAxisAngle(up, .7), side = up.clone().cross(sun);
    u.uSt.value = 1; u.uBend.value.set(0, 0); u.uLeaf.value.set(0, 0); u.uWav.value.set(0, 0); m.scale.setScalar(1); m.position.copy(at); m.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(side, up, sun)).multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), -.62)); m.traverse(o => o.layers.enable(LAYER));
    this.cam.up.copy(up); this.cam.position.copy(at).addScaledVector(sun, 1.50).addScaledVector(up, .06); this.cam.lookAt(at.clone().addScaledVector(up, .015)); this.cam.updateMatrixWorld();
    const r = renderer.getPixelRatio(), auto = renderer.shadowMap.autoUpdate, a = renderer.getClearAlpha(), cv = renderer.domElement; renderer.shadowMap.autoUpdate = false; renderer.setClearAlpha(0); renderer.setViewport(0, 0, PW / r, PH / r); renderer.setScissor(0, 0, PW / r, PH / r); renderer.setScissorTest(true);
    renderer.render(scene, this.cam); g.clearRect(0, 0, PW, PH); g.drawImage(cv, 0, cv.height - PH, PW, PH, 0, 0, PW, PH);
    renderer.setScissorTest(false); renderer.setViewport(0, 0, cv.width / r, cv.height / r); renderer.setClearAlpha(a); renderer.shadowMap.autoUpdate = auto; m.traverse(o => o.layers.disable(LAYER));
    m.position.copy(keep.p); m.quaternion.copy(keep.q); m.scale.setScalar(keep.s); u.uSt.value = keep.st; u.uBend.value.copy(keep.b); u.uLeaf.value.copy(keep.l); u.uWav.value.copy(keep.w); }
}
