// Pure renderers used by the interactive instruments and exports.
const tau = Math.PI * 2
function randomStream(seed) {
  let n = seed >>> 0
  return () => {
    n = (Math.imul(1664525, n) + 1013904223) >>> 0
    return n / 4294967296
  }
}

// Smooth value noise. Each cross-section occludes the one behind it.
export function landscape(seed, elevation, detail, sun) {
  const rand = randomStream(seed)
  const field = Float32Array.from({length:4096}, () => rand()*2-1)
  const at = (x,y) => field[(x & 63)+64*(y & 63)]
  const mix = (a,b,t) => a+(b-a)*t*t*(3-2*t)
  function noise(x,y) {
    const i=Math.floor(x), j=Math.floor(y)
    return mix(mix(at(i,j),at(i+1,j),x-i),mix(at(i,j+1),at(i+1,j+1),x-i),y-j)
  }
  const lines = []
  for(let row=0; row<68; row++) {
    const z=row/67
    const points=[]
    for(let i=0;i<=200;i++) {
      const x=i/200
      let h=0, amplitude=1
      for(let f=1;f<=16;f*=2) {
        h+=noise((x*4+1)*f,(z*2+1)*f)*amplitude
        amplitude*=.21+detail*.0038
      }
      const peak = Math.sin(x*3.14)**.5
      const y=383+z*304-elevation*(1-z*.87)*peak*(1.12+h*.86)
      points.push(i*5+','+Math.max(28,y).toFixed(1))
    }
    const ink=row<13?'#5898d2':row<46?'#afd3ea':'#5d9cd4'
    lines.push('<polyline points="0,690 '+points.join(' ')+' 1000,690" fill="#0c1424" stroke="'+ink+'" stroke-width="1.55"/>')
  }
  const stars=Array.from({length:142},()=>'<circle cx="'+Math.round(rand()*1000)+'" cy="'+Math.round(rand()*370)+'" r="'+(.4+rand()*1.35).toFixed(1)+'"/>')
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 680" width="1000" height="680">
    <defs><linearGradient id="sunset" x2="0" y2="1"><stop stop-color="#ffe2aa"/><stop offset="1" stop-color="#e98460"/></linearGradient></defs>
    <path fill="#0c1424" d="M0 0h1000v680H0z"/>
    <g fill="#cee5f2" opacity=".65">${stars.join('')}</g>
    <g transform="translate(${sun*10} 206)"><circle r="117" fill="url(#sunset)"/>
      <g fill="none" stroke="#ffd19e" opacity=".25"><circle r="129"/><circle r="147"/><circle r="174"/></g></g>
    <g stroke-linejoin="round">${lines.join('')}</g></svg>`
}

export const sampleRate=44100
export const pitches=[130.81,196,261.63,311.13,392]
export const initialPattern=[0x0101,0x0420,0x1044,0x4010,0x0104]

// A bar of 16 sixteenths. Mix decays across the boundary so an exported
// bar has the very same overlapping tails as the loop heard in the browser.
export function synthesize(pattern,bpm) {
  const length=Math.round(sampleRate*240/bpm)
  const pcm=new Float32Array(length)
  for(const [lane,mask] of pattern.entries()) {
    const frequency=pitches[lane], duration=1.18-lane*.09
    const tone=new Float32Array(Math.round(duration*sampleRate))
    for(let i=0;i<tone.length;i++) {
      const t=i/sampleRate, p=tau*t*frequency
      const envelope=Math.min(1,t/.008)*Math.exp(-5.3*t/duration)*Math.min(1,(duration-t)*25)
      tone[i]=envelope*(Math.sin(p+.32*Math.sin(p*2)*Math.exp(-6*t))+.15*Math.sin(2.003*p))
    }
    for(let step=0;step<16;step++) {
      if (!(mask & (1<<step))) continue
      for(const [delay,gain] of [[0,.23],[3,.055],[6,.021]]) {
        const offset=Math.round((step+delay)*length/16)
        for(let i=0;i<tone.length;i++) pcm[(offset+i)%length]+=tone[i]*gain
      }
    }
  }
  return pcm.map(sample=>Math.tanh(sample))
}

export function wav(pcm) {
  const buffer=new ArrayBuffer(44+pcm.length*2)
  const view=new DataView(buffer)
  function text(i,s){for(const char of s) view.setUint8(i++,char.charCodeAt(0))}
  const u32=(i,n)=>view.setUint32(i,n,true)
  const u16=(i,n)=>view.setUint16(i,n,true)
  text(0,'RIFF'); u32(4,buffer.byteLength-8); text(8,'WAVEfmt ')
  u32(16,16); u16(20,1); u16(22,1); u32(24,sampleRate)
  u32(28,sampleRate*2); u16(32,2); u16(34,16)
  text(36,'data'); u32(40,pcm.length*2)
  pcm.forEach((v,i)=>view.setInt16(44+i*2,Math.round(v*32767),true))
  return buffer
}

// An in-memory model, independent of the client's production application.
export class Kitchen {
  constructor() {
    this.receipts=new Map()
    this.sent=0
    this.tickets=0
    this.acknowledged=false
  }
  send(id,protect,loseReply) {
    this.sent++
    const duplicate=protect && this.receipts.has(id)
    if(!duplicate) this.receipts.set(id,++this.tickets)
    this.acknowledged=!loseReply
    return {attempt:this.sent,ticket:this.receipts.get(id),duplicate,loseReply}
  }
}
