// Seite des Trickbuchs im Menü: Herausforderungen mit Belohnung, alle Tricks und alle Gegner mit eigenem Verhalten.
import { TASKS, GROUPS } from './book.js';
const el = (tag, cls = '', text = '') => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== '') e.textContent = text; return e; };
const PAGES = [['tasks', 'Challenges'], ['tricks', 'Tricks'], ['foes', 'Goblins']]; let page = 'tasks';
const count = (list, done) => `${list.filter(done).length} of ${list.length}`;
const DRAW = {
  tasks(box, book) {
    for (const g of GROUPS) { box.append(el('h2', '', g)); const l = el('div', 'tasks'); for (const q of TASKS.filter(t => t.group === g)) {
      const done = book.l.done.includes(q.id), now = done ? q.need : book.progress(q), c = el('div', done ? 'task done' : 'task'), bar = el('div', 'meter'), fill = el('i'); fill.style.width = `${now / q.need * 100}%`; bar.append(fill); const row = el('div', 'goal'); row.append(bar, el('span', '', done ? 'Done' : `${now}/${q.need}`)); c.append(el('b', '', q.gives[2]), el('p', '', q.text), row); l.append(c); } box.append(l); }
  },
  tricks(box, book) {
    const all = book.tricks(); box.append(el('p', 'sum', `${count(all, t => t.used)} tricks used for a kill`)); const l = el('div', 'list');
    for (const t of all) { const c = el('div', t.used ? 'known' : 'known no'), b = el('b', '', t.n), n = Math.round(t.b * 100); if (t.used) b.style.color = (t.c || ['#ffd23c', '#ffd23c'])[1]; c.append(b, el('span', '', t.used ? `x${t.used}` : `+${n}%`), el('p', '', t.d)); l.append(c); } box.append(l);
  },
  foes(box, book) {
    const add = (title, list, text) => { box.append(el('h2', '', `${title}: ${count(list, t => t.used)}`)); const l = el('div', 'list'); for (const t of list) { const c = el('div', t.used ? 'known' : 'known no'); const s = text(t); c.append(el('b', '', t.used ? t.name : '???'), el('span', '', t.used ? `x${t.used}` : ''), el('p', '', t.used ? s[0] + s.slice(1).toLowerCase() : 'Not beaten yet')); l.append(c); } box.append(l); };
    add('Bosses', book.bosses(), t => t.tip); add('Special goblins', book.foes(), t => t.hint);
  },
};
export function bookPage(box, book, click) {
  const tabs = el('div', 'booktabs'), body = el('div', 'bookbody'), draw = () => { body.replaceChildren(); body.scrollTop = 0; DRAW[page](body, book); for (const b of tabs.children) b.setAttribute('aria-selected', b.dataset.id === page); };
  for (const [id, name] of PAGES) { const b = el('button', 'tab', name); b.dataset.id = id; b.setAttribute('role', 'tab'); b.onclick = () => { click(); page = id; draw(); }; tabs.append(b); } tabs.setAttribute('role', 'tablist'); box.replaceChildren(tabs, body); draw();
}
