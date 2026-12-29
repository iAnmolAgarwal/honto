// Made by Astra in lab/arena3d. This copy leads now: it knows about pauses, mirrored leaps and the shorter rounds of one player.

import * as T from 'three'
import {furnace} from './gas.js'
import {vertex,fragment} from './arena-paint.js'
import { Pace } from '../shared/pace.ts'
import { bitmap, breath, introduce, kindle } from './load.js'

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
export const moods=['rule','secret','searching','faceoff','newRound','paused']
export function create(canvas,options){
 const url=f=>options.url(f+'.webp')
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(360/Math.PI*Math.atan(470.5/1260),16/9,1,110)
 const calm=options.calm||matchMedia('(prefers-reduced-motion: reduce)').matches||new URLSearchParams(location.search).has('calm')
 const u={},resources=[],layers=[]
 let renderer,fire,final,frame,previous,seconds=0,dead=false,still=false
 let running=false,whole=false
 const pace=new Pace(options.level??0)
 let mood=moods.includes(options.mood)?options.mood:'faceoff',since=0,rate=1,from=null,current,landing=null,landingMs=182,endings
 for(const k of 't breath lean jaw blink hot last mixTime gaze crack grip drop rise dust dim motion shock press curl0 curl1 curl2 curl3 curl4'.split(' '))u[k]={value:0}
 function quality(t){
   if(!t)fire?.dispose()
   renderer.setSize([1920,1600,1280,960][pace.level],[1080,900,720,540][pace.level],false)
   fire=furnace(renderer,[270,192,144,96][pace.level],t?fire:null,0)
 }
 function fallback(){
   still=true
   if(options.fallback){stop();options.fallback();return}
   if(renderer&&!renderer.getContext().isContextLost()){renderer.setRenderTarget(null);renderer.clear()}
   draw(seconds)
 }
 async function setup(){
   if(calm||options.webgl===false)return fallback()
   // The later ones are for the second round. On the page for one player they may come after the films.
   const wanted=files=>files.map(file=>[file,bitmap(options,file+'.webp')])
   const first=new Map(wanted(['stage','handL','smokeA','reset','ready','left/ready']))
   const later=new Map(wanted(['rise','tower','ready-late','left/ready-late']))
   const complete=Promise.all(later.values())
   complete.catch(()=>{}) // told below
   await Promise.all(first.values())
   if(!options.inTurns)await complete
   if(dead)return
   // The game takes a last picture of it when a cut goes from one act to another.
   const gl=canvas.getContext('webgl2',{alpha:true,antialias:false,depth:false})
   if(!gl?.getExtension('EXT_color_buffer_float'))return fallback()
   renderer=new T.WebGLRenderer({canvas,context:gl,alpha:true})
   renderer.debug.onShaderError=(_,program,v,f)=>{throw Error(gl.getShaderInfoLog(v)+gl.getShaderInfoLog(f))}
   canvas.addEventListener('webglcontextlost',fallback)
   const ridge=[[0,844],[27,843],[48,838],[69,830],[89,822],[101,836],[119,839],[140,826],[152,844],[174,836],[186,827],[204,816],[223,823],[247,818],[262,829],[281,820],[292,822],[306,815],[337,810],[350,810]]
   const rows=Float32Array.from({length:350},(_,y)=>{
     const i=ridge.findIndex(([h])=>h>y),[h,x]=ridge[i-1],[k,z]=ridge[i]
     return x+(y-h)*(z-x)/(k-h)
   })
   const trace=new T.DataTexture(rows,1,350,T.RedFormat,T.FloatType)
   trace.needsUpdate=true;resources.push(trace);u.trace={value:trace}
   const maps=new Map()
   function map(file){
     if(maps.has(file))return maps.get(file)
     const tex=new T.Texture()
     tex.flipY=false;tex.generateMipmaps=false;tex.minFilter=T.LinearFilter
     maps.set(file,tex);resources.push(tex);return tex
   }
   async function upload(files){
     for(const [file,coming] of files){
       const tex=map(file),art=await coming
       await breath()
       if(dead||still)return
       tex.image=art;tex.needsUpdate=true;renderer.initTexture(tex);art.close()
     }
   }
   function add(geometry,mat){
     const mesh=new T.Mesh(geometry,mat)
     mesh.frustumCulled=false;mesh.renderOrder=layers.length
     scene.add(mesh);resources.push(geometry,mat);layers.push(mesh)
     return mesh
   }
   function layer(file,kind,x,y,w,h){
     const art=map(file)
     for(const side of kind<2?[0]:[-1,1]){
       // From kind 3 on nothing bends, so two triangles are enough.
       const geo=kind>2?new T.PlaneGeometry(w,h):new T.PlaneGeometry(w,h,Math.ceil(w/6),Math.ceil(h/6))
       geo.translate(x+w/2,y+h/2,0)
       add(geo,new T.ShaderMaterial({uniforms:{...u,art:{value:art},kind:{value:kind},side:{value:side},
         rect:{value:new T.Vector4(x,y,w,h)},opacity:{value:1}},
         vertexShader:vertex,fragmentShader:fragment,transparent:true,depthTest:false,side:T.DoubleSide,forceSinglePass:true}))
     }
   }
   u.sky={value:map('reset')}
   layer('stage',0,0,0,1672,941)
   layer('rise',1,0,0,1672,941)
   layer('handL',2,42.5,180.25,545,344.5)
   layer('tower',3,50,360,470,470)
   layer('smokeA',4,47,467,515,200)
   layer('smokeA',5,-65,530,721,385)
   // Matched shards on ballistic trajectories, spun around their own centres.
   const debris=new T.PlaneGeometry(1,1,1,1)
   const shards=[]
   for(let i=0;i<30;i++){
     const k=i%2===0?-1:1,r=n=>Math.sin(i*n+7.24)*.5+.5
     for(const side of [-1,1])shards.push(side,k*(143+63*r(6.8)),528+119*r(1.63),k*(35+149*r(9.7)),86+184*r(26.7),r(31.8)*.22,2+7*r(2.63))
   }
   const g=new T.InstancedBufferGeometry().copy(debris)
   debris.dispose()
   const data=new T.InstancedInterleavedBuffer(new Float32Array(shards),7)
   g.setAttribute('startPos',new T.InterleavedBufferAttribute(data,3,0))
   g.setAttribute('flight',new T.InterleavedBufferAttribute(data,4,3))
   g.instanceCount=shards.length/7
   add(g,new T.ShaderMaterial({
     uniforms:{...u,kind:{value:6},opacity:{value:0}},transparent:true,depthTest:false,side:T.DoubleSide,forceSinglePass:true,
     vertexShader:`attribute vec3 startPos;attribute vec4 flight;uniform float shock;varying vec2 p;varying float altitude;
       void main(){
         float t=shock-flight.z;
         float a=t*flight.x*.096+flight.y;
         vec2 c=startPos.yz+vec2(294.,0.)+t*vec2(flight.x,780.*t-flight.y);
         p=position.xy*2.;
         c+=mat2(cos(a),sin(a),-sin(a),cos(a))*p*vec2(.78,1.)*flight.w*smoothstep(0.,.08,t);
         altitude=c.y; if(startPos.x>0.)c.x=1672.-c.x;
         gl_Position=vec4(c/vec2(836.,-470.5)+vec2(-1,1),0.,1.);
       }`,
     fragmentShader:`varying vec2 p;varying float altitude;uniform float opacity;
       void main(){
         float rim=max(max(abs(p.y+.28*p.x)-.84,abs(p.x-.31*p.y)-.73),abs(p.x+p.y)-.98);
         float ink=1.-smoothstep(-.28,0.,rim);
         float light=p.y+.4*p.x+.21*sin(p.x*7.);
         float rock=light<-.54?.82:light<-.12?.45:light<.48?.16:.055;
         gl_FragColor=vec4(vec3(rock*ink),opacity*(1.-smoothstep(698.,824.,altitude))*(1.-smoothstep(-.14,.06,rim)));
       }`
   }))
   final=add(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
     uniforms:{art:{value:null},progress:{value:0},inkCut:{value:0},mirrored:{value:0}},transparent:true,depthTest:false,
     vertexShader:'varying vec2 v;void main(){v=vec2(uv.x,1.-uv.y);gl_Position=vec4(position.xy,0.,1.);}',
     fragmentShader:`varying vec2 v;uniform sampler2D art;uniform float progress,mirrored,inkCut;
       void main(){float k=progress*1.35-v.y-.05*abs(v.x-.5);
       vec3 next=texture2D(art,vec2(mix(v.x,1.-v.x,mirrored),v.y)).rgb;
       // Turned over, nothing lies on its counterpart: a stroke of ink covers the change, or two giants would show at once.
       float hair=.012*sin(v.x*83.)+.009*sin(v.x*211.+1.)+.006*sin(v.x*517.);
       float ink=smoothstep(0.,.006,k+hair), dry=smoothstep(.20,.215,k+hair*2.6);
       gl_FragColor=mix(vec4(next,smoothstep(0.,.30,k)),vec4(mix(vec3(.02),next,dry),ink),inkCut);}`}))
   endings={full:map('ready'),late:map('ready-late'),left:map('left/ready'),leftLate:map('left/ready-late')};final.material.uniforms.art.value=endings.full
   await upload(first)
   if(!options.inTurns)await upload(later)
   if(dead||still)return
   quality(0)
   await fire.introduce(options);await introduce(renderer,scene,camera,options)
   await kindle(fire,u,()=>dead||still)
   if(dead||still)return
   // Everything is drawn once while nobody sees it: the first time takes 50 ms, and that would be the first new round.
   for(const mesh of layers)mesh.visible=true
   renderer.render(scene,camera);draw(0)
   if(!options.inTurns)whole=true
   else complete.then(()=>upload(later)).then(()=>{whole=!dead&&!still},()=>{}) // without them the still drawings tell those moments
 }
 function performanceAt(t){
   const s=(t-since)*rate, hunt=mood==='searching',wait=mood==='faceoff',rule=mood==='rule',reset=mood==='newRound',pause=mood==='paused'
   const motion=pause?0:1,pose=Math.floor(t*24)/24
   const impatient=wait||hunt?act(age(s,hunt ? .44:10.64,hunt?6.4:13.4,1.83),.67,1.05,2.14):0
   const lean=mood==='secret'?ease(s/1.5)*.96:impatient+(hunt ? .21:0)
   const breath=pause ? .19*Math.sin(t*.45):(Math.sin(t*1.19+.44*Math.sin(t*.73))*.84+.16*Math.sin(t*2.45))*(1.-.88*impatient)
   const grip=motion*Math.max(impatient,act(age(t,2.01,7.15,2.42),.76,.42,1.54))
   const shock=s-1.62, travel=Math.max(0,Math.min(1,(s-.14)/1.48))
   const press=wait||hunt?act(age(s,hunt ? .44:10.64,hunt?6.4:13.4,1.83),1.38,.55,2.3):0
   const values={shock:reset?shock:-1,press,motion,lean,breath,grip,dim:+(!reset&&!wait),reset:+reset,
     blink:motion*Math.max(act(age(pose,4.64,8.71,2.23),.104,.042,.27),lean*.46),
     gaze:motion*Math.max(act(age(pose,1.32,6.97,1.79),.14,1.69,.42),lean),
     jaw:motion*Math.max(act(age(t,1.72,11.3,1.36),.49,.52,1.53),.83*lean),
     crack:motion*(.16+.75*act(age(t,.83,8.86,2.12),1.2,.48,1.52)),
     drop:rule?-64*ease(s/.4)*(1-ease((s-.4)/1.1))+24*ease((s-.4)/1.1)-12*ease((s-1.5)/.56):0, // they start where the last picture left them, lift, and come down
     rise:reset?travel*travel*(2.4-1.4*travel)+.023*act(shock,.067,0,.235):1,
     shards:reset?act(shock,.08,.68,.3):0,
     dust:reset?ease((s-.42)/2.36):ease((s-1.09)/1.55),
     cloud:rule ? .67*act(s-1.19,.38,.13,1.2):0}
   for(let i=0;i<5;i++){
     const delay=i*.155
     values['curl'+i]=motion*Math.max(act(age(t,1.86,7.15,2.42)-delay,.43,.62,1.31),
       wait||hunt?act(age(s,hunt ? .44:10.64,hunt?6.4:13.4,1.83)-delay,.64,.93,1.85):0)
   }
   if(from){
     const blend=ease(s/.55)
     for(const key in values){
       if(key==='shock'){if(!reset)values.shock=from.shock+s;continue}
       if((key==='rise'&&reset&&!from.reset))continue
       values[key]=from[key]+(values[key]-from[key])*blend
     }
     if(blend===1)from=null
   }
   return values
 }
 function draw(t){
   seconds=t
   const v=current=performanceAt(t)
   const progress=landing===null?0:ease((performance.now()-landing)/landingMs)
   if(still){
     const glow=calm ? .10+.04*Math.sin(.47*t):0
     canvas.style.background=progress?'url("'+url('ready')+'") center/cover':
       'linear-gradient(rgba(10,10,10,'+v.dim*.45+'),transparent),radial-gradient(ellipse 7% 11% at 55% 17%,rgba(255,95,8,'+glow+'),transparent),url("'+url(v.reset>.5?'reset':'platform')+'") center/cover'
     return
   }
   for(const key in v)if(u[key])u[key].value=v[key]
   u.t.value=t
   const alpha=[v.reset<1?1:0,v.reset,1-v.reset,v.reset,v.cloud,v.reset,v.shards]
   for(const mesh of layers){
     if(mesh===final)continue
     const m=mesh.material.uniforms
     m.opacity.value=alpha[m.kind.value];mesh.visible=m.opacity.value>0&&progress<1
   }
   final.visible=progress>0;final.material.uniforms.progress.value=progress
   if(progress===1&&canvas.width!==1920)renderer.setSize(1920,1080,false)
   camera.position.z=-.19*(1-Math.cos(t*.47))*v.motion-v.reset*.34*act(v.shock,.05,.02,.3) // the jolt moves in, so the edge of the drawing never shows
   camera.position.y=v.reset*.105*act(v.shock,.058,0,.22)
   if(progress<1)fire.sample(t,u)
   renderer.render(scene,camera)
 }
 function loop(now){
   const dt=previous?Math.min(.06,(now-previous)/1000):0
   previous=now
   if(!still&&landing===null){
     const step=pace.step(now)
     if(step==='skip'){seconds+=dt;frame=requestAnimationFrame(loop);return}
     if(step==='resize')quality(seconds)
     else if(step==='still'){fallback();if(!running)return}
   }
   draw(seconds+dt)
   if(landing!==null&&performance.now()-landing>=landingMs){draw(seconds);stop();return}
   frame=requestAnimationFrame(loop)
 }
 const ready=setup().catch(e=>{console.error(e);fallback()})
 function stop(){running=false;cancelAnimationFrame(frame);frame=previous=0}
 function start(){
   running=true
   return ready.then(()=>{if(running&&!dead&&!frame){if(!still&&landing===null&&pace.begin(performance.now()))quality(seconds);frame=requestAnimationFrame(loop)}})
 }
 async function seek(t){
   await ready;stop();since=0;landing=from=null
   if(!still&&pace.level){pace.level=0;quality(0)}
   draw(Math.max(0,t))
 }
 /** `cut`: something else was on the screen, so nothing blends into it. `at`: how many seconds of it are over already. */
 function set(next,{cut=false,at=0,speed=1}={}){
   if(!moods.includes(next))return
   if(next==='newRound'&&!whole&&!still)next='faceoff'
   if(landing!==null){landing=null;if(pace.level&&!still)quality(seconds)}
   since=seconds-at;from=cut?null:current;mood=next;rate=speed
 }
 /** Becomes the drawing in which the leap begins. `mirrored`: that drawing is turned over, and this scene isn't. */
 function settle({late=false,mirrored=false,ms=182}={}){
   if(late&&!whole&&!still)return
   const final=layers.at(-1).material.uniforms
   final.art.value=mirrored?(late?endings.leftLate:endings.left):(late?endings.late:endings.full);final.mirrored.value=+mirrored
   // The late frame is already in a lower stance. Mask that change too.
   final.inkCut.value=+(late||mirrored)
   landingMs=ms;landing=performance.now();start()
 }
 function dispose(){
   dead=true;stop();canvas.removeEventListener('webglcontextlost',fallback)
   fire?.dispose();resources.forEach(x=>x.dispose());renderer?.dispose()
 }
 /** The same picture once more, for whoever wants to copy it: a canvas is empty again after the browser has shown it. */
 function redraw(){if(renderer&&!still&&!dead)draw(seconds)}
 return {ready,start,stop,seek,set,settle,redraw,dispose}
}
