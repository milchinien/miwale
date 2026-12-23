import { NODES, EDGES, BRANCH, BY, RING, skills, effect } from './skills.js';
import { GLYPHS } from './glyphs.js';
import { clamp, lerp } from './util.js';
// Skill Tree auf Q: eine grosse Karte aus SVG. Kamera = viewBox, damit beim Zoomen alles scharf bleibt. Hintergrund: tools/build_tree_bg.py
const NS = 'http://www.w3.org/2000/svg', BG = [-560, -230, 1800, 1010], HOME = { x: 338, y: 275, w: 910, h: 716 }, ZMAX = 4.5, OPEN = { x: RING.x, y: RING.y, z: 2.3 }; // OPEN: Ausschnitt beim Oeffnen, nah am Mittelring. Zoom 1 zeigt den ganzen Baum
const LABEL = [['Tools', 'tool', 500, -46], ['Economy', 'market', 704, 218], ['Luck', 'event', -28, 299], ['Player', 'move', 290, 530]];
const calm = matchMedia('(prefers-reduced-motion: reduce)'), pts = n => `${n} point${n === 1 ? '' : 's'}`, len = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const LOCK = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4.5 7V5a3.5 3.5 0 0 1 7 0v2" fill="none" stroke="currentColor" stroke-width="2"/><rect x="2.5" y="7" width="11" height="7.5" rx="2" fill="currentColor"/></svg>', CHECK = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="m3 8.5 3.5 3.5L13 4.5" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';

export class Tree {
  constructor(el, onBuy, onClose) {
    Object.assign(this, { el, onBuy, open: false, solid: false, cam: { x: HOME.x, y: HOME.y, z: 1 }, to: { x: HOME.x, y: HOME.y, z: 1 }, sel: null });
    const node = n => `<g class="n s${n.size}" data-n="${n.id}" role="button" tabindex="-1" style="--c:${BRANCH[n.branch].css}" transform="translate(${n.x} ${n.y})"><circle class="hit" r="${n.r + 5}"/><circle class="halo" r="${n.r + 5}"/><g class="b"><circle class="ink" r="${n.r + 2.4}"/><circle class="disc" r="${n.r}"/><circle class="rim" r="${n.r - 1.1}"/><path class="g" transform="scale(${n.r * 1.28 / 256}) translate(-128 -128)" d="${GLYPHS[n.icon]}"/></g></g>`;
    const line = (a, b) => `M${a.x} ${a.y}L${b.x} ${b.y}`;
    el.innerHTML = `<svg class="map" aria-label="Skill Tree"><image href="assets/tree-bg.webp" x="${BG[0]}" y="${BG[1]}" width="${BG[2]}" height="${BG[3]}" preserveAspectRatio="none"/>
      <g class="names">${LABEL.map(([t, b, x, y]) => `<text x="${x}" y="${y}" style="--c:${BRANCH[b].css}">${t}</text>`).join('')}</g>
      <g class="ring"><circle class="r0" cx="${RING.x}" cy="${RING.y}" r="${RING.r}"/><circle class="r1" cx="${RING.x}" cy="${RING.y}" r="${RING.r}"/><circle class="xp" cx="${RING.x}" cy="${RING.y}" r="${RING.r}" pathLength="1" transform="rotate(-90 ${RING.x} ${RING.y})"/></g>
      <g class="grooves">${EDGES.map(([a, b]) => `<path d="${line(a, b)}"/>`).join('')}</g><g class="lines">${EDGES.map(([a, b], i) => `<path data-e="${i}" pathLength="1" style="--c:${BRANCH[b.branch].css}" d="${line(a, b)}"/>`).join('')}</g>
      <g class="mid" text-anchor="middle"><text class="l" x="${RING.x}" y="${RING.y - 13}">Level</text><text class="v" x="${RING.x}" y="${RING.y + 7}"></text><text class="p" x="${RING.x}" y="${RING.y + 20}"></text></g>
      <g class="nodes">${NODES.map(node).join('')}</g><g class="fx"></g></svg>
      <h2>Skill Tree</h2><p class="help">Drag to move, scroll to zoom</p><button class="x" aria-label="Close"><svg viewBox="0 0 20 20"><path d="M4 4 16 16M16 4 4 16"/></svg></button><div class="tip" role="status"></div>`;
    const $ = q => el.querySelector(q); this.$ = { map: $('.map'), tip: $('.tip'), fx: $('.fx'), level: $('.mid .v'), points: $('.mid .p'), xp: $('.xp') };
    this.bg = new Image(); this.bg.src = 'assets/tree-bg.webp'; // auch fuer snap()
    this.g = Object.fromEntries([...el.querySelectorAll('.n')].map(g => [g.dataset.n, g])); this.e = [...el.querySelectorAll('.lines path')];
    $('.x').addEventListener('click', () => onClose());
    const at = e => e.target.closest?.('.n')?.dataset.n, map = this.$.map;
    map.addEventListener('pointerover', e => { if (!this.drag?.far) this.pick(at(e) || null); }); map.addEventListener('pointerleave', () => { if (!this.drag) this.pick(null); });
    // Ziehen verschiebt, ein Klick ohne Weg kauft
    map.addEventListener('pointerdown', e => { if (e.button > 1) return; this.drag = { x: e.clientX, y: e.clientY, cx: this.to.x, cy: this.to.y, far: false }; });
    addEventListener('pointermove', e => { const d = this.drag; if (!d || !this.open) return; const dx = e.clientX - d.x, dy = e.clientY - d.y; if (!d.far && Math.hypot(dx, dy) < 6) return; if (!d.far) { d.far = true; this.pick(null); el.classList.add('drag'); } const s = this.scale(this.to.z); this.to.x = d.cx - dx / s; this.to.y = d.cy - dy / s; this.limit(); this.cam.x = this.to.x; this.cam.y = this.to.y; this.place(); });
    for (const n of ['pointerup', 'pointercancel']) addEventListener(n, () => { const d = this.drag; this.drag = null; if (d?.far) { this.dragged = performance.now(); el.classList.remove('drag'); } });
    map.addEventListener('click', e => { const id = at(e); if (id && !(performance.now() - this.dragged < 80)) this.click(id); });
    map.addEventListener('wheel', e => { e.preventDefault(); const z = clamp(this.to.z * Math.exp(-clamp(e.deltaY * (e.deltaMode ? 30 : 1), -160, 160) * .0022), 1, ZMAX), s0 = this.scale(this.to.z), s1 = this.scale(z), mx = e.clientX - innerWidth / 2, my = e.clientY - innerHeight / 2; this.to.x += mx / s0 - mx / s1; this.to.y += my / s0 - my / s1; this.to.z = z; this.limit(); this.glide(); }, { passive: false });
    addEventListener('keydown', e => { if (this.open) this.key(e); }); addEventListener('resize', () => { if (this.open) { this.limit(); this.place(); } });
  }
  // --- Kamera
  scale(z) { return Math.min(innerWidth / HOME.w, innerHeight / HOME.h) * z; }
  // Bei Zoom 1 fest in der Mitte. Der Spielraum waechst genau so, dass jeder Knoten beim Zoomen unter der Maus bleibt
  limit() { const k = .5 * (1 - 1 / this.to.z), t = this.to; t.x = clamp(t.x, HOME.x - HOME.w * k, HOME.x + HOME.w * k); t.y = clamp(t.y, HOME.y - HOME.h * k, HOME.y + HOME.h * k); }
  place() { const s = this.scale(this.cam.z), w = innerWidth / s, h = innerHeight / s; this.$.map.setAttribute('viewBox', `${this.cam.x - w / 2} ${this.cam.y - h / 2} ${w} ${h}`); this.tipAt(); }
  glide() { if (this.raf) return; let last = performance.now(); const go = now => { const k = calm.matches ? 1 : 1 - Math.exp(-(now - last) / 55), c = this.cam, t = this.to; last = now; for (const a of ['x', 'y', 'z']) c[a] = lerp(c[a], t[a], k); const done = Math.abs(c.x - t.x) + Math.abs(c.y - t.y) < .05 && Math.abs(c.z - t.z) < .002; if (done) Object.assign(c, t); this.place(); this.raf = done || !this.open ? 0 : requestAnimationFrame(go); }; this.raf = requestAnimationFrame(go); }
  // Das aktuelle Bild der Karte als Leinwand, fuer die Flaeche am Boden (dig.js). Farben kommen aus dem CSS, damit beides gleich aussieht
  snap() { const r = Math.min(devicePixelRatio, 1.5), W = Math.round(innerWidth * r), H = Math.round(innerHeight * r), c = this.shot ??= document.createElement('canvas'), x = c.getContext('2d'); if (c.width !== W || c.height !== H) { c.width = W; c.height = H; } x.setTransform(1, 0, 0, 1, 0, 0); x.fillStyle = '#1a0d07'; x.fillRect(0, 0, W, H); const s = this.scale(this.cam.z) * r, base = () => x.setTransform(s, 0, 0, s, W / 2 - this.cam.x * s, H / 2 - this.cam.y * s); base();
    if (this.bg.naturalWidth) x.drawImage(this.bg, ...BG); const num = (e, a) => +e.getAttribute(a);
    for (const e of this.$.map.querySelectorAll('.names text, .ring circle, .grooves path, .lines path, .mid text, .ink, .disc, .rim, .g')) { const cs = getComputedStyle(e), st = cs.stroke !== 'none' && parseFloat(cs.strokeWidth), fill = cs.fill !== 'none'; x.globalAlpha = +cs.opacity; if (!x.globalAlpha) continue; base(); if (fill) x.fillStyle = cs.fill; if (st) { x.strokeStyle = cs.stroke; x.lineWidth = st; } x.lineCap = cs.strokeLinecap;
      if (e.tagName === 'text') { x.font = `${cs.fontWeight} ${cs.fontSize} Fredoka, sans-serif`; x.textAlign = 'center'; x.lineJoin = 'round'; x.letterSpacing = cs.letterSpacing === 'normal' ? '0px' : cs.letterSpacing; if (st) x.strokeText(e.textContent, num(e, 'x'), num(e, 'y')); x.fillText(e.textContent, num(e, 'x'), num(e, 'y')); continue; }
      const n = e.closest('.n') && BY[e.closest('.n').dataset.n]; let p; if (n) x.translate(n.x, n.y); if (e.tagName === 'circle') { p = new Path2D(); const a = e === this.$.xp ? clamp((skills.xp - skills.at) / skills.need) : 1; p.arc(num(e, 'cx'), num(e, 'cy'), num(e, 'r'), -Math.PI / 2, -Math.PI / 2 + a * Math.PI * 2); } else { p = new Path2D(e.getAttribute('d')); if (n) { const k = n.r * 1.28 / 256; x.scale(k, k); x.translate(-128, -128); } } if (fill) x.fill(p); if (st) x.stroke(p); }
    return c; }
  // Vorbereiten, waehrend die Haende noch wischen: alles steht, ist aber unsichtbar und nicht bedienbar
  ready() { this.show(true, true); return this.snap(); }
  // --- Auf und zu. this.open gilt sofort, solid: die Karte deckt das Spiel ganz ab. wait: erst nach dem Wischen einblenden, siehe reveal
  reveal() { if (!this.open) return; this.el.inert = false; this.el.classList.add('flat', 'on'); this.gone = setTimeout(() => { this.solid = true; }, 160); }
  show(on, wait) { this.el.classList.toggle('flat', !on && this.el.classList.contains('flat')); this.open = on; this.solid = false; clearTimeout(this.gone); this.el.inert = !on || !!wait; this.drag = null; this.el.classList.remove('drag');
    if (on) { this.el.hidden = false; Object.assign(this.to, OPEN); this.limit(); Object.assign(this.cam, this.to); this.pick(null); this.update(); this.place(); void this.el.offsetWidth; if (wait) return; this.gone = setTimeout(() => { this.solid = true; }, 260); } else this.gone = setTimeout(() => { this.el.hidden = true; }, 180);
    this.el.classList.toggle('on', on); }
  // --- Knoten
  update() { for (const n of NODES) { const g = this.g[n.id], s = skills.state(n), e = effect(n); if (g.dataset.s !== s) { if (g.dataset.s === 'far' && this.open) g.classList.add('born'); g.dataset.s = s; }
      g.setAttribute('aria-label', `${n.name}. ${e ? e.join(' ') : n.text} ${{ own: 'Unlocked', can: `Costs ${pts(n.cost)}`, poor: `Costs ${pts(n.cost)}, not enough points`, far: 'Locked' }[s]}`); }
    EDGES.forEach(([a, b], i) => { const x = skills.own.has(a.id), y = skills.own.has(b.id); this.e[i].dataset.s = x && y ? 'own' : x || y ? 'half' : ''; }); this.xp(); }
  xp() { const p = skills.points; this.$.level.textContent = skills.level; this.$.points.textContent = pts(p); this.$.points.classList.toggle('on', p > 0); this.$.xp.style.strokeDashoffset = 1 - clamp((skills.xp - skills.at) / skills.need); }
  click(id) { const n = BY[id], g = this.g[id]; this.pick(id); if (this.onBuy(n)) { this.update(); this.burst(n); this.tip(); return; } if (skills.own.has(id)) return; g.classList.remove('no'); this.$.tip.classList.remove('no'); void g.getBoundingClientRect(); g.classList.add('no'); this.$.tip.classList.add('no'); }
  burst(n) { const g = this.g[n.id], col = BRANCH[n.branch].css; g.classList.remove('bought'); void g.getBoundingClientRect(); g.classList.add('bought'); if (calm.matches) return;
    // Farbe laeuft vom gekauften Nachbarn her in den Knoten
    EDGES.forEach(([a, b], i) => { if ((a === n && skills.own.has(b.id)) || (b === n && skills.own.has(a.id))) this.e[i].animate([{ strokeDasharray: '1 1', strokeDashoffset: b === n ? 1 : -1 }, { strokeDasharray: '1 1', strokeDashoffset: 0 }], { duration: 300, easing: 'cubic-bezier(.3,.7,.3,1)' }); });
    const add = (r, fill, o) => { const c = document.createElementNS(NS, 'circle'); c.setAttribute('cx', n.x); c.setAttribute('cy', n.y); c.setAttribute('r', r); c.setAttribute('fill', fill); if (o) { c.setAttribute('stroke', o); c.setAttribute('stroke-width', 3); } this.$.fx.append(c); return c; }, k = [10, 14, 20, 30][n.size];
    const w = add(n.r, 'none', col); w.style.transformOrigin = `${n.x}px ${n.y}px`; w.animate([{ transform: 'scale(1)', opacity: 1 }, { transform: `scale(${2.1 + n.size * .35})`, opacity: 0 }], { duration: 420 + n.size * 90, easing: 'cubic-bezier(.1,.7,.3,1)' }).onfinish = () => w.remove();
    for (let i = 0; i < k; i++) { const a = (i + Math.random() * .7) / k * 6.283, d = n.r + 12 + Math.random() * (14 + n.size * 12), c = add(1.2 + Math.random() * 1.7, i % 3 ? col : '#fff1d6'); c.animate([{ transform: `translate(${Math.cos(a) * n.r}px, ${Math.sin(a) * n.r}px)`, opacity: 1 }, { transform: `translate(${Math.cos(a) * d}px, ${Math.sin(a) * d}px)`, opacity: 1, offset: .6 }, { transform: `translate(${Math.cos(a) * d * 1.05}px, ${Math.sin(a) * d * 1.05 + 5}px)`, opacity: 0 }], { duration: 480 + Math.random() * 280, easing: 'cubic-bezier(.1,.8,.3,1)' }).onfinish = () => c.remove(); } }
  // --- Karte zum Knoten unter der Maus
  pick(id) { if (this.sel === id) return; if (this.sel) this.g[this.sel].classList.remove('sel'); this.sel = id; if (id) this.g[id].classList.add('sel'); this.tip(); }
  tip() { const t = this.$.tip, n = BY[this.sel]; t.classList.toggle('on', !!n); t.classList.remove('no'); if (!n) return; const s = skills.state(n), e = effect(n), b = BRANCH[n.branch]; t.style.setProperty('--c', b.css); t.dataset.s = s;
    t.innerHTML = `<small>${b.name}</small><h3>${n.name}</h3><p>${e ? `<b>${e[0]}</b> ${e[1]}` : n.text}</p><div class="foot">${{ own: `${CHECK}<span>Unlocked</span>`, can: `<em>${pts(n.cost)}</em><span>Click to unlock</span>`, poor: `<em>${pts(n.cost)}</em><span>You have ${skills.points}</span>`, far: `${LOCK}<span>Unlock a neighbor first</span><em>${pts(n.cost)}</em>` }[s]}</div>`; this.tipAt(); }
  tipAt() { const n = BY[this.sel]; if (!n) return; const t = this.$.tip, s = this.scale(this.cam.z), x = (n.x - this.cam.x) * s + innerWidth / 2, y = (n.y - this.cam.y) * s + innerHeight / 2, r = n.r * s + 20, w = t.offsetWidth, h = t.offsetHeight, left = x + r + w > innerWidth - 12; t.style.left = `${clamp(left ? x - r - w : x + r, 12, innerWidth - w - 12)}px`; t.style.top = `${clamp(y - h / 2, 12, innerHeight - h - 12)}px`; t.classList.toggle('left', left); }
  // Pfeiltasten springen zum naechsten Knoten in der Richtung, Enter kauft
  key(e) { const d = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[e.code]; if (d) { e.preventDefault(); const a = BY[this.sel]; let best = a ? null : BY.t0, m = 1e9; if (a) for (const n of NODES) { const x = n.x - a.x, y = n.y - a.y, f = x * d[0] + y * d[1], q = Math.abs(x * d[1]) + Math.abs(y * d[0]); if (n !== a && f > 3 && q < f * 1.6 && f + q * 1.5 < m) { m = f + q * 1.5; best = n; } }
      if (best) { this.pick(best.id); this.g[best.id].focus({ preventScroll: true }); if (this.to.z > 1) { this.to.x = best.x; this.to.y = best.y; this.limit(); this.glide(); } } }
    else if ((e.code === 'Enter' || e.code === 'Space') && !e.repeat && this.sel && !e.target.closest?.('button')) { e.preventDefault(); this.click(this.sel); } }
}

// Anzeige im Spiel: Stufe und Balken bis zur naechsten. Freie Punkte stehen bei der Taste Q (hud.js)
export class LevelHud {
  constructor(el, up) { this.el = el; this.up = up; el.innerHTML = '<b></b><div><p><span>Level</span><span></span></p><div class="bar"><i></i></div></div>'; [this.b, this.bar, this.p] = [el.children[0], el.querySelector('i'), el.querySelector('p').lastChild]; this.draw(); }
  draw(bump) { const { el } = this; this.b.textContent = skills.level; this.bar.style.transform = `scaleX(${clamp((skills.xp - skills.at) / skills.need)})`; this.p.textContent = `${Math.floor(skills.xp - skills.at)} / ${Math.ceil(skills.need)} XP`; this.on?.(); if (bump) { el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); } }
  level(l, n) { const u = this.up; clearTimeout(this.t); u.innerHTML = `<b>Level ${l}</b><span>+${n} skill point${n > 1 ? 's' : ''}</span>`; u.classList.remove('on'); void u.offsetWidth; u.classList.add('on'); this.t = setTimeout(() => u.classList.remove('on'), 2400); }
}
