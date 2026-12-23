import * as THREE from 'three';
import { TYPES } from './goblins.js';
import models from './enemyMeshes.js';
import { HIGH, RISE, ease, girth, ledge, route, step } from './walk.js';

const R = (a, b) => a + Math.random() * (b - a);
const variants = { herbst: 'kobold', eis: 'kobold', glut: 'skelett', geist: 'schleim', wampeB: 'wampe' };
const rows = ['schlurf', 'wampe', 'kobold', 'skelett', 'mumie', 'schleim', 'wampeB', 'herbst', 'eis', 'glut', 'geist'];
const colors = ['#438e3e','#667e32','#358453','#e5ccb0','#cfaf74','#57da16','#cb7733','#bf602a','#679ac0','#dbb495','#489ee9'];
const hits = [
  ['head',0,.17,.035,.203,1], ['body',0,.43,0,.235], ['body',0,.17,0,.219],
  ...['l','r'].flatMap(s => [['l'+s,0,-.17,0,.154],['k'+s,0,-.13,0,.147],['k'+s,0,-.355,0,.13],
    ['a'+s,0,-.17,0,.13],['e'+s,0,-.18,.042,.125],['e'+s,0,-.413,.105,.106]])
];
export const SKINS = Object.fromEntries(rows.map((key,row) => {
  const model = variants[key] || key, blob = model === 'schleim';
  const gibs = [colors[row], '#322522', colors[row], '#e7d2ab', colors[row]];
  return [key, { model, row, gibs, blob, bar: blob ? 1.17 : 2.08, mid: blob ? .42 : 1,
    hits: blob ? [['head',0,.17,0,.326,1],['body',0,-.12,0,.444]] : hits, ...TYPES[key] }];
}));
const V = new THREE.Vector3();
export const BIOME_SKIN = { wald: 'kobold', nacht: 'kobold', herbst: 'herbst', wueste: 'mumie', schnee: 'eis', gruft: 'skelett', kristall: 'geist', vulkan: 'glut', himmel: 'schleim' };

let atlas;
function paint() {
  if (!atlas) {
    atlas = typeof document === 'undefined' ? new THREE.Texture() :
      new THREE.TextureLoader().load(new URL('./enemyAtlas.png', import.meta.url).href);
    atlas.colorSpace = THREE.SRGBColorSpace;
    atlas.magFilter = THREE.NearestFilter;
    atlas.minFilter = THREE.LinearMipmapLinearFilter;
  }
  return new THREE.MeshLambertMaterial({ map: atlas, color: new THREE.Color().setScalar(1.42),
    emissive: 0xffffff, emissiveIntensity: 0 });
}

// Andere Hautfarbe: ersetzt nur, was der gemalten Haut ähnelt. Augen, Zähne und Kleidung bleiben. HAUT: gemalte Farbe je Reihe im Atlas
const HAUT = [[59,126,55],[91,112,44],[47,117,74],[200,178,153],[137,116,77],[78,195,20],[179,105,44],[170,85,37],[92,137,168],[191,157,129],[64,141,209]].map(c => new THREE.Color().setRGB(...c.map(v => v / 255), THREE.SRGBColorSpace));
export function dye(mat, { hide, row }) {
  if (!hide) return; const a = HAUT[row], v = new THREE.Vector3(a.r, a.g, a.b), want = new THREE.Color(hide).multiplyScalar(1 / v.length()); v.normalize();
  mat.customProgramCacheKey = () => 'haut'; mat.onBeforeCompile = s => { s.uniforms.hautA = { value: v }; s.uniforms.hautB = { value: want };
    s.fragmentShader = 'uniform vec3 hautA,hautB;\n' + s.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
#ifdef USE_MAP
{ vec3 q = sampledDiffuseColor.rgb; float n = length(q); diffuseColor.rgb = mix(diffuseColor.rgb, diffuse * hautB * n, smoothstep(.88, .97, dot(q, hautA) / max(n, 1e-4))); }
#endif`); };
}

// Joint positions are absolute in the rest pose. Each vertex follows up to two joints.
const cache = new Map();
function geometry({ model, row }) {
  if (cache.has(row)) return cache.get(row);
  const [, vertices, indices] = models[model];
  const geo = new THREE.BufferGeometry().setIndex(indices);
  const pos = [], normal = [], uv = [], joints = [], weights = [];
  for (const [x,y,z,nx,ny,nz,u,v,a,b,w] of vertices) {
    pos.push(x/1000,y/1000,z/1000);
    normal.push(nx/1000,ny/1000,nz/1000);
    uv.push(u/5120, 1-(row+v/1280)/rows.length);
    joints.push(a,b,0,0);
    weights.push(1-w/100,w/100,0,0);
  }
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos,3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normal,3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv,2));
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(joints,4));
  geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(weights,4));
  cache.set(row,geo);
  return geo;
}

function rig(enemy) {
  const mesh = new THREE.SkinnedMesh(geometry(enemy.skin), enemy.mat);
  mesh.castShadow = true;
  mesh.frustumCulled = false;
  const origins = {};
  const bones = models[enemy.skin.model][0].map(([name,parent,x,y,z]) => {
    const bone = enemy.j[name] = new THREE.Bone();
    bone.name = name;
    origins[name] = new THREE.Vector3(x,y,z);
    bone.position.copy(origins[name]);
    if (parent) bone.position.sub(origins[parent]);
    (enemy.j[parent] || mesh).add(bone);
    return bone;
  });
  mesh.bind(new THREE.Skeleton(bones));
  enemy.g.add(mesh);
  return mesh;
}
// Rückstoß in m/s, höchstens. Neun Schrotkugeln auf einmal gaben fast 100 m/s, das sah wie ein Teleport aus.
export const KNOCK = 20, TOP = 24;
// Trefferzonen im Verhältnis zu den Maßen in hits: zusammen so groß wie das sichtbare Modell, nicht größer. Beschießbare Teile (Laterne, Ballon) bleiben voll.
export const FIT = .88;
export class Enemy {
  constructor(scene, x, y, z, hp, skin = 'kobold') { this.scene = scene; this.skin = SKINS[skin] || SKINS.kobold; this.blob = !!this.skin.blob; this.p = { x, y, z }; this.hp = this.max = hp; this.ghost = hp; this.g = new THREE.Group(); this.mat = paint(); this.j = {}; this.mesh = rig(this); const K = this.skin; this.g.rotation.order = 'YXZ'; this.rad = K.rad || .75; this.reach = K.reach || 1.9; this.kb = K.kb ?? 1; this.trip = 0; this.fall = 0; this.bl = this.bv = this.bs = this.bw = 0; this.go = 0; this.air = false; this.fresh = true; scene.add(this.g); this.t = R(0, 9); this.age = 0; this.kx = this.kz = this.vy = 0; this.mx = this.mz = this.oy = 0; this.flash = 0; this.sq = 0; this.sv = 0; this.hx = 0; this.hv = 0; this.stun = 0; this.st = 'chase'; this.tm = 0; this.sp = R(...(K.sp || [2.6, 3.1])); this.yaw = 0; this.g.scale.setScalar(.01); this.side = Math.random() < .5 ? -1 : 1; }
  // Strahl gegen Kopf und Körper
  spheres() { this.g.updateMatrixWorld(true); return this.skin.hits.map(([k, x, y, z, r, head, part]) => { V.set(x, y, z).applyMatrix4(this.j[k].matrixWorld); return { x: V.x, y: V.y, z: V.z, r: r * (this.skin.big || 1) * (part ? 1 : FIT), head: !!head, part }; }); }
  // Zielpunkt für Vorführung und Test: [Punkt, Radius]
  aim(head) { const s = this.spheres().find(q => q.head === !!head); return [s, s.r]; }
  // Ohne pad und far: genauer Treffer. Sonst Zielhilfe für knappe Fehlschüsse: seitlich pad Meter breiter, dazu far Meter
  // pro Meter Entfernung (nach oben und unten halb so viel). Der Kopf bekommt 60 %, getroffen wird die Kugel, die am nächsten liegt.
  // t: Strecke, side: Versatz vom Strahl zum Modell, gap: Abstand vom Fadenkreuz (Winkel)
  ray(o, d, pad = 0, far = 0) {
    const cx = this.p.x - o.x, cy = this.p.y + this.skin.mid - o.y, cz = this.p.z - o.z, along = cx * d.x + cy * d.y + cz * d.z, size = 2.6 * (this.skin.big || 1), lim = size + pad + far * Math.max(0, along);
    if (along < -size || cx * cx + cy * cy + cz * cz - along * along > lim * lim) return null;
    if (!pad && !far) { let h = 1e9, b = 1e9, part = 0, pt = 1e9; for (const s of this.spheres()) { const x = o.x - s.x, y = o.y - s.y, z = o.z - s.z, B = x * d.x + y * d.y + z * d.z, q = B * B - (x * x + y * y + z * z - s.r * s.r); if (q < 0) continue; const t = -B - Math.sqrt(q); if (t > 0 && s.part && t < pt) { pt = t; part = s.part; } if (t > 0) s.head ? h = Math.min(h, t) : b = Math.min(b, t); } const side = { x: 0, y: 0, z: 0 }; if (part && pt <= Math.min(h, b)) return { t: pt, head: false, part, side, gap: 0 }; if (h < 1e8 && h < b + .04) return { t: h, head: true, side, gap: 0 }; return b < 1e8 ? { t: b, head: false, side, gap: 0 } : null; }
    const l = Math.hypot(d.x, d.z) || 1, sx = -d.z / l, sz = d.x / l, ux = -sz * d.y, uy = l, uz = sx * d.y; let best = null;
    for (const s of this.spheres()) {
      const x = o.x - s.x, y = o.y - s.y, z = o.z - s.z, t = -(x * d.x + y * d.y + z * d.z); if (t <= 0) continue;
      const u = x * sx + z * sz, v = x * ux + y * uy + z * uz, k = s.head ? .6 : 1, mh = (pad + far * t) * k, mv = far * t * .5 * k, w = Math.max(-mh, Math.min(mh, u)), q = Math.max(-mv, Math.min(mv, v)), rest = s.r * s.r - (u - w) ** 2 - (v - q) ** 2;
      if (rest < 0) continue; const gap = Math.max(0, Math.hypot(u, v) - s.r) / t; if (best && gap >= best.gap) continue;
      best = { t: t - Math.sqrt(rest), head: s.head, part: s.part, gap, side: { x: -sx * w - ux * q, y: -uy * q, z: -sz * w - uz * q } };
    }
    return best;
  }
  react(d, power, head) { this.flash = .05 + power * .03; const m = this.kb; this.kx += d.x * (2 + power * 9) * m; this.kz += d.z * (2 + power * 9) * m; if (power > .7 && m > .5) this.vy = 3 + power * 2.5; this.bv += 7 + power * 9; this.bw += R(-9, 9); if (this.go > .5 && power > .4 && Math.random() < this.skin.stumble) this.tumble(); this.sv -= 5 + power * 9; this.hv -= (head ? 20 : 6) * (1 + power); this.stun = Math.max(this.stun, .08 + power * .4); if (power > .3 && this.st === 'wind') { this.st = 'chase'; this.tm = 0; } }
  tumble() { if (this.trip > 0) return; this.trip = 1.25; this.st = 'chase'; const s = Math.sin(this.yaw), c = Math.cos(this.yaw); this.kx += s * 6; this.kz += c * 6; }
  // Wurf nach oben: hilflos, bis der Boden kommt
  toss(up, x = 0, z = 0) { this.vy = up; this.climb = 0; this.kx += x; this.kz += z; this.stun = Math.max(this.stun, .9); this.bv += 12; this.trip = Math.min(this.trip, 0); if (this.st !== 'chase') { this.st = 'chase'; this.tm = 0; } this.drop?.(); }
  // Entscheidet, wohin der Gegner will und wann er schlägt. Eigene Verhalten stehen in foes.js.
  think(dt, pl, d, dx, dz, mode, onAtk) {
    let mv = 0, vx = 0, vz = 0; if (mode === 'angriff') { if (this.st === 'chase' && d > this.reach) { mv = 1; vx = dx / d * this.sp; vz = dz / d * this.sp; } else this.melee(dt, pl, d, onAtk); } else { this.st = 'chase'; if (mode === 'seitlich') { mv = 1; if (Math.random() < dt * .35) this.side *= -1; vx = dz / d * 2.8 * this.side; vz = -dx / d * 2.8 * this.side; } }
    return [mv, vx, vz]; }
  // Ausholen, zuschlagen, kurz verschnaufen
  melee(dt, pl, d, onAtk) { if (this.st === 'chase') { this.st = 'wind'; this.tm = .5; } if (this.st === 'wind' && (this.tm -= dt) <= 0) { this.st = 'rec'; this.tm = .7; if (d < this.reach + .8 && Math.abs(pl.y - this.p.y) < (this.hitY || 1.8)) onAtk(this); } else if (this.st === 'rec' && (this.tm -= dt * (this.pace || 1)) <= 0) this.st = 'chase'; }
  update(dt, pl, world, mode, all, onAtk) { this.trip -= dt; this.age += dt; this.t += dt; this.stun -= dt; const p = this.p, dx = pl.x - p.x, dz = pl.z - p.z, d = Math.hypot(dx, dz) || 1; let mv = 0, vx = 0, vz = 0; if (this.trip <= 0) { const f = this.way && d > 5 ? this.way : pl, a = Math.atan2(f.x - p.x, f.z - p.z) - this.yaw; const w = Math.atan2(Math.sin(a), Math.cos(a)), lim = (this.skin.turn || 99) * dt; this.yaw += this.aimed ? Math.max(-lim, Math.min(lim, w * (1 - Math.exp(-7 * dt)))) : w; this.aimed = true; }
    if (this.age > .45 && this.stun <= 0 && this.trip <= 0) { [mv, vx, vz] = this.think(dt, pl, d, dx, dz, mode, onAtk, world, all); }
    // Um Abgründe und zu hohe Wände herum: die gewünschte Richtung wird zum nächsten Wegpunkt gedreht. Wer weit weg ist, rennt.
    const go = mv && mode === 'angriff' && !this.run && vx * dx + vz * dz > .3 * d * Math.hypot(vx, vz), q = go && d > 2.5 ? route(this, world, pl, dt) : null; if (!go) this.way = null; if (q) { const x = q.x - p.x, z = q.z - p.z, l = (Math.hypot(x, z) || 1) * d, c = (dx * x + dz * z) / l, s = (dx * z - dz * x) / l; [vx, vz] = [vx * c - vz * s, vx * s + vz * c]; }
    if (go && d > 17 && !this.boss) { const k = 1 + Math.min(1.1, (d - 17) / 7); vx *= k; vz *= k; this.t += dt * (k - 1) * .6; }
    const lw = Math.hypot(vx, vz) || 1, wx = vx / lw, wz = vz / lw; world.stunts?.enemy(this, dt); this.gong = (this.gong || 0) - dt; this.soak = (this.soakT = (this.soakT || 0) - dt) > 0 ? .45 : 1;
    for (const o of all) if (o !== this) { const a = p.x - o.p.x, b = p.z - o.p.z, l = Math.hypot(a, b); const m = this.rad + o.rad; if (l < m && l > .01) { vx += a / l * (m - l) * 6; vz += b / l * (m - l) * 6; } }
    // Weich anlaufen, bremsen und ausweichen, damit die Bewegung vorhersehbar bleibt
    { const q = 1 - Math.exp(-(this.iced ? 1.6 : 6) * dt); this.mx += (vx - this.mx) * q; this.mz += (vz - this.mz) * q; vx = this.mx; vz = this.mz; }
    { const m = this.rad + .75; if (d < m && Math.abs(pl.y - p.y) < 2) { vx -= dx / d * (m - d) * 12; vz -= dz / d * (m - d) * 12; } }
    this.go += ((mv ? 1 : 0) - this.go) * Math.min(1, dt * 9); { const l = Math.hypot(this.kx, this.kz); if (l > KNOCK) { this.kx *= KNOCK / l; this.kz *= KNOCK / l; } } vx += this.kx; vz += this.kz; const k = Math.exp(-7 * dt); this.kx *= k; this.kz *= k;     // Gehen, an Wänden entlang und um Bäume herum. Vor einer Wand klettert er erst ganz hinauf und tritt dann über die Kante.
    { const l = Math.hypot(vx, vz); if (l > TOP) { vx *= TOP / l; vz *= TOP / l; } } const r = girth(this), x0 = p.x, z0 = p.z, hit = step(world, p, vx * dt, vz * dt, { r, up: this.climb > 0, side: this.side }); this.climb = (this.climb || 0) - dt; this.flip = (this.flip || 0) - dt; this.bump = false;
    if (hit && !hit.tree) { if (this.flip <= 0) { this.side *= -1; this.flip = .8; } if (mode === 'angriff' && mv && this.stun <= 0 && !hit.pit) { const top = Math.max(world.heightAt(p.x + wx * r, p.z + wz * r), world.heightAt(p.x + wx * (r + .4), p.z + wz * (r + .4))) - p.y; this.bump = !!this.run && top > 1.2; if (top > .05 && top < HIGH && !this.bump) { this.vy = 0; p.y += Math.min(RISE * dt, top + .03); this.climb = .15; } } }
    // Boden: kleine Stufen gleicht oy aus, große Unterschiede werden gegangen, nie übersprungen
    const h = world.heightAt(p.x, p.z), y0 = p.y, low = this.vy <= 0 && this.vy > -.5 && this.climb <= 0 && !this.air, hang = this.climb <= 0 && this.vy <= 0 && p.y - h > .45 && ledge(world, p, r); if (hang) this.vy = 0; else if (this.climb <= 0) this.vy -= 24 * dt * (this.light || 1); p.y += this.vy * dt;
    if (p.y < h || (low && p.y - h < .4)) { const fell = this.vy < -3; if (this.vy < -5) this.bv += 8; p.y = h - y0 > .8 ? y0 + Math.min(9 * dt, h - y0) : h; this.vy = 0; if (!fell && Math.abs(p.y - y0) > .1 + 1.2 * Math.hypot(p.x - x0, p.z - z0)) this.oy = Math.max(-.4, Math.min(.4, this.oy + y0 - p.y)); } this.oy *= Math.exp(-12 * dt); this.air = p.y > h + .5 && this.climb <= 0 && !hang; ease(world, p, dt, this.climb > 0 ? r * .8 : r); this.padT = (this.padT || 0) - dt; const pad = p.y <= h && this.padT <= 0 && world.padAt?.(p.x, p.z); if (pad) { this.padT = 1.5; const k = .6 + .35 * Math.min(1, this.kb); this.vy = pad.up * k; this.kx += pad.dx * pad.f * 1.5 * k; this.kz += pad.dz * pad.f * 1.5 * k; this.stun = Math.max(this.stun, .5); this.bv += 12; }
    // Bauchfeder, bekommt bei jedem Schritt einen kleinen Schubs
    this.bv += (-this.bl * 190 - this.bv * 6.5 + Math.sin(this.t * 14) * 16 * this.go) * dt; this.bl = Math.max(-.7, Math.min(.8, this.bl + this.bv * dt)); this.bw += (-this.bs * 150 - this.bw * 6) * dt; this.bs = Math.max(-1, Math.min(1, this.bs + this.bw * dt));
    this.sv += (-this.sq * 420 - this.sv * 17) * dt; this.sq += this.sv * dt; this.sq = Math.max(-.45, Math.min(.35, this.sq)); this.hv += (-this.hx * 260 - this.hv * 13) * dt; this.hx = Math.max(-.9, Math.min(.6, this.hx + this.hv * dt)); this.ghost += (this.hp - this.ghost) * Math.min(1, dt * 5); }
  // Flash und Pose laufen in Echtzeit. oy gleicht Stufen aus, damit der Körper nicht springt
  pose(rdt) { this.flash -= rdt; this.mat.emissiveIntensity = this.flash > 0 ? 1.1 : 0; const a = this.age < .45 ? Math.max(.01, 1 + Math.sin(this.age / .45 * Math.PI) * .35 - (1 - this.age / .45) ** 2) : 1, t = this.t, w = Math.sin(t * 7.5), c = Math.cos(t * 7.5), j = this.j, run = this.stun > 0 ? .1 : 1, B = this.blob, hop = Math.abs(w); this.g.position.set(this.p.x, this.p.y + this.oy, this.p.z); this.g.rotation.y = this.yaw; const wob = B ? w * .07 : 0; this.g.scale.set(a * (1 - this.sq * .6 - wob), a * (1 + this.sq + wob), a * (1 - this.sq * .6 - wob));
    const K = this.skin; if (K.pose) { const T = this.trip, fall = this.fall = T > 0 ? Math.min(1, (1.25 - T) * 6, T * 4) : 0, s = K.scale || 1; this.g.scale.multiplyScalar(s); this.g.rotation.x = fall * 1.3; this.g.position.y += fall * .32; const W = this.st === 'wind' ? Math.min(1, (.5 - this.tm) * 5) : 0, rec = this.st === 'rec' ? Math.max(0, Math.min(1, (this.tm - .2) * 2.6)) : 0; K.pose(this, j, { t, w: Math.sin(t * K.step), c: Math.cos(t * K.step), go: this.go * run, wind: W, rec, fall }); return; }
    const wind = this.st === 'wind', strike = this.st === 'rec' && this.tm > .45;
    const stride = this.go * run;
    if (!B) {
      j.ll.rotation.x = w * .62 * stride; j.lr.rotation.x = -w * .62 * stride;
      j.kl.rotation.x = .08 + Math.max(0, -c) * .93 * stride;
      j.kr.rotation.x = .08 + Math.max(0, c) * .93 * stride;
    }
    const lift = wind ? -2.35 : strike ? -1.08 : B ? -.4 : -.18;
    j.al.rotation.x = lift - w * .49 * stride; j.ar.rotation.x = lift + w * .49 * stride;
    j.el.rotation.x = j.er.rotation.x = B ? -.12 : -.29;
    j.body.rotation.x = this.hx * .4 + (B ? 0 : .12);
    j.body.position.y = (B ? .32 : .875) + hop * (B ? .088 : .035) * stride;
    j.head.rotation.x = this.hx - (B ? 0 : .1);
    j.head.rotation.z = Math.sin(t * 5) * .05;
  }
  remove() { this.mesh.skeleton.dispose(); this.scene.remove(this.g); this.mat.dispose(); }
}


