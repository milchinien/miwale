import { THREE, V, U, DIG, clamp, hash, noise, sstep } from './util.js';
// Eigenschaften der Karotten, schon im Boden sichtbar. Ihre Aufschlaege addieren sich (gold ×1,5 und glaenzend ×1,2 sind ×1,7), sonst explodiert der Wert.
// Ein Material (Gold, Diamant, Regenbogen oder Magma), dazu ein Ueberzug (gefroren oder Honig), dazu Glanz und Geist
export const MODS = {
  shiny: { n: 'Shiny', de: 'Glänzend', mult: 1.2, css: '#fff3cf', bits: [[1.8, 1.7, 1.3]] }, honey: { n: 'Honey', de: 'Honig', mult: 1.2, css: '#ffa52b', bits: [[1.3, .50, .02], [1.5, .75, .08]] }, frozen: { n: 'Frozen', de: 'Gefroren', mult: 1.4, css: '#c4f0ff', bits: [[1.1, 1.5, 1.8], [.6, 1.1, 1.6]] },
  gold: { n: 'Gold', de: 'Gold', mult: 1.5, css: '#ffc62e', bits: [[1.5, .85, .10], [1.1, .5, .04]] }, magma: { n: 'Magma', de: 'Magma', mult: 1.8, css: '#ff6a2b', bits: [[2.6, .55, .05], [2.2, 1.1, .15], [.07, .04, .04]] }, ghost: { n: 'Ghost', de: 'Geist', mult: 2, css: '#c9d2ff', bits: [[1.0, 1.2, 1.7]] },
  diamond: { n: 'Diamond', de: 'Diamant', mult: 2.5, css: '#7fdcff', bits: [[.7, 1.3, 1.7], [1.5, 1.6, 1.8]] }, rainbow: { n: 'Rainbow', de: 'Regenbogen', mult: 4, css: 'linear-gradient(90deg,#ff7b6b,#ffd34d,#7be85f,#6cc8ff,#c58bff)', bits: [[1.6, .2, .15], [1.5, 1.1, .1], [.2, 1.3, .3], [.2, .6, 1.7], [1.1, .3, 1.6]] } };
// Kennzahl = Material + 5 * Ueberzug + 15 * Glanz + 30 * Geist
const BASE = [null, 'gold', 'diamond', 'rainbow', 'magma'], COAT = [null, 'frozen', 'honey'];
export const baseOf = c => BASE[c % 5], coatOf = c => COAT[Math.floor(c / 5) % 3], isGhost = c => c >= 30;
export const codeOf = names => names.reduce((a, n) => a + (BASE.includes(n) ? BASE.indexOf(n) : COAT.includes(n) ? 5 * COAT.indexOf(n) : n === 'shiny' ? 15 : 30), 0);
const lists = [], listOf = code => [isGhost(code) && 'ghost', Math.floor(code / 15) % 2 && 'shiny', coatOf(code), baseOf(code)].filter(Boolean);
export const modList = code => lists[code] ??= listOf(code);
export const modMult = code => modList(code).reduce((a, k) => a + MODS[k].mult - 1, 1);
export const TEST = { all: null }; // im Regler-Menue: alle Karotten bekommen diese Kennzahl
// In Flaechen: Gold in Adern, Eis auf den Huegeln, Magma in Feldern, Honig in kleinen Nestern. p: Ort in Metern
// LUCK: Haeufigkeit je Eigenschaft, 1 = Grundwert aus den Zahlen hier. Wird von upgrades.js gesetzt. In Flaechen wachsen die Raender mit (more)
export const LUCK = { shiny: 1, gold: 1, gems: 1, frost: 1, magma: 1, ghost: 1 }; const more = (k, per) => per * Math.log2(LUCK[k]);
// Diamant, Regenbogen und Geist liegen nie fertig im Feld, sonst lohnt sich nur Ablaufen und Rauspicken. Jede Ernte kann eine Karotte in der Naehe
// verwandeln (planet.js, sprout). SPROUTS: Pflanze -> Kennzahl, steht im Spielstand. SPROUT: [Kennzahl, Chance je Ernte bei LUCK 1, Art in LUCK]
export const SPROUTS = new Map(), sproutKey = (id, k) => id * 1e5 + k;
export const SPROUT = [[3, .003, 'gems'], [2, .012, 'gems'], [30, .006, 'ghost']];
export function rollSprout(r = Math.random()) { for (const [code, chance, luck] of SPROUT) if ((r -= chance * LUCK[luck]) < 0) return code; return 0; }
export const ZONES = []; // besondere Flaechen (pois.js): { p: Mitte, r: Radius, mod(Zufall 0..1) } gibt eine Kennzahl zurueck, -1 = wie ueberall
export function plantMod(id, k, p) { if (TEST.all != null) return TEST.all; for (const z of ZONES) if (z.p.distanceToSquared(p) < z.r * z.r) { const m = z.mod(hash(id, k, 49)); if (m >= 0) return m; } const h = c => hash(id, k, c), n = (s, o) => noise(p.x / s + o, p.y / s + o * .37, p.z / s - o * .61), alt = Math.hypot(p.x, p.y, p.z) - 400;
  const own = SPROUTS.get(sproutKey(id, k)) || 0, base = own % 5 ? own % 5 : h(45) < .92 * sstep(.86, .90, n(19, 71) + more('magma', .065)) ? 4 : h(42) < .001 * LUCK.gold + .88 * sstep(.73, .79, n(15, 40) + more('gold', .105)) ? 1 : 0;
  const coat = base === 4 ? 0 : h(46) < .9 * sstep(.70, .76, n(24, 23) + more('frost', .11)) * sstep(5.3, 8.3, alt) ? 1 : h(47) < .85 * sstep(.84, .89, n(10, 57) + more('frost', .07)) ? 2 : 0;
  return base + 5 * coat + (h(43) < (.009 + .10 * sstep(.45, .75, n(11, 90))) * LUCK.shiny ? 15 : 0) + (own >= 30 ? 30 : 0); }
// Geister tauchen auf und verschwinden. Gleiche Kurve wie im Shader
export const ghostVis = (seed, t) => { const c = (t * .11 + seed) % 1; return sstep(0, .12, c) * sstep(.74, .62, c); };
export const ghostSeed = (p, center) => { const x = (p.x - center.x) * .37 + (p.y - center.y) * .71 + (p.z - center.z) * .53; return x - Math.floor(x); };

// ---- Oberflaeche: ersetzt Farbe und Leuchten im Shader. n, vp im Kameraraum, op im Pflanzenraum, field: 1 im Boden
export const MODGLSL = `
  float mh(vec3 p) { p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  float mn(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(mix(mix(mh(i), mh(i + vec3(1,0,0)), f.x), mix(mh(i + vec3(0,1,0)), mh(i + vec3(1,1,0)), f.x), f.y), mix(mix(mh(i + vec3(0,0,1)), mh(i + vec3(1,0,1)), f.x), mix(mh(i + vec3(0,1,1)), mh(i + vec3(1,1,1)), f.x), f.y), f.z); }
  void modSurf(inout vec3 diff, inout vec3 emi, inout float rough, inout vec3 n, inout float al, vec3 vp, vec3 op, vec3 up, float code, float seed, float t, float heat, float field) {
    float c = floor(code + .01), b = floor(mod(c + .01, 5.)), k = floor(mod(floor(c / 5. + .001) + .01, 3.)), shiny = floor(mod(floor(c / 15. + .001) + .01, 2.)), ghost = step(29.5, c); vec3 v = normalize(vp);
    if (b > 1.5 && b < 2.5) n = normalize(cross(dFdx(vp), dFdy(vp)));
    vec3 r = reflect(-v, n); float h = dot(r, up), fr = pow(1. - abs(dot(n, v)), 2.5);
    if (b > 3.5) { float a = abs(mn(op * 34. + 3.) - .5) + .35 * abs(mn(op * 71.) - .5), pulse = .75 + .25 * sin(t * 1.9 + op.y * 14. + seed * 40.), cr = smoothstep(.13 + heat * .10, .02 + heat * .03, a);
      vec3 lava = mix(vec3(1.,.10,.004), vec3(1.,.55,.05), smoothstep(.55, 1., cr) * pulse); diff = mix(vec3(.065,.030,.026), vec3(.13,.07,.06), smoothstep(-.4, .9, h)) * (1. - cr);
      emi = lava * cr * (1.15 + .5 * pulse + heat * .5) + vec3(.9,.12,.01) * (heat * heat * .10 + fr * .10); rough = .75; }
    else if (b > 2.5) { vec3 rb = .5 + .5 * cos(6.283 * (op.y * 2.3 + op.x * .9 - t * .22 + seed + vec3(0.,.33,.67))); rb = mix(rb, rb * rb, .6); diff = rb * .95 + .02; emi = rb * .30 + vec3(1.) * (smoothstep(.80, .95, h) * .35 + fr * .12); rough = .25; }
    else if (b > 1.5) { vec3 ice = mix(vec3(.10,.46,.86), vec3(.62,.90,1.), smoothstep(-.7, .8, h));
      vec3 rb = .5 + .5 * cos(6.283 * (dot(r, vec3(1.1,.8,.6)) + op.y * 1.5 + vec3(0.,.33,.67)));
      float gl = pow(abs(sin(dot(r, vec3(5.1,4.3,6.7)) + t * .5)), 9.);
      diff = mix(ice, rb, .16) * .85; emi = ice * .20 + rb * fr * .45 + vec3(.8,.95,1.) * gl * .55; rough = .08; }
    else if (b > .5) { float d = clamp(dot(diff, vec3(.35,.55,.1)) * 2.6, .62, 1.12);
      vec3 g = mix(vec3(.62,.20,.004), vec3(1.,.50,.008), smoothstep(-.8, 0., h)); g = mix(g, vec3(.72,.27,.006), smoothstep(.12, .24, h) * smoothstep(.50, .30, h) * .6); g = mix(g, vec3(1.,.66,.05), smoothstep(.40, .80, h));
      diff = g * d; emi = g * d * .30 + vec3(1.,.72,.22) * (smoothstep(.84, .96, h) * .60 + fr * .06); rough = .34; }
    if (k > 1.5) { float ang = atan(op.z, op.x), line = -.075 - .045 * sin(ang * 3. + seed * 6.) - .035 * sin(ang * 7. + 1.), on = op.y > .012 ? smoothstep(.50, .56, mn(op * 30. + seed * 7.)) * .9 : smoothstep(line - .006, line + .004, op.y) * .72;
      vec3 am = mix(vec3(.62,.17,.002), vec3(1.,.47,.015), smoothstep(-.6, .5, h)); diff = mix(diff, am, on); emi = mix(emi, am * .26, on) + vec3(1.,.85,.5) * smoothstep(.88, .95, h) * .8 * step(.01, on); rough = mix(rough, .12, on); }
    else if (k > .5) { float f = smoothstep(.34, .70, mn(op * 27. + seed * 9.) * .75 + .30 * dot(n, up) + .10); diff = mix(diff, vec3(.42,.76,1.), .22 + .66 * f); emi = mix(emi, vec3(.06,.17,.29), .35 + .5 * f) + vec3(.55,.85,1.) * (fr * .35 + step(.93, mn(op * 190.)) * step(.2, h) * .7); rough = mix(.10, .5, f); }
    if (shiny > .5) { float w = fract(t * .30 + seed) * 2.6 - 1.3, q = op.y * 2.2 + op.x * 2.4 - w; q = exp(-q * q * 420.);
      vec3 l = normalize(up + vec3(.5, 0., .55)); float sp = pow(max(dot(n, normalize(v + l)), 0.), 26.);
      diff *= 1.04; emi += (diff * 1.2 + vec3(.55,.48,.30)) * q + vec3(1.,.97,.88) * smoothstep(.35, .75, sp) * .85 + diff * (sp * .5 + fr * .55); rough = min(rough, .2); }
    if (ghost > .5) { float cy = fract(t * .11 + seed), vis = field > .5 ? smoothstep(0., .12, cy) * smoothstep(.74, .62, cy) : .92 + .08 * sin(t * 2.3); vec3 gc = vec3(.50,.66,1.);
      diff = mix(diff, gc, .55); emi = emi * .7 + mix(diff, gc, .5) * .30 + vec3(.70,.85,1.) * fr * .55; al = mix(.34, .96, smoothstep(.05, .75, fr)) * (.85 + .3 * mn(op * 9. - vec3(0., t * .5, 0.))) * vis; al = clamp(al, 0., 1.); }
  }`;
export const upView = 'normalize((viewMatrix * vec4(normalize(uPlayer), 0.)).xyz)';

// ---- Teilchen: 0 Funkelstern, 1 Glut, 2 Rauch, 3 Geisterhauch. Gleiche Bewegung im Feld und an der Karotte in der Hand
const W = [1, .96, .75], FX = { gold: [[0, 1, 5, [1, .8, .22]]], diamond: [[0, 3, 9, [.55, .92, 1]]], shiny: [[0, 3, 8, W]], rainbow: [[0, 2, 5, [1, .45, .55]], [0, 1, 3, [.5, 1, .5]], [0, 2, 4, [.5, .7, 1]]], frozen: [[0, 1, 4, [.75, .95, 1]]], honey: [], magma: [[1, 5, 9, [1, .42, .06]], [2, 3, 4, [.20, .16, .16]]], ghost: [[3, 4, 6, [.72, .84, 1]]] };
const FRAG = `varying vec3 vC; varying float vK, vS; void main() { vec2 q = abs(gl_PointCoord - .5) * 2.; float r = length(q), a;
  if (vS > .5) { a = pow(max(1. - r, 0.), 1.5); if (vS < 1.5) a = min(1., a * 2.5); } else a = exp(-r * 9.) * 1.2 + exp(-q.x * 26.) * (1. - smoothstep(.1, 1., q.y)) * .9 + exp(-q.y * 26.) * (1. - smoothstep(.1, 1., q.x)) * .9;
  gl_FragColor = vec4(mix(vC, vec3(1.), vS > .5 ? 0. : clamp(a - .55, 0., 1.)), clamp(a * vK, 0., 1.)); if (gl_FragColor.a < .01) discard; }`;
const HEAD = `attribute vec2 tw; attribute vec3 tint; attribute float kind; uniform float uTime, uH; varying vec3 vC; varying float vK, vS;
  float fx(inout vec3 o, vec3 up, vec3 sd, float f) { vC = tint; vS = kind; // gibt die Groesse in Metern zurueck
    if (kind < .5) { float p = fract(uTime * (.28 + tw.y * .22) + tw.x); vK = smoothstep(0., .14, p) * smoothstep(.42, .16, p); return (.13 + .07 * tw.y) * vK * f; }
    float p = fract(uTime * (kind < 1.5 ? .55 : .22) * (.7 + .6 * tw.y) + tw.x); o += up * p * f * (kind < 1.5 ? .75 : kind < 2.5 ? 1.0 : .45) + sd * sin(uTime * 2. + tw.x * 40.) * .05 * f * p;
    if (kind < 1.5) { vK = 1. - p; return .040 * f * (1. - p * .6); } vK = smoothstep(0., .25, p) * (1. - p) * (kind < 2.5 ? .55 : .8); return (kind < 2.5 ? .16 + .34 * p : .10 + .08 * p) * f; }`;
const starMat = (uniforms, vertexShader) => new THREE.ShaderMaterial({ uniforms: { uTime: U.uTime, uH: U.uH, ...uniforms }, vertexShader, fragmentShader: FRAG, transparent: true, depthWrite: false });
const fieldMat = starMat({ uGrab: U.uGrab, uDigM: U.uDigM, uDigS: U.uDigS, uDig: U.uDig }, `${HEAD} attribute vec3 off; uniform vec3 uGrab; ${DIG}
  void main() { vec4 w = modelMatrix * vec4(position, 1.); vec3 up = normalize(w.xyz), o = off; float on = step(.04, distance(w.xyz, uGrab)) * digK(w.xyz), sz = fx(o, up, normalize(cross(up, vec3(.3,.1,.9))), 1.); w.xyz += o; vec4 mv = viewMatrix * w; mv.z += .06; vK *= on;
    gl_Position = projectionMatrix * mv; gl_PointSize = clamp(projectionMatrix[1][1] * uH * .5 * sz / -mv.z, kind < .5 ? uH * .011 * vK : 1.5, uH * .14); }`);
export function fieldStars(plants, center) { const P = [], O = [], T = [], C = [], K = [], v = V();
  for (const p of plants) { if (!p.mod) continue; let i = 0; for (const m of modList(p.mod)) for (const [kind, n, , col] of FX[m]) for (let j = 0; j < n; j++, i++) { const a = hash(p.seed, i, 1) * 6.283, r = .05 + .10 * hash(p.seed, i, 2); P.push(...v.copy(p.p).sub(center)); O.push(...v.set(Math.cos(a) * r, (kind ? .02 : .06) + (kind ? .22 : .30) * hash(p.seed, i, 3), Math.sin(a) * r).multiplyScalar(p.s).applyQuaternion(p.q)); T.push(hash(p.seed, i, 4), hash(p.seed, i, 5)); C.push(...col); K.push(kind); } }
  if (!K.length) return null; const m = new THREE.Points(geo({ position: [P, 3], off: [O, 3], tw: [T, 2], tint: [C, 3], kind: [K, 1] }), fieldMat); m.position.copy(center); m.renderOrder = 3; return m; }
function geo(o) { const g = new THREE.BufferGeometry(); for (const k in o) g.setAttribute(k, new THREE.Float32BufferAttribute(...o[k])); return g; }
const held = {}, heldGeo = code => held[code] ??= (() => { const P = [], T = [], L = [], C = [], K = []; let i = 0; for (const m of modList(code)) for (const [kind, , n, col] of FX[m]) for (let j = 0; j < n; j++, i++) { const top = hash(i, 11) < .3, y = top ? .06 + .18 * hash(i, 8) : -.02 - .24 * hash(i, 7), a = i * 2.4, r = top ? .03 + .05 * hash(i, 9) : .052 + .036 * y; P.push(Math.cos(a) * r, y, Math.sin(a) * r); T.push(hash(i, 5), hash(i, 6)); L.push(top ? y / .3 : 0); C.push(...col); K.push(kind); } return geo({ position: [P, 3], tw: [T, 2], leaf: [L, 1], tint: [C, 3], kind: [K, 1] }); })();
export function carrotStars(un, deform, code) { const m = starMat(un, `${HEAD} attribute float leaf; uniform float uSt, uPiv, uPh; uniform vec2 uBend, uLeaf, uWav;
  void main() { vec3 transformed = position; ${deform} float sz = fx(transformed, vec3(0.,1.,0.), vec3(1.,0.,0.), .32); vec4 mv = modelViewMatrix * vec4(transformed, 1.); mv.z += .01;
    gl_Position = projectionMatrix * mv; gl_PointSize = projectionMatrix[1][1] * uH * .5 * sz * length(modelMatrix[0].xyz) / max(.2, -mv.z); }`);
  const p = new THREE.Points(heldGeo(code), m); p.frustumCulled = false; p.renderOrder = 4; return p; }
