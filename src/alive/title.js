// Made by Astra in lab/title3d. Change it there and copy it here, so that both stay the same.

import * as T from 'three'
import {furnace} from './gas.js'
import {face,people,vertex,fragment} from './paint.js'
import { Pace } from '../shared/pace.ts'
import { image, introduce, kindle } from './load.js'

const ease=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x)}
const act=(x,rise,hold,fall)=>ease(x/rise)-ease((x-rise-hold)/fall)
function age(t,start,base,seed){
  let i=1
  while(true){
    const next=start+base+2.1*Math.sin(i++*seed)
    if(next>t)return t-start
    start=next
  }
}
function surface(){
  const c=document.createElement('canvas')
  c.width=2000;c.height=622
  return c.getContext('2d')
}
export function create(canvas,options={}){
  // The game passes its own addresses, and hears when the still has to take over.
  const url=options.url??(file=>new URL(file,import.meta.url).href)
  let renderer,fire,frame,seconds=0,previous=0,joined=-10,dead=false,still=false
  const calm=options.calm||matchMedia('(prefers-reduced-motion: reduce)').matches||new URLSearchParams(location.search).has('calm')
  const resources=[],scene=new T.Scene()
  const camera=new T.PerspectiveCamera(360/Math.PI*Math.atan(311/840),16/9,1,100)
  const u={}
  for(const name of 't breath lean jaw blink dip hot last mixTime gaze crack joinPower'.split(' '))u[name]={value:0}
  u.spark={value:new T.Vector2()};u.tint={value:new T.Color()}
  // Trace the centre of the broken mask row by row, including the fork at the nose.
  const ridge=[[0,1321],[12,1318],[26,1308],[44,1307],[53,1306],[64,1301],[73,1304],[84,1311],[95,1314],[108,1311],[120,1309],[136,1319],[146,1324],[160,1322],[177,1312],[181,1300],[192,1296],[201,1286],[204,1288],[221,1292],[233,1295],[243,1292],[258,1286],[271,1294],[286,1300],[300,1294],[318,1293],[331,1288],[345,1280],[359,1282],[377,1274],[390,1276]]
  const rows=Float32Array.from({length:390},(_,y)=>{
    const i=ridge.findIndex(([h])=>h>y),[h,x]=ridge[i-1],[k,z]=ridge[i]
    return x+(y-h)*(z-x)/(k-h)
  })
  const trace=new T.DataTexture(rows,1,390,T.RedFormat,T.FloatType)
  trace.needsUpdate=true;resources.push(trace);u.trace={value:trace}
  function layer(ctx,kind,left,top,w,h){
    const crop=document.createElement('canvas')
    crop.width=w;crop.height=h
    const tile=crop.getContext('2d')
    // The body is painted over after its cutouts have been lifted.
    if(kind)tile.drawImage(ctx.canvas,-left,-top)
    const map=new T.CanvasTexture(kind?crop:ctx.canvas)
    const rect=kind?new T.Vector4(left,top,w,h):new T.Vector4(0,0,2000,622)
    map.flipY=false;map.generateMipmaps=false;map.minFilter=T.LinearFilter
    const geometry=new T.PlaneGeometry(w,h,Math.ceil(w/5),Math.ceil(h/5))
    geometry.translate(left+w/2,top+h/2,0)
    const reach={value:0}
    const mat=new T.ShaderMaterial({uniforms:{...u,rect:{value:rect},art:{value:map},kind:{value:kind},reach},
      vertexShader:vertex,fragmentShader:fragment,transparent:true,depthTest:false,side:T.DoubleSide,forceSinglePass:true})
    const mesh=new T.Mesh(geometry,mat)
    mesh.renderOrder=scene.children.length;mesh.frustumCulled=false
    scene.add(mesh);resources.push(map,geometry,mat)
  }
  const pace=new Pace(options.level??0)
  function quality(t){
    if(!t)fire?.dispose()
    renderer.setSize([1920,1600,1280,960][pace.level],[1080,900,720,540][pace.level],false)
    fire=furnace(renderer,[270,192,144,96][pace.level],t?fire:null)
  }
  function fallback(){
    still=true
    if(options.fallback){stop();options.fallback();return}
    canvas.style.background='url("'+url('giant.webp')+'") 70% 0 / cover'

  }
  async function setup(){
    // The giant is on the page already, as the still below this.
    const giant=new Image();giant.src=url('giant.webp')
    const [,back]=await Promise.all([giant.decode(),image({url,...options},'buried.webp')]),original=giant
    if(dead)return
    if(calm||options.webgl===false){fallback();draw(0);return}
    const gl=canvas.getContext('webgl2',{alpha:true,antialias:false,depth:false})
    if(!gl?.getExtension('EXT_color_buffer_float'))return fallback()
    renderer=new T.WebGLRenderer({canvas,context:gl,alpha:true})
    renderer.debug.onShaderError=(_,program,v,f)=>{throw Error(gl.getShaderInfoLog(v)+gl.getShaderInfoLog(f))}
    canvas.addEventListener('webglcontextlost',fallback)
    const base=surface()
    base.drawImage(original,0,0)
    layer(base,0,590,0,1200,622)
    for(const [i,path] of [face,...people].entries()){
      const cut=surface(),mask=new Path2D(path)
      cut.clip(mask);cut.drawImage(original,0,0)
      base.save();base.clip(mask);base.drawImage(back,0,0);base.fillStyle=i?'#100f1077':'#100f10bb';base.fillRect(0,0,2000,622);base.restore()
      layer(cut,i+1,...[[1100,0,480,410],[1030,375,170,100],[880,250,150,130],[1460,320,90,110]][i])
    }
    const plume=surface();plume.drawImage(original,0,0);layer(plume,5,1360,0,360,190)
    // Loose ink locks, with roots on the socket and tips free in front of the plume.
    const locks=[
      'M1396 144 Q1432 129 1469 97 C1511 60 1526 86 1596 15 Q1540 82 1499 86 Q1484 87 1463 109 Q1443 131 1396 144',
      'M1445 167 Q1484 151 1513 114 C1565 54 1627 112 1721 29 Q1666 92 1591 85 Q1544 83 1514 121 Q1494 152 1445 167',
      'M1443 132 C1475 119 1501 134 1555 68 Q1502 140 1443 132',
      'M1451 98 Q1517 58 1544 -5 L1550 -6 Q1514 65 1451 98'
    ]
    locks.forEach((path,i)=>{
      const hair=surface()
      hair.fillStyle='#171519';hair.fill(new Path2D(path))
      hair.translate(0,i%2?4:-4);hair.lineWidth=.72;hair.strokeStyle='#191619';hair.stroke(new Path2D(path))
      layer(hair,6+i,1380,0,360,180)
    })
    quality(0)
    await fire.introduce(options);await introduce(renderer,scene,camera,options)
    await kindle(fire,u,()=>dead||still,25)
    if(dead||still)return
    draw(0)
  }
  function draw(t){
    seconds=t
    if(still){
      if(calm)canvas.style.backgroundImage='radial-gradient(ellipse 9% 14% at 73% 23%, rgba(255,95,8,'+(.12+.055*Math.sin(.47*t))+'), transparent),url("'+url('giant.webp')+'")'
      return
    }
    const j=t-joined,notice=age(t,1.42,13.24,1.83)
    const pose=Math.floor(t*24)/24
    const lean=act(notice,.36,.87,2.04)+.14*act(notice,.32,0,.32)
    u.t.value=t;u.lean.value=lean
    u.breath.value=Math.sin(t*1.23+.41*Math.sin(t*.75))*.84+.16*Math.sin(t*2.4)
    u.dip.value=act(j-.38,.25,.23,1.24)+lean
    u.blink.value=Math.max(act(age(pose,4.64,8.71,2.23),.104,.042,.27),lean*.42)
    u.gaze.value=Math.max(act(age(pose,1.32,6.97,1.79),.14,1.69,.42),act(j-.46,.15,.72,.5))
    u.jaw.value=Math.max(act(age(t,1.72,11.3,1.36),.49,.52,1.53),.52*u.dip.value)
    u.crack.value=.15+.65*act(age(t,.83,8.86,2.12),1.2,.48,1.52)
    u.joinPower.value=act(j,.22,.64,.62)
    const climb=ease(j/.95)
    u.spark.value.set(1227+172*climb+30*Math.sin(7*climb),548-376*climb)
    scene.children.forEach((mesh,i)=>mesh.material.uniforms.reach.value=act(age(t,.5+i*.85,6.7+i,1.3+i),.47,.24,1.3)+.3*Math.sin(t*1.76+i))
    camera.position.set(.32*Math.sin(t*.38),0,-.47*(1-Math.cos(t*.44)))
    fire.sample(t,u)
    renderer.render(scene,camera)
  }
  function loop(now){
    const dt=previous?Math.min(.06,(now-previous)/1000):0
    previous=now
    if(!still){
      const step=pace.step(now)
      if(step==='skip'){seconds+=dt;frame=requestAnimationFrame(loop);return}
      if(step==='resize')quality(seconds)
      else if(step==='still')fallback()
    }
    draw(seconds+dt)
    if(!still||calm)frame=requestAnimationFrame(loop)
  }
  const ready=setup().catch(e=>{console.error(e);fallback()})
  function stop(){cancelAnimationFrame(frame);frame=previous=0}
  function start(){ready.then(()=>{if(!dead&&!frame){if(!still&&pace.begin(performance.now()))quality(seconds);frame=requestAnimationFrame(loop)}})}
  async function seek(t){
    await ready;stop();joined=-10
    if(!still&&pace.level){pace.level=0;quality(0)}
    draw(Math.max(0,t))
  }
  function join(colour){if(seconds-joined>.95){joined=seconds;u.tint.value.set(colour).convertLinearToSRGB()}}
  function dispose(){
    dead=true;stop();canvas.removeEventListener('webglcontextlost',fallback)
    fire?.dispose();resources.forEach(x=>x.dispose());renderer?.dispose()
  }
  return {ready,start,stop,seek,join,dispose}
}
