// Aleator 3D table – particles (pixel squares / dithered puffs as GL points), felt shock rings, the lit material.
import { THREE } from './vendor/vendor.js';

// ---------------------------------------------------------------- lit material
/**
 * MeshLambert with the UE table's trick: colour = base * lit (lamp share), emissive = base * amb (flat ambient, so
 * shadows are a dark tint and palette tones survive). With a map / vertex colours the emissive follows them too.
 * die: adds tint / flash / glow / dissolve / ghost uniforms (material.userData.u).
 */
export function litMaterial({ base = '#ffffff', lit = 0.6, amb = 0.5, map = null, vertexColors = false, die = false, side } = {}) {
  const b = new THREE.Color(base);
  const m = new THREE.MeshLambertMaterial({ color: b.clone().multiplyScalar(lit), emissive: b.clone().multiplyScalar(amb), map, vertexColors, side: side || THREE.FrontSide });
  const u = {
    uTint: { value: new THREE.Vector4(0, 0, 0, 0) }, uFlash: { value: 0 }, uGlow: { value: new THREE.Vector4(0, 0, 0, 0) },
    uDissolve: { value: 0 }, uGhost: { value: 1 }, uSeed: { value: Math.random() * 100 },
    uBurn1: { value: new THREE.Color('#FFE8A0') }, uBurn2: { value: new THREE.Color('#FE5F55') },
  };
  m.userData.u = u;
  m.userData.base = b; m.userData.lit = lit; m.userData.amb = amb;
  m.onBeforeCompile = (sh) => {
    let f = sh.fragmentShader;
    // emissive follows the map / vertex colour (divide out the lit factor in 'diffuse')
    f = f.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance = emissive * diffuseColor.rgb / max(diffuse, vec3(0.0001));');
    if (die) {
      Object.assign(sh.uniforms, u);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vLocal;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvLocal = position;');
      f = f.replace('#include <common>', `#include <common>
varying vec3 vLocal;
uniform vec4 uTint; uniform float uFlash; uniform vec4 uGlow; uniform float uDissolve; uniform float uGhost; uniform float uSeed;
uniform vec3 uBurn1; uniform vec3 uBurn2;
float h3(vec3 p) { return fract(sin(dot(p + uSeed, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }`)
        .replace('#include <opaque_fragment>', `
  float dn = h3(floor(vLocal / 2.0 + 0.5));
  if (uDissolve > 0.0) {
    if (dn < uDissolve * 1.15 - 0.05) discard;
    if (dn < uDissolve * 1.15 + 0.08) outgoingLight = mix(uBurn1, uBurn2, clamp((uDissolve * 1.15 + 0.08 - dn) / 0.13, 0.0, 1.0));
  }
  outgoingLight = mix(outgoingLight, uTint.rgb, uTint.a);
  outgoingLight += uGlow.rgb * uGlow.a;
  outgoingLight = mix(outgoingLight, vec3(1.0), clamp(uFlash, 0.0, 1.0));
  diffuseColor.a *= uGhost;
#include <opaque_fragment>`);
    }
    sh.fragmentShader = f;
  };
  m.customProgramCacheKey = () => (die ? 'aleator-die' : 'aleator-lit');
  return m;
}

// ---------------------------------------------------------------- particles
const PVERT = `
attribute float size; attribute vec4 rgba; attribute float shape;
uniform float uScale;
varying vec4 vC; varying float vShape;
void main() {
  vC = rgba; vShape = shape;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  gl_PointSize = max(1.0, floor(size * uScale + 0.5));
}`;
const PFRAG = `
varying vec4 vC; varying float vShape;
float bayer(vec2 p) {
  vec2 q = mod(floor(p), 4.0);
  int i = int(q.x + q.y * 4.0);
  float m[16];
  m[0]=0.;m[1]=8.;m[2]=2.;m[3]=10.;m[4]=12.;m[5]=4.;m[6]=14.;m[7]=6.;m[8]=3.;m[9]=11.;m[10]=1.;m[11]=9.;m[12]=15.;m[13]=7.;m[14]=13.;m[15]=5.;
  for (int k = 0; k < 16; k++) if (k == i) return (m[k] + 0.5) / 16.0;
  return 0.5;
}
void main() {
  vec2 pc = gl_PointCoord * 2.0 - 1.0;
  float a = vC.a;
  if (vShape > 0.5) {
    float r = length(pc);
    if (r > 1.0) discard;
    if (vShape > 1.5) a *= 1.0 - r * 0.6;        // smoke: thinner toward the edge
  }
  if (vShape > 2.5) { if (abs(pc.x) + abs(pc.y) > 1.0) discard; }   // diamond (spark)
  if (a < bayer(gl_FragCoord.xy)) discard;    // dithered alpha: hard pixels, no sorting
  gl_FragColor = vec4(vC.rgb, 1.0);
}`;

export const SHAPE = { square: 0, round: 1, smoke: 2, spark: 3 };

export class Particles {
  constructor(max) {
    this.max = max;
    const n = max;
    this.pos = new Float32Array(n * 3); this.vel = new Float32Array(n * 3);
    this.age = new Float32Array(n); this.life = new Float32Array(n).fill(0);
    this.s0 = new Float32Array(n); this.s1 = new Float32Array(n);
    this.col = new Float32Array(n * 4); this.grav = new Float32Array(n); this.drag = new Float32Array(n);
    this.shape = new Float32Array(n); this.mode = new Uint8Array(n);   // mode 0 fade+grow, 1 confetti shrink (1-k^2), 2 no fade
    this.alive = 0;
    this.gPos = new Float32Array(n * 3); this.gCol = new Float32Array(n * 4); this.gSize = new Float32Array(n); this.gShape = new Float32Array(n);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.gPos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('rgba', new THREE.BufferAttribute(this.gCol, 4).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('size', new THREE.BufferAttribute(this.gSize, 1).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('shape', new THREE.BufferAttribute(this.gShape, 1).setUsage(THREE.DynamicDrawUsage));
    g.setDrawRange(0, 0);
    this.geo = g;
    this.mat = new THREE.ShaderMaterial({ vertexShader: PVERT, fragmentShader: PFRAG, uniforms: { uScale: { value: 4 } }, depthWrite: false, depthTest: true, transparent: false });
    this.points = new THREE.Points(g, this.mat);
    this.points.frustumCulled = false;
    this.points.renderOrder = 5;
    this.next = 0;
  }
  /** p: { x, y, z, vx, vy, vz, life, s0, s1, r, g, b, a, grav, drag, shape, mode } */
  spawn(p) {
    let i = -1;
    for (let k = 0; k < this.max; k++) { const j = (this.next + k) % this.max; if (this.life[j] <= 0) { i = j; break; } }
    if (i < 0) return -1;
    this.next = (i + 1) % this.max;
    this.pos.set([p.x, p.y, p.z], i * 3); this.vel.set([p.vx || 0, p.vy || 0, p.vz || 0], i * 3);
    this.age[i] = 0; this.life[i] = p.life; this.s0[i] = p.s0; this.s1[i] = p.s1 == null ? p.s0 : p.s1;
    this.col.set([p.r, p.g, p.b, p.a == null ? 1 : p.a], i * 4);
    this.grav[i] = p.grav || 0; this.drag[i] = p.drag || 0; this.shape[i] = p.shape || 0; this.mode[i] = p.mode || 0;
    return i;
  }
  clear() { this.life.fill(0); }
  update(dt) {
    let n = 0;
    for (let i = 0; i < this.max; i++) {
      if (this.life[i] <= 0) continue;
      this.age[i] += dt;
      if (this.age[i] >= this.life[i]) { this.life[i] = 0; continue; }
      const k = this.age[i] / this.life[i], i3 = i * 3;
      const dr = Math.exp(-this.drag[i] * dt);
      this.vel[i3] *= dr; this.vel[i3 + 2] *= dr; this.vel[i3 + 1] = this.vel[i3 + 1] * dr + this.grav[i] * dt;
      this.pos[i3] += this.vel[i3] * dt; this.pos[i3 + 1] += this.vel[i3 + 1] * dt; this.pos[i3 + 2] += this.vel[i3 + 2] * dt;
      if (this.pos[i3 + 1] < 0.2 && this.vel[i3 + 1] < 0) { this.pos[i3 + 1] = 0.2; this.vel[i3 + 1] *= -0.3; this.vel[i3] *= 0.6; this.vel[i3 + 2] *= 0.6; }
      let size, a = this.col[i * 4 + 3];
      if (this.mode[i] === 1) size = this.s0[i] * (1 - k * k);
      else { size = this.s0[i] + (this.s1[i] - this.s0[i]) * k; if (this.mode[i] === 0) a *= 1 - k * k; }
      this.gPos[n * 3] = this.pos[i3]; this.gPos[n * 3 + 1] = this.pos[i3 + 1]; this.gPos[n * 3 + 2] = this.pos[i3 + 2];
      this.gCol[n * 4] = this.col[i * 4]; this.gCol[n * 4 + 1] = this.col[i * 4 + 1]; this.gCol[n * 4 + 2] = this.col[i * 4 + 2]; this.gCol[n * 4 + 3] = a;
      this.gSize[n] = size; this.gShape[n] = this.shape[i];
      n++;
    }
    this.alive = n;
    this.geo.setDrawRange(0, n);
    for (const name of ['position', 'rgba', 'size', 'shape']) { const at = this.geo.getAttribute(name); at.needsUpdate = true; at.clearUpdateRanges && at.clearUpdateRanges(); }
  }
}

// ---------------------------------------------------------------- felt rings (thump ripple, cup slam)
export class Rings {
  constructor(n) {
    this.items = [];
    this.group = new THREE.Group();
    const geo = new THREE.RingGeometry(0.82, 1, 28, 1);
    geo.rotateX(-Math.PI / 2);
    for (let i = 0; i < n; i++) {
      const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false }));
      m.visible = false; m.renderOrder = 4;
      this.group.add(m);
      this.items.push({ m, t: 0, life: 0, size: 1 });
    }
  }
  spawn(pos, colour, size, life, alpha = 0.35) {
    const it = this.items.find((r) => r.life <= 0) || this.items[0];
    it.m.position.copy(pos); it.m.material.color.set(colour); it.t = 0; it.life = life; it.size = size; it.alpha = alpha; it.m.visible = true;
  }
  update(dt) {
    for (const r of this.items) {
      if (r.life <= 0) continue;
      r.t += dt;
      const k = r.t / r.life;
      if (k >= 1) { r.life = 0; r.m.visible = false; continue; }
      const e = 1 - Math.pow(1 - k, 3);
      r.m.scale.setScalar(Math.max(0.01, r.size * 0.5 * (0.15 + 0.85 * e)));
      r.m.material.opacity = r.alpha * (1 - k);
    }
  }
}
