import { THREE, V, hash } from './util.js';
import { R, height } from './planet.js';
const HZ = new THREE.Color(0xbfeaff), SUN = V(.52, .62, -.42).normalize();
export class Sky {
  constructor(scene, renderer) {
    this.scene = scene; this.u = { uUp: { value: V(0, 1, 0) }, uSun: { value: V() }, uSpace: { value: 0 } };
    const frag = `uniform vec3 uUp, uSun; uniform float uSpace; varying vec3 vD;
      float h(vec3 p){ return fract(sin(dot(p, vec3(12.9,78.2,37.7))) * 43758.5); }
      void main(){ vec3 d = normalize(vD); float y = dot(d, uUp), s = max(dot(d, uSun), 0.);
        vec3 c = mix(vec3(.42,.80,1.), vec3(.02,.24,.86), pow(clamp(y * 1.25 + .06, 0., 1.), .62));
        c = mix(c, vec3(1.,.93,.74), exp(-max(y + .05, 0.) * 7.) * .38); c += vec3(1.,.8,.45) * (pow(s, 6.) * .13 + pow(s, 90.) * .5) + vec3(1.,.95,.8) * smoothstep(.9985, .9992, s) * 3.;
        vec3 g = floor(d * 130.), f = fract(d * 130.) - .5; float st = step(.988, h(g)) * smoothstep(.33, .05, length(f)) * (.4 + h(g + 3.));
        vec3 sp = mix(vec3(.10,.05,.26), vec3(.02,.05,.17), .5 + .5 * d.y) + st; gl_FragColor = vec4(mix(c, sp, uSpace), 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`;
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(3000, 48, 32), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: false, uniforms: this.u, vertexShader: 'varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: frag }));
    this.dome.renderOrder = -10; this.dome.frustumCulled = false; scene.add(this.dome);
    this.sun = new THREE.DirectionalLight(0xfff0cf, 3.3); this.sun.castShadow = true; this.sun.shadow.mapSize.set(2048, 2048); const c = this.sun.shadow.camera; c.left = c.bottom = -26; c.right = c.top = 26; c.near = 1; c.far = 160; c.updateProjectionMatrix(); this.sun.shadow.normalBias = .045; this.sun.shadow.bias = -.0004; this.sun.shadow.radius = .8; scene.add(this.sun, this.sun.target);
    this.hemi = new THREE.HemisphereLight(0xbfe2ff, 0xc98a55, .75); scene.add(this.hemi); scene.fog = new THREE.FogExp2(HZ, .0035);
    // Umgebungslicht aus einem kleinen Himmel, damit Karotten und Haut weich glaenzen
    const es = new THREE.Scene(), eg = new THREE.SphereGeometry(10, 32, 24), ec = []; for (let i = 0; i < eg.attributes.position.count; i++) { const y = eg.attributes.position.getY(i) / 10, k = y > 0 ? new THREE.Color(0xe8f6ff).lerp(new THREE.Color(0x3b8cff), Math.pow(y, .6)) : new THREE.Color(0xd9b27a).lerp(new THREE.Color(0x7a4a28), Math.min(1, -y * 2)); ec.push(k.r, k.g, k.b); }
    eg.setAttribute('color', new THREE.Float32BufferAttribute(ec, 3)); es.add(new THREE.Mesh(eg, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide }))); const lamp = new THREE.Mesh(new THREE.SphereGeometry(1.6), new THREE.MeshBasicMaterial({ color: new THREE.Color(14, 12, 9) })); lamp.position.copy(SUN).multiplyScalar(8); es.add(lamp);
    const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(es, .03).texture; scene.environmentIntensity = .55; pm.dispose();
    this.air = new THREE.Mesh(new THREE.SphereGeometry(R * 1.16, 96, 64), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.BackSide, blending: THREE.AdditiveBlending, uniforms: { ...this.u }, vertexShader: 'varying vec3 vN, vP; void main(){ vN = normalize(position); vP = (modelMatrix * vec4(position, 1.)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.); }',
      fragmentShader: 'varying vec3 vN, vP; uniform vec3 uSun; uniform float uSpace; void main(){ float r = max(-dot(normalize(cameraPosition - vP), vN), 0.); float a = pow(smoothstep(0., .52, r), 2.2) * (.35 + .65 * smoothstep(-.4, .6, dot(vN, uSun))); gl_FragColor = vec4(vec3(.28,.66,1.) * a * uSpace, a * uSpace); }' })); scene.add(this.air);
    this.makeClouds(scene);
  }
  makeClouds(scene) { const n = 46, per = 9, geo = new THREE.IcosahedronGeometry(1, 4), mat = this.cloudMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, emissive: 0xe4f1ff, emissiveIntensity: .8, envMapIntensity: .2, fog: false }), m = this.clouds = new THREE.InstancedMesh(geo, mat, n * per), M = new THREE.Matrix4(); let k = 0;
    for (let i = 0; i < n; i++) { const y = 1 - 2 * (i + .5) / n, a = i * 2.39996 + .5, r = Math.sqrt(1 - y * y), up = V(Math.cos(a) * r, y, Math.sin(a) * r), q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), up).multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), hash(i, 1) * 6)), c = up.clone().multiplyScalar(R + 95 + hash(i, 2) * 35), sz = 5 + hash(i, 3) * 6;
      for (let j = 0; j < per; j++) { const t = j / (per - 1) * 2 - 1, s = sz * (1.05 - t * t * .72) * (.75 + hash(i, j, 4) * .45), o = V(t * sz * 2.5, s * .42 + hash(i, j, 5) * sz * .3, (hash(i, j, 6) - .5) * sz * 1.5).applyQuaternion(q).add(c); m.setMatrixAt(k++, M.compose(o, q, V(s, s * .74, s))); } }
    m.frustumCulled = false; scene.add(m); }
  update(frame, pos, cam, space, dt) { const up = pos.clone().normalize(), sd = SUN.clone().applyQuaternion(frame); this.u.uUp.value.copy(up); this.u.uSun.value.copy(sd); this.u.uSpace.value = space; this.dome.position.copy(cam.position); this.air.visible = space > .01;
    const t = this.sun.target.position, L = this.sun.shadow.camera, tx = 52 / 2048, x = V(1, 0, 0).applyQuaternion(frame).cross(sd).normalize(), y = sd.clone().cross(x); // Schatten auf Texel einrasten
    t.copy(pos); const a = t.dot(x), b = t.dot(y); t.addScaledVector(x, Math.round(a / tx) * tx - a).addScaledVector(y, Math.round(b / tx) * tx - b); this.sun.position.copy(t).addScaledVector(sd, 80); L.up.copy(y); this.sun.target.updateMatrixWorld();
    this.hemi.position.copy(up); this.scene.environmentRotation.setFromQuaternion(frame); this.scene.fog.density = .0035 * (1 - space) ** 3; this.clouds.rotation.y += dt * .0035; this.cloudMat.emissiveIntensity = .8 - space * .5; }
}
