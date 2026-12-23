import { THREE, V, TUNE, clamp, sstep } from './util.js';
import { MODS, modList } from './mods.js';
import { TIER } from './looks.js';
// Bildschirm-Effekte: das fertige Bild wird kopiert und einmal durch einen Shader geschickt. Laeuft nur, solange ein Effekt aktiv ist.
// add: Impuls mit Halten und Ausklingen. live: gilt nur fuer dieses Bild. Mehrere Impulse je Kanal: der staerkste zaehlt.
export const rgb = h => typeof h === 'string' ? rgb(parseInt(h.slice(1), 16)) : [(h >> 16 & 255) / 255, (h >> 8 & 255) / 255, (h & 255) / 255];
const COLOR = ['edge', 'rays', 'flash'], CALM_OFF = ['shake', 'punch', 'speed', 'blur', 'heat', 'glitch', 'ca'], CH = [...COLOR, ...CALM_OFF, 'dark', 'rain', 'frost', 'grey', 'spark', 'disco'];
const MAX = { flash: .5, edge: 1, dark: .8, grey: .85 }, NW = 4, calm = matchMedia('(prefers-reduced-motion: reduce)'), up1 = s => 'u' + s[0].toUpperCase() + s.slice(1);

const FRAG = `varying vec2 vU; uniform sampler2D tB; uniform float uT, uAsp, ${CH.filter(k => k !== 'shake').map(up1).join(', ')}; uniform vec3 uEdgeC, uRaysC, uFlashC; uniform vec2 uC; uniform vec4 uW[${NW}]; uniform vec3 uWC[${NW}];
float h1(float n){ return fract(sin(n * 127.1) * 43758.5453); } float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float ns(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
vec3 hue(float h){ return clamp(abs(mod(h * 6. + vec3(0., 4., 2.), 6.) - 3.) - 1., 0., 1.) * .75 + .25; }
vec3 scr(vec3 a, vec3 b){ return 1. - (1. - clamp(a, 0., 1.)) * (1. - clamp(b, 0., 1.)); }
void main(){ vec2 A = vec2(uAsp, 1.), uv = vU, p = (uv - .5) * A, q = (uv - uC) * A; float r = length(p) / length(A * .5) * 1.15, rq = length(q); vec3 glow = vec3(0.);
  uv = .5 + (uv - .5) * (1. - .07 * uPunch);
  for (int i = 0; i < ${NW}; i++) { if (uW[i].w <= 0.) continue; vec2 d = (vU - uW[i].xy) * A; float l = length(d), k = (l - uW[i].z * 1.5) / (.05 + .08 * uW[i].z), g = exp(-k * k) * uW[i].w * (1. - uW[i].z); uv -= d / max(l, .001) / A * g * .045; glow += uWC[i] * g * .55; }
  if (uHeat > 0.) uv += vec2(sin(vU.y * 46. + uT * 8.) + sin(vU.y * 21. - uT * 5.), cos(vU.x * 34. + uT * 6.)) * .0022 * uHeat * smoothstep(1.1, .1, vU.y);
  if (uGlitch > 0.) { float row = floor(vU.y * 22.), tk = floor(uT * 13.); uv.x += (h2(vec2(row, tk)) - .5) * .09 * uGlitch * step(.74, h2(vec2(tk, row + 7.))); }
  vec2 dir = normalize(p + 1e-5) / A, ca = dir * (.010 * uCa * r * r + .004 * uGlitch); vec3 c = vec3(0.);
  if (uBlur > .01) { for (int i = 0; i < 6; i++) { vec2 s = uv - (uv - uC) * uBlur * .11 * (float(i) + h2(vU * 913. + float(i)) * .8) / 6.; c += vec3(texture2D(tB, s + ca).r, texture2D(tB, s).g, texture2D(tB, s - ca).b); } c /= 6.; }
  else c = vec3(texture2D(tB, uv + ca).r, texture2D(tB, uv).g, texture2D(tB, uv - ca).b);
  c = mix(c, vec3(dot(c, vec3(.3, .59, .11))) * vec3(.86, .94, 1.12), uGrey); c *= 1. - uDark * smoothstep(.18, 1., r);
  float an = atan(q.y, q.x), fl = ns(vec2(atan(p.y, p.x) * 3., r * 3. - uT * 1.4)) * .7 + .3 * ns(vec2(atan(p.y, p.x) * 9. + 4., r * 5. - uT * 2.2));
  if (uRays > 0.) { float s = smoothstep(.45, 1., sin(an * 9. + uT * .55) * .5 + .5) * .7 + .5 * smoothstep(.5, 1., sin(an * 14. - uT * .4) * .5 + .5); c = scr(c, mix(uRaysC, hue(an / 6.2832 + uT * .12), uRain) * s * uRays * .55 * smoothstep(.06, .5, rq) * smoothstep(1.7, .5, rq)); }
  if (uDisco > 0.) for (int i = 0; i < 6; i++) { float f = float(i); vec2 o = vec2(sin(uT * (.7 + f * .13) + f * 2.4) * .8, cos(uT * (.9 + f * .1) + f * 1.7) * .46); c = scr(c, hue(f / 6. + uT * .1) * smoothstep(.24, .05, length(p - o)) * .42 * uDisco); }
  if (uSpeed > 0.) { float a = atan(p.y, p.x) / 6.2832 * 110., id = floor(a), n = h2(vec2(id, floor(uT * 17.))), w = 1. - abs(fract(a) - .5) * 2.; c = mix(c, vec3(1., .98, .92), smoothstep(.15, .7, w) * step(.66, n) * smoothstep(.62 + .3 * h1(id), 1.25, r) * uSpeed * .75); }
  float e = smoothstep(.52, 1.12, r + (fl - .5) * .30); vec3 ec = mix(uEdgeC, hue(atan(p.y, p.x) / 6.2832 + uT * .25), uRain); c = mix(c, ec, e * uEdge * .72); c = scr(c, ec * e * e * uEdge * .35);
  if (uFrost > 0.) { float m = 9.; vec2 g = p * 7.; vec2 gi = floor(g); float m2 = 9.; for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 b = vec2(float(x), float(y)), o = vec2(h2(gi + b), h2(gi + b + 31.)); float d = length(b + o - fract(g)); if (d < m) { m2 = m; m = d; } else if (d < m2) m2 = d; } float cr = smoothstep(.10, 0., m2 - m), f = smoothstep(1.25 - .62 * uFrost, 1.45 - .45 * uFrost, r + .18 * m); c = mix(c, vec3(.80, .93, 1.), clamp(f * (.55 + .45 * cr) * min(1., uFrost * 2.), 0., .92)); }
  if (uSpark > 0.) for (int k = 0; k < 2; k++) { float z = k == 0 ? 7. : 12.; vec2 g = p * z + float(k) * 3.7, i = floor(g); float s = h2(i), ph = uT * (1.2 + s) + s * 20.; vec2 o = .5 + .28 * (vec2(h2(i + floor(ph)), h2(i + floor(ph) + 9.)) - .5) - fract(g); float tw = sin(3.1416 * fract(ph)), st = max(0., 1. - abs(o.x * o.y) * 260. - length(o) * 2.6) + smoothstep(.12, 0., length(o)); c = scr(c, mix(mix(uEdgeC, vec3(1.), .55), hue(s + uT * .1), uRain * .7) * st * tw * tw * step(.55, h2(i + 3.)) * uSpark * smoothstep(.35, .85, r)); }
  c = scr(c, glow); c = mix(c, uFlashC, uFlash); gl_FragColor = vec4(c, 1.); }`;

class ScreenFx {
  constructor() { this.list = []; this.now = []; this.waves = []; this.x = Object.fromEntries(CH.map(k => [k, 0])); this.t = 0; this.active = false;
    const u = this.u = { tB: { value: null }, uT: { value: 0 }, uAsp: { value: 1 }, uC: { value: new THREE.Vector2(.5, .5) }, uW: { value: Array.from({ length: NW }, () => new THREE.Vector4()) }, uWC: { value: Array.from({ length: NW }, () => V()) } }; for (const k of CH) u[up1(k)] = { value: 0 }; for (const k of COLOR) u[up1(k) + 'C'] = { value: V(1, 1, 1) };
    this.scene = new THREE.Scene(); this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: u, depthTest: false, depthWrite: false, toneMapped: false, vertexShader: 'varying vec2 vU; void main(){ vU = uv; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: FRAG })); m.frustumCulled = false; this.scene.add(m); }
  add(k, v, { col, hold = .08, rel = .5, at = .04, wait = 0 } = {}) { if (this.list.length < 80) this.list.push({ k, v, col, hold, rel, at, t: -wait }); }
  live(k, v, col) { if (v > .003) this.now.push({ k, v, col }); }
  // Druckwelle ab einem Ort in der Welt
  wave(pos, col, v = 1, dur = .8) { if (this.waves.length >= NW) this.waves.shift(); this.waves.push({ pos: pos?.clone(), col, v, dur, t: 0 }); }
  focus(pos) { this.at = pos?.clone(); } // Mitte fuer Strahlen und Zoom
  uv(pos, out) { if (!pos || !this.view) return out.set(.5, .5); const p = pos.clone().project(this.view); return p.z > 1 || p.z < -1 ? out.set(.5, .5) : out.set(clamp(p.x * .5 + .5, -.2, 1.2), clamp(p.y * .5 + .5, -.2, 1.2)); }
  clear() { this.list = []; this.now = []; this.waves = []; this.active = false; for (const k of CH) this.x[k] = 0; }
  update(dt) { this.t += dt; const { x, u } = this, soft = calm.matches; for (const k of CH) x[k] = 0;
    const put = (k, v, col) => { if (v <= x[k]) return; x[k] = v; if (col && COLOR.includes(k)) u[up1(k) + 'C'].value.set(...col); };
    this.list = this.list.filter(p => { p.t += dt; if (p.t < 0) return true; const a = p.t - p.at - p.hold; put(p.k, p.v * clamp(p.t / p.at) * (a > 0 ? 1 - sstep(0, p.rel, a) : 1), p.col); return a < p.rel; }); for (const p of this.now) put(p.k, p.v, p.col); this.now.length = 0;
    const gain = TUNE.fx * (soft ? .5 : 1); let on = false; for (const k of CH) { x[k] = soft && CALM_OFF.includes(k) ? 0 : Math.min(x[k] * (k === 'rain' ? Math.min(1, gain * 9) : gain), MAX[k] ?? 1.6); if (k !== 'shake') { u[up1(k)].value = x[k]; if (x[k] > .003 && k !== 'rain') on = true; } }
    this.waves = this.waves.filter(w => (w.t += dt) < w.dur); u.uW.value.forEach((o, i) => { const w = this.waves[i]; if (!w) { o.w = 0; return; } const s = this.uv(w.pos, U2), k = w.t / w.dur; o.set(s.x, s.y, 1 - (1 - k) ** 1.7, w.v * gain); u.uWC.value[i].set(...(w.col || [1, 1, 1])); }); if (this.waves.length && gain > 0) on = true;
    this.uv(this.at, u.uC.value); if (!x.rays && !x.blur) this.at = null; this.active = on; u.uT.value = this.t % 600; }
  shake(cam) { this.view = cam; const s = this.x.shake * TUNE.shake; if (s < .002) return; const t = this.t; cam.quaternion.multiply(Q.setFromEuler(E.set((Math.sin(t * 71) + Math.sin(t * 43 + 1)) * .006 * s, (Math.sin(t * 63 + 2) + Math.sin(t * 37)) * .006 * s, Math.sin(t * 57 + 4) * .008 * s))); }
  render(r) { if (!this.active) return; const c = r.domElement; if (!this.tex || this.tex.image.width !== c.width || this.tex.image.height !== c.height) { this.tex?.dispose(); this.tex = new THREE.FramebufferTexture(c.width, c.height); this.tex.minFilter = this.tex.magFilter = THREE.LinearFilter; this.u.tB.value = this.tex; } this.u.uAsp.value = c.width / c.height; r.copyFramebufferToTexture(this.tex); r.render(this.scene, this.cam); }

  // ---- Fertige Mischungen
  // Ereignis ploppt aus dem Boden: je Stufe kommt etwas dazu
  tier(t, pos) { const col = rgb(TIER[t].color); this.add('edge', [0, .22, .38, .55, .75, 1][t], { col, hold: .1 * t, rel: .35 + .15 * t }); if (t > 1) this.wave(pos, col, .3 + .2 * t, .7 + .05 * t); if (t > 2) { this.add('ca', .3 * t - .4, { rel: .4 }); this.add('spark', .3 * t - .4, { hold: .4, rel: .9 }); this.add('punch', .25 * t - .4, { rel: .3 }); }
    if (t > 3) { this.focus(pos); this.add('rays', t > 4 ? 1 : .6, { col, hold: .5, rel: 1 }); this.add('blur', t > 4 ? .9 : .5, { hold: 0, rel: .45 }); this.add('shake', t > 4 ? 1.3 : .7, { rel: .5 }); } if (t > 4) { this.add('flash', .38, { col: [1, .95, .75], hold: 0, rel: .5 }); this.add('speed', .8, { hold: .2, rel: .5 }); this.wave(pos, [1, 1, .9], .8, 1.2); } }
  // Eigenschaften der Karotte
  traits(mod, pos) { for (const k of modList(mod)) { const col = k === 'rainbow' ? [1, 1, 1] : rgb(MODS[k].css), edge = (v, hold = .15, rel = .7) => this.add('edge', v, { col, hold, rel }), sp = (v, hold = .3) => this.add('spark', v, { hold, rel: .8 });
      if (k === 'shiny') { edge(.18); sp(.5); } if (k === 'honey') edge(.5, .35, .9); if (k === 'gold') { edge(.42); sp(.7); } if (k === 'frozen') { this.add('frost', .8, { at: .12, hold: .6, rel: 1.1 }); this.add('ca', .5, { rel: .4 }); }
      if (k === 'magma') { edge(.6, .4, .9); this.add('heat', 1.2, { hold: .8, rel: 1 }); } if (k === 'ghost') { this.add('grey', .75, { at: .15, hold: .6, rel: 1.1 }); this.add('heat', .7, { hold: .6, rel: 1 }); edge(.4, .5, 1); }
      if (k === 'diamond') { edge(.5, .3); sp(1.3, .8); this.wave(pos, col, .9, .9); this.add('flash', .2, { col: [.85, .97, 1], hold: 0, rel: .35 }); this.add('ca', 1, { hold: .2, rel: .6 }); }
      if (k === 'rainbow') { this.focus(pos); this.add('rain', 1, { hold: 2.2, rel: .3 }); edge(.85, .9, 1.1); sp(1.3, 1.1); this.add('rays', .9, { col, hold: .8, rel: 1.1 }); this.wave(pos, col, 1, 1); this.add('punch', .7, { rel: .4 }); } } }
  // Verkauf: Stufe 0 bis 6
  sale(l, col, pos) { if (!l) return; const rain = l > 5; if (rain) this.add('rain', 1, { hold: 3, rel: .3 }); this.add('edge', [0, .16, .32, .5, .7, .9, 1][l], { col, hold: .12 * l, rel: .4 + .12 * l }); if (l > 1) this.add('spark', .22 * l, { hold: .15 * l, rel: .8 }); if (l > 2) { this.wave(pos, col, .22 * l, .9); this.add('punch', .16 * l, { rel: .35 }); this.add('ca', .2 * l, { rel: .45 }); }
    if (l > 3) { this.focus(pos); this.add('rays', .2 * l, { col, hold: .3 * l - .6, rel: 1 }); this.add('shake', .22 * l, { rel: .5 }); this.add('dark', .5, { hold: .6, rel: .8 }); } if (l > 4) { this.add('flash', .32, { col: [1, .96, .8], hold: 0, rel: .45 }); this.add('blur', .7, { hold: 0, rel: .5 }); this.add('speed', .7, { hold: .25, rel: .5 }); this.wave(pos, [1, 1, 1], .8, 1.3); } }
  level() { const col = [1, .82, .12]; this.add('edge', .5, { col, hold: .25, rel: .9 }); this.add('spark', .8, { hold: .4, rel: .9 }); this.wave(null, col, .5, .9); }
}
const U2 = new THREE.Vector2(), Q = new THREE.Quaternion(), E = new THREE.Euler(); export const fx = new ScreenFx();
