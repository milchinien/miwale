// Parametric humpback. The surfaces share a spine and are deformed before
// projection. Normals follow the deformation, including the flukes and fins.
const vertex = `#version 300 es
precision highp float;
precision highp int;
in vec2 uv;
uniform float time, bank, yaw, tilt, aspect, effort;
uniform int part;
out vec3 normal, position;
out vec2 skin;
out vec2 lattice;
const float pi=3.14159265;
mat2 turn(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}

vec3 surface(float u, float v) {
  u=.5-.5*cos(u*pi);
  float a=v*2.*pi;
  float s=sin(a), c=cos(a);
  float r=sqrt(max(0.,1.-pow(abs(2.*u-1.),2.)));
  float side=part%2==1 ? 1. : -1.;
  vec3 p;
  if(part==0) {
    // Broad rostrum, tapering peduncle and raised dorsal ridge.
    float w=r*(1.64-1.42*u)*(.83+.17*smoothstep(0.,.21,u));
    float h=.30*w*(1.-.33*smoothstep(.35,.91,u));
    p=vec3(-1.+1.78*u,h*s,.275*w*c);
    p.y+=.045*(1.-smoothstep(.0,.24,u))-.01;
    p.y+=.06*exp(-pow(abs((u-.684)/.034),2.))*pow(max(s,0.),22.);
  } else if(part<3) {
    // Each fluke is a swept hydrofoil.
    p=vec3(.69+.26*u*u+.135*r*(1.-.6*u)*c,.014+.036*s*r+.074*u*u,side*.405*u);
    p.xy=vec2(.69,0.)+turn((.22+.16*effort)*cos(time-3.1))*(p.xy-vec2(.69,0.));
    p.yz=turn(.46+.22*sin(time-1.8))*p.yz;
  } else if(part<5) {
    float fin=.128*r*(1.-.6*u);
    p=vec3(-.413+.55*u+.08*u*u+fin*c,-.058-.32*u+.042*r*s,side*(.21+.32*u));
    p.yz=turn(side*((.23+.12*effort)*sin(time-.6-.52*u)-.09)*u)*p.yz;
  } else {
    // Small paired eyes embedded just above the throat.
    p=vec3(-.582+.022*r*c,-.025+.022*r*s,side*(.303+.021*(u*2.-1.)));
  }
  float k=smoothstep(-.32,.88,p.x);
  // A travelling wave grows along the spine and reaches the flukes last.
  float bend=(.21+.095*effort)*sin(time-2.9*k);
  p.y+=.028*sin(time-.85*(p.x+1.))*(1.-k);
  p.y+=k*(.21+bend);
  p.z+=k*.065*cos(time-2.*k);
  p.yz=turn(.19+bank+.065*sin(time*.78))*p.yz;
  p.xz=turn(-.38+yaw+.035*sin(time*.62))*p.xz;
  // Pitch about the screen horizontal after yaw so a vertical drag
  // follows the pointer even when viewing the other flank.
  p.yz=turn(tilt)*p.yz;
  p.xy=turn(-.045+.054*sin(time))*p.xy;
  return p;
}
void main() {
  float e=.0007;
  vec3 p=surface(uv.x,uv.y);
  vec3 du=surface(min(1.,uv.x+e),uv.y)-surface(max(0.,uv.x-e),uv.y);
  float interior=clamp(uv.x,.002,.998);
  vec3 dv=surface(interior,uv.y+e)-surface(interior,uv.y-e);
  normal=normalize(cross(du,dv));
  lattice=uv*(part==0 ? vec2(26.,18.) : vec2(10.,6.));
  skin=vec2(.5-.5*cos(uv.x*pi),uv.y);
  position=p;
  p.y+=.045*sin(time*.96);
  float depth=1.-p.z*.17;
  gl_Position=vec4((p.x+.035)*.875,p.y*.875*aspect,-p.z*.48,depth);
}`

const fragment = `#version 300 es
precision highp float;
precision highp int;
in vec3 normal, position;
in vec2 skin;
in vec2 lattice;
uniform float reveal, stars, time;
uniform int part;
out vec4 color;
void main(){
  vec3 n=normalize(normal);
  vec3 eye=normalize(vec3(0.,0.,5.88)-position);
  if(dot(n,eye)<0.) n=-n;
  vec3 sun=normalize(vec3(-.57,.9,.42));
  float key=max(0.,dot(n,sun));
  float rim=pow(1.-max(0.,dot(n,eye)),3.);
  float y=sin(skin.y*6.2831853);
  float edge=y+.24+.47*smoothstep(.235,.62,skin.x);
  float underside=1.-smoothstep(-.035,.035,edge);
  if(part>0) underside=part<3 ? .0 : .18;
  vec3 albedo=mix(vec3(.18,.36,.61),vec3(.76,.89,.98),underside);
  if(part==0) {
    float pleat=sin(78.*(skin.y*6.2831853+skin.x*.46));
    albedo*=1.-.24*underside*smoothstep(.68,1.,pleat)*(1.-smoothstep(.21,.57,skin.x));
    float lip=(1.-smoothstep(.012,.036,abs(edge-.028)))*(1.-smoothstep(.18,.248,skin.x));
    albedo*=1.-.82*lip;
    // Small flecks along the upper surface.
    float fleck=sin(skin.x*421.)*sin(skin.y*782.)*sin(182.*(skin.x+skin.y));
    albedo+=.17*smoothstep(.68,.95,fleck)*smoothstep(.12,.75,y);
  }
  if(part>=5) albedo=vec3(.008,.02,.055);
  vec3 light=vec3(.29,.36,.48)+key*vec3(.94,.98,1.);
  light+=.37*max(0.,dot(n,normalize(vec3(.26,-.97,.1))))*vec3(.55,.78,1.);
  float highlight=pow(max(0.,dot(n,normalize(eye+sun))),part>=5?22.:30.);
  vec3 lit=albedo*light+vec3(.63,.91,1.)*(highlight*(part>=5?.92:.15)+rim*(.09+.37*max(n.y,0.)));
  // The seven stars are attached to the skin on both sides of the whale.
  if(stars>0. && part==0){
    vec2 uv=vec2(skin.x,y*.17);
    vec2 prev=vec2(.115,.046);
    for(int i=0;i<7;i++){
      float k=float(i);
      vec2 point=vec2(.115+k*.082,.071+.04*sin(k*1.72-.65));
      float on=smoothstep(k,k+.72,stars);
      vec2 d=abs(uv-point);
      vec2 ab=point-prev;
      vec2 nearLine=uv-prev-ab*clamp(dot(uv-prev,ab)/max(.00001,dot(ab,ab)),0.,1.);
      float line=1.-smoothstep(.0007,.0025,length(nearLine));
      float flare=exp(-length(d)*82.)*(1.55+.33*sin(time*1.7+k));
      float crossLight=exp(-min(d.x,d.y)*570.-max(d.x,d.y)*65.);
      lit+=on*vec3(.46,.93,1.)*(line*.48+flare+crossLight);
      prev=point;
    }
  }
  // Show every fourth grid line in surface coordinates. The derivatives
  // keep the lines legible at grazing angles and on small displays.
  vec2 width=max(fwidth(lattice),vec2(.0001));
  vec2 gap=abs(fract(lattice+.5)-.5)/width;
  float line=1.-smoothstep(.15,.95,min(gap.x,gap.y));
  float scan=1.-smoothstep(reveal-.045,reveal+.045,position.x);
  vec3 mesh=mix(lit*.28,vec3(.49,.88,.94),line*.85);
  if(part<5) lit=mix(lit,mesh,scan);
  color=vec4(lit,1.);
}`

export function whale(canvas) {
  const gl=canvas.getContext('webgl2',{alpha:true,antialias:true,powerPreference:'low-power'})
  if (!gl) return null
  const program=gl.createProgram()
  for (const [type,src] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]) {
    const shader=gl.createShader(type)
    gl.shaderSource(shader,src)
    gl.compileShader(shader)
    if (!gl.getShaderParameter(shader,gl.COMPILE_STATUS)) {
      console.warn(gl.getShaderInfoLog(shader))
      return null
    }
    gl.attachShader(program,shader)
    gl.deleteShader(shader)
  }
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program,gl.LINK_STATUS)) { console.warn(gl.getProgramInfoLog(program)); return null }
  gl.useProgram(program)
  gl.enable(gl.DEPTH_TEST)
  const uniforms={}
  for(const name of ['stars','part','effort','time','bank','yaw','tilt','aspect','reveal']) uniforms[name]=gl.getUniformLocation(program,name)
  function mesh(nx,ny) {
    const points=[],indices=[]
    for(let i=0;i<=nx;i++) for(let j=0;j<=ny;j++) {
      points.push(i/nx,j/ny)
      if(i<nx && j<ny) {
        const a=i*(ny+1)+j,b=a+ny+1
        indices.push(a,b,a+1,b,b+1,a+1)
      }
    }
    const vao=gl.createVertexArray()
    gl.bindVertexArray(vao)
    const vbo=gl.createBuffer(),ibo=gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER,vbo)
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(points),gl.STATIC_DRAW)
    const loc=gl.getAttribLocation(program,'uv')
    gl.enableVertexAttribArray(loc)
    gl.vertexAttribPointer(loc,2,gl.FLOAT,false,0,0)
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ibo)
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(indices),gl.STATIC_DRAW)
    return {vao,vbo,ibo,count:indices.length}
  }
  const meshes=[mesh(104,72),mesh(40,24),mesh(16,16)]
  return {
    render(time,yaw,tilt,bank,reveal,effort,stars) {
      gl.viewport(0,0,canvas.width,canvas.height)
      gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
      gl.uniform1f(uniforms.aspect,canvas.width/canvas.height)
      gl.uniform1f(uniforms.time,time)
      gl.uniform1f(uniforms.effort,effort)
      gl.uniform1f(uniforms.stars,stars)
      gl.uniform1f(uniforms.reveal,reveal)
      gl.uniform1f(uniforms.yaw,yaw)
      gl.uniform1f(uniforms.tilt,tilt)
      gl.uniform1f(uniforms.bank,bank)
      for(let part=0;part<7;part++){
        const m=meshes[part===0?0:part<5?1:2]
        gl.bindVertexArray(m.vao)
        gl.uniform1i(uniforms.part,part)
        gl.drawElements(gl.TRIANGLES,m.count,gl.UNSIGNED_SHORT,0)
      }
    },
    dispose(){
      for(const m of meshes) {
        gl.deleteBuffer(m.vbo)
        gl.deleteBuffer(m.ibo)
        gl.deleteVertexArray(m.vao)
      }
      gl.deleteProgram(program)
    }
  }
}
