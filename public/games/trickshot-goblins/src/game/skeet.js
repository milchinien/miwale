// Fliegende Tontauben: ein Werfer wirft zwei Scheiben in hohem, ruhigem Bogen quer durch das Blickfeld. Treffer geben Gold und den Trick SKEET.
import * as THREE from 'three'; import { Builder, propMat } from '../core/assets.js'; import { Enemy } from '../fps/enemy.js';
export const CLAY = { up: 14, side: 6.5, grav: 8.5, r: .62, coins: 4, every: 14, range: 38 };
let geo; const model = () => geo ||= new Builder('tontaube', 'metall', 14).cyl(.5, .42, .16, 12, '#ff7a2a', 0, 0, 0, 0, 0, 0, 1.6).cyl(.3, .36, .1, 12, '#ffe07a', 0, .12, 0, 0, 0, 0, 1.7).cyl(.53, .53, .05, 12, '#ffffff', 0, -.02, 0, 0, 0, 0, 1.5).geo();
export class Clay {
  constructor(scene, p, dx, dz, world) {
    Object.assign(this, { kind: 'clay', clay: true, prop: true, scene, world, p: { x: p.x, y: p.y + 1.3, z: p.z }, vx: dx * CLAY.side, vz: dz * CLAY.side, vy: CLAY.up, hp: 1, max: 1, ghost: 1, st: 'chase', fresh: false, air: false, trip: 0, fall: 0, rad: .6, age: 1, far: 0, t: 0, done: false });
    this.skin = { prop: 1, mid: 0, bar: 1, dmg: 0, coins: CLAY.coins, gibs: ['#ff7a2a', '#ffe07a', '#ffffff', '#ff9a4a'] }; this.m = new THREE.Mesh(model(), propMat()); this.m.castShadow = true; this.m.rotation.order = 'YXZ'; scene.add(this.m); this.pose();
  }
  spheres() { return [{ ...this.p, r: CLAY.r, head: false }]; }
  aim() { const s = this.spheres()[0]; return [s, s.r]; }
  react() {}
  update(dt) { this.t += dt; const p = this.p; this.vy -= CLAY.grav * dt; p.x += this.vx * dt; p.y += this.vy * dt; p.z += this.vz * dt; if (this.t > 7 || (this.t > .5 && p.y < Math.max(this.world.heightAt(p.x, p.z), -30) + .2)) this.done = true; }
  pose() { const p = this.p; this.m.position.set(p.x, p.y, p.z); this.m.rotation.set(.35, this.t * 9, 0); }
  remove() { this.scene.remove(this.m); }
}
Clay.prototype.ray = Enemy.prototype.ray;
// Zwei Scheiben, leicht gefächert, quer zur Blickrichtung des Spielers
export function launch(scene, s, pl, world) {
  const a = Math.atan2(s.x - pl.x, s.z - pl.z) + (s.side = -(s.side || 1)) * 1.5708; return [-.3, .3].map(k => new Clay(scene, s, Math.sin(a + k), Math.cos(a + k), world));
}
