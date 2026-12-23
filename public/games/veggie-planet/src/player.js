import { THREE, V, TUNE, Spring, clamp, lerp, ripple } from './util.js';
import { R, START, ground } from './planet.js';
import { sfx } from './audio.js';
import { S } from './upgrades.js';
const EYE = 1.58;
export class Player {
  constructor(cam) { this.cam = cam; this.up = START.clone(); this.frame = new THREE.Quaternion(); this.yaw = 0; this.pitch = -.12; this.r = ground(this.up); this.vr = 0; this.onGround = true; this.vel = V(); this.keys = new Set(); this.slow = 1; this.rush = 0; // Skill Delivery Rush: Sekunden, die der Schub noch haelt
    this.feetS = new Spring(this.r, 320, 30); this.dip = new Spring(0, 210, 15); this.roll = new Spring(0, 120, 13); this.punch = new Spring(0, 260, 17); this.fov = new Spring(0, 90, 15); this.bob = 0; this.stepSide = 0; this.pos = this.up.clone().multiplyScalar(this.r); this.look = new THREE.Quaternion(); this.eye = V(); this.move(V(0, 0, 1), 6.2); }
  move(dirLocal, dist) { // Bewegung auf der Kugel: Rahmen mitdrehen, damit "geradeaus" gerade bleibt
    const t = dirLocal.clone().applyQuaternion(this.frame), ax = this.up.clone().cross(t).normalize(), q = new THREE.Quaternion().setFromAxisAngle(ax, dist / R); this.up.applyQuaternion(q).normalize(); this.frame.premultiply(q).normalize();
    const fix = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0).applyQuaternion(this.frame), this.up); this.frame.premultiply(fix).normalize(); }
  land() { this.climb = this.lag = 0; this.r = this.feetS.x = ground(this.up); this.feetS.v = this.vr = 0; this.onGround = true; this.vel.set(0, 0, 0); this.pos.copy(this.up).multiplyScalar(this.r); this.update(1 / 60, false); } // an Ort und Stelle auf den Boden stellen
  turn(dx, dy) { this.yaw -= dx * .0021; this.pitch = clamp(this.pitch - dy * .0021, -1.5, 1.45); this.swayX = (this.swayX || 0) + dx; this.swayY = (this.swayY || 0) + dy; }
  update(dt, active) {
    const k = c => active && this.keys.has(c) ? 1 : 0, f = k('KeyW') + k('ArrowUp') - k('KeyS') - k('ArrowDown'), s = k('KeyD') + k('ArrowRight') - k('KeyA') - k('ArrowLeft'), run = k('ShiftLeft') && f > 0, sp = 4.4 * S.speed * (run ? 1.4 * S.sprint : 1) * this.slow * (this.rush > 0 ? 1.35 : 1); this.rush -= dt;
    const w = V(s, 0, -f); if (w.lengthSq()) w.normalize().multiplyScalar(sp); w.applyAxisAngle(V(0, 1, 0), this.yaw); const a = 1 - Math.exp(-dt * (this.onGround ? 11 : 3)); this.vel.lerp(w, a);
    const v = this.vel.length(); if (v > .01) { this.move(this.vel.clone().divideScalar(v), v * dt); this.pos.copy(this.up).multiplyScalar(ground(this.up)); }
    // climb: wie schnell der Boden unter den Fuessen steigt oder faellt. Sprung, Landung und Kamera rechnen relativ dazu, sonst ist am Hang alles anders als auf der Ebene
    let climb = 0; if (v > .2) { const d = this.vel.clone().applyQuaternion(this.frame).multiplyScalar(.5 / (v * R)); climb = clamp(ground(this.up.clone().add(d).normalize()) - ground(this.up.clone().sub(d).normalize()), -.5, .5) * v; } this.climb = lerp(this.climb || 0, climb, 1 - Math.exp(-dt * 14));
    const g = ground(this.up) - (this.pit?.(this) || 0); // ueber dem Loch gibt es keinen Boden
    if (this.onGround && this.r - g > 2) { this.onGround = false; this.vr = 0; this.airJumps = 0; this.jumpQ = 0; }
    if (this.onGround) { this.jumpQ = Math.max(0, (this.jumpQ || 0) - dt); if (active && (k('Space') || this.jumpQ > 0)) { this.jumpQ = 0; this.vr = 5.1 * S.jump + this.climb * (this.climb < 0 ? .6 : 1); this.airJumps = S.airJumps; this.onGround = false; this.dip.v += .8; sfx.jump(); } else this.r = g; }
    if (!this.onGround && active && this.airJump && this.airJumps > 0) { this.airJumps--; this.vr = 5.1 * S.jump + Math.max(0, this.climb); this.jumpQ = 0; this.dip.v += .8; sfx.jump(); } this.airJump = false;
    if (!this.onGround) { this.vr -= 13 * dt; this.r += this.vr * dt; if (this.r <= g) { const hit = this.vr - this.climb; this.r = g; if (hit <= 0) { this.dip.v += Math.max(hit, -9) * .32; sfx.thud(-hit); this.onGround = true; this.vr = 0; ripple(this.up.clone().multiplyScalar(g)); } } }
    this.pos.copy(this.up).multiplyScalar(this.r); let fy; if (this.onGround) { this.feetS.x += this.climb * dt; fy = this.feetS.step(this.r, dt); this.lag = fy - this.r; } else { this.lag = (this.lag || 0) * Math.exp(-dt * 8); fy = this.feetS.x = this.r + this.lag; this.feetS.v = this.vr - this.climb; } // lag: Rest der Federung, laeuft beim Absprung weich aus
    if (this.onGround && v > .4) { const o = this.bob; this.bob += dt * (3.4 + v * 1.25); if (Math.floor(o / Math.PI) !== Math.floor(this.bob / Math.PI)) { this.stepSide ^= 1; sfx.step(true); } }
    this.amp = lerp(this.amp || 0, this.onGround ? clamp(v / 5, 0, 1.25) : 0, 1 - Math.exp(-dt * 8));
    const by = -Math.abs(Math.sin(this.bob)) * .045 * this.amp, bx = Math.cos(this.bob) * .022 * this.amp;
    this.dip.step(0, dt); this.punch.step(0, dt); this.fov.step(run ? 6 : 0, dt); this.roll.step(-s * .014 * v / 4, dt);
    this.look.copy(this.frame).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(this.pitch + this.punch.x * TUNE.shake, this.yaw, this.roll.x + bx * .12, 'YXZ')));
    this.eye.copy(this.up).multiplyScalar(fy + EYE + by + this.dip.x).add(V(bx, 0, 0).applyQuaternion(this.look));
    this.speed = v; this.sx = (this.swayX || 0) / Math.max(dt, .004); this.sy = (this.swayY || 0) / Math.max(dt, .004); this.swayX = this.swayY = 0;
  }
}
