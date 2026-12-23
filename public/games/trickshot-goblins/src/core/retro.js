// Pixel-Pipeline: Szene klein rendern, schwarze Konturen aus der Tiefe zeichnen, grob hochskalieren, Treffer-Effekte.
// Der Alphakanal der Szene ist die Konturstärke: 0 = keine (Himmel, Gras), .6 = Welt (verblasst im Nebel), 1 = Figuren (immer lesbar).
import * as THREE from 'three';
const frag = `
precision highp float; varying vec2 vUv; uniform sampler2D tex; uniform vec2 res; uniform float levels,dither,sat,bright,vig,hurt,chroma,zoom,impact,time,aim; uniform vec2 focus;
uniform vec4 flash,shock; uniform vec3 impA,impB; uniform sampler2D tD,tW; uniform vec2 nf; uniform float ink,inkFar,hasW; uniform vec4 stage; uniform vec2 stageT;
float bayer(vec2 p){ ivec2 i=ivec2(mod(p,4.)); int k=i.x+i.y*4;
 float m[16]=float[16](0.,8.,2.,10.,12.,4.,14.,6.,3.,11.,1.,9.,15.,7.,13.,5.); return (m[k]+.5)/16.; }
vec3 srgb(vec3 c){ c=clamp(c,0.,1.); return mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c)); }
float inv(vec2 q){ return (nf.y-texture2D(tD,q).r*(nf.y-nf.x))/(nf.x*nf.y); }
vec3 tap(vec2 u){ vec2 q=(floor(clamp(u,0.,.9999)*res)+.5)/res, e=1./res; vec4 s=texture2D(tex,q);
 if(ink>0.){ if(s.a>.02){ float w=max(inv(q),1e-5), a=inv(q+vec2(e.x,0.)), b=inv(q-vec2(e.x,0.)), c=inv(q+vec2(0.,e.y)), d=inv(q-vec2(0.,e.y));
  float k=max(2.-(a+b)/w,2.-(c+d)/w); float f=s.a>.9?exp(-.012/w):s.a*1.4*exp(-1./(w*inkFar)); s.rgb*=1.-clamp(f*ink,0.,.94)*smoothstep(.12,.3,k); }
 }
 // Bühne für Kisten: Welt abdunkeln, dahinter drehende Strahlen in der Farbe der Seltenheit
 if(stage.w>0.){ vec2 d=(q-vec2(.5,.46))*vec2(res.x/res.y,1.); float l=length(d), a=atan(d.y,d.x)+stageT.x*.35, y=step(0.,sin(a*9.))*smoothstep(1.15,.05,l)*stageT.y;
  s.rgb=mix(s.rgb,s.rgb*.1+vec3(.004,.003,.008),stage.w)+stage.rgb*stage.w*(y*.3+smoothstep(.55,0.,l)*(.05+.3*stageT.y)); }
 if(hasW>0.){ vec4 g=texture2D(tW,q); s.rgb+=g.a>.1?vec3(0.):g.rgb; if(g.a>.1) s=g; else if(texture2D(tW,q+vec2(e.x,0.)).a+texture2D(tW,q-vec2(e.x,0.)).a+texture2D(tW,q+vec2(0.,e.y)).a+texture2D(tW,q-vec2(0.,e.y)).a>.1) s.rgb=vec3(.004,.003,.006); }
 return s.rgb; }
void main(){
 vec2 px=floor(vUv*res), uv=(px+.5)/res, asp=vec2(res.x/res.y,1.);
 if(shock.w>0.){ vec2 d=(uv-shock.xy)*asp; float l=length(d), w=smoothstep(.11,0.,abs(l-shock.z)); uv-=d/max(l,.001)/asp*w*shock.w; }
 vec2 c=uv-.5; vec3 col;
 if(zoom>.001){ col=vec3(0.); for(int i=0;i<6;i++) col+=tap(.5+c*(1.-zoom*float(i)/6.)); col/=6.; } else col=tap(uv);
 if(chroma>.0005){ col.r=mix(col.r,tap(uv+c*chroma).r,.9); col.b=mix(col.b,tap(uv-c*chroma).b,.9); }
 col=srgb(col); float g=dot(col,vec3(.3,.59,.11)); col=mix(vec3(g),col,sat); if(bright!=1.) col=pow(clamp(col,0.,1.),vec3(1./bright));
 float r=dot(c*asp,c*asp); col*=1.-vig*smoothstep(.15,1.1,r);
 col=mix(col,vec3(.85,.04,.08),hurt*smoothstep(.06,.75,r));
 float edge=smoothstep(.1,.5,length((uv-focus)*asp)); col=mix(col,flash.rgb,flash.a*edge); col*=1.-aim*smoothstep(.1,.9,r)*.55;
 if(impact>0.){ float t=step(.42,g+ (bayer(px)-.5)*.25); col=mix(col,mix(impA,impB,t),impact*step(.5,edge+(bayer(px)-.5)*.8)); }
 col=floor(col*levels+mix(.5,bayer(px),dither))/levels;
 gl_FragColor=vec4(col,1.); }`;
export class Retro {
  constructor(parent, { pixel = 2 } = {}) {
    this.renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(1); this.renderer.setClearColor(0x000000, 0); this.renderer.autoClear = false; this.renderer.shadowMap.enabled = true; this.renderer.shadowMap.type = THREE.BasicShadowMap;
    this.canvas = this.renderer.domElement; parent.appendChild(this.canvas); this.canvas.className = 'game';
    this.target = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); this.target.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType); this.over = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    const V = (...a) => new THREE.Vector4(...a), f = value => ({ value });
    this.u = { tex: f(this.target.texture), res: f(new THREE.Vector2()), levels: f(44), dither: f(.15), sat: f(1.02), bright: f(1), vig: f(.32), tD: f(this.target.depthTexture), tW: f(this.over.texture), nf: f(new THREE.Vector2(.1, 1000)), ink: f(1), inkFar: f(34), hasW: f(0), hurt: f(0), chroma: f(0), zoom: f(0), impact: f(0), stage: f(V(0, 0, 0, 0)), stageT: f(new THREE.Vector2()), aim: f(0), focus: f(new THREE.Vector2(.5, .5)), time: f(0), flash: f(V(1, 1, 1, 0)), shock: f(V(.5, .5, 0, 0)), impA: f(new THREE.Vector3(.05, 0, .12)), impB: f(new THREE.Vector3(1, .9, .3)) };
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: this.u, depthTest: false, depthWrite: false, fragmentShader: frag, vertexShader: 'varying vec2 vUv; void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}' }));
    this.quad.frustumCulled = false; this.post = new THREE.Scene(); this.post.add(this.quad); this.cam = new THREE.Camera(); this.pixel = pixel; this.cbs = [];
    addEventListener('resize', () => this.resize()); this.resize();
  }
  onResize(cb) { this.cbs.push(cb); cb(this); }
  setPixel(p) { this.pixel = p; this.resize(); }
  resize() { const W = Math.max(2, innerWidth), H = Math.max(2, innerHeight); this.renderer.setSize(W, H); this.w = Math.max(2, Math.round(W / this.pixel)); this.h = Math.max(2, Math.round(H / this.pixel)); this.target.setSize(this.w, this.h); this.over.setSize(this.w, this.h); this.u.res.value.set(this.w, this.h); this.aspect = W / H; for (const c of this.cbs) c(this); }
  render(scene, cam, over, overCam) { const r = this.renderer; r.setRenderTarget(this.target); r.clear(); this.u.nf.value.set(cam.near, cam.far); r.render(scene, cam); this.u.hasW.value = over ? 1 : 0; if (over) { r.setRenderTarget(this.over); r.clear(); r.render(over, overCam); } r.setRenderTarget(null); r.clear(); r.render(this.post, this.cam); }
}
