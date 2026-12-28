// Made by Astra.
import * as T from 'three'
import {furnace} from './gas.js'
import { Pace } from '../shared/pace.ts'

// Positions in the 1280-wide study. First fill the existing outstretched hands.
const hands=[[619,289],[291,86],[1053,331],[298,240],[735,99],[751,350],[136,127],[956,257],[526,80],[485,193],[920,400],[915,163],[114,242],[776,196],[1065,230]]
const seats=hands.slice()
for(const [x,y,n,slope] of [
 [48,193,6,-.34],[318,157,10,-.06],[675,129,6,.24],[824,191,5,-.12],
 [31,286,7,-.47],[334,210,7,.06],[640,196,4,.13],[862,247,6,-.41],
 [55,356,10,-.28],[397,307,5,-.08],[682,335,4,-.08],[869,339,6,-.26],
 [361,358,12,-.17],[516,438,6,-.28],[797,404,6,-.17],[469,473,11,-.42],
 [690,469,8,-.36],[1075,370,4,.19],[180,369,4,-.39],[935,187,4,-.54],[539,245,3,-.16]
]){
 for(let i=0;i<n;i++){
   const p=[x+i*36+7*Math.cos(i*4.03+x),y+i*36*slope+12*Math.sin(i*8.82+x)]
   if(seats.every(([a,b])=>Math.hypot(p[0]-a,p[1]-b)>26))seats.push(p)
 }
}
for(let i=1;seats.length<150;i++){
 const x=45+(i*389)%1000,y=138+(i*97)%Math.min(319,x>900||x<400?212:220+x*.12)
 if(seats.every(([a,b])=>Math.hypot(x-a,y-b)>28))seats.push([x,y])
}

// Follow different ridges on successive arrivals instead of lighting a row.
for(let i=seats.length-1;i>hands.length;i--){
 const j=hands.length+Math.floor((i-hands.length+1)*(.5+.49*Math.sin(i*51.93)))
 ;[seats[i],seats[j]]=[seats[j],seats[i]]
}

const vertex=`
uniform float t,notice,breath;
uniform vec2 focus;
varying vec2 pt;
float oval(vec2 q){return exp(-dot(q,q));}
vec4 projectPoint(vec2 a,float depth){
 return projectionMatrix*viewMatrix*vec4((a-vec2(640,360))*vec2(1,-1)*depth/965.,-depth,1.);
}
void main(){
 vec2 a=position.xy;
 #ifdef SEAT
 a=anchor;
 #endif
 pt=a;
 float edge=smoothstep(0.,44.,min(min(a.x,1280.-a.x),min(a.y,720.-a.y)));
 float face=smoothstep(1040.,1150.,a.x)*(1.-smoothstep(280.,405.,a.y));
 float hair=oval((a-vec2(670,42))/vec2(409,55));
 float smoke=oval((a-vec2(651,587))/vec2(162,62))+oval((a-vec2(65,439))/vec2(66,48));
 float hill=1.-smoothstep(361.,455.,a.y-139.*oval(vec2((a.x-657.)/191.,0)));
 float body=hill*(1.-face);
 float w=sin(t*1.44-a.x*.016+a.y*.025)+.52*sin(2.53*t-a.x*.027);
 float strands=sin(t*2.76-a.x*.035+a.y*.05);
 float moveUp=notice*oval((a-focus)/vec2(83,48));
 vec2 p=a+edge*(body*vec2(2.6*w+breath*3.,-breath*11.-w*3.-moveUp*11.)
   +face*vec2(-9.*notice,-4.*breath+6.*notice)
   +hair*vec2(w*5.,w*6.+strands*2.)+smoke*vec2(9.*w,5.*sin(t*1.72+a.x*.061)));
 float d=63.-body*(16.+a.y*.035)-face*24.;
 #ifdef SEAT
 float age=t-birth;
 // The people on the surface are still climbing. Hold the summit, then slip.
 float cycle=.5+.5*sin(t*1.4+sin(anchor.y)*1.7+t*.22*cos(anchor.x));
 p+=person*vec2(4,-6)*(cycle*cycle-.5);
 float f=smoothstep(0.,.62,age);
 float arc=4.*f*(1.-f);
 float rise=smoothstep(.65,1.07,age);
 p=mix(vec2(1110.+38.*sin(anchor.x),514.+22.*sin(anchor.y)),p,f);
 p.y+=-167.*arc+14.*(1.-rise)*f-3.*sin(3.14159*rise);
 p.x+=33.*arc;
 p+=position.xy*(scale+.75*arc+.38*smoothstep(.15,.59,age)*(1.-smoothstep(.64,1.2,age)));
 colorLight=colour*(.95+.05*sin(t*2.6+anchor.x));
 land=vec2(smoothstep(.38,.64,age)*person*sign(sin(anchor.x)),smoothstep(.29,.61,age)-smoothstep(.63,.91,age));
 pt=position.xy;
 d=mix(15.,d,f);
 #endif
 gl_Position=projectPoint(p,d);
}`
const drawing=`
uniform sampler2D art,last,hot;
uniform float mixTime,notice;
varying vec2 pt;
void main(){
 vec3 raw=texture2D(art,pt/vec2(1280,720)).rgb;
 float grey=dot(raw,vec3(.3,.54,.16));
 float sat=max(max(raw.r,raw.b),raw.g)-min(min(raw.r,raw.b),raw.g);
 vec3 ink=mix(raw,vec3(grey*.56),smoothstep(.06,.29,sat));
 vec2 q=pt-vec2(1188,123);
 q.y-=q.x*.26;
 float lid=1.-smoothstep(1.,4.,abs(q.y+q.x*q.x*.006-4.));
 vec2 uv=(q+vec2(41,20))/vec2(140,-93)+vec2(0,.44);
 float far=dot(q/vec2(46,26),q/vec2(46,26));
 if(far<9.){ // the light of the eye reaches no further
  float gas=mix(texture2D(last,uv).a,texture2D(hot,uv).a,mixTime);
  ink+=vec3(1.,.2,.05)*exp(-far)*(.12+.7*notice)*(gas+lid*1.8+.17);
 }
 gl_FragColor=vec4(ink,1);
}`
const lights=`
uniform sampler2D climber;
varying vec3 colorLight;
varying vec2 pt,land;
float line(vec2 p,vec2 a,vec2 b,float w){
 vec2 d=b-a;
 return 1.-smoothstep(w-.56,w+.56,length(p-a-d*clamp(dot(p-a,d)/dot(d,d),0.,1.)));
}
void main(){
 float r=length(pt);
 vec3 c=colorLight;
 float halo=.51*exp(-r*r*.0038)+.32*exp(-r*r*.014);
 // A traced figure from this very ridge, facing either way.
 vec2 uv=(pt*vec2(sign(land.x),1.)*16.+vec2(494,139))/vec2(600,624);
 vec4 body=texture2D(climber,uv);
 float figure=body.a*abs(land.x)*(1.-smoothstep(17.,29.,pt.y));
 vec2 tip=vec2(7.-4.*land.y,11.-14.*land.y);
 float reach=max(line(pt,vec2(14,16),tip,1.3),line(pt,vec2(-17,11),vec2(-5,7.-10.*land.y),1.5))*land.y;
 float shape=max(figure,reach);
 vec2 l=pt+vec2(.32*pt.y,0.);
 float lamp=1.-smoothstep(.75,1.,length(l/vec2(5,7)));
 vec3 light=mix(c*.97,c+.21,lamp);
 light=mix(light,vec3(max(body.g,reach*.63))*(.84+c*.22)+c*halo,shape*(1.-lamp));
 gl_FragColor=vec4(light,max(shape,max(lamp,halo)));
}`

/** Phones come and go, and everybody after them moves up in the list. Whoever is still there keeps their light where it is. */
export function staying(entries,colours){
 let next=0
 return entries.filter(entry=>next<colours.length&&entry.css===colours[next]&&++next>0)
}
/** The first of the 150 seats that nobody holds. When all are taken it is the one whose light has been there longest. */
export function freeSeat(entries){
 const taken=new Set(entries.slice(-149).map(entry=>entry.id))
 let id=0
 while(taken.has(id))id++
 return id
}
export function create(canvas,options){
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(360/Math.PI*Math.atan(360/965),16/9,1,110)
 const u={focus:{value:new T.Vector2()},art:{value:null}}
 for(const key of ['t','breath','notice','last','hot','mixTime'])u[key]={value:0}
 const geo=new T.InstancedBufferGeometry(),pool=[],groups=[]
 const pace=new Pace(options.level??0)
 let renderer,fire,time=0,previous=0,frame,running=false,dead=false,broken=false
 const entries=[]
 let firstCall=true
 const keep=x=>{pool.push(x);return x}
 function quality(reset=false){
   if(reset){fire?.dispose();fire=null}
   renderer.setSize([1920,1600,1280,960][pace.level],[1080,900,720,540][pace.level],false)
   fire=furnace(renderer,[270,192,144,96][pace.level],fire,0)
 }
 function fallback(){
   if(dead||broken)return
   broken=true;stop();options.fallback()
 }
 function layer(geometry,vs,fs){
   const material=keep(new T.ShaderMaterial({vertexShader:vs,fragmentShader:fs,
     uniforms:u,depthTest:false,transparent:true,side:T.DoubleSide,forceSinglePass:true}))
   const mesh=new T.Mesh(keep(geometry),material)
   mesh.renderOrder=scene.children.length;mesh.frustumCulled=false;scene.add(mesh)
 }
 async function setup(){
   if(options.calm||matchMedia('(prefers-reduced-motion: reduce)').matches||
      new URLSearchParams(location.search).has('calm')||options.webgl===false)return fallback()
   const img=new Image()
   img.src=options.url('lobby.webp')
   await img.decode()
   if(dead)return
   const gl=canvas.getContext('webgl2',{alpha:true,antialias:false,depth:false})
   if(!gl?.getExtension('EXT_color_buffer_float'))return fallback()
   renderer=new T.WebGLRenderer({canvas,context:gl,alpha:true})
   renderer.debug.onShaderError=(_,program,v,f)=>{throw Error(gl.getShaderInfoLog(v)+gl.getShaderInfoLog(f))}
   canvas.addEventListener('webglcontextlost',fallback)
   // The illustration already contains lit phones. Lay dark glass over them
   // so an empty room has no white-hot rectangles and each lamp can change hue.
   const plate=document.createElement('canvas')
   plate.width=img.width;plate.height=img.height
   const ctx=plate.getContext('2d')
   ctx.drawImage(img,0,0)
   ctx.scale(img.width/1280,img.height/720)
   for(const [x,y] of hands){
     ctx.save()
     ctx.translate(x,y);ctx.transform(1,.1,-.34,1,0,0)
     ctx.fillStyle='#222124';ctx.strokeStyle='#878185'
     ctx.fillRect(-8,-10,16,20);ctx.strokeRect(-8,-10,16,20)
     ctx.restore()
   }
   const sprite=document.createElement('canvas')
   sprite.width=150;sprite.height=156
   const person=sprite.getContext('2d')
   person.scale(.25,.25)
   person.clip(new Path2D('M83 569 L118 427 Q135 400 172 387 L193 365 Q133 378 142 307 Q168 240 243 275 L257 274 L261 300 Q293 342 242 345 L298 339 L353 307 L431 230 Q443 176 466 204 Q495 223 453 249 L390 331 L275 409 L206 520 Z'))
   person.drawImage(img,-54*6,-104*6,1280*6,720*6)
   const figure=keep(new T.CanvasTexture(sprite))
   figure.flipY=false
   u.climber={value:figure}
   const tex=keep(new T.CanvasTexture(plate))
   tex.flipY=false;tex.needsUpdate=true
   u.art.value=tex
   layer(new T.PlaneGeometry(1280,720,256,144).translate(640,360,0),vertex,drawing)
   const quad=new T.PlaneGeometry(76,76)
   geo.setAttribute('position',quad.attributes.position)
   geo.setIndex(quad.index)
   for(const [k,n] of Object.entries({anchor:2,colour:3,scale:1,person:1,birth:1})){
     geo.setAttribute(k,new T.InstancedBufferAttribute(new Float32Array(150*n),n))
   }
   layer(geo,`#define SEAT
     attribute vec2 anchor;
     attribute vec3 colour;
     attribute float scale,person,birth;
     varying vec3 colorLight;
     varying vec2 land;
   `+vertex,lights)
   quality();draw(0)
 }
 function people(colours){
   const stay=staying(entries,colours)
   if(stay.length<entries.length){entries.splice(0,entries.length,...stay);groups.length=0}
   const start=entries.length
   for(let i=start;i<colours.length;i++){
     const id=freeSeat(entries)
     const paint=new T.Color(colours[i]).convertLinearToSRGB()
     // A snapshot on first mount is already seated. If the room fills faster
     // than 150 arrivals per second, wait for each reused seat to settle.
     const snapshot=firstCall&&colours.length>1
     const launch=time+Math.min(.18,(i-start)*.025)
     const birth=snapshot?-5:Math.max(launch,(entries.findLast(e=>e.id===id)?.birth??-5)+1.2)
     entries.push({css:colours[i],paint,birth,id})
     if(birth>=0&&birth-(groups.at(-1)?.birth??-5)>1.12)groups.push({birth,id})
   }
   firstCall=false
 }
 function draw(t){
   if(dead||broken)return
   time=t
   const group=groups.findLast(g=>g.birth<=t)
   const age=t-(group?.birth??-5)
   u.t.value=t
   u.breath.value=Math.sin(t*1.26+.26*Math.sin(t*.81))+.14*Math.sin(t*2.3)
   u.notice.value=T.MathUtils.smoothstep(age,.32,.62)-T.MathUtils.smoothstep(age,.71,1.24)
   if(group)u.focus.value.set(...seats[group.id])
   const a=geo.attributes
   const occupied=new Set()
   let n=0
   for(let i=entries.length-1;i>=0&&n<150;i--){
     const {birth,paint,id}=entries[i]
     if(birth>t||occupied.has(id))continue
     occupied.add(id)
     a.anchor.setXY(n,...seats[id])
     a.colour.setXYZ(n,paint.r,paint.g,paint.b)
     a.scale.setX(n,id<hands.length?1.5:.74+.19*Math.sin(id*7.3))
     a.person.setX(n,+(id>=hands.length))
     a.birth.setX(n,birth)
     n++
   }
   geo.instanceCount=n
   for(const attr of Object.values(a))if(attr.isInstancedBufferAttribute)attr.needsUpdate=true
   camera.position.z=-.13*(1-Math.cos(.74*t))
   fire.sample(t,u)
   renderer.render(scene,camera)
 }
 function loop(now){
   const dt=previous?Math.min(.06,(now-previous)/1000):0
   previous=now
   const step=pace.step(now)
   if(step==='skip'){time+=dt;frame=requestAnimationFrame(loop);return}
   if(step==='resize')quality()
   else if(step==='still')return fallback()
   draw(time+dt)
   if(running)frame=requestAnimationFrame(loop)
 }
 const ready=setup().catch(e=>{console.error(e);fallback()})
 function start(){
   running=true
   return ready.then(()=>{if(running&&!frame&&!dead&&!broken){if(pace.begin(performance.now()))quality();frame=requestAnimationFrame(loop)}})
 }
 function stop(){running=false;cancelAnimationFrame(frame);frame=previous=0}
 async function seek(t){
   await ready;stop()
   if(pace.level&&!broken&&!dead){pace.level=0;quality(true)}
   draw(Math.max(0,t))
 }
 function dispose(){
   dead=true;stop();canvas.removeEventListener('webglcontextlost',fallback)
   fire?.dispose();pool.forEach(x=>x.dispose());renderer?.dispose()
 }
 return {ready,start,stop,seek,dispose,people}
}
