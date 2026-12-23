// Spielstand im Browser (localStorage): Coins, Upgrades, Level und Skills, geerntete Pflanzen, Standort, gesehene Zwischensequenz.
import { SPROUTS } from './mods.js';
import { MODES } from './harvest.js';
const KEY = 'veggie-save-1', EVERY = 4000;
const pack = b => btoa(String.fromCharCode(...b)), unpack = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const nums = (a, n) => Array.isArray(a) && a.length === n && a.every(Number.isFinite);

export class Save {
  // off: Testmodus (?coins=... oder ?skills=...), weder laden noch speichern
  constructor({ hole, planet, player, shop, fall, skills, har }, off) { Object.assign(this, { hole, planet, player, shop, fall, skills, har, off }); }
  load() {
    if (this.off) return false; let d; try { d = JSON.parse(localStorage.getItem(KEY)); } catch { /* kaputt: neu anfangen */ } if (!d || d.v !== 1) return false;
    const { hole, planet, player: p, shop, fall } = this; if (Number.isFinite(d.money)) hole.money = Math.max(0, Math.round(d.money)); this.skills.load(d.skills); shop.load(d.lv || {}); fall.seen = !!d.seen; if (MODES.includes(d.mode)) this.har.mode = d.mode;
    SPROUTS.clear(); for (const e of Array.isArray(d.sprouts) ? d.sprouts : []) if (nums(e, 2) && [2, 3, 30].includes(e[1])) SPROUTS.set(e[0], e[1]);
    { const m = new Map(); for (const [id, s] of Object.entries(d.pulled || {})) try { m.set(+id, unpack(s)); } catch { /* Feld auslassen */ } planet.load(m); }
    if (d.at && nums(d.at.up, 3) && nums(d.at.frame, 4) && nums([d.at.yaw, d.at.pitch], 2)) { p.up.fromArray(d.at.up).normalize(); p.frame.fromArray(d.at.frame).normalize(); p.yaw = d.at.yaw; p.pitch = d.at.pitch; p.land(); }
    this.at = d.at; this.poi = d.poi; return true;
  }
  store() {
    if (this.off) return; const { hole, planet, player: p, shop, fall } = this;
    // im Loch bleibt der letzte sichere Standort gueltig
    if (!fall.active && !(fall.depth > .05) && p.onGround) this.at = { up: p.up.toArray(), frame: p.frame.toArray(), yaw: p.yaw, pitch: p.pitch };
    const way = (this.pois?.owed || 0) + hole.coins.reduce((a, c) => a + c.w, 0) + hole.lumps.reduce((a, l) => a + l.w.reduce((x, y) => x + y, 0), 0); // Coins, die noch unterwegs sind
    try { localStorage.setItem(KEY, JSON.stringify({ v: 1, money: hole.money + way, lv: { ...shop.lv }, skills: this.skills.save(), seen: !!fall.seen, mode: this.har.mode, poi: this.pois ? { seed: this.seed, found: [...this.burrows.save(), ...this.pois.save().found], state: this.pois.save().state } : undefined, sprouts: [...SPROUTS], pulled: Object.fromEntries([...planet.pulled].map(([id, b]) => [id, pack(b)])), at: this.at })); } catch (e) { console.warn('Spielstand nicht gespeichert:', e); }
  }
  start() { if (this.off) return; setInterval(() => this.store(), EVERY); addEventListener('pagehide', () => this.store()); document.addEventListener('visibilitychange', () => { if (document.hidden) this.store(); }); }
  reset() { this.off = true; localStorage.removeItem(KEY); location.reload(); }
}
