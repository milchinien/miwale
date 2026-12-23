import { S, TABS } from './upgrades.js';
import { skills } from './skills.js';
import { sfx } from './audio.js';
// Steuerung und Werkzeugleiste: allgemeine Tasten am rechten Rand, unten die Tasten des gewaehlten Werkzeugs, darueber ein Platz je Werkzeug
const mouse = b => `<kbd class="mouse"><svg viewBox="0 0 20 26" aria-label="${b < 2 ? (b ? 'Right' : 'Left') + ' mouse button' : 'Mouse wheel'}"><rect x="2" y="2" width="16" height="22" rx="8"/>${b === 2 ? '<path class="f" d="M8.4 6h3.2v7H8.4z"/>' : `<path d="M10 2v9.5M2 11.5h16"/><path class="f" d="${b ? 'M11 3.3A6.7 6.7 0 0 1 16.7 10v.5H11z' : 'M9 3.3A6.7 6.7 0 0 0 3.3 10v.5H9z'}"/>`}</svg></kbd>`, key = k => `<kbd>${k}</kbd>`;
const GENERAL = [['Upgrades', 'Tab'], ['Skill Tree', 'Q', 'tree'], ['Use', 'E'], ['Move', 'WASD'], ['Sprint', 'Shift'], ['Jump', 'Space'], ['Tuning', 'T']];
const THROW = { one: 'Throw: one', all: 'Throw: all', slot: 'Throw: picked' };
// Je Werkzeug: [Taste, Text, wann benutzbar, wann ueberhaupt sichtbar]. Werkzeuge ohne Eintrag gibt es noch nicht
const TOOLS = { hand: [[mouse(0), () => 'Hold to pull', h => h.held.length < S.carry], [mouse(1), () => 'Hold to throw', h => h.held.length > 0], [key('F'), () => 'Inspect', h => h.held.length === 1], [key('R'), h => THROW[h.mode], () => true, () => S.aim], [mouse(2), () => 'Pick carrot', h => h.held.length > 1, h => S.aim && h.mode === 'slot']] };
const SLOTS = ['hand', 'fork', 'barrow', 'vacuum', 'tractor'].map(id => TABS.find(t => t.id === id));
export class Hud {
  constructor(general, bar, keys, har, toast) {
    Object.assign(this, { har, toast, tool: 'hand' });
    general.innerHTML = GENERAL.map(([n, k, id]) => `<div${id ? ` class="${id}"` : ''}><span>${n}${id ? '<em></em>' : ''}</span>${key(k)}</div>`).join(''); this.tree = general.querySelector('.tree'); this.points = this.tree.querySelector('em');
    bar.innerHTML = SLOTS.map((t, i) => `<div class="slot${TOOLS[t.id] ? '' : ' locked'}${t.id === this.tool ? ' on' : ''}"><img src="assets/icons/${t.icon}.png" alt="${t.name}">${TOOLS[t.id] ? '' : '<img class="lk" src="assets/icons/lock.png" alt="locked">'}<kbd>${i + 1}</kbd></div>`).join(''); this.slots = [...bar.children];
    this.acts = TOOLS[this.tool].map(([k, text, can, has]) => { const el = document.createElement('div'); el.innerHTML = `${k}<span></span>`; keys.append(el); return { el, span: el.lastChild, text, can, has }; });
  }
  // Zifferntaste. Bisher gibt es nur die Hand, die anderen Plaetze zeigen, was noch kommt
  pick(i) { const t = SLOTS[i]; if (!t) return; const el = this.slots[i], ok = !!TOOLS[t.id], c = ok ? 'pick' : 'no'; el.classList.remove(c); void el.offsetWidth; el.classList.add(c); if (ok) sfx.pat(); else { sfx.deny(); this.toast(`${t.name} is not available yet`); } }
  update() {
    const { har } = this; for (const a of this.acts) { const has = !a.has || !!a.has(har), can = has && a.can(har), s = a.text(har), k = `${has}|${can}|${s}`; if (k === a.k) continue; a.k = k; a.el.hidden = !has; a.el.classList.toggle('off', !can); a.span.textContent = s; }
  }
  level() { const p = skills.points; this.points.textContent = p || ''; this.tree.classList.toggle('free', skills.ready); }
}
