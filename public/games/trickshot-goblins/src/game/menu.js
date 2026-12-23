// Das Esc-Menü: links die Punkte, rechts entweder der laufende Run oder die Einstellungen mit Tabs. Alle Regler sind selbst gebaut.
import { frame } from '../core/hud.js'; import { crosshair } from '../fps/crosshair.js'; import { bookPage } from './bookpage.js'; import { CATS } from './items.js'; import { flamePage } from './flamepage.js'; import { options, snap, ACTIONS, KEYS, rebind, allowed, keyName } from './settings.js';
const el = (tag, cls = '', text = '', at = {}) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== '') e.textContent = text; for (const k in at) e.setAttribute(k, at[k]); return e; };
const $ = id => document.getElementById(id), full = () => !!document.fullscreenElement;
const WORDS = { run: ['Paused', 'Resume', 'This run', 'End run'], camp: ['Camp', 'Resume', 'Loadout', 'Title screen'], title: ['Settings', 'Back'], learn: ['Tutorial', 'Resume', 'Your rifle', 'Skip tutorial'], lesson: ['Training', 'Resume', 'Loadout', 'Back to camp'] };
export class Menu {
  // on: { change(k), sample(k), click(), resume(), leave(), quit(), back() }
  constructor(S, tabs, on) {
    Object.assign(this, { S, tabs, on, mode: 'run', page: 'info', tab: tabs[0].id, listen: null, opened: 0 });
    // Steinrahmen mit Eckbeschlägen aus dem HUD als Rahmenbild
    const a = el('canvas'), b = el('canvas'); a.width = a.height = 44; frame(a.getContext('2d'), 6, 6, 32, 32, '#10212f'); b.width = b.height = 88; const q = b.getContext('2d'); q.imageSmoothingEnabled = false; q.drawImage(a, 0, 0, 88, 88); document.documentElement.style.setProperty('--frame', `url(${b.toDataURL()})`);
    for (const t of tabs) { const e = el('button', 'tab', t.name, { role: 'tab', id: 'tab-' + t.id, 'aria-controls': 'opts' }); e.onclick = () => { on.click(); this.show(t.id); }; $('tabs').append(e); }
    $('resume').onclick = () => this.mode === 'title' ? this.leave() : on.resume(); $('toInfo').onclick = () => { on.click(); this.go('info'); }; $('toSet').onclick = () => { on.click(); this.go('set'); }; $('toBook').onclick = () => { on.click(); this.go('book'); }; $('toFlame').onclick = () => { on.click(); this.go('flame'); };
    $('leave').onclick = () => { on.click(); on.leave(); };
    // Einen Run beenden braucht zwei Klicks
    $('quit').onclick = () => { if (this.mode !== 'run' || this.sure) return on.quit(); on.click(); this.sure = setTimeout(() => this.calm(), 3500); $('quit').textContent = 'Click again to end'; $('quit').classList.add('sure'); };
    $('resetTab').onclick = () => { on.click(); for (const o of options([this.now()])) this.set(o, o.def, false); if (this.tab === 'controls') { S.binds = { ...KEYS }; on.change('binds'); } this.show(this.tab); };
    addEventListener('keydown', e => this.key(e), true); addEventListener('mousedown', e => { if (this.listen && e.button > 2) { e.preventDefault(); this.bind('Mouse' + (e.button + 1)); } }, true);
    // Seitentasten der Maus sollen im Spiel und beim Belegen nicht die Seite wechseln
    addEventListener('mouseup', e => { if (e.button > 2) e.preventDefault(); });
    document.addEventListener('fullscreenchange', () => { if (full()) navigator.keyboard?.lock?.(['Escape']).catch(() => {}); if (this.isOpen && this.page === 'set') this.show(this.tab); });
  }
  get isOpen() { return !$('pause').hidden; }
  now() { return this.tabs.find(t => t.id === this.tab); }
  calm() { clearTimeout(this.sure); this.sure = 0; $('quit').textContent = WORDS[this.mode][3] || ''; $('quit').classList.remove('sure'); }
  // info: { sub, stats, loadout, items, boosts, empty }
  // page: gleich auf dieser Seite öffnen, z. B. 'book'
  open(mode, info, page) {
    this.mode = mode; this.listen = null; this.opened = performance.now(); const w = WORDS[mode], title = mode === 'title'; $('pauseT').textContent = w[0]; $('pauseP').textContent = info?.sub || ''; $('resume').textContent = w[1]; $('toInfo').textContent = w[2] || '';
    for (const id of ['toInfo', 'toBook', 'toSet', 'quit', 'pauseP']) $(id).hidden = title; $('toFlame').hidden = mode !== 'camp'; $('leave').hidden = mode !== 'run'; $('leaveP').hidden = !info?.restart; this.calm(); if (info) this.info(info); this.go(title ? 'set' : page || 'info');
  }
  go(page) { this.page = page; this.listen = null; $('info').hidden = page !== 'info'; $('settings').hidden = page !== 'set'; $('book').hidden = page !== 'book'; $('flame').hidden = page !== 'flame'; if (page === 'flame') flamePage($('flame'), this.on.flame, () => this.on.click()); if (page === 'book') bookPage($('book'), this.on.book, () => this.on.click()); for (const [id, p] of [['toInfo', 'info'], ['toFlame', 'flame'], ['toBook', 'book'], ['toSet', 'set']]) $(id).setAttribute('aria-current', page === p); if (page === 'set') this.show(this.tab); }
  leave() { this.on.click(); this.on.back(); }
  // Der Browser gibt die Maus erst nach einem Klick zurück
  nudge() { if (this.isOpen && this.mode !== 'title') { $('resume').textContent = 'Click to resume'; $('resume').focus(); } }
  key(e) {
    if (!this.isOpen) return;
    if (this.listen) { e.preventDefault(); e.stopImmediatePropagation(); if (e.code === 'Escape') { this.listen = null; this.show('controls'); } else if (!e.repeat) this.bind(e.code); return; }
    if (e.code === 'Escape') { e.preventDefault(); if (e.repeat || performance.now() - this.opened < 300) return; if (this.mode === 'title') this.leave(); else if (this.page !== 'info') { const from = this.page; this.on.click(); this.go('info'); $({ set: 'toSet', flame: 'toFlame' }[from] || 'toBook').focus(); } else this.on.resume(); return; }
    if (this.page !== 'set' || e.ctrlKey || e.altKey || e.metaKey) return;
    const step = (e.code === 'KeyE') - (e.code === 'KeyQ'); if (step) { const i = this.tabs.indexOf(this.now()); this.on.click(); this.show(this.tabs[(i + step + this.tabs.length) % this.tabs.length].id); return; }
    const row = document.activeElement?.closest?.('.opt'), dir = (e.code === 'ArrowDown') - (e.code === 'ArrowUp'); if (row && dir) { e.preventDefault(); const l = [...$('opts').querySelectorAll('.opt')], n = l[l.indexOf(row) + dir]; n?.querySelector('[tabindex="0"],button.key')?.focus(); }
  }
  bind(code) { const id = this.listen; if (!allowed(code)) { this.help(`${keyName(code)} is reserved. Press another key, or Esc to cancel.`, true); return; } this.listen = null; const other = rebind(this.S.binds, id, code); this.on.change('binds'); this.on.click(); this.show('controls'); $('opts').querySelector(`[data-bind="${id}"] .key`)?.focus(); this.help(other ? `${ACTIONS[id][0]} is now ${keyName(code)}. ${ACTIONS[other][0]} got ${keyName(this.S.binds[other])} instead.` : `${ACTIONS[id][0]} is now ${keyName(code)}.`); }
  help(s, warn = false) { $('help').textContent = s; $('help').classList.toggle('warn', warn); }
  set(o, v, save = true) { if (this.S[o.k] === v) return false; this.S[o.k] = v; this.on.change(o.k, save); return true; }
  show(id) {
    this.tab = id; this.listen = null; const focus = document.activeElement?.closest('.tab'); for (const t of this.tabs) { const e = $('tab-' + t.id), on = t.id === id; e.setAttribute('aria-selected', on); e.tabIndex = on ? 0 : -1; if (on && focus) e.focus(); }
    const box = $('opts'); box.setAttribute('aria-labelledby', 'tab-' + id); box.replaceChildren(); box.scrollTop = 0; this.help('Point at an option to read what it does.');
    for (const o of this.now().list) box.append(o.type === 'head' ? el('h2', '', o.label) : o.type === 'binds' ? this.binds() : this.row(o)); if (id === 'hud') this.preview();
  }
  hint(e, text) { e.addEventListener('pointerenter', () => { if (!this.listen) this.help(text); }); e.addEventListener('focusin', () => { if (!this.listen) this.help(text); }); return e; }
  row(o) { const r = this.hint(el('div', 'opt'), o.help), id = 'l-' + o.k; r.append(el('span', 'name', o.label, { id })); r.append(o.type === 'slider' ? this.slider(o, id) : this.picker(o, id)); return r; }
  slider(o, id) {
    const g = el('div', 'slide'), bar = el('div', 'bar', '', { role: 'slider', tabindex: 0, 'aria-labelledby': id, 'aria-valuemin': o.min, 'aria-valuemax': o.max }), out = el('output'), at = v => (v - o.min) / (o.max - o.min);
    bar.append(el('i', 'fill'), el('i', 'std'), el('i', 'knob')); bar.style.setProperty('--d', at(o.def)); g.append(bar, out);
    const draw = () => { const v = this.S[o.k]; bar.style.setProperty('--p', at(v)); out.textContent = o.fmt(v); bar.setAttribute('aria-valuenow', v); bar.setAttribute('aria-valuetext', o.fmt(v)); }, put = v => { if (this.set(o, snap(o, v))) draw(); }; draw();
    const pull = e => { const b = bar.getBoundingClientRect(), k = 16; put(o.min + Math.max(0, Math.min(1, (e.clientX - b.left - k / 2) / (b.width - k))) * (o.max - o.min)); };
    bar.onpointerdown = e => { if (e.button) return; bar.setPointerCapture(e.pointerId); this.was = this.S[o.k]; pull(e); }; bar.onpointermove = e => { if (bar.hasPointerCapture(e.pointerId)) pull(e); }; bar.onpointerup = () => { if (this.was !== this.S[o.k]) this.on.sample(o.k); };
    bar.onkeydown = e => { const v = this.S[o.k], big = Math.max(o.step, (o.max - o.min) / 5), n = { ArrowRight: v + o.step, ArrowLeft: v - o.step, PageUp: v + big, PageDown: v - big, Home: o.min, End: o.max }[e.code]; if (n === undefined) return; e.preventDefault(); put(n); if (!e.repeat) this.on.sample(o.k); };
    return g;
  }
  picker(o, id) {
    const g = el('div', o.type === 'colors' ? 'pick colors' : 'pick', '', { role: 'radiogroup', 'aria-labelledby': id }), get = () => o.type === 'full' ? full() : this.S[o.k], l = o.list.map(([v, name]) => { const b = el('button', '', o.type === 'colors' ? '' : name, { role: 'radio' }); if (o.type === 'colors') { b.style.setProperty('--c', v); b.ariaLabel = b.title = name; } return b; });
    const draw = () => l.forEach((b, i) => { const on = o.list[i][0] === get(); b.setAttribute('aria-checked', on); b.tabIndex = on ? 0 : -1; });
    const choose = i => { const v = o.list[i][0]; this.on.click(); if (o.type === 'full') { if (v !== full()) (v ? document.documentElement.requestFullscreen() : document.exitFullscreen()).catch(() => this.help('The browser did not allow fullscreen. Try F11.', true)); return; } this.set(o, v); draw(); };
    l.forEach((b, i) => { b.onclick = () => choose(i); }); g.onkeydown = e => { const s = (e.code === 'ArrowRight') - (e.code === 'ArrowLeft'); if (!s) return; e.preventDefault(); const i = Math.max(0, Math.min(l.length - 1, l.indexOf(document.activeElement) + s)); l[i].focus(); choose(i); }; draw(); g.append(...l); return g;
  }
  binds() {
    const g = el('div', 'binds'); for (const [id, [name, help]] of Object.entries(ACTIONS)) { const r = this.hint(el('div', 'opt'), help), b = el('button', 'key', keyName(this.S.binds[id])); r.dataset.bind = id; b.setAttribute('aria-label', `${name}: ${b.textContent}`); b.onclick = () => { this.on.click(); this.show('controls'); this.listen = id; const n = $('opts').querySelector(`[data-bind="${id}"] .key`); n.textContent = 'Press a key'; n.classList.add('on'); n.focus(); this.help(`New key for ${name}. Esc cancels.`); }; r.append(el('span', 'name', name), b); g.append(r); }
    for (const [name, key] of [['Shoot', 'Left mouse'], ['Aim', 'Right mouse']]) { const r = this.hint(el('div', 'opt fixed'), 'Shoot and aim always stay on the mouse.'); r.append(el('span', 'name', name), el('span', 'key', key)); g.append(r); } return g;
  }
  preview() { const c = el('canvas', 'cross', '', { 'aria-hidden': true }); c.width = 72; c.height = 32; const p = $('opts').querySelector('.opt'); p.before(c); this.cross(); }
  cross() { const c = $('opts').querySelector('canvas.cross'); if (!c) return; const x = c.getContext('2d'); for (let i = 0; i < 2; i++) { x.fillStyle = i ? '#597234' : '#157f98'; x.fillRect(0, i * 19, 72, 19); } x.fillStyle = '#3e5526'; for (let i = 0; i < 9; i++) x.fillRect(i * 17 % 70, 21 + i * 5 % 10, 5, 2); crosshair(x, 36, 16, 4, true, { kind: this.S.cross, col: this.S.crossCol, size: this.S.crossSize }); }
  // Rechte Seite beim Pausieren: Ausrüstung, Zahlen und alles Gesammelte
  info({ stats, loadout, items, boosts, trials = [], empty }) {
    const box = $('info'), card = (cls, icon, name, desc, col) => { const c = el('div', cls); if (icon) { const k = el('canvas'); k.width = icon.width; k.height = icon.height; k.getContext('2d').drawImage(icon, 0, 0); k.style.setProperty('--c', col); c.append(k); } const t = el('div'), b = el('b', '', name); b.style.color = col; t.append(b, el('p', '', desc)); c.append(t); return c; };
    box.replaceChildren(el('h2', '', 'Loadout')); const load = el('div', 'load'); for (const l of loadout) load.append(card('card', null, l.name, l.desc, l.col)); box.append(load);
    if (stats.length) { box.append(el('h2', '', 'So far')); const s = el('dl', 'stats'); for (const [k, v] of stats) { const d = el('div'); d.append(el('dt', '', k), el('dd', '', String(v))); s.append(d); } box.append(s); }
    for (const [title, list] of [['Flames', trials], ['Boosts', boosts]]) if (list.length) { box.append(el('h2', '', title)); const l = el('ul', 'boosts'); for (const b of list) { const e = el('li', '', b.s); e.style.color = b.col; l.append(e); } box.append(l); }
    if (items.length) { for (const c of CATS) { const mine = items.filter(i => i.cat === c); if (!mine.length) continue; const t = el('h2', '', `${c.name} items`); t.style.color = c.col; box.append(t); const l = el('div', 'items'); for (const i of mine) l.append(card('card', i.icon, i.n > 1 ? `${i.name} ×${i.n}` : i.name, i.desc, i.col)); box.append(l); } } else if (empty) box.append(el('p', 'empty', empty));
  }
}
