// Seite des Flammenschreins im Menü: Schwierigkeit und Prüfungen wählen, daneben alle verdienten Ränge.
import { LEVELS, TRIALS, RANKS, MAX, flames, toggle, rankFor, playerRank, count } from './flames.js';
const el = (tag, cls = '', text = '') => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== '') e.textContent = text; return e; };
const svg = (cls, box, ...paths) => { const N = 'http://www.w3.org/2000/svg', s = document.createElementNS(N, 'svg'); s.setAttribute('viewBox', box); s.setAttribute('class', cls); s.setAttribute('aria-hidden', 'true'); for (const [d, c] of paths) { const p = document.createElementNS(N, 'path'); p.setAttribute('d', d); p.setAttribute('class', c); s.append(p); } return s; };
const FIRE = 'M9 0C10 5 16 7 16 14A7 7 0 0 1 2 14C2 10 4 9 4 6C6 7 7 8 7 10C8.500 7 9 4 9 0Z', CORE = 'M9 10C10 12 12 13 12 16A3 3 0 0 1 6 16C6 14 8 13 9 10Z';
export const flame = () => svg('fire', '0 0 18 22', [FIRE, 'a'], [CORE, 'b']);
// Rangabzeichen: Schild mit Flamme
export function badge(r) { const s = svg('badge', '-10 -9 38 42', ['M9 -8L26 -1V15C26 24 16 29 9 32C2 29 -8 24 -8 15V-1Z', 'rim'], ['M9 -4L22 1V15C22 21 15 25 9 28C3 25 -4 21 -4 15V1Z', 'in'], [FIRE, 'a'], [CORE, 'b']); paint(s, r); return s; }
const paint = (e, r) => { e.style.setProperty('--c', RANKS[r].col); e.style.setProperty('--h', RANKS[r].hi); e.classList.toggle('none', !r); };
let page = 'trial';
const DRAW = {
  trial(box, D, click) {
    const head = el('div', 'pyre'), sum = el('div', 'sumup'), num = el('b'), name = el('strong'), track = el('div', 'track'), pips = [], names = []; let mark = badge(0); sum.append(mark, num, name); sum.setAttribute('aria-live', 'polite');
    RANKS.forEach((q, r) => { if (!r) return; const end = RANKS[r + 1]?.min ?? MAX + 1, g = el('div', 'tier'); g.style.flexGrow = end - q.min; paint(g, r); const row = el('div', 'pips'); for (let n = q.min; n < end; n++) { const f = flame(); row.append(f); pips.push(f); } const t = el('span', '', q.name); g.append(row, t); names.push(t); track.append(g); });
    head.append(sum, track); box.append(head);
    const sync = [], put = t => { click(); D.change(t); draw(); };
    // Schwierigkeit: genau eine
    box.append(el('h2', '', 'Difficulty')); const levels = el('div', 'levels'); levels.setAttribute('role', 'radiogroup'); levels.setAttribute('aria-label', 'Difficulty'); const lb = Object.entries(LEVELS).map(([id, q]) => { const b = el('button', 'trial'); b.dataset.id = id; b.setAttribute('role', 'radio'); b.append(el('b', '', q.name), cost(q.f), el('p', '', q.desc)); b.onclick = () => D.trial.level !== id && put({ ...D.trial, level: id }); sync.push(() => { const on = D.trial.level === id; b.setAttribute('aria-checked', on); b.tabIndex = on ? 0 : -1; }); return b; });
    levels.onkeydown = e => { const s = ['ArrowRight', 'ArrowDown'].includes(e.code) - ['ArrowLeft', 'ArrowUp'].includes(e.code); if (!s) return; e.preventDefault(); const b = lb[(lb.indexOf(document.activeElement) + s + lb.length) % lb.length]; b.focus(); b.click(); }; levels.append(...lb); box.append(levels);
    for (const [title, up] of [['Harder', true], ['Easier', false]]) { box.append(el('h2', '', title)); const l = el('div', up ? 'trials' : 'trials soft'); for (const [id, q] of Object.entries(TRIALS)) { if (q.f > 0 !== up) continue; const b = el('button', 'trial'); b.dataset.id = id; b.setAttribute('role', 'switch'); b.append(el('b', '', q.name), cost(q.f), el('p', '', q.desc)); b.onclick = () => put(toggle(D.trial, id)); sync.push(() => b.setAttribute('aria-checked', D.trial.mods.includes(id))); l.append(b); } box.append(l); }
    box.append(el('p', 'sum', 'Defeat the Goblin King in week 4. Your weapon and your ability then earn the rank of your flames.'));
    const draw = () => { const n = flames(D.trial), r = rankFor(n), m = badge(r); mark.replaceWith(m); mark = m; num.textContent = count(n); name.textContent = RANKS[r].name; paint(name, r); pips.forEach((f, i) => f.classList.toggle('lit', i < n)); names.forEach((t, i) => t.classList.toggle('on', i + 1 === r)); for (const f of sync) f(); }; draw();
  },
  ranks(box, D) {
    const n = D.guns.length + D.abilities.length, me = playerRank(D.ranks, n), next = RANKS[me.r + 1], head = el('div', 'pyre me'), t = el('div'), bar = el('div', 'meter'), fill = el('i'), title = el('strong', '', RANKS[me.r].name); paint(title, me.r); paint(bar, me.r); fill.style.width = `${me.part * 100}%`; bar.append(fill);
    t.append(el('span', '', 'Player rank'), title, bar, el('p', '', next ? `${me.pts} of ${me.to} points for ${next.name}` : 'Every weapon and every ability is Master')); head.append(badge(me.r), t); box.append(head);
    for (const [name, kind, list] of [['Weapons', 'gun', D.guns], ['Abilities', 'ability', D.abilities]]) { box.append(el('h2', '', name)); const g = el('div', 'medals'); for (const q of list) { const r = D.ranks[kind][q.id] || 0, c = el('div', 'medal'), s = el('div'), w = el('span', '', RANKS[r].name); paint(w, r); s.append(el('b', '', q.name), w); c.append(badge(r), s); g.append(c); } box.append(g); }
    box.append(el('p', 'sum', `Points per rank: ${RANKS.slice(1).map(q => `${q.name} ${q.pts}`).join(', ')}.`));
  },
};
function cost(f) { const c = el('span', 'cost', `${f > 0 ? '+' : '−'}${Math.abs(f)}`); c.append(flame()); return c; }
// D: { trial, ranks, guns, abilities, change(trial) }
export function flamePage(box, D, click) {
  const tabs = el('div', 'booktabs'), body = el('div', 'bookbody flamebody'), draw = () => { body.replaceChildren(); body.scrollTop = 0; DRAW[page](body, D, click); for (const b of tabs.children) b.setAttribute('aria-selected', b.dataset.id === page); };
  for (const [id, name] of [['trial', 'Next run'], ['ranks', 'Ranks']]) { const b = el('button', 'tab', name); b.dataset.id = id; b.setAttribute('role', 'tab'); b.onclick = () => { click(); page = id; draw(); }; tabs.append(b); } tabs.setAttribute('role', 'tablist'); box.replaceChildren(tabs, body); draw();
}
