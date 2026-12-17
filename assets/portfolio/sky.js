// Original constellations. Each stroke is a list of stars in a 300 × 120 sky.
// The positions stay fixed while the whale and the foreground move.
const charts={
  // Humpback
  start:[
    [[36,60],[55,38],[101,26],[142,33],[187,56],[224,51],[251,27],[243,57],[271,71],[240,72],[224,61],[176,80],[136,84],[100,99],[111,80],[69,78],[36,60]],
    [[36,60],[64,65],[79,61]]
  ],
  // Summit with a flag
  skills:[
    [[28,104],[82,58],[104,74],[152,22],[190,66],[212,52],[268,104]],
    [[152,22],[152,4],[176,11],[152,17]],[[104,74],[124,92]],[[190,66],[174,88]]
  ],
  // Compass rose
  about:[
    [[115,42],[138,37],[182,9],[170,48],[199,69],[166,71],[123,106],[135,65],[115,42]],
    [[182,9],[153,57],[123,106]],[[115,42],[153,57],[199,69]],
    [[74,75],[98,90],[123,106]],[[182,9],[210,25],[230,47]]
  ],
  // Gamepad
  games:[
    [[87,25],[118,32],[172,32],[202,24],[224,42],[239,93],[226,104],[191,79],[106,79],[75,106],[57,95],[68,47],[87,25]],
    [[84,53],[110,53]],[[97,40],[97,66]],[[182,60],[201,45]]
  ],
  // Two intersecting waveforms
  lab:[
    [[11,62],[48,59],[82,24],[111,34],[151,87],[175,100],[207,76],[238,35],[278,57]],
    [[34,81],[61,86],[100,57],[139,17],[164,36],[207,76],[243,90],[278,57]]
  ],
  // Branching decision tree
  ai:[
    [[37,67],[94,61],[138,33],[176,51],[223,16],[264,28]],
    [[94,61],[132,96],[176,51],[215,84],[254,72]],[[138,33],[151,11]],[[215,84],[217,109]]
  ],
  // Open journal
  devlog:[
    [[50,21],[98,15],[149,39],[187,20],[240,12],[250,77],[196,84],[150,108],[107,84],[53,79],[50,21]],
    [[149,39],[150,108]],[[78,43],[113,49]],[[183,49],[218,39]]
  ],
  // Paper plane
  contact:[
    [[54,54],[141,28],[240,9],[213,55],[181,101],[140,74],[113,101],[107,68],[54,54]],
    [[107,68],[240,9],[140,74]],[[113,101],[124,68],[240,9]]
  ]
}
function draw(canvas){
  const key=canvas.dataset.sky==='whale' ? 'start' : canvas.dataset.sky
  if(!Object.hasOwn(charts,key) || canvas.dataset.drawn===key)return
  canvas.dataset.drawn=key
  // Parallax is confined to the distant dust, never the constellation.
  const sky=canvas.closest('.night')
  if(sky)sky.style.setProperty('--drift', (3-Object.keys(charts).indexOf(key))*7+'px')
  const c=canvas.getContext('2d')
  c.setTransform(3,0,0,3,0,0)
  c.clearRect(0,0,300,120)
  const points=new Map()
  c.strokeStyle='#9edfff70'
  c.lineWidth=.65
  for(const path of charts[key]){
    c.beginPath()
    for(const [x,y] of path){
      c.lineTo(x,y)
      points.set(x+300*y,[x,y])
    }
    c.stroke()
  }
  for(const [x,y] of points.values()){
    const bright=(x+y)%4===0
    const radius=bright?2.25:1.35
    const halo=c.createRadialGradient(x,y,0,x,y,radius*6)
    halo.addColorStop(0,'#86ddffb0')
    halo.addColorStop(1,'#63beff00')
    c.fillStyle=halo
    c.fillRect(x-radius*6,y-radius*6,radius*12,radius*12)
    c.fillStyle=bright?'#f1ffff':'#bde9ff'
    c.beginPath()
    c.arc(x,y,radius,0,2*Math.PI)
    c.fill()
    if(bright){
      c.fillRect(x-.36,y-6,.72,12)
      c.fillRect(x-5,y-.36,10,.72)
    }
  }
}
function sync(){
  document.querySelectorAll('.sky-chart[data-dc-tpl]').forEach(draw)
}
new MutationObserver(sync).observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['data-sky']})
sync()
