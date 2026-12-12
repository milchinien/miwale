// Aleator 3D table – procedural meshes (port of UE AleatorTableMeshes): bevelled die, tray as a "UI box in 3D", cup,
// chain link, desk lamp, coins, chips, cards, light cone. Flat-shaded, vertex-coloured, chunky (reads well at low res).
import { THREE } from './vendor/vendor.js';
import * as K from './layout.js';
import { FACES } from './sim.js';

const V3 = THREE.Vector3;

/** Small geometry builder: flat triangles with per-vertex colour and uv. */
export class Geo {
  constructor() { this.p = []; this.n = []; this.c = []; this.uv = []; }
  tri(a, b, c, col, uvs, outward) {
    let B = b, C = c, ub = uvs && uvs[1], uc = uvs && uvs[2];
    const n = new V3().subVectors(b, a).cross(new V3().subVectors(c, a));
    const ref = outward || new V3().add(a).add(b).add(c);
    if (n.dot(ref) < 0) { B = c; C = b; ub = uvs && uvs[2]; uc = uvs && uvs[1]; n.negate(); }
    n.normalize();
    for (const [v, u] of [[a, uvs && uvs[0]], [B, ub], [C, uc]]) {
      this.p.push(v.x, v.y, v.z); this.n.push(n.x, n.y, n.z);
      const cc = typeof col === 'function' ? col(n) : col;
      this.c.push(cc.r, cc.g, cc.b);
      this.uv.push(u ? u[0] : 0, u ? u[1] : 0);
    }
  }
  quad(a, b, c, d, col, uvs, outward) {
    this.tri(a, b, c, col, uvs && [uvs[0], uvs[1], uvs[2]], outward);
    this.tri(a, c, d, col, uvs && [uvs[0], uvs[2], uvs[3]], outward);
  }
  /** Axis-aligned box; col(normal) -> THREE.Color. */
  box(min, max, col, skipBottom) {
    const [x0, y0, z0] = [min.x, min.y, min.z], [x1, y1, z1] = [max.x, max.y, max.z];
    const P = (x, y, z) => new V3(x, y, z);
    const ctr = new V3().addVectors(min, max).multiplyScalar(0.5);
    const out = (n) => n;
    this.quad(P(x0, y1, z0), P(x1, y1, z0), P(x1, y1, z1), P(x0, y1, z1), col, null, out(new V3(0, 1, 0)));
    if (!skipBottom) this.quad(P(x0, y0, z0), P(x1, y0, z0), P(x1, y0, z1), P(x0, y0, z1), col, null, new V3(0, -1, 0));
    this.quad(P(x0, y0, z1), P(x1, y0, z1), P(x1, y1, z1), P(x0, y1, z1), col, null, new V3(0, 0, 1));
    this.quad(P(x0, y0, z0), P(x1, y0, z0), P(x1, y1, z0), P(x0, y1, z0), col, null, new V3(0, 0, -1));
    this.quad(P(x1, y0, z0), P(x1, y1, z0), P(x1, y1, z1), P(x1, y0, z1), col, null, new V3(1, 0, 0));
    this.quad(P(x0, y0, z0), P(x0, y1, z0), P(x0, y1, z1), P(x0, y0, z1), col, null, new V3(-1, 0, 0));
    void ctr;
  }
  /** Ring band of a lathe between (r0, y0) and (r1, y1), flat facets; inward = normals toward the axis. */
  band(r0, y0, r1, y1, seg, col, inward, phase = 0) {
    for (let i = 0; i < seg; i++) {
      const a0 = phase + (i / seg) * Math.PI * 2, a1 = phase + ((i + 1) / seg) * Math.PI * 2;
      const P = (r, y, a) => new V3(Math.cos(a) * r, y, Math.sin(a) * r);
      const am = (a0 + a1) / 2, o = new V3(Math.cos(am), 0, Math.sin(am));
      if (inward) o.negate();
      const cc = typeof col === 'function' ? col(i) : col;
      this.quad(P(r0, y0, a0), P(r0, y0, a1), P(r1, y1, a1), P(r1, y1, a0), cc, null, o);
    }
  }
  /** Flat disc (cap) at height y facing up (or down). */
  disc(r, y, seg, col, down, phase = 0) {
    const c = new V3(0, y, 0);
    for (let i = 0; i < seg; i++) {
      const a0 = phase + (i / seg) * Math.PI * 2, a1 = phase + ((i + 1) / seg) * Math.PI * 2;
      this.tri(c, new V3(Math.cos(a0) * r, y, Math.sin(a0) * r), new V3(Math.cos(a1) * r, y, Math.sin(a1) * r), col, null, new V3(0, down ? -1 : 1, 0));
    }
  }
  /** Flat annulus at height y facing up. */
  annulus(r0, r1, y, seg, col, phase = 0) {
    for (let i = 0; i < seg; i++) {
      const a0 = phase + (i / seg) * Math.PI * 2, a1 = phase + ((i + 1) / seg) * Math.PI * 2;
      const P = (r, a) => new V3(Math.cos(a) * r, y, Math.sin(a) * r);
      this.quad(P(r0, a0), P(r1, a0), P(r1, a1), P(r0, a1), col, null, new V3(0, 1, 0));
    }
  }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.computeBoundingSphere(); g.computeBoundingBox();
    return g;
  }
}

export const col = (hex) => new THREE.Color(hex);

// ---------------------------------------------------------------- die
// Atlas 128 x 64: 4 x 2 cells of 32 px; cells 0-5 = faces (local face k), cell 6 = edge colour (bevels).
export const ATLAS_W = 128, ATLAS_H = 64;
function cellUV(k, s, t) {
  const colI = k % 4, row = (k / 4) | 0;
  const u0 = colI * 32 + 0.5, u1 = colI * 32 + 31.5, vTop = row * 32 + 0.5, vBot = row * 32 + 31.5;
  const u = (u0 + ((s + 1) / 2) * (u1 - u0)) / ATLAS_W;
  const yPix = vBot - ((t + 1) / 2) * (vBot - vTop);   // t = +1 -> image top
  return [u, 1 - yPix / ATLAS_H];
}
let DIE_GEO = null;
export function dieGeometry() {
  if (DIE_GEO) return DIE_GEO;
  const h = K.DIE_H, a = h - K.BEVEL, g = new Geo(), white = col('#ffffff');
  const F = FACES.map((f) => ({ n: new V3(...f.n), r: new V3(...f.r), u: new V3(...f.u) }));
  const corner = (k, s, t) => F[k].n.clone().multiplyScalar(h).addScaledVector(F[k].r, s * a).addScaledVector(F[k].u, t * a);
  // faces
  F.forEach((f, k) => {
    const pts = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
    g.quad(...pts.map(([s, t]) => corner(k, s, t)), white, pts.map(([s, t]) => cellUV(k, s, t)), f.n);
  });
  const edgeUV = cellUV(6, 0, 0), E3 = [edgeUV, edgeUV, edgeUV];
  // edges (chamfers)
  for (let i = 0; i < 6; i++) for (let j = i + 1; j < 6; j++) {
    if (Math.abs(F[i].n.dot(F[j].n)) > 0.5) continue;
    const third = new V3().crossVectors(F[i].n, F[j].n);
    const pick = (k, other) => {
      const out = [];
      for (const s of [-1, 1]) for (const t of [-1, 1]) { const p = corner(k, s, t); if (Math.abs(p.dot(F[other].n) - a) < 1e-4) out.push(p); }
      return out.sort((p, q) => p.dot(third) - q.dot(third));
    };
    const [pi1, pi2] = pick(i, j), [pj1, pj2] = pick(j, i);
    const o = F[i].n.clone().add(F[j].n);
    g.tri(pi1, pi2, pj2, white, E3, o); g.tri(pi1, pj2, pj1, white, E3, o);
  }
  // corners
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) {
    const A = new V3(sx * h, sy * a, sz * a), B = new V3(sx * a, sy * h, sz * a), C = new V3(sx * a, sy * a, sz * h);
    g.tri(A, B, C, white, E3, new V3(sx, sy, sz));
  }
  DIE_GEO = g.geometry();
  return DIE_GEO;
}

// ---------------------------------------------------------------- tray (a UI box in 3D)
function stairPolygon(hx, hz) {
  // outline in (x, z) with 2-step stair corners: right edge (back -> front), front edge, left edge, back edge
  const n = K.STAIR_STEPS, st = (k) => K.STAIR * k, P = [];
  P.push([hx, -hz + st(n)], [hx, hz - st(n)]);
  for (let k = 1; k <= n; k++) P.push([hx - st(k), hz - st(n - k + 1)], [hx - st(k), hz - st(n - k)]);
  P.push([-hx + st(n), hz]);
  for (let k = 1; k <= n; k++) P.push([-hx + st(n - k + 1), hz - st(k)], [-hx + st(n - k), hz - st(k)]);
  P.push([-hx, -hz + st(n)]);
  for (let k = 1; k <= n; k++) P.push([-hx + st(k), -hz + st(n - k + 1)], [-hx + st(k), -hz + st(n - k)]);
  P.push([hx - st(n), -hz]);
  for (let k = 1; k < n; k++) P.push([hx - st(n - k + 1), -hz + st(k)], [hx - st(n - k), -hz + st(k)]);
  P.push([hx - st(1), -hz + st(n)]);
  return P;
}

/** Tray body: rim top, back light band, outer walls (front = the emboss), inner walls. Colours from the palette. */
export function trayGeometry(pal) {
  const g = new Geo();
  const rimTop = col(pal.PANEL), band = col(pal.BAND), outer = col(pal.PANEL_DARK), inner = col(pal.INNER);
  const poly = stairPolygon(K.OUT_HX, K.OUT_HZ);
  // rim top: shape with a hole, triangulated by three (shape y = -z)
  const shape = new THREE.Shape(poly.map(([x, z]) => new THREE.Vector2(x, -z)));
  const hole = new THREE.Path([[-K.FELT_HX, K.FELT_HZ], [K.FELT_HX, K.FELT_HZ], [K.FELT_HX, -K.FELT_HZ], [-K.FELT_HX, -K.FELT_HZ]].map(([x, z]) => new THREE.Vector2(x, -z)));
  shape.holes.push(hole);
  const sg = new THREE.ShapeGeometry(shape);
  const pos = sg.getAttribute('position'), idx = sg.getIndex();
  const V = (i) => new V3(pos.getX(i), K.RIM_H, -pos.getY(i));
  for (let t = 0; t < idx.count; t += 3) {
    const a = V(idx.getX(t)), b = V(idx.getX(t + 1)), c = V(idx.getX(t + 2));
    g.tri(a, b, c, rimTop, null, new V3(0, 1, 0));
  }
  sg.dispose();
  // light band along the back edge (UI panels have a light top edge)
  const bw = 1.5, bx = K.OUT_HX - K.STAIR * K.STAIR_STEPS;
  g.quad(new V3(-bx, K.RIM_H + 0.03, -K.OUT_HZ), new V3(bx, K.RIM_H + 0.03, -K.OUT_HZ), new V3(bx, K.RIM_H + 0.03, -K.OUT_HZ + bw), new V3(-bx, K.RIM_H + 0.03, -K.OUT_HZ + bw), band, null, new V3(0, 1, 0));
  // outer walls
  for (let i = 0; i < poly.length; i++) {
    const [x0, z0] = poly[i], [x1, z1] = poly[(i + 1) % poly.length];
    const o = new V3(z1 - z0, 0, -(x1 - x0));   // CCW in (x,z) seen from +y: outward = (dz, -dx)
    const mid = new V3((x0 + x1) / 2, 0, (z0 + z1) / 2);
    if (o.dot(mid) < 0) o.negate();
    g.quad(new V3(x0, K.TRAY_BOTTOM, z0), new V3(x1, K.TRAY_BOTTOM, z1), new V3(x1, K.RIM_H, z1), new V3(x0, K.RIM_H, z0), outer, null, o);
  }
  // inner walls (facing the felt)
  const hx = K.FELT_HX, hz = K.FELT_HZ, y0 = -0.01, y1 = K.RIM_H;
  g.quad(new V3(-hx, y0, -hz), new V3(hx, y0, -hz), new V3(hx, y1, -hz), new V3(-hx, y1, -hz), inner, null, new V3(0, 0, 1));
  g.quad(new V3(-hx, y0, hz), new V3(hx, y0, hz), new V3(hx, y1, hz), new V3(-hx, y1, hz), inner, null, new V3(0, 0, -1));
  g.quad(new V3(-hx, y0, -hz), new V3(-hx, y0, hz), new V3(-hx, y1, hz), new V3(-hx, y1, -hz), inner, null, new V3(1, 0, 0));
  g.quad(new V3(hx, y0, -hz), new V3(hx, y0, hz), new V3(hx, y1, hz), new V3(hx, y1, -hz), inner, null, new V3(-1, 0, 0));
  return g.geometry();
}

/** Felt: greyscale twill (tinted by the material colour) with darker slot pads. 4 texels per world unit. */
export function feltCanvas(n, canvas) {
  const S = 4, W = K.FELT_HX * 2 * S, H = K.FELT_HZ * 2 * S;
  const c = canvas || document.createElement('canvas');
  c.width = W; c.height = H;
  const x = c.getContext('2d');
  const img = x.createImageData(W, H), d = img.data;
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    // twill: diagonal ribs every 3 px plus a little hash noise
    const rib = ((i + j) % 3 === 0) ? 10 : 0;
    const hsh = ((i * 73856093) ^ (j * 19349663)) >>> 0;
    const v = 226 + rib - (hsh % 9);
    const k = (j * W + i) * 4;
    d[k] = d[k + 1] = d[k + 2] = Math.min(255, v); d[k + 3] = 255;
  }
  x.putImageData(img, 0, 0);
  // slot pads: darker rounded squares with a light 1 px edge
  const gap = K.slotGap(n), pw = Math.round(Math.min(gap - 2.5, 21.5) * S), ph = Math.round(23 * S);
  for (let i = 0; i < n; i++) {
    const p = K.slotPos(i, n);
    const cx = Math.round((p.x + K.FELT_HX) * S), cz = Math.round((p.z + K.FELT_HZ) * S);
    const x0 = cx - (pw >> 1), y0 = cz - (ph >> 1) - 2 * S;
    rrect(x, x0, y0, pw, ph, 6, 'rgba(0,0,0,0.20)');
    rrect(x, x0 + 3, y0 + 3, pw - 6, ph - 6, 4, 'rgba(255,255,255,0.10)');
    rrect(x, x0 + 5, y0 + 5, pw - 10, ph - 10, 3, 'rgba(0,0,0,0.12)');
  }
  // darker band along the walls (the felt dips into the rim)
  x.fillStyle = 'rgba(0,0,0,0.12)';
  x.fillRect(0, 0, W, 2 * S); x.fillRect(0, 0, 2 * S, H); x.fillRect(W - 2 * S, 0, 2 * S, H);
  return c;
}
function rrect(x, x0, y0, w, h, r, fill) {
  x.fillStyle = fill;
  x.fillRect(x0 + r, y0, w - 2 * r, h); x.fillRect(x0, y0 + r, w, h - 2 * r);
  for (let k = 1; k < r; k++) { const q = r - Math.round(Math.sqrt(r * r - (r - k) * (r - k))); x.fillRect(x0 + q, y0 + k - 1, w - 2 * q, 1); x.fillRect(x0 + q, y0 + h - k, w - 2 * q, 1); }
}

// ---------------------------------------------------------------- cup (lathe, #9A4E2C body, gold bands, dark inside)
export function cupGeometry() {
  const g = new Geo(), seg = 14;
  const body = col('#9A4E2C'), gold = col('#C99A3B'), dark = col('#3A2318'), stripe = col('#7A3A20');
  const R = (y) => K.CUP_R_BOTTOM + (K.CUP_R_TOP - K.CUP_R_BOTTOM) * (y / K.CUP_HEIGHT);
  const bands = [[0, 1.6, gold], [1.6, 4.2, body], [4.2, 5.0, stripe], [5.0, 13.6, body], [13.6, 14.4, stripe], [14.4, 16.4, body], [16.4, K.CUP_HEIGHT, gold]];
  for (const [y0, y1, c] of bands) g.band(R(y0), y0, R(y1), y1, seg, c, false);
  const t = 1.2, Rin = (y) => R(y) - t;
  g.band(Rin(K.CUP_HEIGHT), K.CUP_HEIGHT, Rin(1.4), 1.4, seg, dark, true);
  g.disc(Rin(1.4), 1.4, seg, dark, false);
  g.annulus(Rin(K.CUP_HEIGHT), R(K.CUP_HEIGHT), K.CUP_HEIGHT, seg, col('#E0B85A'));
  g.disc(K.CUP_R_BOTTOM, 0, seg, dark, true);
  return g.geometry();
}

// ---------------------------------------------------------------- chain link (three chunky interlocked links)
export const CHAIN_HALF_SPAN = (5 - 1.4 * 0.95) + 2.5;
export function chainGeometry(base, light, dark, outline) {
  const g = new Geo();
  const B = col(base), Lc = col(light), D = col(dark), O = col(outline);
  const colour = (n) => (n.y > 0.5 ? Lc : n.z > 0.5 ? B : D);
  const L = 5, W = 6.2, T = 1.4, HL = L / 2, HW = W / 2, HT = T / 2;
  const bar = (c, h) => {
    g.box(new V3(c.x - h.x, c.y - h.y, c.z - h.z), new V3(c.x + h.x, c.y + h.y, c.z + h.z), colour);
    // dark backing hull: slightly larger, pushed back and down = keyline around the bar
    const i = 0.42, off = new V3(0, -0.6, -0.6);
    g.box(new V3(c.x - h.x - i + off.x, c.y - h.y - i + off.y, c.z - h.z - i + off.z), new V3(c.x + h.x + i + off.x, c.y + h.y + i + off.y, c.z + h.z + i + off.z), () => O);
  };
  for (let k = -1; k <= 1; k++) {
    const x = k * (L - T * 0.95);
    if (k !== 0) {
      // standing link (faces the camera)
      bar(new V3(x, HW - HT, 0), new V3(HL, HT, HT));
      bar(new V3(x, -HW + HT, 0), new V3(HL, HT, HT));
      bar(new V3(x - HL + HT, 0, 0), new V3(HT, HW - T, HT));
      bar(new V3(x + HL - HT, 0, 0), new V3(HT, HW - T, HT));
    } else {
      // lying link (threads through the others)
      const HW2 = HW * 0.92;
      bar(new V3(x, 0, HW2 - HT), new V3(HL, HT * 0.9, HT));
      bar(new V3(x, 0, -HW2 + HT), new V3(HL, HT * 0.9, HT));
      bar(new V3(x - HL + HT, 0, 0), new V3(HT, HT * 0.9, HW2 - T));
      bar(new V3(x + HL - HT, 0, 0), new V3(HT, HT * 0.9, HW2 - T));
    }
  }
  return g.geometry();
}

// ---------------------------------------------------------------- coins, chips, cards
export const COIN_R = 2.5, COIN_THICK = 0.9;
/** Octagonal pixel coin centred at y = 0 (white: tinted per instance). */
export function coinGeometry() {
  const g = new Geo(), top = col('#ffffff'), side = new THREE.Color(0.55, 0.42, 0.3), seg = 8;
  g.band(COIN_R, -COIN_THICK / 2, COIN_R, COIN_THICK / 2, seg, side, false, Math.PI / 8);
  g.disc(COIN_R, COIN_THICK / 2, seg, top, false, Math.PI / 8);
  g.annulus(COIN_R * 0.55, COIN_R * 0.7, COIN_THICK / 2 + 0.02, seg, new THREE.Color(0.8, 0.7, 0.55), Math.PI / 8);
  return g.geometry();
}
export function chipGeometry(c) {
  const g = new Geo(), seg = 12, r = 2.3, h = 0.85;
  const base = col(c), ivory = col('#E4DCC8');
  g.band(r, 0, r, h, seg, (i) => (i % 3 === 0 ? ivory : base.clone().multiplyScalar(0.8)), false);
  g.disc(r, h, seg, base, false);
  g.annulus(r * 0.62, r * 0.78, h + 0.02, seg, ivory);
  return g.geometry();
}
export function cardGeometry() {
  const g = new Geo(), ivory = col('#E4DCC8'), red = col('#B23A48');
  g.box(new V3(-2.1, 0, -3.1), new V3(2.1, 0.3, 3.1), (n) => (n.y > 0.5 ? ivory : ivory.clone().multiplyScalar(0.75)), true);
  g.box(new V3(-1.6, 0.3, -2.6), new V3(1.6, 0.36, 2.6), (n) => (n.y > 0.5 ? red : red.clone().multiplyScalar(0.7)), true);
  return g.geometry();
}

// ---------------------------------------------------------------- desk lamp (prop on the right rim)
/** Returns { body: Geometry (vertex colours), bulb: Geometry, mouth: V3 (local), dir: V3, mouthR } */
export function deskLamp() {
  const g = new Geo(), brass = col('#8A6A3A'), brassL = col('#B8904E'), shade = col('#3E4A63'), shadeIn = col('#1B1F2A');
  // base disc and post
  g.band(3.2, 0, 3.0, 1.1, 8, brass, false, Math.PI / 8);
  g.disc(3.0, 1.1, 8, brassL, false, Math.PI / 8);
  g.box(new V3(-0.6, 1.1, -0.6), new V3(0.6, 12, 0.6), (n) => (n.y > 0.5 ? brassL : brass));
  // arm leaning in over the felt
  const elbow = new V3(0, 12, 0), head = new V3(-8, 20, -1);
  const armDir = head.clone().sub(elbow), len = armDir.length();
  const arm = new Geo();
  arm.box(new V3(-0.5, 0, -0.5), new V3(0.5, len, 0.5), (n) => (n.y > 0.5 ? brassL : brass));
  const armGeo = arm.geometry();
  armGeo.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new V3(0, 1, 0), armDir.clone().normalize()));
  armGeo.translate(elbow.x, elbow.y, elbow.z);
  // joint knob
  g.box(new V3(-0.9, 11.1, -0.9), new V3(0.9, 12.9, 0.9), (n) => (n.y > 0.5 ? brassL : brass));
  // shade pointing at the felt right of the last slot
  const target = new V3(46, 0, 4).sub(K.LAMP_FOOT);
  const dir = target.clone().sub(head).normalize();
  const sh = new Geo(), mouthR = 3.3;
  sh.band(1.2, 4.6, mouthR, 0, 10, shade, false);
  sh.band(1.0, 4.4, mouthR - 0.35, 0.05, 10, shadeIn, true);
  sh.disc(1.2, 4.6, 10, shade, false);
  const shGeo = sh.geometry();
  // shade built along +y (mouth at y = 0, top at 4.6): flip so the mouth faces dir
  const q = new THREE.Quaternion().setFromUnitVectors(new V3(0, -1, 0), dir);
  shGeo.applyQuaternion(q);
  shGeo.translate(head.x, head.y, head.z);
  const bulbG = new Geo();
  bulbG.box(new V3(-1.1, -0.6, -1.1), new V3(1.1, 1.2, 1.1), col('#FFF2C8'));
  const bulb = bulbG.geometry();
  bulb.applyQuaternion(q);
  bulb.translate(head.x + dir.x * 0.6, head.y + dir.y * 0.6, head.z + dir.z * 0.6);
  const body = mergeGeos([g.geometry(), armGeo, shGeo]);
  return { body, bulb, mouth: head.clone(), dir, mouthR };
}

/** Merge non-indexed geometries with the same attributes. */
export function mergeGeos(list) {
  const out = new THREE.BufferGeometry();
  for (const name of ['position', 'normal', 'color', 'uv']) {
    const arrs = list.map((g) => g.getAttribute(name).array), n = arrs.reduce((s, a) => s + a.length, 0);
    const m = new Float32Array(n); let o = 0;
    for (const a of arrs) { m.set(a, o); o += a.length; }
    out.setAttribute(name, new THREE.BufferAttribute(m, list[0].getAttribute(name).itemSize));
  }
  out.computeBoundingSphere();
  return out;
}

/** Open light cone along -y from the apex ring (r0) to the felt (r1), with v = 0 at the mouth, 1 at the far end. */
export function coneGeometry(r0, r1, len, seg) {
  const g = new THREE.CylinderGeometry(r0, r1, len, seg, 6, true);
  g.translate(0, -len / 2, 0);
  return g;
}

// ---------------------------------------------------------------- pixel icons (sprites)
export function pixelCanvas(rows, colours, scale = 1) {
  const h = rows.length, w = rows[0].length, c = document.createElement('canvas');
  c.width = w * scale; c.height = h * scale;
  const x = c.getContext('2d');
  rows.forEach((r, j) => [...r].forEach((ch, i) => { if (colours[ch]) { x.fillStyle = colours[ch]; x.fillRect(i * scale, j * scale, scale, scale); } }));
  return c;
}
export const ANCHOR_ROWS = ['...oo...', '..oXXo..', '..oXXo..', '...XX...', 'ooXXXXoo', '...XX...', 'oX.XX.Xo', 'oXXXXXXo', '.oXXXXo.', '..oooo..'];
export const SKULL_ROWS = ['..XXXXXXX..', '.XXXXXXXXX.', 'XXXXXXXXXXX', 'XX..XXX..XX', 'XX..XXX..XX', 'XXXXX.XXXXX', '.XXXX.XXXX.', '..XXXXXXX..', '..X.X.X.X..', '..XXXXXXX..'];
