// Aleator – 3D dice table for the browser game (port of the UE 5 table: AleatorTableScene / SAleatorTable3D).
// Loaded as an ES module; sets window.WGTable3D and fires 'wg-table3d-ready'. See table3d/INTEGRATION.md.
//
// Look: orthographic camera pitched -56 deg, low-res render target (nearest upscale by the game) with a 1-px dark outline,
// the tray as a UI box in 3D (rim, stair corners, palette-tinted felt), a lamp with hard shadows, the cup in the back-left
// corner that throws the dice, dice gliding into their slots, 3D chain links, money pile, desk lamp + cone + motes,
// chips/cards, confetti/embers/dust, camera spring, boss tint, the Father's dark phase, Lucky glow.
// Outcomes always come from the game's rules: the view only animates (see sim.js for the relabelling).
import { THREE } from './vendor/vendor.js';
import * as K from './layout.js';
import * as Sim from './sim.js';
import * as M from './meshes.js';
import { litMaterial, Particles, Rings, SHAPE } from './fx.js';

THREE.ColorManagement.enabled = false;   // colours are used as authored (sRGB values straight through, like the palette)

const V3 = THREE.Vector3, Q4 = THREE.Quaternion, C3 = THREE.Color;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const easeInOutCubic = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const easeInOutQuad = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
const outBack = (t) => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); };
const hex = (c) => '#' + new C3(c).getHexString();
const darken = (h, k) => hex(new C3(h).multiplyScalar(1 - k));
const lighten = (h, k) => hex(new C3(h).lerp(new C3(1, 1, 1), k));

class Spring {
  constructor(k = 230, d = 21) { this.x = 0; this.v = 0; this.target = 0; this.k = k; this.d = d; }
  snap(v) { this.x = this.target = v; this.v = 0; }
  tick(dt) { for (let s = 0; s < 2; s++) { const h = dt / 2; this.v += ((this.target - this.x) * this.k - this.v * this.d) * h; this.x += this.v * h; } }
}
/** The Balatro wobble: s = A sin(50.8 t) k^3, r = R sin(40.8 t) k^2 over 0.4 s. */
class Juice {
  constructor() { this.start = -1; this.end = -1; this.s = 0; this.r = 0; }
  up(now, scale = 0.4, rot, dur = 0.4, k = 1) { this.start = now; this.end = now + dur; this.s = scale * k; this.r = (rot == null ? (Math.random() < 0.5 ? 1 : -1) * 0.6 * scale * 0.4 : rot) * k; }
  eval(now) {
    if (now < this.start || now >= this.end) return [0, 0];
    const t = now - this.start, k = (this.end - now) / (this.end - this.start);
    return [this.s * Math.sin(50.8 * t) * k * k * k, this.r * Math.sin(40.8 * t) * k * k];
  }
}

// palette keys used (BalatroFX.PALETTE / ui/palettes.js names); TABLE = felt colour (palette bg.table.base)
const DEFAULT_PAL = {
  RED: '#FE5F55', BLUE: '#009DFF', GREEN: '#4BC292', ORANGE: '#FDA200', GOLD: '#EAC058', MONEY: '#F3B958',
  BLACK: '#374244', L_BLACK: '#4F6367', PANEL: '#3A5055', PANEL_DARK: '#26353A', ANCHOR: '#8FD3E0', TABLE: '#3F8F5E',
  LINK: '#C2577E', SHADOW: 'rgba(0,0,0,0.32)',
};

/** Built-in stand-in face art (32 x 32) if the game gives no faceCanvas. */
function fallbackFace(face) {
  const v = typeof face === 'number' ? face : face && face.v != null ? face.v : 1;
  const kind = face && face.kind;
  const c = document.createElement('canvas'); c.width = c.height = 32;
  const x = c.getContext('2d');
  x.fillStyle = '#BFC7D5'; x.fillRect(2, 0, 28, 32); x.fillRect(0, 2, 32, 28);
  x.fillStyle = '#E3E8F0'; x.fillRect(2, 1, 28, 30); x.fillRect(1, 2, 30, 28);
  x.fillStyle = '#FFFFFF'; x.fillRect(2, 1, 28, 26); x.fillRect(1, 2, 30, 24);
  const L = { 1: [[1, 1]], 2: [[0, 0], [2, 2]], 3: [[0, 0], [1, 1], [2, 2]], 4: [[0, 0], [2, 0], [0, 2], [2, 2]], 5: [[0, 0], [2, 0], [1, 1], [0, 2], [2, 2]], 6: [[0, 0], [2, 0], [0, 1], [2, 1], [0, 2], [2, 2]] };
  if (kind === 'skull') { x.fillStyle = '#8F2D3B'; M.SKULL_ROWS.forEach((r, j) => [...r].forEach((ch, i) => { if (ch === 'X') x.fillRect(10 + i, 8 + j, 1, 1); })); return c; }
  for (const [i, j] of L[clamp(v | 0, 1, 6)] || []) { x.fillStyle = v === 1 ? '#FE5F55' : '#374244'; x.fillRect(5 + i * 9, 4 + j * 9, 5, 5); }
  return c;
}

const faceKey = (f) => (f == null ? '-' : typeof f === 'object' ? (f.v + ':' + (f.kind || 'normal')) : String(f));
const faceVal = (f) => (f == null ? 0 : typeof f === 'object' ? f.v : f);
const plainFace = (f) => f && (typeof f !== 'object' || !f.kind || !['skull', 'wild', 'hex'].includes(f.kind));

class TableView {
  constructor(opts = {}) {
    this.opts = opts;
    this.mobile = !!opts.mobile;
    this.rect = Object.assign({ x: 330, y: 168, w: 660, h: 312 }, opts.rect || {});
    const dens = opts.density || (this.mobile ? 0.75 : 1);
    this.W = Math.round(opts.width || this.rect.w * dens);
    this.H = Math.round(opts.height || this.rect.h * dens);
    this.faceCanvas = opts.faceCanvas || null;
    this.pal = Object.assign({}, DEFAULT_PAL, opts.palette || {});
    this.o = { ambience: true, props: true, particles: true, reduceMotion: false, particlesK: 1, shakeK: 1, juiceK: 1, noFlash: false, tilt: true };
    if (this.mobile) this.o.particlesK = 0.6;
    this.now = 0;
    this.dice = [];
    this.n = 0;
    this.links = [];
    this.linkMode = null;   // null = no links until setLinks; 'auto' = equal neighbouring plain faces; array = explicit pairs
    this.impactCbs = []; this.soundCbs = [];
    this.pending = null;
    this.hoverSlot = -1;
    this.money = -1; this.pileShown = 0; this.pileIncoming = 0; this.pileTickT = 0;
    this.dark = 0; this.darkOn = false; this.bossHex = null;
    this.lampFlicker = 0; this.flashFrame = 0; this.luckyT = 0; this.luckyPos = new V3();
    this.introT = 0;
    this.pointer = null;
    this.lastClack = []; this.lastAnyClack = -1;
    this._build();
  }

  // ================================================================ build
  _build() {
    const canvas = this.canvas = document.createElement('canvas');
    canvas.width = this.W; canvas.height = this.H;
    const r = this.renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: false, premultipliedAlpha: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
    r.setPixelRatio(1);
    r.setSize(this.W, this.H, false);
    r.outputColorSpace = THREE.LinearSRGBColorSpace;
    r.setClearColor(0x000000, 0);
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.BasicShadowMap;   // hard pixel shadows

    const scene = this.scene = new THREE.Scene();
    this.root = new THREE.Group(); scene.add(this.root);

    // render target with depth for the outline pass
    const rt = this.rt = new THREE.WebGLRenderTarget(this.W, this.H, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: true });
    rt.depthTexture = new THREE.DepthTexture(this.W, this.H);
    rt.depthTexture.type = THREE.UnsignedIntType;

    // camera
    this.ppu = this.opts.pxPerUnit || Math.min(this.rect.w / 150, this.rect.h / 70.9);
    this.fw = this.rect.w / this.ppu; this.fh = this.rect.h / this.ppu;
    const cam = this.camera = new THREE.OrthographicCamera(-this.fw / 2, this.fw / 2, this.fh / 2, -this.fh / 2, 1, 900);
    this.camPitchOff = new Spring(60, 14); this.camDolly = new Spring(); this.camPunch = new Spring(); this.pushIn = false;
    const p = THREE.MathUtils.degToRad(K.PITCH_DEG);
    this.camUp0 = new V3(0, Math.cos(p), -Math.sin(p));
    // focus: the tray centre sits a little above the window centre (room for the hint lines below)
    this.focus = new V3(0, 0, 0).addScaledVector(this.camUp0, -(this.opts.focusUp != null ? this.opts.focusUp : 3.2));

    // post pass (outline + UI drop shadow + transparency)
    this.post = new THREE.Scene();
    this.postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.postMat = new THREE.ShaderMaterial({
      uniforms: {
        tCol: { value: rt.texture }, tDepth: { value: rt.depthTexture }, texel: { value: new THREE.Vector2(1 / this.W, 1 / this.H) },
        outline: { value: new C3() }, shadowCol: { value: new THREE.Vector4(0, 0, 0, 0.3) }, shadowOff: { value: new THREE.Vector2() },
        near: { value: 1 }, far: { value: 900 }, depthThr: { value: 2.6 }, useShadow: { value: 1 },
      },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: `
        uniform sampler2D tCol; uniform sampler2D tDepth; uniform vec2 texel; uniform vec3 outline; uniform vec4 shadowCol;
        uniform vec2 shadowOff; uniform float near; uniform float far; uniform float depthThr; uniform float useShadow;
        varying vec2 vUv;
        float lin(vec2 uv) { return near + texture2D(tDepth, uv).r * (far - near); }
        void main() {
          vec4 c = texture2D(tCol, vUv);
          vec2 dx = vec2(texel.x, 0.0), dy = vec2(0.0, texel.y);
          if (c.a < 0.02) {
            float a = max(max(texture2D(tCol, vUv + dx).a, texture2D(tCol, vUv - dx).a), max(texture2D(tCol, vUv + dy).a, texture2D(tCol, vUv - dy).a));
            if (a > 0.5) { gl_FragColor = vec4(outline, 1.0); return; }
            if (useShadow > 0.5 && texture2D(tCol, vUv + shadowOff).a > 0.5) { gl_FragColor = vec4(shadowCol.rgb * shadowCol.a, shadowCol.a); return; }
            gl_FragColor = vec4(0.0); return;
          }
          float d = lin(vUv);
          float n = min(min(lin(vUv + dx), lin(vUv - dx)), min(lin(vUv + dy), lin(vUv - dy)));
          if (d - n > depthThr) c.rgb = outline * c.a;
          gl_FragColor = c;
        }`,
      depthTest: false, depthWrite: false,
    });
    this.post.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.postMat));

    this._buildLights();
    this._buildTray();
    this._buildCup();
    this._buildProps();
    this.particles = new Particles(this.mobile ? 320 : 900);
    this.root.add(this.particles.points);
    this.motes = new Particles(16);
    this.root.add(this.motes.points);
    this.rings = new Rings(8);
    this.root.add(this.rings.group);
    this.sprites = [];
    this.raycaster = new THREE.Raycaster();
    this.applyPalette();
    this._tickCamera(0);
  }

  _buildLights() {
    const s = this.scene;
    // warm desk-lamp key with a hard shadow (high back-right), cool fill without shadows
    const key = this.key = new THREE.DirectionalLight(0xFFD9A6, 1.9);
    key.position.set(125, 240, -95);
    key.target.position.set(-14, 0, 12);
    key.castShadow = true;
    const sc = key.shadow.camera;
    sc.left = -95; sc.right = 95; sc.top = 70; sc.bottom = -70; sc.near = 50; sc.far = 600;
    key.shadow.mapSize.set(this.mobile ? 512 : 1024, this.mobile ? 512 : 1024);
    key.shadow.bias = -0.0015; key.shadow.normalBias = 0.3;
    s.add(key, key.target);
    this.keyBase = 1.9;
    const fill = this.fill = new THREE.DirectionalLight(0xC9D0E4, 1.6);
    fill.position.set(-80, 120, 160);
    s.add(fill);
    this.fillBase = 1.6;
    // Father phase 2: red rim light grazing in from behind
    const rim = this.rim = new THREE.DirectionalLight(0xFF2A2A, 0);
    rim.position.set(30, 60, -200);
    s.add(rim);
    // lamp bulb pool + Lucky Hit glow (always present: the shader program never changes)
    this.bulb = new THREE.PointLight(0xFFD9A6, 0, 60, 1.2);
    s.add(this.bulb);
    this.luckyLight = new THREE.PointLight(0x4BC292, 0, 40, 1.4);
    s.add(this.luckyLight);
    this.moodLamp = new C3(0xFFD9A6);
  }

  _buildTray() {
    this.trayMat = litMaterial({ vertexColors: true, lit: 0.32, amb: 0.82 });
    this.tray = new THREE.Mesh(new THREE.BufferGeometry(), this.trayMat);
    this.tray.receiveShadow = true;
    this.root.add(this.tray);
    this.feltCanvas = document.createElement('canvas');
    this.feltTex = new THREE.CanvasTexture(M.feltCanvas(5, this.feltCanvas));
    this.feltTex.magFilter = THREE.NearestFilter; this.feltTex.minFilter = THREE.NearestFilter; this.feltTex.generateMipmaps = false;
    this.feltMat = litMaterial({ map: this.feltTex, lit: 0.42, amb: 0.7 });
    const fg = new THREE.PlaneGeometry(K.FELT_HX * 2, K.FELT_HZ * 2);
    fg.rotateX(-Math.PI / 2);
    this.felt = new THREE.Mesh(fg, this.feltMat);
    this.felt.receiveShadow = true;
    this.root.add(this.felt);
    this.feltSlots = 5;
    this.feltCol = new C3(this.pal.TABLE); this.feltColTarget = this.feltCol.clone();
  }

  _buildCup() {
    this.cupMat = litMaterial({ vertexColors: true, lit: 0.55, amb: 0.55 });
    this.cupPivot = new THREE.Group();
    this.cup = new THREE.Mesh(M.cupGeometry(), this.cupMat);
    this.cup.castShadow = true; this.cup.receiveShadow = true;
    this.cupPivot.add(this.cup);
    this.root.add(this.cupPivot);
    this.cupDir = K.cupDir();
    this.cupPivotPos = K.CUP_BASE.clone().addScaledVector(this.cupDir, K.CUP_R_BOTTOM);
    this.cup.position.copy(K.CUP_BASE).sub(this.cupPivotPos);
    this.cupTip = 0; this.cupTipTarget = 0; this.lastCupTip = 0;
    this.cupHop = new Spring(260, 11); this.cupHop.snap(0); this.cupHop.x = 26;   // intro: the cup drops in
    this.cupWobble = new Spring(180, 7);
  }

  _buildProps() {
    this.decorMat = litMaterial({ vertexColors: true, lit: 0.3, amb: 0.62 });
    // desk lamp on the right rim
    const lamp = M.deskLamp();
    this.lampGroup = new THREE.Group();
    this.lampGroup.position.copy(K.LAMP_FOOT);
    this.lampBody = new THREE.Mesh(lamp.body, this.decorMat);
    this.bulbMat = new THREE.MeshBasicMaterial({ vertexColors: true });
    this.lampBulb = new THREE.Mesh(lamp.bulb, this.bulbMat);
    this.lampGroup.add(this.lampBody, this.lampBulb);
    this.root.add(this.lampGroup);
    const mouth = K.LAMP_FOOT.clone().add(lamp.mouth), dir = lamp.dir;
    this.lampMouth = mouth; this.lampDir = dir;
    this.bulb.position.copy(mouth).addScaledVector(dir, 4);
    // banded translucent light cone from the mouth down to the felt
    const len = (mouth.y - 0.5) / Math.max(0.2, -dir.y);
    this.coneLen = len;
    const cg = M.coneGeometry(lamp.mouthR * 0.85, lamp.mouthR * 3.2, len, 14);
    this.coneMat = new THREE.ShaderMaterial({
      uniforms: { col: { value: new C3(0xFFD9A6) }, alpha: { value: 0.08 } },
      vertexShader: 'varying float vV; void main(){ vV = uv.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'uniform vec3 col; uniform float alpha; varying float vV; void main(){ float band = floor(vV * 5.0) / 5.0; gl_FragColor = vec4(col * alpha * (0.45 + 0.75 * band), 1.0); }',
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    });
    this.cone = new THREE.Mesh(cg, this.coneMat);
    this.cone.position.copy(mouth);
    this.cone.quaternion.setFromUnitVectors(new V3(0, -1, 0), dir);
    this.cone.renderOrder = 6;
    this.root.add(this.cone);
    this.moteData = [];
    for (let i = 0; i < 12; i++) {
      const t = 0.15 + Math.random() * 0.75;
      this.moteData.push({ t, a: Math.random() * Math.PI * 2, rr: Math.random(), phase: Math.random() * 10, i: -1 });
    }
    // money pile (instanced octagonal coins) + coins in flight
    const coinGeo = M.coinGeometry();
    this.coinMat = litMaterial({ vertexColors: true, lit: 0.3, amb: 0.7 });
    this.pile = new THREE.InstancedMesh(coinGeo, this.coinMat, 54);
    this.pile.count = 0; this.pile.castShadow = true; this.pile.receiveShadow = true;
    this.pile.frustumCulled = false;
    this.root.add(this.pile);
    this.flyCoins = new THREE.InstancedMesh(coinGeo, this.coinMat, 16);
    this.flyCoins.count = 0; this.flyCoins.frustumCulled = false;
    this.root.add(this.flyCoins);
    this.coinFx = [];
    // dressing: chips on the left rim, two face-down cards on the right rim
    this.dressing = new THREE.Group();
    const rimL = -(K.OUT_HX - K.RIM_W * 0.5), rimR = K.OUT_HX - K.RIM_W * 0.5;
    const chip = (c, x, y, z, rot) => { const m = new THREE.Mesh(M.chipGeometry(c), this.decorMat); m.position.set(x, y, z); m.rotation.y = rot; m.castShadow = true; this.dressing.add(m); };
    chip('#B8433B', rimL, K.RIM_H, 14, 0); chip('#3A6FB0', rimL + 0.15, K.RIM_H + 0.85, 14.2, 0.3); chip('#B8433B', rimL, K.RIM_H + 1.7, 13.9, 0.6);
    chip('#E4DCC8', rimL - 0.3, K.RIM_H, 21, 0.2); chip('#3A6FB0', rimL, K.RIM_H + 0.85, 21.3, 0.5);
    const card = (z, y, rot) => { const m = new THREE.Mesh(M.cardGeometry(), this.decorMat); m.position.set(rimR, y, z); m.rotation.y = rot; this.dressing.add(m); };
    card(18, K.RIM_H, THREE.MathUtils.degToRad(4)); card(16.6, K.RIM_H + 0.45, THREE.MathUtils.degToRad(-11));
    this.root.add(this.dressing);
    // chain material (shared geometry, one material per link for its flash)
    this.chainGeo = null;
  }

  // ================================================================ palette / theme
  /** Palette: BalatroFX.PALETTE-like keys (+ TABLE = felt colour). Rebuilds the tray colours. */
  setPalette(p) { Object.assign(this.pal, p || {}); this.applyPalette(); }
  applyPalette() {
    const P = this.pal;
    const trayPal = { PANEL: P.PANEL, BAND: lighten(P.PANEL, 0.12), PANEL_DARK: P.PANEL_DARK, INNER: darken(P.L_BLACK, 0.35) };
    if (this.tray.geometry) this.tray.geometry.dispose();
    this.tray.geometry = M.trayGeometry(trayPal);
    this.postMat.uniforms.outline.value.set(darken(P.PANEL_DARK, 0.62));
    const sh = /rgba?\(([^)]+)\)/.exec(P.SHADOW || '');
    if (sh) { const a = sh[1].split(',').map(Number); this.postMat.uniforms.shadowCol.value.set(a[0] / 255, a[1] / 255, a[2] / 255, a[3] == null ? 1 : a[3]); }
    this.feltColTarget.set(this.bossHex || P.TABLE);
    const lc = P.LINK || '#C2577E';
    if (this.chainGeo) this.chainGeo.dispose();
    this.chainGeo = M.chainGeometry(lc, lighten(lc, 0.35), darken(lc, 0.3), darken(lc, 0.72));
    for (const L of this.links) L.mesh.geometry = this.chainGeo;
  }
  /** Table colour of the round: null = the palette's table colour, else the boss colour (#RRGGBB). */
  setTableColour(h) { this.bossHex = h || null; this.feltColTarget.set(this.bossHex || this.pal.TABLE); }

  setOptions(o) {
    Object.assign(this.o, o || {});
    this.lampGroup.visible = this.o.props;
    this.dressing.visible = this.o.props && !this.mobile;
  }
  onImpact(cb) { this.impactCbs.push(cb); return () => { this.impactCbs = this.impactCbs.filter((c) => c !== cb); }; }
  onSound(cb) { this.soundCbs.push(cb); return () => { this.soundCbs = this.soundCbs.filter((c) => c !== cb); }; }
  _sound(name, vol, pos) { const pan = pos ? clamp(pos.x / 70, -1, 1) : 0; for (const cb of this.soundCbs) cb(name, vol, pan); }
  get motionK() { return this.o.reduceMotion ? 0 : 1; }
  get juiceK() { return (this.o.reduceMotion ? 0.3 : 1) * this.o.juiceK; }
  get shakeK() { return (this.o.reduceMotion ? 0 : 1) * this.o.shakeK; }
  fxCount(n) { return this.o.particles ? Math.max(0, Math.round(n * this.o.particlesK)) : 0; }

  // ================================================================ dice data
  _norm(d) {
    if (!d) return null;
    let faces = d.faces && d.faces.length ? d.faces.slice(0, 6) : null, up = d.up;
    if (!faces) {
      // only the up face given: put it on face 0, standard values around it (opposite = 7 - v)
      const f = d.face != null ? d.face : 1, v = clamp(faceVal(f) | 0, 1, 6) || 1;
      const rest = [1, 2, 3, 4, 5, 6].filter((x) => x !== v && x !== 7 - v);
      faces = [f, rest[0], rest[1], rest[2], rest[3], 7 - v].map((x, i) => (i === 0 ? x : (typeof f === 'object' ? { v: x, kind: 'normal' } : x)));
      up = 0;
    } else {
      while (faces.length < 6) faces.push(faces[faces.length % Math.max(1, faces.length)]);
      if (up == null) up = d.face != null ? Math.max(0, faces.findIndex((f) => faceKey(f) === faceKey(d.face))) : 0;
    }
    return { faces, up: clamp(up | 0, 0, 5), type: d.type || 'standard', held: !!d.held, anchored: !!d.anchored, frozen: !!d.frozen, ghost: !!d.ghost, lucky: !!d.lucky };
  }
  _atlas(data) {
    const key = data.type + '|' + data.faces.map(faceKey).join(',');
    this._atlasCache = this._atlasCache || new Map();
    let t = this._atlasCache.get(key);
    if (t) return t;
    const c = document.createElement('canvas'); c.width = M.ATLAS_W; c.height = M.ATLAS_H;
    const x = c.getContext('2d');
    x.imageSmoothingEnabled = false;
    let edge = '#BFC7D5';
    data.faces.forEach((f, k) => {
      let src = null;
      try { src = this.faceCanvas ? this.faceCanvas(f, data.type) : null; } catch (e) { src = null; }
      if (!src) src = fallbackFace(f);
      if (k === 0) {
        // the type's edge colour: the art's border pixel at the left middle
        const tmp = document.createElement('canvas'); tmp.width = 32; tmp.height = 32;
        const tx = tmp.getContext('2d'); tx.drawImage(src, 0, 0, 32, 32);
        const px = tx.getImageData(0, 16, 1, 1).data;
        if (px[3] > 200) edge = `rgb(${px[0]},${px[1]},${px[2]})`;
      }
      const cx = (k % 4) * 32, cy = ((k / 4) | 0) * 32;
      x.fillStyle = edge; x.fillRect(cx, cy, 32, 32);
      x.drawImage(src, cx, cy, 32, 32);
    });
    x.fillStyle = edge; x.fillRect(64, 32, 32, 32);   // cell 6: bevels
    x.fillStyle = darken(edge, 0.08); x.fillRect(96, 32, 32, 32);
    t = new THREE.CanvasTexture(c);
    t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; t.generateMipmaps = false;
    if (this._atlasCache.size > 80) { for (const v of this._atlasCache.values()) v.dispose(); this._atlasCache.clear(); }
    this._atlasCache.set(key, t);
    return t;
  }
  _newDie() {
    const mat = litMaterial({ die: true, lit: 0.45, amb: 0.62 });
    const mesh = new THREE.Mesh(M.dieGeometry(), mat);
    mesh.castShadow = true; mesh.receiveShadow = true;
    mesh.visible = false;
    this.root.add(mesh);
    return {
      mesh, mat, u: mat.userData.u, data: null, mode: 'hidden', restPos: new V3(), restQuat: new Q4(), track: -1,
      lift: new Spring(), scoreLift: new Spring(), tilt: new Spring(), sink: new Spring(), hover: new Spring(), squash: new Spring(520, 18),
      jumpX: 0, jumpV: 0, juice: new Juice(), flash: 0, glow: 0, skullGlow: 0,
      tint: new THREE.Vector4(), tintTarget: new THREE.Vector4(), dissolve: 0, dissolveRate: 0, emberAcc: 0,
      arc: null, dragX: new Spring(300, 30), dragZ: new Spring(300, 30), marker: null, visible: false, scoring: false,
      drawPos: new V3(), drawQuat: new Q4(), atlasKey: '',
    };
  }
  _apply(D, data) {
    const n = this._norm(data);
    if (!n) return;
    D.data = n;
    const tex = this._atlas(n);
    if (D.mat.map !== tex) { D.mat.map = tex; D.mat.needsUpdate = true; }
    D.mat.transparent = n.ghost;
  }
  _setSlotCount(n) {
    while (this.dice.length < n) this.dice.push(this._newDie());
    while (this.dice.length > n) { const D = this.dice.pop(); this._freeMarker(D); this.root.remove(D.mesh); D.mat.dispose(); }
    this.n = n;
    if (this.feltSlots !== n) { M.feltCanvas(n, this.feltCanvas); this.feltTex.needsUpdate = true; this.feltSlots = n; }
    this.lastClack = new Array(n).fill(-1);
  }
  slotPos(i) { return K.slotPos(i, this.n); }

  // ================================================================ API: hand / roll
  /** New hand: N slots; anchored dice stay where they are (with their face), the others are in the cup. */
  beginHand(dice) {
    this._finishPending();
    this._setSlotCount(dice.length);
    let hidden = 0;
    dice.forEach((d, i) => {
      const D = this.dice[i];
      this._apply(D, d);
      D.dissolve = 0; D.dissolveRate = 0; D.tintTarget.set(0, 0, 0, 0); D.scoreLift.target = 0; D.tilt.target = 0; D.sink.target = 0; D.scoring = false;
      if (D.data.anchored) { D.mode = 'rest'; D.restPos.copy(this.slotPos(i)); D.restQuat.copy(Sim.restQuat(D.data.up)); }
      else { D.mode = 'hidden'; hidden++; }
    });
    for (const L of this.links) { L.dying = true; L.pop.target = 0; }
    // materialise sparkles at the cup mouth (the dice are poured from the cup)
    if (hidden) {
      const m = K.CUP_BASE.clone().add(new V3(0, K.CUP_HEIGHT + 2, 0));
      this._emit(m, this.fxCount(10), ['#FFFFFF', '#009DFF', this.pal.ORANGE], 30, 1.4, 0.6, -20, 0.8, SHAPE.spark);
    }
  }

  /**
   * Roll the given slots to the final state (faces decided by the rules). final: whole table (indexed by slot) or parallel
   * to slots. initial: cup throw (else hops). onDone fires once every die rests in its slot.
   */
  roll(slots, final, initial, onDone) {
    this._finishPending();
    slots = (slots || []).filter((s) => s >= 0 && s < this.n);
    if (final) {
      const whole = final.length === this.n;
      slots.forEach((s, k) => { const f = whole ? final[s] : final[k]; if (f) this._apply(this.dice[s], f); });
      if (whole) final.forEach((f, s) => { if (!slots.includes(s) && f) this._apply(this.dice[s], f); });
    }
    const P = this.pending = { slots, onDone, t0: this.now, initial: false, res: null, nextImpact: 0 };
    if (!slots.length) { P.empty = true; return; }
    P.initial = !!initial || slots.some((s) => this.dice[s].mode === 'hidden' || !this.dice[s].visible);
    const obstacles = [];
    this.dice.forEach((D, s) => { if (!slots.includes(s) && D.mode !== 'hidden') obstacles.push({ p: this.slotPos(s), q: D.restQuat }); });
    const faces = slots.map((s) => this.dice[s].data.up);
    const slotP = slots.map((s) => this.slotPos(s));
    this._seed = (this._seed || 0xA1E7) + 7919;
    if (P.initial) {
      // first attempt now, better ones on the next frames while the cup tips (see _tickRoll)
      P.job = new Sim.ThrowJob(slotP, faces, obstacles, this._seed);
      P.job.step();
      P.res = P.job.result();
      for (const s of slots) { const D = this.dice[s]; D.mode = 'hidden'; D.lift.snap(0); }
      this.cupTipTarget = 1;
      this._sound('rattle', Math.min(0.75, 0.38 + 0.06 * slots.length), K.CUP_BASE);
      P.throwSound = false;
    } else {
      const cur = slots.map((s) => { const D = this.dice[s]; return { p: D.visible ? D.drawPos.clone() : this.slotPos(s), q: D.visible ? D.drawQuat.clone() : D.restQuat.clone() }; });
      P.res = Sim.simulateHop(cur, slotP, faces, obstacles, this._seed);
    }
    slots.forEach((s, k) => { const D = this.dice[s]; D.mode = 'track'; D.track = k; D.arc = null; });
    this.lastRoll = { ms: P.res.ms, duration: P.res.duration, attempts: P.res.attempts, initial: P.initial };
  }
  _finishPending() {
    const P = this.pending;
    if (!P) return;
    this.pending = null;
    if (P.res) P.slots.forEach((s, k) => {
      const D = this.dice[s]; if (!D || D.mode !== 'track') return;
      const tr = P.res.tracks[k]; D.restPos.copy(tr.g1p); D.restQuat.copy(Sim.restQuat(D.data.up)); D.mode = 'rest'; D.track = -1;
    });
    this.cupTipTarget = 0;
    if (P.onDone) P.onDone();
  }
  isBusy() { return !!this.pending || this.dice.some((D) => D.mode === 'swap'); }

  /** Update states without animation (hold lift, anchored / frozen / ghost looks); a changed face turns over in place. */
  setDice(dice) {
    if (dice.length !== this.n) {
      this.beginHand(dice);
      this.dice.forEach((D, i) => { if (D.mode === 'hidden') { D.mode = 'rest'; D.restPos.copy(this.slotPos(i)); D.restQuat.copy(Sim.restQuat(D.data.up)); } });
      return;
    }
    dice.forEach((d, i) => {
      const D = this.dice[i], oldKey = D.data ? faceKey(D.data.faces[D.data.up]) : null;
      this._apply(D, d);
      if (D.mode === 'hidden') { D.mode = 'rest'; D.restPos.copy(this.slotPos(i)); D.restQuat.copy(Sim.restQuat(D.data.up)); return; }
      const want = Sim.restQuat(D.data.up);
      if (D.mode === 'rest' && (oldKey !== faceKey(D.data.faces[D.data.up]) || D.restQuat.angleTo(want) > 0.01)) {
        D.restQuat.copy(want); D.juice.up(this.now, 0.4, null, 0.4, this.juiceK); if (!this.o.noFlash) D.flash = 0.5;
      }
    });
  }

  /** Swap two slots: the dice travel in an arc. */
  swap(a, b) {
    if (a === b || !this.dice[a] || !this.dice[b]) return;
    const where = (D) => { const p = D.visible ? D.drawPos.clone() : D.restPos.clone(); p.y = Math.max(p.y, K.DIE_H); return p; };
    const pa = where(this.dice[a]), pb = where(this.dice[b]);
    [this.dice[a], this.dice[b]] = [this.dice[b], this.dice[a]];
    const start = (D, from, to, h) => { if (D.mode === 'hidden') return; D.arc = { from, to, t0: this.now, dur: 0.32, h }; D.restPos.copy(to); D.mode = 'swap'; };
    start(this.dice[a], pb, this.slotPos(a), 16);
    start(this.dice[b], pa, this.slotPos(b), 6);
    if (this.dragSlot === a || this.dragSlot === b) this.dragSlot = -1;
  }

  // ================================================================ API: scoring show
  /** tints[i]: null | 'none' | 'used' (used, not scoring) | 'unused' | 'debuffed' | { colour, a }. Pushes the camera in. */
  setTints(tints) {
    tints = tints || [];
    this.pushIn = tints.some((t) => t && t !== 'none');
    this.dice.forEach((D, i) => {
      const t = tints[i];
      const set = (c, a, sink) => { const k = new C3(c); D.tintTarget.set(k.r, k.g, k.b, a); D.sink.target = sink; };
      if (t === 'used') set('#374244', 0.4, 0);
      else if (t === 'unused') set('#1C2426', 0.7, -1.6);
      else if (t === 'debuffed') set('#5A2A3A', 0.5, -1.6);
      else if (t && typeof t === 'object') set(t.colour, t.a == null ? 0.4 : t.a, t.sink || 0);
      else set('#000000', 0, 0);
    });
  }
  liftScoring(slots) { for (const s of slots || []) { const D = this.dice[s]; if (!D) continue; D.scoring = true; D.scoreLift.target = 9; D.tilt.target = -16; } }
  punchDie(slot, juice = 0.4, flash = 0.5) {
    const D = this.dice[slot]; if (!D) return;
    D.juice.up(this.now, juice, null, 0.4, this.juiceK);
    if (!this.o.noFlash) D.flash = Math.max(D.flash, flash);
    this._emit(D.restPos.clone().add(new V3(0, K.DIE_H + D.scoreLift.x, 0)), this.fxCount(6), [this.pal.GOLD], 90, 1.6, 0.45, -260, 0.8, SHAPE.spark);
  }
  /** pairs: [[a, b], ...] slots linked in the formation, or 'auto' (equal neighbouring plain faces), or null/[] none. */
  setLinks(pairs) { this.linkMode = pairs === 'auto' ? 'auto' : (pairs || []).map(([a, b]) => [Math.min(a, b), Math.max(a, b)]); }
  linkFlash(a, b, big) {
    const lo = Math.min(a, b), hi = Math.max(a, b);
    let L = this.links.find((x) => x.a === lo && x.b === hi);
    if (!L) L = this._addLink(lo, hi);
    L.dying = false; L.pop.target = 1; L.pop.v += 6; L.flash = 1; L.big = !!big; L.sparkT = 0;
  }
  thump(big) {
    const hop = (big ? 0.1 : 0.05) * K.DIE;
    for (const D of this.dice) {
      if (!D.visible) continue;
      D.jumpV += Math.sqrt(2 * 2400 * hop);
      this._emit(D.restPos.clone().setY(1), this.fxCount(big ? 4 : 2), ['#CFE3D2'], 50, 3.2, 0.35, 0, 0.2, SHAPE.round, 0.55);
      if (big && !this.o.noFlash) D.flash = Math.max(D.flash, 0.5);
    }
    if (this.o.particles) this.rings.spawn(new V3(0, 0.3, K.SLOT_Z - 2), '#E8F4EA', big ? 140 : 110, big ? 0.42 : 0.34, big ? 0.32 : 0.22);
    this.camPunch.v += (big ? -900 : -550) * this.shakeK;
    this.cupWobble.v += (big ? 3 : 1.8) * this.juiceK;
    this.lampFlicker = 1;
    if (big) this.flashFrame = 1;
  }
  clearScoring() {
    for (const D of this.dice) { D.scoring = false; D.scoreLift.target = 0; D.tilt.target = 0; D.sink.target = 0; D.tintTarget.set(0, 0, 0, 0); }
    this.pushIn = false;
  }
  dissolveAll(dur = 0.8) {
    for (const D of this.dice) if (D.visible) D.dissolveRate = 1 / Math.max(0.05, dur);
    for (const L of this.links) { L.dying = true; L.pop.target = 0; L.flash = 0; }
  }
  cameraPunch(a = 0.5) { this.camPunch.v -= 700 * clamp(a, 0, 2) * this.shakeK; }

  // ================================================================ API: cosmetic hooks
  setMoney(n) {
    const first = this.money < 0;
    this.money = Math.max(0, n | 0);
    if (first) { this.pileShown = this._pileTarget(); this.pileIncoming = 0; this._rebuildPile(); }
  }
  setDarkPhase(on) { this.darkOn = !!on; }
  bust() {
    const smoke = ['#4A4058', '#6E6380'];
    for (const D of this.dice) {
      if (!D.visible) continue;
      D.juice.up(this.now, 0.45, null, 0.4, this.juiceK);
      D.jumpV += 70 * this.juiceK;
      const f = D.data && D.data.faces[D.data.up];
      if (f && typeof f === 'object' && f.kind === 'skull') {
        D.skullGlow = 1;
        this._emit(D.restPos.clone().add(new V3(0, K.DIE_H + D.scoreLift.x, K.DIE_H * 0.5)), this.fxCount(4), smoke, 12, 8, 1.0, 22, 1, SHAPE.smoke, 0.85);
      }
    }
    for (let i = 0; i < Math.max(1, this.n); i++) {
      const at = new V3(this.slotPos(i).x, K.DIE_H * 0.6, K.SLOT_Z + K.DIE_H + 2);
      this._emit(at, this.fxCount(3), [smoke[i % 2]], 18, 15, 1.2, 34, 0.9, SHAPE.smoke, 0.75);
    }
    if (this.fxCount(1) > 0) this._spawnSprite('skull', new V3(0, K.DIE_H + 4, K.SLOT_Z + K.DIE_H + 3), new V3(0, 22, 0), 1.2, 9, 11);
    this.camPunch.v -= 1100 * this.shakeK;
    this.lampFlicker = 1;
  }
  celebrate() {
    const cols = [this.pal.MONEY, this.pal.GOLD, '#FFFFFF', this.pal.ORANGE];
    this._confetti(new V3(-24, K.DIE_H, K.SLOT_Z - 4), this.fxCount(50), cols, 120, 2.7, 1.3, -150, 0.95);
    this._confetti(new V3(24, K.DIE_H, K.SLOT_Z - 4), this.fxCount(40), cols, 120, 2.7, 1.3, -150, 0.95);
    if (this.o.props) {
      const n = Math.min(10, Math.max(4, this.fxCount(10)));
      for (let i = 0; i < n; i++) {
        const st = (Math.random() * 6) | 0, top = this._stackTop(st);
        const target = this._stackPos(st).setY(top * M.COIN_THICK + M.COIN_THICK / 2);
        this._launchCoin(target.clone().add(new V3((Math.random() - 0.5) * 12, 20 + i * 3, (Math.random() - 0.5) * 12)), new V3(0, -10, 0), true, target, 2, -i * 0.06);
      }
    }
  }

  // ================================================================ API: projection / input
  _project(p) {
    const v = p.clone().project(this.camera);
    return { x: this.rect.x + (v.x + 1) / 2 * this.rect.w, y: this.rect.y + (1 - v.y) / 2 * this.rect.h };
  }
  /** Virtual-px centre of the die in its slot at rest (pop-ups add their own offsets). */
  slotAnchor(slot) { return slot >= 0 && slot < this.n ? this._project(this.slotPos(slot)) : { x: this.rect.x + this.rect.w / 2, y: this.rect.y + this.rect.h / 2 }; }
  /** Virtual-px position for the slot numeral on the tray's front face. */
  numeralAnchor(slot) { const p = this.slotPos(slot); return this._project(new V3(p.x, (K.TRAY_BOTTOM + K.RIM_H) / 2 - 0.5, K.OUT_HZ)); }
  /** Virtual-px bounds of the tray (for the game's own drop shadow / layout). */
  trayRect() {
    const a = this._project(new V3(-K.OUT_HX, K.RIM_H, -K.OUT_HZ)), b = this._project(new V3(K.OUT_HX, K.TRAY_BOTTOM, K.OUT_HZ));
    return { x: a.x, y: a.y, w: b.x - a.x, h: b.y - a.y };
  }
  _ray(x, y) {
    const ndc = new THREE.Vector2((x - this.rect.x) / this.rect.w * 2 - 1, -((y - this.rect.y) / this.rect.h * 2 - 1));
    this.raycaster.setFromCamera(ndc, this.camera);
    return this.raycaster;
  }
  /** Slot under the virtual-px point (raycast on the dice, then the slot footprint), -1 = none. */
  pick(x, y) {
    if (x < this.rect.x || y < this.rect.y || x > this.rect.x + this.rect.w || y > this.rect.y + this.rect.h) return -1;
    const rc = this._ray(x, y);
    const meshes = this.dice.filter((D) => D.visible && D.dissolve <= 0).map((D) => D.mesh);
    const hit = rc.intersectObjects(meshes, false)[0];
    if (hit) return this.dice.findIndex((D) => D.mesh === hit.object);
    const gapPx = K.slotGap(this.n) * this.ppu * 0.5;
    for (let s = 0; s < this.n; s++) {
      if (this.dice[s].mode === 'hidden') continue;
      const a = this.slotAnchor(s);
      if (Math.abs(x - a.x) < gapPx && y > a.y - 52 && y < a.y + 40) return s;
    }
    return -1;
  }
  setHover(slot) { this.hoverSlot = slot; }
  /** Pointer in virtual px (null = outside): slight camera tilt toward the mouse. */
  setPointer(x, y) { this.pointer = x == null ? null : { x, y }; }
  dragStart(slot) {
    const D = this.dice[slot]; if (!D || D.mode !== 'rest') return false;
    this.dragSlot = slot; D.mode = 'drag';
    D.dragX.snap(D.drawPos.x); D.dragZ.snap(D.drawPos.z);
    return true;
  }
  dragMove(x, y) {
    const D = this.dice[this.dragSlot]; if (!D || D.mode !== 'drag') return;
    const rc = this._ray(x, y), plane = new THREE.Plane(new V3(0, 1, 0), -(K.DIE_H + 6.4)), hit = new V3();
    if (rc.ray.intersectPlane(plane, hit)) { D.dragX.target = clamp(hit.x, -K.FELT_HX + 8, K.FELT_HX - 8); D.dragZ.target = clamp(hit.z, -K.FELT_HZ + 8, K.FELT_HZ - 8); }
  }
  /** Ends a drag; returns the nearest slot to the drop point. The die flies back home unless the game calls swap(). */
  dragEnd() {
    const s = this.dragSlot; const D = this.dice[s]; this.dragSlot = -1;
    if (!D || D.mode !== 'drag') return -1;
    let best = s, bd = Infinity;
    for (let i = 0; i < this.n; i++) { const d = Math.abs(this.slotPos(i).x - D.drawPos.x); if (d < bd) { bd = d; best = i; } }
    D.arc = { from: D.drawPos.clone(), to: this.slotPos(s), t0: this.now, dur: 0.22, h: 2 }; D.mode = 'swap';
    return best;
  }

  // ================================================================ links
  _addLink(a, b) {
    const mat = litMaterial({ vertexColors: true, lit: 0.25, amb: 0.85 });
    const mesh = new THREE.Mesh(this.chainGeo, mat);
    mesh.castShadow = true; mesh.renderOrder = 2;
    this.root.add(mesh);
    const L = { a, b, mesh, mat, pop: new Spring(230, 14), flash: 0, big: false, dying: false, seed: Math.random() * 10, sparkT: -1, spark: null };
    L.pop.snap(0); L.pop.target = 1;
    this.links.push(L);
    return L;
  }
  _rebuildLinks() {
    const want = [];
    if (!this.pending && this.linkMode) {
      const cand = this.linkMode === 'auto'
        ? this.dice.slice(0, -1).map((_, i) => [i, i + 1]).filter(([a, b]) => { const A = this.dice[a].data, B = this.dice[b].data; return A && B && plainFace(A.faces[A.up]) && plainFace(B.faces[B.up]) && faceVal(A.faces[A.up]) === faceVal(B.faces[B.up]); })
        : this.linkMode;
      for (const [a, b] of cand) {
        const A = this.dice[a], B = this.dice[b];
        if (!A || !B || !A.visible || !B.visible || A.dissolve > 0 || B.dissolve > 0) continue;
        if (A.mode !== 'rest' || B.mode !== 'rest') continue;
        want.push([a, b]);
      }
    }
    for (const L of this.links) {
      const w = want.some(([a, b]) => a === L.a && b === L.b);
      if (!w && L.flash <= 0 && !L.dying) { L.dying = true; L.pop.target = 0; }
      else if (w && L.dying) { L.dying = false; L.pop.target = 1; }
    }
    for (const [a, b] of want) if (!this.links.some((L) => L.a === a && L.b === b)) this._addLink(a, b);
  }
  _tickLinks(dt) {
    this._rebuildLinks();
    const tilt = new Q4().slerp(new Q4().setFromUnitVectors(new V3(0, 1, 0), this.camUp0), 0.5);
    const gold = new C3(this.pal.GOLD);
    for (let k = this.links.length - 1; k >= 0; k--) {
      const L = this.links[k];
      L.pop.tick(dt);
      L.flash = Math.max(0, L.flash - dt / 0.75);
      const A = this.dice[L.a], B = this.dice[L.b];
      if (!A || !B || (L.dying && L.pop.x < 0.04 && Math.abs(L.pop.v) < 1)) {
        this.root.remove(L.mesh); L.mat.dispose(); if (L.spark) this._freeSprite(L.spark);
        this.links.splice(k, 1); continue;
      }
      const PA = A.drawPos, PB = B.drawPos;
      const dir = PB.clone().sub(PA), rise = dir.y; dir.y = 0;
      const dist = Math.max(1, dir.length()); dir.divideScalar(dist);
      const gap = Math.max(2, dist - K.DIE);
      const bob = 0.6 * Math.sin(this.now * 3.1 + L.seed) * this.motionK;
      const mid = PA.clone().add(PB).multiplyScalar(0.5).add(new V3(0, 5 + bob, K.DIE_H + 1.2));
      const pop = Math.max(0, L.pop.x);
      const swell = 1 + 0.22 * L.flash * L.flash + 0.03 * Math.sin(this.now * 4 + L.seed);
      const spanK = clamp((gap + 2.6) / (2 * M.CHAIN_HALF_SPAN), 0.75, 1.4);
      const yaw = new Q4().setFromAxisAngle(new V3(0, 1, 0), Math.atan2(-dir.z, dir.x));
      const roll = new Q4().setFromAxisAngle(new V3(0, 0, 1), Math.atan2(rise, dist));
      L.mesh.position.copy(mid);
      L.mesh.quaternion.copy(yaw).multiply(roll).multiply(tilt);
      L.mesh.scale.set(Math.max(0.01, pop * spanK * (0.85 + 0.15 * swell)), Math.max(0.01, pop * swell), Math.max(0.01, pop * swell));
      L.mesh.visible = pop > 0.02;
      // mostly flat (palette-like); the link step glows hot pink -> white, a big link flashes gold
      const glow = 0.85 + 0.12 * (1 + Math.sin(this.now * 4 + L.seed)) * 0.5 + 1.3 * L.flash;
      const tint = L.big && L.flash > 0 ? new C3(1, 1, 1).lerp(gold, L.flash) : new C3(1, 1 + 0.9 * L.flash, 1 + 0.5 * L.flash);
      L.mat.emissive.setScalar(glow * this._ambK).multiply(tint).multiply(this._ambCol);
      // spark running along the chain
      if (L.sparkT >= 0) {
        if (!L.spark) L.spark = this._spawnSprite('spark', mid, new V3(), 99, 6, 6, true);
        L.sparkT += dt / 0.32;
        const H = M.CHAIN_HALF_SPAN * spanK;
        if (L.spark) { L.spark.obj.position.copy(mid).addScaledVector(dir, lerp(-H, H, clamp(L.sparkT, 0, 1))).add(new V3(0, 1.5, 3.5)); L.spark.obj.visible = L.sparkT < 1; }
        if (L.sparkT >= 1) L.sparkT = -1;
      } else if (L.spark) L.spark.obj.visible = false;
    }
  }

  // ================================================================ sprites (skull, anchor markers, link sparks)
  _spriteTex(kind) {
    this._sprTex = this._sprTex || {};
    if (this._sprTex[kind]) return this._sprTex[kind];
    let c;
    if (kind === 'skull') c = M.pixelCanvas(M.SKULL_ROWS, { X: '#EDE6D6' });
    else if (kind === 'anchor') c = M.pixelCanvas(M.ANCHOR_ROWS, { X: this.pal.ANCHOR, o: darken(this.pal.ANCHOR, 0.55) });
    else c = M.pixelCanvas(['..X..', '.XXX.', 'XXXXX', '.XXX.', '..X..'], { X: '#FFF0F6' });
    const t = new THREE.CanvasTexture(c);
    t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; t.generateMipmaps = false;
    return (this._sprTex[kind] = t);
  }
  _spawnSprite(kind, pos, vel, life, s0, s1, persistent) {
    const mat = new THREE.SpriteMaterial({ map: this._spriteTex(kind), alphaTest: 0.5, depthWrite: false });
    const obj = new THREE.Sprite(mat);
    obj.position.copy(pos); obj.scale.set(s0, s0 * (kind === 'skull' ? 10 / 11 : 1), 1); obj.renderOrder = 7;
    this.root.add(obj);
    const S = { obj, kind, vel: vel.clone(), life, age: 0, s0, s1, persistent };
    this.sprites.push(S);
    return S;
  }
  _freeSprite(S) { this.root.remove(S.obj); S.obj.material.dispose(); this.sprites = this.sprites.filter((x) => x !== S); }
  _freeMarker(D) { if (D.marker) { this._freeSprite(D.marker); D.marker = null; } }
  _tickSprites(dt) {
    for (const S of this.sprites.slice()) {
      if (S.persistent) continue;
      S.age += dt;
      if (S.age >= S.life) { this._freeSprite(S); continue; }
      S.vel.multiplyScalar(Math.exp(-1.6 * dt));
      S.obj.position.addScaledVector(S.vel, dt);
      const k = S.age / S.life, s = lerp(S.s0, S.s1, k);
      S.obj.scale.set(s, s * (S.kind === 'skull' ? 10 / 11 : 1), 1);
      S.obj.material.opacity = 1 - k * k;
      S.obj.material.transparent = true;
    }
  }

  // ================================================================ particles
  _emit(pos, count, cols, speed, size, life, grav, upBias, shape = SHAPE.square, alpha = 1, sizeEnd) {
    for (let i = 0; i < count; i++) {
      const c = new C3(cols[i % cols.length]);
      const a = Math.random() * Math.PI * 2, el = lerp(-0.2, 1, Math.random()) * upBias + (1 - upBias) * lerp(-1, 1, Math.random());
      const s = speed * (0.5 + Math.random() * 0.7);
      const h = Math.sqrt(Math.max(0, 1 - el * el));
      this.particles.spawn({ x: pos.x, y: pos.y, z: pos.z, vx: Math.cos(a) * h * s, vy: el * s, vz: Math.sin(a) * h * s, life: life * (0.8 + Math.random() * 0.4), s0: size, s1: sizeEnd != null ? sizeEnd : size * 1.6, r: c.r, g: c.g, b: c.b, a: alpha, grav, drag: 3, shape });
    }
  }
  _confetti(pos, count, cols, speed, size, life, grav, upBias, spread = 0.55) {
    for (let i = 0; i < count; i++) {
      const c = new C3(cols[i % cols.length]);
      const a = Math.random() * Math.PI * 2, el = upBias * (0.4 + 0.6 * Math.random()), s = speed * (0.4 + Math.random() * 0.8);
      const h = Math.sqrt(1 - el * el) * (0.3 + spread);
      this.particles.spawn({ x: pos.x, y: pos.y, z: pos.z, vx: Math.cos(a) * h * s, vy: el * s, vz: Math.sin(a) * h * s, life: life * (0.7 + Math.random() * 0.5), s0: size * (0.7 + Math.random() * 0.6), r: c.r, g: c.g, b: c.b, a: 1, grav, drag: 3.2, shape: SHAPE.square, mode: 1 });
    }
  }

  // ================================================================ money pile
  _pileTarget() { if (this.money <= 0) return 0; const n = this.money <= 20 ? this.money : 20 + Math.round((this.money - 20) / 2.5); return clamp(n, 1, 54); }
  _coinSlot(i) {
    const caps = [11, 9, 10, 8, 9, 7]; let left = Math.max(0, i);
    for (let s = 0; s < 6; s++) { if (left < caps[s]) return [s, left]; left -= caps[s]; }
    return [5, caps[5] - 1];
  }
  _stackPos(s) {
    const off = [[1.2, 1.6], [1.6, -4.4], [-3.6, -1.3], [-3.3, 4.3], [5, 6.2], [-7.4, 2]][clamp(s, 0, 5)];
    return K.PILE_CENTRE.clone().add(new V3(off[1], 0, -off[0]));
  }
  _stackTop(st) { let top = 0; for (let k = 0; k < this.pileShown; k++) { const [s, l] = this._coinSlot(k); if (s === st) top = l + 1; } return top; }
  _rebuildPile() {
    const m = new THREE.Matrix4(), q = new Q4(), gold = new C3('#E2A93C'), goldD = new C3('#C38A2C'), silver = new C3('#C9CED8');
    for (let i = 0; i < this.pileShown; i++) {
      const [s, l] = this._coinSlot(i);
      const h = Math.imul(i, 2654435761) >>> 0;
      const jx = ((h >>> 8) & 255) / 255 - 0.5, jz = ((h >>> 16) & 255) / 255 - 0.5;
      const p = this._stackPos(s).add(new V3(jx * 0.5, l * M.COIN_THICK + M.COIN_THICK / 2, jz * 0.5));
      q.setFromAxisAngle(new V3(0, 1, 0), (h & 255) * 0.0061);
      m.compose(p, q, new V3(1, 1, 1));
      this.pile.setMatrixAt(i, m);
      this.pile.setColorAt(i, i % 7 === 5 ? silver : l % 2 ? gold : gold.clone().lerp(goldD, 0.25));
    }
    this.pile.count = this.pileShown;
    this.pile.instanceMatrix.needsUpdate = true;
    if (this.pile.instanceColor) this.pile.instanceColor.needsUpdate = true;
  }
  _launchCoin(from, vel, toPile, target, life, age = 0) {
    if (this.coinFx.length >= 16) return null;
    const C = { p: from.clone(), v: vel.clone(), toPile, target: target.clone(), life, age, spin: Math.random() * 6, merge: true };
    this.coinFx.push(C);
    return C;
  }
  _tickMoney(dt) {
    if (this.money < 0) return;
    const target = this._pileTarget();
    this.pileTickT -= dt;
    if (this.pileTickT <= 0) {
      if (this.pileShown + this.pileIncoming < target) {
        this.pileTickT = 0.045;
        const [s, l] = this._coinSlot(this.pileShown + this.pileIncoming);
        const top = this._stackPos(s).setY(l * M.COIN_THICK + M.COIN_THICK / 2);
        const C = this.o.props ? this._launchCoin(top.clone().add(new V3((Math.random() - 0.5) * 4, 22, (Math.random() - 0.5) * 4)), new V3(0, -30, 0), true, top, 2) : null;
        if (C) { C.merge = false; this.pileIncoming++; } else { this.pileShown++; this._rebuildPile(); }
      } else if (this.pileShown > target && this.pileIncoming === 0) {
        this.pileTickT = 0.05;
        const [s, l] = this._coinSlot(this.pileShown - 1);
        this.pileShown--; this._rebuildPile();
        const top = this._stackPos(s).setY(l * M.COIN_THICK + M.COIN_THICK / 2);
        if (this.o.props) { const C = this._launchCoin(top, new V3(lerp(-25, 25, Math.random()), lerp(70, 95, Math.random()), lerp(-5, 20, Math.random())), false, top, 0.55); if (C) C.merge = false; }
      }
    }
    // coins in flight
    const m = new THREE.Matrix4(), gold = new C3('#E2A93C');
    let n = 0;
    for (let i = this.coinFx.length - 1; i >= 0; i--) {
      const C = this.coinFx[i];
      C.age += dt;
      if (C.age < 0) continue;
      if (C.toPile) {
        C.v.y -= 420 * dt;
        C.p.addScaledVector(C.v, dt);
        // home in on the stack top
        C.p.x = lerp(C.p.x, C.target.x, 1 - Math.exp(-10 * dt)); C.p.z = lerp(C.p.z, C.target.z, 1 - Math.exp(-10 * dt));
        if (C.p.y <= C.target.y) {
          this.coinFx.splice(i, 1);
          if (!C.merge) { this.pileIncoming = Math.max(0, this.pileIncoming - 1); this.pileShown++; this._rebuildPile(); }
          this._sound('coin', 0.15, C.p);
          continue;
        }
      } else {
        C.v.y -= 260 * dt; C.p.addScaledVector(C.v, dt);
        if (C.age > C.life) { this.coinFx.splice(i, 1); continue; }
      }
      C.spin += dt * 14;
      m.compose(C.p, new Q4().setFromEuler(new THREE.Euler(C.spin, C.spin * 0.6, 0)), new V3(1, 1, 1));
      this.flyCoins.setMatrixAt(n, m); this.flyCoins.setColorAt(n, gold); n++;
    }
    this.flyCoins.count = n;
    this.flyCoins.instanceMatrix.needsUpdate = true;
    if (this.flyCoins.instanceColor) this.flyCoins.instanceColor.needsUpdate = true;
  }

  // ================================================================ per frame
  /** Advance and render. dt in seconds (clamped). Draw view.canvas into the dice window afterwards. */
  render(dt = 1 / 60, time) {
    dt = clamp(dt || 0, 0, 0.05);
    this.now += dt;
    this.introT += dt;
    this._tickRoll();
    this._tickAmbience(dt);
    this.dice.forEach((D, i) => this._tickDie(D, i, dt));
    this._tickLinks(dt);
    this._tickCup(dt);
    this._tickMoney(dt);
    this._tickFx(dt);
    this._tickCamera(dt);
    this.particles.update(dt);
    this._tickMotes(dt);
    this.motes.update(0);
    this.rings.update(dt);
    this._tickSprites(dt);
    const scale = this.W / (this.fw / this.camera.zoom);
    this.particles.mat.uniforms.uScale.value = scale;
    this.motes.mat.uniforms.uScale.value = scale;
    const r = this.renderer;
    r.setRenderTarget(this.rt);
    r.clear();
    r.render(this.scene, this.camera);
    r.setRenderTarget(null);
    const u = this.postMat.uniforms;
    u.near.value = this.camera.near; u.far.value = this.camera.far;
    u.shadowOff.value.set(4 * this.W / this.rect.w / this.W, 6 * this.H / this.rect.h / this.H);
    r.render(this.post, this.postCam);
    void time;
  }

  _tickRoll() {
    const P = this.pending;
    if (!P) return;
    const t = this.now - P.t0;
    if (P.empty) { if (t >= 0.2) { this.pending = null; P.onDone && P.onDone(); } return; }
    if (P.job) {
      // one more throw attempt per frame until shortly before the first die leaves the cup
      if (!P.job.done && t < K.CUP_TIP_TIME - 0.02) { P.job.step(); P.res = P.job.result(); }
      else { P.job = null; Object.assign(this.lastRoll, { ms: P.res.ms, attempts: P.res.attempts, duration: P.res.duration }); }
    }
    const res = P.res;
    if (P.initial && !P.throwSound && t >= K.CUP_TIP_TIME) { P.throwSound = true; this._sound('throw', 0.35, K.CUP_BASE); }
    while (P.nextImpact < res.impacts.length && res.impacts[P.nextImpact].t <= t) this._playImpact(res.impacts[P.nextImpact++], P);
    let done = true;
    for (const s of P.slots) { const D = this.dice[s]; done = done && D && D.mode !== 'track' && D.mode !== 'hidden'; }
    if (done) {
      this.pending = null;
      this.lastRoll.realDuration = t;
      this.cupTipTarget = 0;
      if (P.onDone) P.onDone();
    }
  }
  _playImpact(im, P) {
    const slot = P.slots[im.die];
    if (!im.dieDie && im.strength > 160) {
      const k = clamp(im.strength / 600, 0.3, 1);
      this._emit(new V3(im.pos.x, 1.5, im.pos.z), this.fxCount(Math.round(2 + 3 * k)), ['#CFE3D2'], 40 * k, 2.6 + 1.5 * k, 0.35, 0, 0.4, SHAPE.round, 0.6);
    }
    if (slot != null && this.now - this.lastClack[slot] < 0.06) return;
    if (slot != null) this.lastClack[slot] = this.now;
    if (this.now - this.lastAnyClack < 0.012) return;
    this.lastAnyClack = this.now;
    const s = im.strength;
    const kind = im.dieDie ? 'clack' : s > 180 ? 'die' : 'wood';
    const strength = im.dieDie ? clamp(s / 700, 0.12, 0.4) / 0.4 : clamp(s / 900, 0.15, 1);
    const pan = clamp(im.pos.x / 70, -1, 1);
    for (const cb of this.impactCbs) cb(strength, pan, kind);
  }

  _tickDie(D, slot, dt) {
    if (!D.data) { D.mesh.visible = false; D.visible = false; return; }
    const P = D.drawPos.copy(D.restPos), Q = D.drawQuat.copy(D.restQuat);
    let vis = D.mode !== 'hidden', offsets = true;
    if (D.mode === 'track') {
      const Pn = this.pending;
      const tr = Pn && Pn.res && Pn.res.tracks[D.track];
      if (!tr) { D.mode = 'rest'; }
      else {
        const local = this.now - Pn.t0 - tr.start;
        offsets = false;
        if (local < 0) {
          vis = !Pn.initial;
          if (!Pn.initial) { P.copy(D.restPos); Q.copy(D.restQuat); }
        } else if (local >= tr.endT) {
          tr.sample(tr.endT, P, Q);
          D.restPos.copy(P); D.restQuat.copy(Sim.restQuat(D.data.up)); Q.copy(D.restQuat);
          D.mode = 'rest'; D.track = -1;
          D.juice.up(this.now, 0.22, null, 0.4, this.juiceK);
          if (!this.o.noFlash) D.flash = Math.max(D.flash, 0.25);
          this._landingFx(D);
          if (D.data.lucky) {
            D.glow = 1; this.luckyT = 1; this.luckyPos.copy(D.restPos);
            const top = D.restPos.clone().setY(K.DIE);
            this._emit(top, this.fxCount(10), [this.pal.GREEN], 110, 1.6, 0.7, -200, 0.9, SHAPE.spark);
            this._confetti(top, this.fxCount(12), [this.pal.GREEN, '#FFFFFF', this.pal.GOLD], 70, 2.2, 0.7, -120, 0.9);
            D.data.lucky = false;
          }
          offsets = true;
        } else {
          tr.sample(local, P, Q);
        }
      }
    } else if (D.mode === 'swap' && D.arc) {
      const a = clamp((this.now - D.arc.t0) / D.arc.dur, 0, 1), e = easeInOutCubic(a);
      P.lerpVectors(D.arc.from, D.arc.to, e); P.y += Math.sin(e * Math.PI) * D.arc.h;
      if (a >= 1) {
        D.mode = 'rest'; D.arc = null;
        D.juice.up(this.now, 0.35, null, 0.4, this.juiceK);
        this._emit(D.restPos.clone().setY(1), this.fxCount(3), ['#CFE3D2'], 40, 3, 0.3, 0, 0.2, SHAPE.round, 0.55);
      }
    } else if (D.mode === 'drag') {
      D.dragX.tick(dt); D.dragZ.tick(dt);
      P.set(D.dragX.x, K.DIE_H + 6.4, D.dragZ.x);
      const lean = new Q4().setFromAxisAngle(new V3(0, 0, 1), clamp(-D.dragX.v * 0.0015, -0.35, 0.35)).multiply(new Q4().setFromAxisAngle(new V3(1, 0, 0), clamp(D.dragZ.v * 0.0015, -0.35, 0.35)));
      Q.premultiply(lean);
    }
    // springs and offsets
    const heldLift = D.data.held && D.mode === 'rest' ? 5 : 0;
    D.lift.target = heldLift;
    D.lift.tick(dt); D.scoreLift.tick(dt); D.tilt.tick(dt); D.sink.tick(dt); D.hover.tick(dt); D.squash.tick(dt);
    if (D.jumpX > 0 || D.jumpV > 0) { D.jumpV -= 2400 * dt; D.jumpX = Math.max(0, D.jumpX + D.jumpV * dt); if (D.jumpX <= 0) D.jumpV = Math.max(0, D.jumpV); }
    D.hover.target = slot === this.hoverSlot && D.mode === 'rest' ? 1.5 : 0;
    let scale = 1;
    if (offsets && vis) {
      P.y += D.lift.x + D.scoreLift.x + D.sink.x + D.jumpX + D.hover.x;
      const hk = clamp(D.scoreLift.x / 9, 0, 1) * this.motionK, ph = this.now + slot * 0.9;
      if (hk > 0.001) { P.y += hk * 0.6 * Math.sin(ph * 3.2); Q.premultiply(new Q4().setFromAxisAngle(new V3(0, 1, 0), hk * 0.122 * Math.sin(ph * 2.1))); }
      if (Math.abs(D.tilt.x) > 0.01) Q.premultiply(new Q4().setFromAxisAngle(new V3(1, 0, 0), THREE.MathUtils.degToRad(-D.tilt.x)));
    }
    const [js, jr] = D.juice.eval(this.now);
    if (vis && (js || jr)) { scale += js; Q.premultiply(new Q4().setFromAxisAngle(new V3(0, 0, 1).applyQuaternion(this.camera.quaternion), jr)); }
    if (D.dissolveRate > 0) D.dissolve = Math.min(1, D.dissolve + D.dissolveRate * dt);
    if (D.dissolve >= 1) vis = false;
    D.visible = vis;
    D.mesh.visible = vis;
    if (vis) {
      Q.normalize();
      const S = new V3(scale, scale, scale);
      if (Math.abs(D.squash.x) > 0.002) {
        const lu = new V3(0, 1, 0).applyQuaternion(Q.clone().invert()), sq = D.squash.x;
        S.x *= lerp(1 + 0.5 * sq, 1 - sq, Math.abs(lu.x)); S.y *= lerp(1 + 0.5 * sq, 1 - sq, Math.abs(lu.y)); S.z *= lerp(1 + 0.5 * sq, 1 - sq, Math.abs(lu.z));
        P.y -= K.DIE_H * sq * scale;
      }
      D.mesh.position.copy(P); D.mesh.quaternion.copy(Q); D.mesh.scale.copy(S);
    }
    // burn embers while dissolving
    if (vis && D.dissolveRate > 0 && D.dissolve > 0.05 && D.dissolve < 0.9) {
      D.emberAcc += 40 * dt * this.fxCount(100) / 100;
      while (D.emberAcc >= 1) {
        D.emberAcc -= 1;
        const off = new V3(lerp(-1, 1, Math.random()) * K.DIE_H, lerp(-0.3, 1, Math.random()) * K.DIE_H, lerp(-0.6, 1, Math.random()) * K.DIE_H);
        this._confetti(P.clone().add(off), 1, ['#FFE8A0', '#FE5F55'], 9, 1.1, 0.5, 20, 0.6);
      }
    }
    // material
    D.flash *= Math.exp(-9 * dt); D.glow *= Math.exp(-1.6 * dt); D.skullGlow *= Math.exp(-1.2 * dt);
    const tt = D.tintTarget.clone();
    if (tt.w <= 0) {
      if (D.data.frozen) { const c = new C3('#9FD8FF'); tt.set(c.r, c.g, c.b, 0.45); }
      else if (D.data.held) { const c = new C3(D.data.anchored ? this.pal.BLUE : this.pal.ORANGE); tt.set(c.r, c.g, c.b, 0.3); }
    }
    D.tint.lerp(tt, 1 - Math.exp(-12 * dt));
    const u = D.u;
    u.uTint.value.copy(D.tint);
    u.uFlash.value = D.flash;
    const skull = D.skullGlow > D.glow, g = new C3(skull ? this.pal.RED : this.pal.GREEN);
    u.uGlow.value.set(g.r, g.g, g.b, (skull ? D.skullGlow : D.glow) * 0.9);
    u.uDissolve.value = D.dissolve;
    u.uGhost.value = D.data.ghost ? 0.58 + 0.08 * Math.sin(this.now * 3) : 1;
    D.mat.emissive.copy(this._dieAmb);
    // anchor marker above anchored dice
    const marker = vis && D.data.anchored && D.dissolve <= 0;
    if (marker && !D.marker) D.marker = this._spawnSprite('anchor', P, new V3(), 1e9, 7, 7, true);
    else if (!marker && D.marker) this._freeMarker(D);
    if (D.marker) D.marker.obj.position.copy(P).add(new V3(0, K.DIE_H + 8 + Math.sin(this.now * 3) * 0.8, 0));
  }
  _landingFx(D) {
    D.squash.x = 0.2 * Math.max(0.25, this.juiceK); D.squash.v = 0; D.squash.target = 0;
    const n = this.fxCount(5);
    for (let i = 0; i < n; i++) {
      const a = 2 * Math.PI * (i + Math.random() * 0.5) / Math.max(1, n), o = new V3(Math.cos(a), 0, Math.sin(a));
      const p = D.restPos.clone().addScaledVector(o, K.DIE_H * 0.9).setY(1.5), sp = lerp(14, 24, Math.random());
      const c = new C3('#CFE3D2');
      this.particles.spawn({ x: p.x, y: p.y, z: p.z, vx: o.x * sp, vy: 4, vz: o.z * sp, life: 0.38 * lerp(0.85, 1.15, Math.random()), s0: 3.5, s1: 6.5, r: c.r, g: c.g, b: c.b, a: 0.55, drag: 5, shape: SHAPE.round });
    }
  }

  _tickCup(dt) {
    const P = this.pending;
    if (P && P.initial && P.res) {
      const lastRelease = Math.max(...P.res.tracks.map((t) => t.start));
      if (this.now - P.t0 > lastRelease + 0.12) this.cupTipTarget = 0;
    }
    const rate = this.cupTipTarget > this.cupTip ? 1 / K.CUP_TIP_TIME : 1 / 0.3;
    this.cupTip += clamp(this.cupTipTarget - this.cupTip, -rate * dt, rate * dt);
    const angle = THREE.MathUtils.degToRad(K.CUP_TIP_DEG) * easeInOutQuad(this.cupTip);
    if (this.lastCupTip > 0.25 && this.cupTip <= 0.001 && this.cupTipTarget <= 0) {
      // the cup slams back upright: a small hop, a wobble and a dust ring at its foot
      this.cupWobble.v += 2.5 * this.juiceK; this.cupHop.v += 40 * this.juiceK;
      this._emit(K.CUP_BASE.clone().setY(1), this.fxCount(3), ['#CFE3D2'], 30, 3, 0.32, 0, 0.1, SHAPE.round, 0.5);
      if (this.o.particles) this.rings.spawn(K.CUP_BASE.clone().setY(0.3), '#E8F4EA', 26, 0.3, 0.25);
      this._sound('cup', 0.12, K.CUP_BASE);
    }
    this.lastCupTip = this.cupTip;
    this.cupHop.target = 0;
    this.cupHop.tick(dt); this.cupWobble.tick(dt);
    if (this.cupHop.x < 0) { this.cupHop.x = 0; this.cupHop.v = Math.abs(this.cupHop.v) * 0.35; }
    this.cupWobble.target = 0;
    const tipRattle = this.cupTipTarget > 0 && this.cupTip < 1 ? 1 - this.cupTip : 0;
    const wob = Math.sin(this.now * 70) * 0.09 * tipRattle * Math.max(0.3, this.motionK);
    const lean = this.cupWobble.x * 0.05;
    const up = new V3(0, 1, 0), dir = this.cupDir, side = new V3().crossVectors(up, dir).normalize();
    const target = up.clone().multiplyScalar(Math.cos(angle)).addScaledVector(dir, Math.sin(angle)).normalize();
    const q = new Q4().setFromUnitVectors(up, target).multiply(new Q4().setFromAxisAngle(side, lean)).multiply(new Q4().setFromAxisAngle(up, wob));
    this.cupPivot.quaternion.copy(q);
    const jig = side.clone().multiplyScalar(Math.sin(this.now * 63) * 0.25 * tipRattle);
    this.cupPivot.position.copy(this.cupPivotPos).add(new V3(0, this.cupHop.x, 0)).add(jig);
  }

  _tickCamera(dt) {
    const tilt = this.o.tilt && this.motionK > 0 && this.pointer && this.pointer.x >= this.rect.x && this.pointer.x <= this.rect.x + this.rect.w && this.pointer.y >= this.rect.y && this.pointer.y <= this.rect.y + this.rect.h;
    this.camPitchOff.target = tilt ? ((this.pointer.y - this.rect.y) / this.rect.h - 0.5) * 1 : 0;
    this.camDolly.target = this.pushIn && this.motionK > 0 ? -0.04 * 350 : 0;
    this.camPunch.target = 0;
    for (const s of [this.camPitchOff, this.camDolly, this.camPunch]) s.tick(dt);
    const zoomK = Math.max(0.5, 1 + 0.45 * (this.camDolly.x + this.camPunch.x) / 350);
    const cam = this.camera;
    cam.zoom = 1 / zoomK;
    const pitch = THREE.MathUtils.degToRad(K.PITCH_DEG + this.camPitchOff.x);
    const fwd = new V3(0, -Math.sin(pitch), -Math.cos(pitch));
    const pos = this.focus.clone().addScaledVector(fwd, -300);
    cam.position.copy(pos);
    cam.up.set(0, 1, 0);
    cam.lookAt(this.focus);
    // pixel snapping: keep the camera on the low-res pixel grid so static things never shimmer
    const px = (this.fw * zoomK) / this.W;
    const right = new V3(1, 0, 0).applyQuaternion(cam.quaternion), upv = new V3(0, 1, 0).applyQuaternion(cam.quaternion);
    const x = pos.dot(right), y = pos.dot(upv);
    cam.position.addScaledVector(right, Math.round(x / px) * px - x).addScaledVector(upv, Math.round(y / px) * px - y);
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();
  }

  _tickAmbience(dt) {
    const amb = this.o.ambience;
    this.dark = clamp(this.dark + (this.darkOn && amb ? 1 : -1) * dt / 0.8, 0, 1);
    const darkK = easeInOutCubic(this.dark);
    // lamp colour: boss tint in boss rounds
    const lampCol = new C3(0xFFD9A6);
    if (amb && this.bossHex) lampCol.lerp(new C3(lighten(this.bossHex, 0.35)), 0.65);
    this.moodLamp.lerp(lampCol, 1 - Math.exp(-4 * dt));
    // flicker once on the fuse impact; 1-frame flash on big hands
    this.lampFlicker = Math.max(0, this.lampFlicker - dt / 0.16);
    let F = 1;
    if (this.lampFlicker > 0) { const T = 1 - this.lampFlicker, depth = this.o.noFlash ? 0.12 : 0.5; F = T < 0.3 ? 1 - depth : T < 0.55 ? 1 : T < 0.8 ? 1 - depth * 0.5 : 1; }
    if (this.flashFrame > 0) { if (!this.o.noFlash) F *= 1.9; this.flashFrame = 0; }
    const dim = 1 - 0.78 * darkK;
    this.key.intensity = this.keyBase * F * dim;
    this.key.color.copy(this.moodLamp);
    this.fill.intensity = this.fillBase * (1 - 0.85 * darkK);
    this.rim.intensity = 2.2 * darkK;
    // flat ambient of every lit material follows the darkness: x0.35 at full dark, slightly red
    this._ambK = 1;
    this._ambCol = new C3(1, 1, 1).lerp(new C3(0.35, 0.19, 0.19), darkK);
    for (const m of [this.trayMat, this.feltMat, this.cupMat, this.decorMat, this.coinMat]) m.emissive.copy(m.userData.base).multiplyScalar(m.userData.amb).multiply(this._ambCol);
    // dice stay readable in the dark phase (pinkish, like the UE shot): a weaker darkening than the tray
    this._dieAmb = new C3(1, 1, 1).lerp(new C3(0.62, 0.42, 0.46), darkK).multiplyScalar(0.62);
    // felt colour (boss colour in boss rounds), eased
    this.feltCol.lerp(this.feltColTarget, 1 - Math.exp(-5 * dt));
    this.feltMat.color.copy(this.feltCol).multiplyScalar(this.feltMat.userData.lit);
    this.feltMat.emissive.copy(this.feltCol).multiplyScalar(this.feltMat.userData.amb).multiply(this._ambCol);
    // prop lamp: bulb pool, cone, motes
    const cone = amb && this.o.props;
    const tw = 1 + 0.03 * Math.sin(this.now * 7.3) * this.motionK;
    this.bulb.intensity = cone ? 40 * F * dim * tw : 0;
    this.bulb.color.copy(this.moodLamp);
    this.cone.visible = cone;
    this.coneMat.uniforms.col.value.copy(this.moodLamp);
    this.coneMat.uniforms.alpha.value = 0.075 * F * (1 - 0.85 * darkK) * tw;
    this.bulbMat.color.setScalar(F * dim);
    // Lucky Hit: a brief green light at the die
    this.luckyT = Math.max(0, this.luckyT - dt / 0.7);
    this.luckyLight.intensity = amb && this.luckyT > 0 ? 140 * this.luckyT * this.luckyT : 0;
    this.luckyLight.color.set(this.pal.GREEN);
    this.luckyLight.position.copy(this.luckyPos).add(new V3(0, K.DIE_H + 6, 6));
    this._darkK = darkK;
  }
  _tickMotes(dt) {
    const show = this.o.ambience && this.o.props && this._darkK < 0.95;
    const n = show ? Math.round(this.moteData.length * Math.max(0.34, this.o.particlesK) * (this.mobile ? 0.5 : 1)) : 0;
    const M2 = this.motes;
    M2.life.fill(0);
    const dir = this.lampDir, perp = new V3().crossVectors(dir, new V3(0, 1, 0)).normalize(), perp2 = new V3().crossVectors(dir, perp);
    const c = this.moodLamp;
    for (let i = 0; i < n; i++) {
      const m = this.moteData[i];
      m.t += dt * 0.02 * Math.sin(this.now * 0.4 + m.phase) * this.motionK;
      m.a += dt * 0.25 * this.motionK;
      if (m.t > 0.92) m.t = 0.18; if (m.t < 0.12) m.t = 0.85;
      const R = lerp(2.8, 9, m.t) * 0.7 * m.rr;
      const p = this.lampMouth.clone().addScaledVector(dir, this.coneLen * m.t).addScaledVector(perp, Math.cos(m.a) * R).addScaledVector(perp2, Math.sin(m.a) * R * 0.5);
      const twk = 0.5 + 0.5 * Math.sin(this.now * (1.7 + 0.4 * (i % 3)) + m.phase);
      M2.spawn({ x: p.x, y: p.y, z: p.z, life: 1, s0: 0.42, r: lerp(c.r, 1, 0.5), g: lerp(c.g, 1, 0.5), b: lerp(c.b, 1, 0.5), a: (0.25 + 0.55 * twk) * (0.4 + 0.6 * (1 - m.rr)), mode: 2 });
    }
  }
  _tickFx(dt) {
    // intro: lamp, dressing and pile pop in one after another (outBack), then stay
    const pop = (delay) => { const t = clamp((this.introT - delay) / 0.38, 0, 1); return t <= 0 ? 0.01 : outBack(t); };
    this.lampGroup.visible = this.o.props;
    this.lampGroup.scale.setScalar(Math.max(0.01, pop(0.25)));
    this.dressing.visible = this.o.props && !this.mobile;
    this.dressing.position.y = (1 - Math.min(1, pop(0.4))) * 6;
    this.pile.visible = this.o.props && this.pileShown > 0;
    this.pile.scale.set(1, Math.max(0.01, pop(0.55)), 1);
    this.flyCoins.visible = this.o.props;
    void dt;
  }

  /** Free GPU resources. */
  dispose() {
    this.renderer.dispose();
    this.rt.dispose();
    this.scene.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => m.dispose()); });
    if (this._atlasCache) for (const t of this._atlasCache.values()) t.dispose();
    this.feltTex.dispose();
    this.impactCbs = []; this.soundCbs = [];
  }

  // ================================================================ test / debug
  /** Per slot: { visible, mode, upFace (atlas index of the face pointing up), wantUp, dist (to the slot), flat } */
  debugState() {
    return this.dice.map((D, s) => {
      const q = D.mesh.quaternion, up = Sim.upFace(q), sp = this.slotPos(s);
      return { visible: D.visible, mode: D.mode, upFace: up.face, wantUp: D.data ? D.data.up : -1, flat: up.dot, dist: Math.hypot(D.mesh.position.x - sp.x, D.mesh.position.z - sp.z), y: D.mesh.position.y };
    });
  }
}

const WGTable3D = {
  version: '1.0',
  create: (opts) => new TableView(opts),
  layout: K,
};
window.WGTable3D = WGTable3D;
window.dispatchEvent(new Event('wg-table3d-ready'));
export default WGTable3D;
