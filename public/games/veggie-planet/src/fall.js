import { THREE, V, clamp, lerp, sstep, hash } from './util.js';
import { ground } from './planet.js';
import { Hand } from './hand.js';
import { carrotMesh } from './veg.js';
import { sfx } from './audio.js';
// Ins Loch fallen: Sturz durch den Schacht, unten benommen am Boden, ein Blick auf den Mann, Augen zu, oben wieder aufwachen.
// Zeiten in Sekunden ab dem Sturz
const LAND = 1.5, OPEN = 2.6, SEE = 7.4, SHUT = 9.7, WAKE = 11.9, END = 14.4, HAZE = 3.6, Y = V(0, 1, 0);
// Lidoeffnung ueber die Zeit: erst ein Blinzeln, dann richtig auf; am Ende schwer zufallen, noch einmal kurz hoch und zu. Oben wieder aufschlagen (ueber 1: Lider ganz weg)
const LIDS = [[OPEN, 0], [3.1, .3], [3.45, .02], [3.75, .02], [4.5, .75], [5.1, .6], [5.6, .95], [6.55, 1], [6.7, .08], [6.95, 1], [SHUT, 1], [SHUT + .55, .3], [SHUT + .95, .5], [SHUT + 1.75, 0], [WAKE + .35, 0], [WAKE + .95, .5], [WAKE + 1.3, .18], [END, 1.7]];
const key = (k, t) => { if (t <= k[0][0]) return k[0][1]; for (let i = 1; i < k.length; i++) if (t < k[i][0]) return lerp(k[i - 1][1], k[i][1], sstep(k[i - 1][0], k[i][0], t)); return k.at(-1)[1]; };

// Wohin der Blick geht: Zeit, Punkt im Raum
const GAZE = [[0, V(-.25, .3, .6)], [4.4, V(-.15, .35, .4)], [5.2, V(-3.6, .9, -3.4)], [5.7, V(-3.4, 1, -3.8)], [6.5, V(1.6, 3, -3.4)], [6.8, V(1.5, 2.9, -3.6)], [SEE, V(.9, 1.2, -6.6)], [SEE + .5, V(.3, 1.15, -6.6)], [99, V(.3, 1.1, -6.6)]];

const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: .8, ...o });
const paint = (w, h, fn) => { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
const dirty = (base, spots, n) => paint(256, 256, x => { x.fillStyle = base; x.fillRect(0, 0, 256, 256); for (let i = 0; i < n; i++) { x.fillStyle = spots[i % spots.length]; x.beginPath(); x.ellipse(hash(i, 3) * 256, hash(i, 4) * 256, 2 + hash(i, 5) ** 2 * 24, 2 + hash(i, 6) ** 2 * 18, hash(i, 7) * 3, 0, 7); x.fill(); } });

const MAN = V(.3, 0, -6.6); // wo er sitzt. Der Karottenhaufen liegt bei (0, 0, 1.35)

function cellar() {
  const s = new THREE.Scene(); s.background = new THREE.Color(0x07060a); s.fog = new THREE.Fog(0x07060a, 5.5, 14);
  const add = (par, geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; par.add(m); return m; };
  const ball = (par, r, mat, x, y, z, sx = 1, sy = 1, sz = 1) => { const m = add(par, new THREE.SphereGeometry(r, 28, 20), mat, x, y, z); m.scale.set(sx, sy, sz); return m; };
  const box = (par, w, h, d, mat, x, y, z) => add(par, new THREE.BoxGeometry(w, h, d), mat, x, y, z);
  const limb = (par, a, b, r, mat) => { const d = b.clone().sub(a), m = add(par, new THREE.CapsuleGeometry(r, d.length(), 8, 18), mat); m.position.copy(a).addScaledVector(d, .5); m.quaternion.setFromUnitVectors(Y, d.normalize()); return m; };
  // viele kleine Dinge (Haare, Stoppeln, Kruemel): ein Zeichenaufruf
  const many = (par, geo, mat, n, fn) => { const im = new THREE.InstancedMesh(geo, mat, n), o = new THREE.Object3D(); for (let i = 0; i < n; i++) { o.position.set(0, 0, 0); o.quaternion.identity(); o.scale.set(1, 1, 1); fn(o, i); o.updateMatrix(); im.setMatrixAt(i, o.matrix); } im.receiveShadow = true; par.add(im); return im; };
  // Haare auf der Oberflaeche einer (gedehnten) Kugel, im Winkelbereich a (um die Hochachse, 0 = vorn) und h (Hoehe -1..1)
  const fur = (par, mat, n, c, rx, ry, rz, a0, a1, h0, h1, len, th, seed, droop = 0) => many(par, new THREE.CylinderGeometry(th * .3, th, 1, 4).translate(0, .5, 0), mat, n, (o, i) => { const a = lerp(a0, a1, hash(i, seed)), h = lerp(h0, h1, hash(i, seed + 1)), q = Math.sqrt(1 - h * h), nx = Math.sin(a) * q, nz = Math.cos(a) * q; o.position.set(c.x + nx * rx, c.y + h * ry, c.z + nz * rz); o.quaternion.setFromUnitVectors(Y, V(nx + (hash(i, seed + 2) - .5) * .6, h - droop + (hash(i, seed + 3) - .5) * .6, nz + (hash(i, seed + 4) - .5) * .4).normalize()); o.scale.set(1, len * (.5 + hash(i, seed + 5)), 1); });

  const dirt = std(0xffffff, { map: dirty('#4a3526', ['#3a281c99', '#5c432f88', '#221811aa', '#6b5a2a55'], 320), roughness: 1 }), wall = std(0xffffff, { map: dirty('#3b3240', ['#2a232f88', '#4a3f4d66', '#1f2a1a66', '#4a3a1a44'], 220), roughness: 1 });
  add(s, new THREE.PlaneGeometry(20, 20), dirt).rotation.x = -Math.PI / 2;
  box(s, 20, 6, .2, wall, 0, 3, -8.9); box(s, .2, 6, 20, wall, -5, 3, 0); box(s, .2, 6, 20, wall, 5, 3, 0);
  // Poster: Karotte durchgestrichen
  add(s, new THREE.PlaneGeometry(1.1, 1.42), std(0xffffff, { map: paint(200, 260, x => { x.fillStyle = '#e8ddc0'; x.fillRect(0, 0, 200, 260); x.fillStyle = '#e8741c'; x.beginPath(); x.moveTo(62, 80); x.lineTo(138, 80); x.lineTo(100, 215); x.fill(); x.fillStyle = '#3f8f2a'; for (const a of [-.5, 0, .5]) { x.beginPath(); x.ellipse(100 + a * 46, 56, 10, 30, a, 0, 7); x.fill(); } x.strokeStyle = '#c81e14'; x.lineWidth = 16; x.beginPath(); x.arc(100, 130, 82, 0, 7); x.moveTo(42, 72); x.lineTo(158, 188); x.stroke(); }) }), 1.95, 2.15, -8.78).rotation.z = -.07;

  // Schreibtisch, zwei Bildschirme, Rechner
  const wood = std(0x4a3220), black = std(0x15151a, { roughness: .5 }), card = std(0xb08a58), greasy = std(0x8f6a3c), can = std(0x2f9e44, { metalness: .5, roughness: .35 }), red = std(0xb3261e, { metalness: .4, roughness: .4 }), paper = std(0xbdb6a4), bag = std(0xd9a516, { metalness: .5, roughness: .3 }), cloth = [0x4b5a6e, 0x6e5a4b, 0x55603f, 0x8a8478].map(c => std(c, { roughness: 1 }));
  const desk = new THREE.Group(); desk.position.set(MAN.x - 1.12, 0, MAN.z); s.add(desk); box(desk, .75, .06, 1.7, wood, 0, .8, 0); for (const z of [-.78, .78]) box(desk, .65, .78, .06, wood, 0, .39, z);
  const screenMat = new THREE.MeshBasicMaterial({ map: paint(320, 190, x => { x.fillStyle = '#123a8c'; x.fillRect(0, 0, 320, 190); x.fillStyle = '#48b84a'; x.fillRect(0, 130, 320, 60); x.fillStyle = '#ffffffcc'; x.fillRect(12, 12, 90, 14); x.fillStyle = '#ff5533'; x.fillRect(12, 32, 130, 9); x.fillStyle = '#ff8a1f'; for (let i = 0; i < 14; i++) x.fillRect(20 + i * 21, 118 + (i % 3) * 8, 8, 20); }) });
  for (const [z, ry] of [[-.02, 0], [-.72, -.45]]) { const m = new THREE.Group(); m.position.set(-.18, 1.18, z); m.rotation.y = ry; desk.add(m); box(m, .05, .46, .74, black, 0, 0, 0); box(m, .06, .14, .08, black, -.01, -.3, 0); add(m, new THREE.PlaneGeometry(.68, .4), screenMat, .028, 0, 0).rotation.y = Math.PI / 2; }
  box(desk, .18, .025, .55, black, .17, .84, 0); box(desk, .1, .03, .07, black, .2, .845, .42);
  box(s, .28, .62, .6, black, MAN.x - 1.15, .31, MAN.z - 1.15); for (let i = 0; i < 3; i++) add(s, new THREE.TorusGeometry(.07, .008, 8, 24), new THREE.MeshBasicMaterial({ color: [0xff3b8d, 0x3bd8ff, 0x8bff3b][i] }), MAN.x - 1.005, .15 + i * .17, MAN.z - 1.15).rotation.y = Math.PI / 2;
  // Muell: Dosen, Pizzakartons, Tueten, Papier, Waesche, Matratze
  const cg = new THREE.CylinderGeometry(.036, .036, .13, 12);
  for (let i = 0; i < 16; i++) add(desk, cg, i % 3 ? can : red, (hash(i, 41) - .5) * .34 - .02, .9, (i < 8 ? -.55 : .5) + hash(i, 42) * .3);
  for (let i = 0; i < 90; i++) { const x = (hash(i, 51) - .5) * 7.6, z = -8.4 + hash(i, 52) * 8.4; if (Math.hypot(x - MAN.x, z - MAN.z) < .7 || (Math.abs(x) < .6 && z > -2.4)) continue; const lie = hash(i, 54) < .75, m = add(s, cg, i % 2 ? can : red, x, lie ? .037 : .066, z); if (lie) m.rotation.set(Math.PI / 2, 0, hash(i, 53) * 6); }
  for (const [px, pz, n] of [[1.65, -7, 9], [2.6, -4.6, 5], [-2.4, -7.6, 12], [-2.6, -2.6, 6]]) for (let i = 0; i < n; i++) box(s, .52, .055, .52, i % 3 ? card : greasy, px + hash(i, 43, n) * .12, .03 + i * .058, pz + hash(i, 44, n) * .12).rotation.y = hash(i, 45, n) * .9 - .45;
  for (let i = 0; i < 34; i++) { const m = add(s, new THREE.IcosahedronGeometry(.05 + hash(i, 81) * .05, 0), i % 4 ? paper : bag, (hash(i, 82) - .5) * 6.5, .05, -8 + hash(i, 83) * 7.6); m.rotation.set(hash(i, 84) * 3, hash(i, 85) * 3, 0); if (!(i % 4)) m.scale.set(1.5, .6, 2.2); }
  for (let i = 0; i < 26; i++) { const m = ball(s, .16, cloth[i % 4], 2.5 + (hash(i, 86) - .5) * 1.1, .06 + hash(i, 87) * .2, -5.9 + (hash(i, 88) - .5), 1.4, .45, 1.1); m.rotation.set(hash(i, 89), hash(i, 90) * 6, hash(i, 91)); }
  box(s, 1.3, .2, 2.3, std(0xffffff, { map: dirty('#8f8a7c', ['#6e5a2a77', '#4a3a2a66', '#8a7a3a55'], 60) }), -3.7, .1, -4.6);

  // ---- Der Mann. Er sitzt auf dem Drehstuhl und blickt in +z der Gruppe
  const man = new THREE.Group(); man.position.copy(MAN); man.scale.setScalar(1.12); s.add(man);
  const skinMap = dirty('#cf9478', ['#a8604a55', '#8a6a3a55', '#b5503a44', '#6e4a2a44', '#e0b09a55'], 150), skin = std(0xffffff, { map: skinMap, roughness: .42 }), flush = std(0xb96a58, { roughness: .4 }), lip = std(0x8a4038, { roughness: .35 });
  const shirt = std(0xffffff, { map: dirty('#8f8a76', ['#6a5420cc', '#8e2f10bb', '#4a4636aa', '#b08a1faa', '#3f3a22cc', '#7a2a0c99'], 90), roughness: .95 }), sweat = std(0x55502f, { roughness: .6 }), sauce = std(0x8e2a0e, { roughness: .35 }), cheese = std(0xd9961a, { roughness: .6 });
  const pants = std(0xffffff, { map: dirty('#3a3d44', ['#22242888', '#6a5a3a77', '#8a857755'], 70), roughness: 1 }), hair = std(0x23150c, { roughness: .22, metalness: .15 }), body = std(0x3a261a, { roughness: .5 }), sock = std(0xffffff, { map: dirty('#8d836a', ['#5a4a2aaa', '#3a3020aa'], 50) }), pimple = std(0xa83428, { roughness: .3 }), pus = std(0xe8d27a, { roughness: .3 }), white = std(0xd9cfa8, { roughness: .25 }), teeth = std(0xb09a3a, { roughness: .3 }), flake = std(0xe8e2cc), bags = std(0x7a4a56, { roughness: .5 });
  // Stuhl
  box(man, .72, .12, .62, black, 0, .5, -.02); box(man, .66, 1.05, .13, black, 0, 1.12, -.46); box(man, .1, .42, .1, black, 0, .24, 0); for (const k of [-1, 1]) { box(man, .08, .05, .42, black, k * .47, .82, -.08); limb(man, V(k * .47, .52, -.2), V(k * .47, .8, -.2), .03, black); }
  for (let i = 0; i < 5; i++) { const a = i / 5 * 6.283; limb(man, V(0, .08, 0), V(Math.cos(a) * .4, .06, Math.sin(a) * .4), .034, black); ball(man, .05, black, Math.cos(a) * .42, .05, Math.sin(a) * .42); }
  // Beine: kurze Jogginghose, behaarte Waden, eine Socke mit Loch, ein nackter Fuss
  for (const k of [-1, 1]) { limb(man, V(k * .18, .66, -.1), V(k * .3, .63, .36), .16, pants); limb(man, V(k * .3, .6, .42), V(k * .33, .15, .5), .095, skin); fur(man, body, 150, V(k * .315, .38, .46), .095, .2, .095, -3.1, 3.1, -.9, .9, .035, .0022, 100 + k, .5);
    const foot = k < 0 ? sock : skin; limb(man, V(k * .33, .1, .48), V(k * .34, .07, .66), .085, foot); if (k < 0) ball(man, .045, skin, k * .36, .09, .755); for (let i = 0; i < (k < 0 ? 0 : 5); i++) { ball(man, .032 - i * .003, skin, k * (.28 + i * .036), .065, .75 - i * .012); ball(man, .012, std(0x5a4a22), k * (.28 + i * .036), .08, .776 - i * .012); } }
  // Rumpf: fleckiges Unterhemd ueber dem Bauch, darunter haengt er nackt und behaart heraus
  ball(man, .46, shirt, 0, .99, -.04, 1.08, .96, 1); ball(man, .35, shirt, 0, 1.35, -.14, 1.15, .98, .86); ball(man, .4, skin, 0, .8, .06, 1.05, .6, 1.06);
  for (const k of [-1, 1]) { ball(man, .17, shirt, k * .15, 1.3, .08, 1.1, .85, .8); ball(man, .1, sweat, k * .34, 1.3, .02, .55, 1.2, .9); }
  ball(man, .09, sweat, 0, 1.47, .148, 1.5, .9, .3); ball(man, .022, lip, 0, .77, .48, 1, 1, .5);
  fur(man, body, 420, V(0, .8, .06), .42, .24, .424, -1.3, 1.3, -.85, .35, .045, .002, 110, .4);
  for (const [x, y, z, r, m] of [[.13, 1.07, .45, .06, sauce], [-.2, .98, .43, .045, cheese], [.05, 1.32, .2, .035, sauce], [-.08, 1.16, .39, .025, cheese], [.24, .92, .38, .03, sauce]]) ball(man, r, m, x, y, z, 1, 1.3, .3);
  many(man, new THREE.IcosahedronGeometry(.011, 0), cheese, 46, (o, i) => { const a = (hash(i, 121) - .5) * 1.7, h = hash(i, 122) * .7 - .1, q = Math.sqrt(1 - h * h); o.position.set(Math.sin(a) * q * .5, .99 + h * .445, -.04 + Math.cos(a) * q * .465); o.scale.setScalar(.5 + hash(i, 123)); });
  // Arme: nackt, verschwitzt, behaarte Unterarme, Achselhaare, Haende mit Fingern und Chipsstaub
  const hands = [];
  for (const k of [-1, 1]) { const sh = V(k * .4, 1.45, -.12), el = V(k * .58, 1.04, .04), ha = V(k * .28, .93, .46); limb(man, sh, el, .125, skin); limb(man, el, ha, .082, skin); ball(man, .14, shirt, sh.x * .93, 1.47, -.12, 1, .6, 1);
    fur(man, hair, 70, V(k * .39, 1.34, -.06), .09, .08, .09, -2, 2, -.9, .2, .06, .003, 130 + k, .9); fur(man, body, 120, el.clone().lerp(ha, .5), .12, .08, .16, -3.1, 3.1, -.8, .8, .032, .002, 140 + k, .3);
    const h = new THREE.Group(); h.position.copy(ha); man.add(h); ball(h, .085, skin, 0, 0, .03, 1, .55, 1.1); for (let i = 0; i < 4; i++) { const x = (i - 1.5) * .042; limb(h, V(x, .01, .07), V(x * 1.15, -.025, .17), .022, skin); ball(h, .015, cheese, x * 1.15, -.022, .19); } limb(h, V(-k * .07, 0, 0), V(-k * .1, -.02, .09), .025, skin); hands.push(h); }
  // ---- Kopf
  const head = new THREE.Group(); head.position.set(0, 1.76, -.07); head.scale.setScalar(1.12); man.add(head);
  limb(head, V(0, -.22, -.02), V(0, -.06, 0), .13, skin); ball(head, .2, skin, 0, .06, 0, 1, 1.08, .98); ball(head, .17, skin, 0, -.065, .025, 1.18, .74, 1); ball(head, .12, skin, 0, -.165, .06, 1.15, .5, .9);
  for (const k of [-1, 1]) { ball(head, .075, skin, k * .11, -.03, .12, 1, .9, .7); ball(head, .048, skin, k * .2, .03, -.01, .5, 1.1, .8); ball(head, .025, flush, k * .216, .03, 0, .4, 1.1, .8); }
  ball(head, .048, flush, 0, .012, .205, 1, .9, 1.15); for (const k of [-1, 1]) { ball(head, .028, flush, k * .035, -.005, .198); ball(head, .01, black, k * .025, -.022, .222); }
  ball(head, .062, black, 0, -.075, .172, 1.05, .34, .7); for (let i = -2; i <= 2; i++) if (i !== 1) box(head, .017, .022 + hash(i + 5, 2) * .01, .012, teeth, i * .02, -.066, .212);
  limb(head, V(-.055, -.092, .2), V(.055, -.095, .2), .013, lip); limb(head, V(-.06, -.058, .208), V(.06, -.055, .208), .008, lip); ball(head, .007, flake, .038, -.108, .21, 1, 2.4, 1);
  for (const k of [-1, 1]) { ball(head, .028, white, k * .072, .072, .172); ball(head, .012, black, k * .07, .07, .197); ball(head, .033, skin, k * .072, .093, .172, 1.2, .55, 1.05); ball(head, .032, bags, k * .074, .042, .17, 1.15, .45, .8);
    add(head, new THREE.TorusGeometry(.06, .007, 10, 30), black, k * .076, .068, .214); ball(head, .056, new THREE.MeshStandardMaterial({ color: 0xbfd8d0, emissive: 0x2a6fae, emissiveIntensity: .35, transparent: true, opacity: .22, roughness: .25 }), k * .076, .068, .211, 1, 1, .12); limb(head, V(k * .135, .074, .2), V(k * .22, .07, .01), .006, black);
    add(head, new THREE.CylinderGeometry(.09, .09, .075, 22), black, k * .228, .04, -.01).rotation.z = Math.PI / 2; add(head, new THREE.TorusGeometry(.068, .012, 8, 24), red, k * .268, .04, -.01).rotation.y = Math.PI / 2; }
  box(head, .04, .008, .01, black, 0, .078, .216); add(head, new THREE.TorusGeometry(.245, .026, 10, 30, Math.PI), black, 0, .06, -.01); limb(head, V(-.24, .0, .02), V(-.07, -.09, .25), .008, black); ball(head, .018, black, -.07, -.09, .25);
  // Haare: fettige, verklebte Straehnen, Monobraue, Halsbart, Stoppeln, Pickel, Schuppen
  ball(head, .208, hair, 0, .105, -.04, 1.02, .98, .98); fur(head, hair, 520, V(0, .09, -.03), .2, .21, .2, 1.2, 5.08, -.55, .9, .11, .009, 150, 1.3); fur(head, hair, 90, V(0, .1, -.01), .19, .2, .195, -1, 1, .68, .92, .1, .008, 160, 1.6);
  for (const [a, b] of [[-.12, -.07], [-.06, -.14], [.02, .02], [.09, .11]]) limb(head, V(a, .25, .11), V(b, .15, .2), .011, hair);
  fur(head, hair, 110, V(0, .1, 0), .2, .216, .2, -.62, .62, .1, .17, .022, .003, 170);
  fur(head, body, 620, V(0, -.07, .025), .2, .128, .172, -1.7, 1.7, -.98, -.15, .018, .0022, 180, .3); fur(head, hair, 90, V(0, -.19, .04), .12, .05, .1, -1.5, 1.5, -.9, .2, .065, .0025, 190, .8); fur(head, body, 60, V(0, -.04, .19), .06, .012, .02, -1, 1, -.5, .5, .016, .002, 195, .9);
  for (let i = 0; i < 22; i++) { const a = hash(i, 71) * 2 - 1, y = i < 12 ? -.04 + hash(i, 72) * .06 : .15 + hash(i, 72) * .06, x = a * .15, z = (i < 12 ? .2 : .188) - a * a * .06; ball(head, .006 + hash(i, 73) * .005, pimple, x, y, z); if (!(i % 3)) ball(head, .0035, pus, x, y, z + .008); }
  many(man, new THREE.IcosahedronGeometry(.008, 0), flake, 70, (o, i) => { const k = i % 2 ? 1 : -1; o.position.set(k * (.17 + hash(i, 201) * .27), 1.62 - hash(i, 201) * .1 + hash(i, 202) * .02, -.16 + hash(i, 203) * .22); o.scale.set(1, .4, 1); });
  // Gestank: gruenliche Schwaden und Fliegen
  const reek = paint(64, 128, x => { x.strokeStyle = '#a9c43a'; x.lineWidth = 9; x.lineCap = 'round'; x.filter = 'blur(4px)'; x.beginPath(); for (let y = 8; y <= 120; y += 4) x.lineTo(32 + Math.sin(y * .11) * 15, y); x.stroke(); });
  const fumes = Array.from({ length: 9 }, () => { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: reek, transparent: true, depthWrite: false, opacity: 0 })); sp.scale.set(.24, .55, 1); s.add(sp); return sp; });
  const flies = Array.from({ length: 16 }, () => { const f = new THREE.Group(); ball(f, .013, black, 0, 0, 0, 1, .8, 1.4); for (const k of [-1, 1]) ball(f, .012, new THREE.MeshBasicMaterial({ color: 0xaab4c4, transparent: true, opacity: .5 }), k * .016, .008, 0, 1.3, .15, .8); s.add(f); return f; });

  // ---- Karottenhaufen, auf dem man gelandet ist
  ball(s, 1, std(0x7a3a12), 0, -.02, 1.35, 1.12, .24, 1.12); // Unterbau, damit keine Luecken schwarz durchscheinen
  const short = new Map(), trim = g => { let c = short.get(g); if (!c) { c = g.clone(); const p = c.attributes.position, leaf = c.attributes.leaf; for (let i = 0; i < p.count; i++) if (leaf.getX(i) > 0) p.setXYZ(i, p.getX(i) * .28, p.getY(i) * .28, p.getZ(i) * .28); short.set(g, c); } return c; };
  for (let i = 0; i < 260; i++) { const r = Math.sqrt(hash(i, 301)) * (i < 230 ? 1.15 : 2.1), a = hash(i, 302) * 6.283, x = Math.cos(a) * r, z = 1.35 + Math.sin(a) * r, y = .05 + .27 * Math.max(0, 1 - (r / 1.15) ** 2) * (.35 + .65 * hash(i, 303));
    if (Math.hypot(x - .02, y - .62, z - 1.85) < .42) continue; const m = carrotMesh(i * 7 + 3, hash(i, 304)); m.geometry = trim(m.geometry); m.un.uPiv.value = -.12; m.position.set(x, y, z); m.scale.setScalar(1.05 + hash(i, 305) * .4); m.rotation.set(1.57 + (hash(i, 306) - .5) * .9, hash(i, 307) * 6.283, (hash(i, 308) - .5) * .6, 'YXZ'); s.add(m); }

  s.add(new THREE.HemisphereLight(0x7a74a0, 0x2a1c12, 2.6));
  const screen = new THREE.PointLight(0x6db4ff, 5, 6, 1.5); screen.position.set(MAN.x - .85, 1.4, MAN.z + .1); s.add(screen);
  const top = new THREE.SpotLight(0xffe2b0, 24, 9, .55, .75, 1.4); top.position.set(.4, 4, 2.2); top.target.position.set(0, .1, 1.1); top.castShadow = true; s.add(top, top.target);
  const lamp = new THREE.SpotLight(0xffc890, 17, 11, .42, .8, 1.5); lamp.position.set(MAN.x + 1.6, 3.8, MAN.z + 2.2); lamp.target.position.set(MAN.x, 1.1, MAN.z); lamp.castShadow = true; s.add(lamp, lamp.target);
  const back = new THREE.PointLight(0xd0506a, 3.5, 6, 1.5); back.position.set(MAN.x + 1.7, 1.7, MAN.z - 1.2); s.add(back);

  // die eigenen Haende, kraftlos auf den Karotten
  const L = new Hand(s, -1), R = new Hand(s, 1);
  for (const [h, k, x, y, z] of [[L, -1, -.2, .42, 1.12], [R, 1, .18, .48, 1.2]]) { h.pose = Hand.P.idle; for (let i = 0; i < 90; i++) h.update(1 / 60); h.place(V(x, y, z), V(-k * .5, -.05, -1).normalize(), V(-k, .35, 0).normalize(), 1); h.bendArm(V(k * .55, .25, 2.2), V(k * .35, .15, 1).negate().normalize()); }
  return { s, man, head, hands, flies, fumes, screen };
}

export class Fall {
  constructor(hole, player, har) { this.hole = hole; this.pl = player; this.har = har; this.t = -1; this.cam = new THREE.PerspectiveCamera(58, 1, .03, 30); this.fade = document.querySelector('#fade'); this.lids = document.querySelector('#lids'); this.canvas = document.querySelector('#c'); }
  get active() { return this.t >= 0; }
  // Der Sturz selbst ist normale Physik (hole.drop), man kann sich dabei umsehen. Hier wird es nur dunkel; erst tief unten beginnt die Szene
  check(dt) {
    if (this.active) return false; const { pl } = this, was = this.depth || 0, d = this.depth = Math.max(0, ground(pl.up) - pl.r); if (d < .3) { if (was >= .3) { this.fade.style.opacity = 0; document.body.classList.remove('cut'); } return false; }
    if (was < .3) { document.body.classList.add('cut'); this.har.press(false); this.har.charging = this.har.spinKey = false; sfx.toss(1); }
    pl.pitch = lerp(pl.pitch, -1.2, 1 - Math.exp(-dt * 3.2)); // der Blick kippt mit nach unten, bleibt aber steuerbar
    pl.fov.x = Math.max(pl.fov.x, 22 * sstep(0, 8, d)); this.fade.style.opacity = sstep(4.5, 10, d); if (d < 10.3) return false; this.start(); return true;
  }
  start() {
    const { pl, har } = this; this.t = LAND - 1e-4; this.depth = 0; this.woke = false; this.beat = 0; pl.keys.clear(); pl.vel.set(0, 0, 0); pl.jumpQ = 0; har.press(false); har.visible = false; this.hid = har.held.map(h => h.c.mesh); this.hid.forEach(m => m.visible = false);
    if (this.seen) { this.t = WAKE - 1e-4; sfx.thud(9); sfx.thud(5); } // den Keller gibt es nur beim ersten Mal, danach wacht man gleich oben auf
  }
  // Liefert 'cellar', wenn die Kellerszene gezeichnet werden soll
  update(dt, cam) {
    const { hole } = this, t = this.t += dt, was = t - dt, at = x => was < x && t >= x; let black = 0, lid = 1, blur = 0, view = null;
    if (t < WAKE) { view = 'cellar'; lid = key(LIDS, t); black = t < OPEN ? 1 : 0; blur = t < SHUT ? lerp(14, HAZE, sstep(3, 5.4, t)) + Math.sin(t * 2.1) * .5 : lerp(HAZE, 12, sstep(SHUT, SHUT + 1.6, t)); this.scene(t, dt);
    } else { // oben, vor dem Loch
      if (!this.woke) { this.woke = true; this.seen = true; this.respawn(); this.onWake?.(); } lid = key(LIDS, t); blur = 10 * (1 - sstep(WAKE + .5, END - .2, t)); }
    if (t >= SHUT) black = 1 - sstep(0, .16, lid); // geschlossen ist wirklich schwarz
    if (at(LAND)) { sfx.thud(9); sfx.thud(5); }
    if (t > OPEN - .4 && t < SHUT + 1 && (this.beat -= dt) <= 0) { this.beat = 1.15; sfx.thud(1.4, 8); }
    if (at(SEE + .5)) sfx.rustle(); if (at(SHUT + 1.75)) sfx.thud(2);
    this.fade.style.opacity = black; this.lids.style.opacity = t >= LAND ? 1 : 0; this.lids.style.setProperty('--o', lid); this.canvas.style.filter = blur > .2 ? `blur(${(blur * innerHeight / 720).toFixed(1)}px) saturate(.8) brightness(${(.35 + .65 * clamp(lid)).toFixed(2)})` : '';
    if (t >= END) this.stop();
    return view;
  }
  scene(t, dt) {
    const c = this.c ??= cellar(), turn = sstep(SEE + .9, SEE + 2.3, t), breath = Math.sin((t - LAND) * 2.6);
    // erst zum Bildschirm, dann dreht er sich langsam zu dir
    c.man.rotation.y = lerp(-1.45, -.04, turn); c.head.rotation.set(lerp(0, .16, turn), lerp(-.1, .06, turn), lerp(0, -.09, turn)); c.hands.forEach((h, i) => h.position.y = .93 + (turn < .05 ? Math.abs(Math.sin(t * 21 + i * 2)) * .025 : 0));
    c.flies.forEach((f, i) => { const w = 1.7 + (i % 5) * .45; f.position.set(MAN.x + Math.sin(t * w + i * 2.1) * (.35 + (i % 4) * .14), 1.5 + (i % 3) * .35 + Math.sin(t * w * 1.6 + i) * .2, MAN.z + .1 + Math.cos(t * w * 1.2 + i * 1.3) * .45); f.rotation.y = t * w + i; });
    c.fumes.forEach((p, i) => { const k = (t * .22 + i / 9) % 1, a = i * 2.4; p.position.set(MAN.x + Math.sin(a) * .65 + Math.sin(t + i) * .06, .9 + k * 1.6, MAN.z + Math.cos(a) * .3); p.material.opacity = .34 * Math.sin(Math.PI * k); });
    c.screen.intensity = 5 + Math.sin(t * 17) * .4 + Math.sin(t * 7.3) * .3;
    // auf der Seite im Haufen: Kopf fast um 90 Grad gekippt, nach dem Aufprall sackt man noch etwas ein
    const cam = this.cam, sink = 1 - sstep(OPEN, OPEN + 1.6, t), sag = sstep(SHUT, SHUT + 1.7, t); cam.aspect = innerWidth / innerHeight; cam.fov = 50; cam.updateProjectionMatrix(); cam.position.set(.02, .66 + breath * .01 + sink * .05 - sag * .04, 1.85);
    // benommen umsehen: Karotten, linke Wand, hoch zum Licht, dann bleibt der Blick am Mann haengen
    let i = 1; while (i < GAZE.length - 1 && t > GAZE[i][0]) i++; const [t0, a] = GAZE[i - 1], [t1, b] = GAZE[i], k = sstep(t0, t1, t), at = a.clone().sub(cam.position).normalize().lerp(b.clone().sub(cam.position).normalize(), k).normalize();
    at.x += Math.sin(t * 1.7) * .012 + Math.sin(t * 4.3) * .004; at.y += Math.sin(t * 1.3 + 1) * .012 + breath * .003 - sag * .1; cam.up.copy(Y); cam.lookAt(at.add(cam.position)); cam.rotateZ(1.28 + breath * .012 + sink * .08 + Math.sin(t * .8) * .03 + sag * .06);
  }
  // Oben, ein paar Schritte vor dem Loch, mit Blick darauf
  respawn() {
    const { pl, har } = this, hole = this.from?.() || this.hole, d = hole.world(V(0, 0, 2.7)).normalize(); // from: ein anderes Loch, in das man gefallen ist (pois.js)
    pl.up.copy(d); pl.frame.premultiply(new THREE.Quaternion().setFromUnitVectors(Y.clone().applyQuaternion(pl.frame), d)).normalize();
    pl.r = pl.feetS.x = ground(d); pl.feetS.v = pl.vr = 0; pl.onGround = true; pl.pos.copy(d).multiplyScalar(pl.r); const to = hole.g.position.clone().sub(pl.pos).applyQuaternion(pl.frame.clone().invert()); pl.yaw = Math.atan2(-to.x, -to.z); pl.pitch = -.3; pl.dip.x = -.55; pl.update(1 / 60, false);
    har.visible = true; this.hid.forEach(m => m.visible = true);
  }
  stop() { this.t = -1; this.fade.style.opacity = 0; this.lids.style.opacity = 0; this.canvas.style.filter = ''; document.body.classList.remove('cut'); }
}
