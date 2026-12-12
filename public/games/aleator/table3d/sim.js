// Aleator 3D table – dice pre-simulation (port of the UE AleatorDiceSim).
// Outcomes are decided by the rules RNG BEFORE the animation. The throw is simulated up front with cannon-es, recorded at
// 50 Hz, and the die is relabelled: the visible mesh = sim pose * Sym (one of the 24 cube rotations), chosen so the rules'
// face ends on top. A cup throw relabels from the start (dice are hidden in the cup); a reroll hop relabels at the moment
// of the fastest spin mid-air (cannot be followed at low resolution). After settling, every die glides into its slot.
//
// World units: 1 = 1 cm of the UE scene, a die is 16 units. three.js axes: +x right, +y up, +z toward the camera.
import { THREE, CANNON } from './vendor/vendor.js';
import * as K from './layout.js';

const V3 = THREE.Vector3, Q4 = THREE.Quaternion;

// ---------------------------------------------------------------- cube geometry
// Face k: normal N, image right R, image up U (R x U = N). Opposite faces (0,5) (1,4) (2,3) like a real die.
export const FACES = [
  { n: [0, 1, 0], r: [1, 0, 0], u: [0, 0, -1] },   // 0 top
  { n: [0, 0, 1], r: [1, 0, 0], u: [0, 1, 0] },    // 1 front (toward the camera)
  { n: [1, 0, 0], r: [0, 0, -1], u: [0, 1, 0] },   // 2 right
  { n: [-1, 0, 0], r: [0, 0, 1], u: [0, 1, 0] },   // 3 left
  { n: [0, 0, -1], r: [-1, 0, 0], u: [0, 1, 0] },  // 4 back
  { n: [0, -1, 0], r: [1, 0, 0], u: [0, 0, 1] },   // 5 bottom
];
const FN = FACES.map((f) => new V3(...f.n));

let ROTS = null;
/** The 24 proper rotations of the cube (signed permutation matrices, det +1). */
export function cubeRotations() {
  if (ROTS) return ROTS;
  ROTS = [];
  const perms = [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]];
  for (const p of perms) {
    for (let s = 0; s < 8; s++) {
      const cols = [0, 1, 2].map((c) => { const v = [0, 0, 0]; v[p[c]] = (s >> c) & 1 ? -1 : 1; return new V3(...v); });
      if (new V3().crossVectors(cols[0], cols[1]).dot(cols[2]) > 0.5) {
        const m = new THREE.Matrix4().makeBasis(cols[0], cols[1], cols[2]);
        ROTS.push(new Q4().setFromRotationMatrix(m).normalize());
      }
    }
  }
  return ROTS;
}

/** Index of the face pointing up for orientation q (and how flat: dot of its normal with +y). */
export function upFace(q) {
  let best = 0, bd = -2;
  const v = new V3();
  for (let k = 0; k < 6; k++) {
    const d = v.copy(FN[k]).applyQuaternion(q).y;
    if (d > bd) { bd = d; best = k; }
  }
  return { face: best, dot: bd };
}

const REST = [];
/** Upright rest orientation with face k on top, its image upright as seen from the camera (image up = away, -z). */
export function restQuat(k) {
  if (REST[k]) return REST[k].clone();
  const f = FACES[k];
  const L = new THREE.Matrix4().makeBasis(new V3(...f.r), new V3(...f.u), new V3(...f.n));
  const W = new THREE.Matrix4().makeBasis(new V3(1, 0, 0), new V3(0, 0, -1), new V3(0, 1, 0));
  const M = W.multiply(L.transpose());
  REST[k] = new Q4().setFromRotationMatrix(M).normalize();
  return REST[k].clone();
}

/** Relabelling: of the 24 cube rotations S, pick the one whose sim-space target Rest(face) * S^-1 is closest to simQ. */
export function chooseSym(simQ, face) {
  const rest = restQuat(face);
  let best = Infinity, target = simQ.clone(), sym = new Q4();
  for (const S of cubeRotations()) {
    const t = rest.clone().multiply(S.clone().invert()).normalize();
    const a = simQ.angleTo(t);
    if (a < best) { best = a; target = t; sym = S.clone(); }
  }
  return { target, sym };
}

// ---------------------------------------------------------------- seeded random
export function rng(seed) {
  let s = (seed >>> 0) || 1;
  return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
}
const rr = (R, a, b) => a + (b - a) * R();
function randUnit(R) {
  const z = rr(R, -1, 1), a = rr(R, 0, Math.PI * 2), s = Math.sqrt(1 - z * z);
  return new V3(s * Math.cos(a), s * Math.sin(a), z);
}

// ---------------------------------------------------------------- track
/** Recorded flight of one die: frames every K.SIM_DT, then an analytic glide into the slot. */
export class Track {
  constructor() {
    this.start = 0; this.P = []; this.Q = []; this.settleT = 0; this.glideDur = K.GLIDE_TIME;
    this.g0p = new V3(); this.g0q = new Q4(); this.g1p = new V3(); this.g1q = new Q4();
    this.sym = new Q4(); this.swapT = 0; this.face = 0; this.settled = true;
  }
  get endT() { return this.settleT + this.glideDur; }
  /** Visible pose at local time t (since this die's start). */
  sample(t, outP, outQ) {
    if (t >= this.settleT) {
      const a = Math.min(1, (t - this.settleT) / this.glideDur), e = 1 - Math.pow(1 - a, 3);
      outP.lerpVectors(this.g0p, this.g1p, e);
      outP.y += Math.sin(e * Math.PI) * Math.min(6, this.g0p.distanceTo(this.g1p) * 0.15);
      outQ.slerpQuaternions(this.g0q, this.g1q, e);
    } else {
      const f = Math.max(0, Math.min(this.P.length - 1, t / K.SIM_DT));
      const i0 = Math.floor(f), i1 = Math.min(i0 + 1, this.P.length - 1), a = f - i0;
      outP.lerpVectors(this.P[i0], this.P[i1], a);
      outQ.slerpQuaternions(this.Q[i0], this.Q[i1], a);
    }
    if (t >= this.swapT) outQ.multiply(this.sym);
    return outQ.normalize();
  }
}

// ---------------------------------------------------------------- cannon world
const FLOOR_FR = 0.7, FLOOR_RE = 0.2;
function makeWorld(obstacles) {
  const w = new CANNON.World({ gravity: new CANNON.Vec3(0, K.GRAVITY, 0) });
  w.allowSleep = false;
  w.broadphase = new CANNON.NaiveBroadphase();
  w.solver.iterations = 7;
  const mDie = new CANNON.Material('die'), mFloor = new CANNON.Material('floor'), mWall = new CANNON.Material('wall');
  w.addContactMaterial(new CANNON.ContactMaterial(mDie, mFloor, { friction: FLOOR_FR, restitution: FLOOR_RE }));
  w.addContactMaterial(new CANNON.ContactMaterial(mDie, mWall, { friction: 0.3, restitution: 0.35 }));
  w.addContactMaterial(new CANNON.ContactMaterial(mDie, mDie, { friction: 0.5, restitution: 0.15 }));
  const floor = new CANNON.Body({ mass: 0, material: mFloor });
  floor.addShape(new CANNON.Plane());
  floor.quaternion.setFromEuler(-Math.PI / 2, 0, 0);
  w.addBody(floor);
  // rim walls as planes (cheap plane-box contacts); taller than the visible rim, so nothing leaves the tray
  const wall = (x, z, ex, ez) => {
    const b = new CANNON.Body({ mass: 0, material: mWall });
    b.addShape(new CANNON.Plane());
    b.position.set(x, 0, z);
    b.quaternion.setFromEuler(ex, ez, 0);
    w.addBody(b);
  };
  wall(K.FELT_HX, 0, 0, -Math.PI / 2); wall(-K.FELT_HX, 0, 0, Math.PI / 2);
  wall(0, K.FELT_HZ, Math.PI, 0); wall(0, -K.FELT_HZ, 0, 0);
  // the cup (upright after pouring) as a box: dice must not end up inside it
  const cup = new CANNON.Body({ mass: 0, material: mWall });
  cup.addShape(new CANNON.Box(new CANNON.Vec3(K.CUP_R_TOP * 0.92, K.CUP_HEIGHT / 2, K.CUP_R_TOP * 0.92)));
  cup.position.set(K.CUP_BASE.x, K.CUP_HEIGHT / 2, K.CUP_BASE.z);
  w.addBody(cup);
  for (const o of obstacles) {
    const b = new CANNON.Body({ mass: 0, material: mDie });
    b.addShape(new CANNON.Box(new CANNON.Vec3(K.DIE_H, K.DIE_H, K.DIE_H)));
    b.position.set(o.p.x, o.p.y, o.p.z);
    b.quaternion.set(o.q.x, o.q.y, o.q.z, o.q.w);
    w.addBody(b);
  }
  return { w, mDie };
}

/**
 * Runs one simulation. dice: [{ release, p, q, v, w, cutT, slot (V3), face, relabelFromStart }].
 * Returns { tracks, impacts, settled[], upDot[] }.
 */
function runSim(dice, obstacles) {
  const { w, mDie } = makeWorld(obstacles);
  const N = dice.length;
  const bodies = dice.map(() => null);
  const state = dice.map(() => 'wait');
  const tracks = dice.map((d) => { const t = new Track(); t.face = d.face; return t; });
  const still = new Array(N).fill(0), lastImpact = new Array(N).fill(-1), prevV = dice.map(() => new V3());
  const settled = new Array(N).fill(false), upDot = new Array(N).fill(1), maxY = new Array(N).fill(0);
  const impacts = [];
  const maxEnd = Math.max(...dice.map((d) => d.release + d.cutT)) + 0.05;
  const sub = 2, h = K.SIM_DT / sub;
  const tmpQ = new Q4(), tmpV = new V3(), tmpW = new V3();
  for (let step = 0, T = 0; T <= maxEnd + 1e-6; step++, T = step * K.SIM_DT) {
    // release + record
    let active = 0;
    for (let i = 0; i < N; i++) {
      const d = dice[i];
      if (state[i] === 'wait' && T >= d.release - 1e-6) {
        const b = new CANNON.Body({ mass: 1, material: mDie, linearDamping: 0.05, angularDamping: 0.08 });
        b.addShape(new CANNON.Box(new CANNON.Vec3(K.DIE_H, K.DIE_H, K.DIE_H)));
        b.position.set(d.p.x, d.p.y, d.p.z);
        b.quaternion.set(d.q.x, d.q.y, d.q.z, d.q.w);
        b.velocity.set(d.v.x, d.v.y, d.v.z);
        b.angularVelocity.set(d.w.x, d.w.y, d.w.z);
        w.addBody(b);
        bodies[i] = b; state[i] = 'free';
        prevV[i].copy(d.v);
      }
      if (state[i] !== 'free') continue;
      active++;
      const b = bodies[i], tr = tracks[i], local = T - d.release;
      const p = new V3(b.position.x, b.position.y, b.position.z);
      const q = new Q4(b.quaternion.x, b.quaternion.y, b.quaternion.z, b.quaternion.w).normalize();
      tr.P.push(p); tr.Q.push(q);
      maxY[i] = Math.max(maxY[i], p.y * K.UP_Y + p.z * K.UP_Z);   // height on screen (camera up axis)
      tmpV.set(b.velocity.x, b.velocity.y, b.velocity.z);
      tmpW.set(b.angularVelocity.x, b.angularVelocity.y, b.angularVelocity.z);
      // impacts: velocity change beyond what gravity explains
      const dv = tmpV.clone().sub(prevV[i].clone().add(new V3(0, K.GRAVITY * K.SIM_DT, 0))).length();
      prevV[i].copy(tmpV);
      if (tr.P.length > 1 && dv > 70 && local - lastImpact[i] > 0.05) {
        lastImpact[i] = local;
        impacts.push({ t: T, die: i, strength: dv, pos: p.clone().setY(Math.max(0, p.y - K.DIE_H * 0.8)), dieDie: p.y > K.DIE_H + 3 });
      }
      const up = upFace(q);
      const isStill = tmpV.length() < 12 && tmpW.length() < 1.6 && up.dot > 0.985 && p.y < K.DIE_H + 1;
      still[i] = isStill ? still[i] + 1 : 0;
      if (still[i] >= 3 || local >= d.cutT) {
        settled[i] = still[i] >= 3; upDot[i] = up.dot;
        tr.settleT = local;
        state[i] = 'done';
        b.collisionResponse = false; b.type = CANNON.Body.KINEMATIC; b.velocity.set(0, 0, 0); b.angularVelocity.set(0, 0, 0);
        w.removeBody(b);
        tr.g0p.copy(p); tr.g0q.copy(q); tr.g1p.copy(d.slot);
        const ch = chooseSym(q, d.face);
        tr.g1q.copy(ch.target); tr.sym.copy(ch.sym);
        if (d.relabelFromStart) tr.swapT = 0;
        else {
          // natural face: no relabel; else swap at the fastest spin before settling
          const ident = ch.sym.angleTo(new Q4()) < 1e-3;
          if (ident) tr.swapT = Infinity;
          else {
            let maxSpin = -1, at = 0;
            for (let k = 1; k < tr.Q.length; k++) { const s = tr.Q[k - 1].angleTo(tr.Q[k]); if (s > maxSpin) { maxSpin = s; at = k * K.SIM_DT; } }
            tr.swapT = at;
          }
        }
      }
    }
    if (!active && dice.every((d, i) => state[i] !== 'wait')) break;
    for (let s = 0; s < sub; s++) w.step(h);
  }
  // a die that never got released / recorded (should not happen): put it straight into its slot
  tracks.forEach((tr, i) => {
    if (!tr.P.length) {
      const d = dice[i];
      tr.P.push(d.p.clone()); tr.Q.push(d.q.clone()); tr.settleT = 0;
      tr.g0p.copy(d.p); tr.g0q.copy(d.q); tr.g1p.copy(d.slot);
      const ch = chooseSym(d.q, d.face); tr.g1q.copy(ch.target); tr.sym.copy(ch.sym); tr.swapT = 0;
      settled[i] = false; upDot[i] = 0;
    }
  });
  return { tracks, impacts, settled, upDot, maxY };
}

// ---------------------------------------------------------------- cup throw
/**
 * Initial roll: the dice pour out of the cup mouth toward their slots. slots: V3 rest positions; faces: rules face
 * index per die (index into the die's six faces = local face k); obstacles: [{p, q}] dice that stay.
 * A job: step() runs one attempt (~5-15 ms); the view runs one per frame while the cup tips (the first die leaves the cup
 * at CUP_TIP_TIME, so a better attempt can still replace the result unseen), then takes result().
 */
export class ThrowJob {
  constructor(slots, faces, obstacles, seed) {
    this.slots = slots; this.faces = faces; this.obstacles = obstacles;
    this.N = slots.length;
    const { mouth, dir } = K.cupMouth();
    this.mouth = mouth; this.side = new V3(-dir.z, 0, dir.x);
    this.aim = slots.map((s) => { const to = s.clone().sub(mouth); return mouth.clone().add(new V3(to.x, 0, to.z).multiplyScalar(0.62)); });
    this.order = [...Array(this.N).keys()].sort((a, b) => slots[b].clone().sub(mouth).setY(0).lengthSq() - slots[a].clone().sub(mouth).setY(0).lengthSq());
    this.R = rng(seed);
    this.best = null; this.bestScore = Infinity; this.attempts = 0; this.ms = 0; this.done = false;
  }
  step() {
    if (this.done) return;
    const t0 = performance.now(), { N, R, slots, aim, mouth, side } = this;
    this.attempts++;
    const dice = new Array(N);
    this.order.forEach((i, k) => {
      const release = K.CUP_TIP_TIME + k * K.RELEASE_STAGGER;
      const p = mouth.clone().add(side.clone().multiplyScalar(rr(R, -3, 3))).add(new V3(0, rr(R, -2, 2), 0));
      p.y = Math.max(p.y, K.DIE_H + 1);
      const q = new Q4().setFromAxisAngle(randUnit(R), rr(R, 0, Math.PI * 2));
      const flight = rr(R, 0.17, 0.22);
      const to = aim[i].clone().add(new V3(rr(R, -5, 5), 0, rr(R, -5, 5)));
      const d2 = to.clone().sub(p);
      const v = new V3(d2.x / flight, (K.DIE_H - p.y - 0.5 * K.GRAVITY * flight * flight) / flight, d2.z / flight);
      const w = randUnit(R).multiplyScalar(rr(R, 18, 32));
      dice[i] = { release, p, q, v, w, cutT: K.ROLL_BUDGET - 0.08 - K.GLIDE_TIME - release, slot: slots[i], face: this.faces[i], relabelFromStart: true };
    });
    const out = runSim(dice, this.obstacles);
    let score = 0;
    out.tracks.forEach((tr, i) => {
      score += Math.hypot(tr.g0p.x - slots[i].x, tr.g0p.z - slots[i].z) + (out.settled[i] ? 0 : 15);
      // keep the throw inside the frame (the back rim is close to the window top)
      if (out.maxY[i] > K.MAX_SCREEN_UP) score += 300 + (out.maxY[i] - K.MAX_SCREEN_UP) * 20;
      // correct the aim for the next attempt
      aim[i].x -= (tr.g0p.x - slots[i].x) * 0.9; aim[i].z -= (tr.g0p.z - slots[i].z) * 0.9;
      aim[i].x = Math.max(-K.FELT_HX + 10, Math.min(K.FELT_HX - 10, aim[i].x));
      aim[i].z = Math.max(-K.FELT_HZ + 10, Math.min(K.FELT_HZ - 10, aim[i].z));
    });
    // a die still cocked at the cut is only a cosmetic flaw (the glide turns it flat), but an ugly one
    score += out.upDot.filter((d) => d < 0.9).length * 160;
    if (!Number.isFinite(score)) score = 1e8;
    if (score < this.bestScore || !this.best) { this.bestScore = score; this.best = out; }
    this.ms += performance.now() - t0;
    if (score < N * 30 || this.attempts >= 8) this.done = true;
  }
  result() {
    if (!this.best) this.step();
    const best = this.best;
    // the recorded frames start at the release, so a track's local time 0 = its die's release
    best.tracks.forEach((tr, i) => { tr.start = K.CUP_TIP_TIME + this.order.indexOf(i) * K.RELEASE_STAGGER; });
    best.attempts = this.attempts; best.ms = this.ms; best.score = this.bestScore;
    best.duration = Math.max(...best.tracks.map((t) => t.start + t.endT));
    return best;
  }
}
/** Synchronous variant (all attempts at once). */
export function simulateThrow(slots, faces, obstacles, seed) {
  const job = new ThrowJob(slots, faces, obstacles, seed);
  while (!job.done) job.step();
  return job.result();
}

// ---------------------------------------------------------------- reroll hop
/** Reroll: the dice hop where they lie, tumble and glide back. current: [{p, q}] visible poses now. */
export function simulateHop(current, slots, faces, obstacles, seed) {
  const t0 = performance.now();
  const N = current.length;
  const R = rng(seed);
  const cutT = K.REROLL_BUDGET - 0.06 - K.HOP_GLIDE_TIME - (N - 1) * K.HOP_STAGGER;
  let best = null;
  for (let attempt = 0; attempt < 3; attempt++) {
    const dice = current.map((c, i) => ({
      release: i * K.HOP_STAGGER,
      p: c.p.clone().setY(Math.max(c.p.y, K.DIE_H + 0.05)), q: c.q.clone(),
      v: new V3(rr(R, -25, 25), rr(R, 300, 360), rr(R, -25, 25)),
      w: randUnit(R).multiplyScalar(rr(R, 20, 34)),
      cutT, slot: slots[i], face: faces[i], relabelFromStart: false,
    }));
    const out = runSim(dice, obstacles);
    out.tracks.forEach((tr, i) => { tr.start = dice[i].release; tr.glideDur = K.HOP_GLIDE_TIME; });
    const flat = out.upDot.every((d) => d >= 0.9);
    if (!best || flat) best = out;
    if (flat) break;
  }
  best.ms = performance.now() - t0;
  best.duration = Math.max(...best.tracks.map((t) => t.start + t.endT));
  return best;
}
