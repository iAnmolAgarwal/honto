// Made by Astra in lab/arena3d. This copy leads now.

import * as T from 'three'
import { Pace } from '../shared/pace.ts'
import { bitmap, breath, image, introduce } from './load.js'

// Both eyes are clipped once in source space. The cue never enters the motion rig.
export function eyes(art,glance,along){
 const c=document.createElement('canvas')
 c.width=224;c.height=88
 const g=c.getContext('2d')
 g.drawImage(art,784,88,224,88,0,0,224,88)
 if(along){
   g.translate(-784,-88)
   g.clip(new Path2D('M799 107 Q836 109 856 150 Q803 157 799 107 M912 153 Q932 104 987 122 Q969 166 912 153'))
   g.drawImage(glance,784,88)
 }
 return c
}
const vertexShader=`
uniform float t,kind,entry,reach,reverse;
uniform vec4 box;
varying vec2 p;
varying float fold;
float bell(vec2 c,vec2 r){vec2 v=(p-c)/r;return exp(-dot(v,v));}
void main(){
 p=position.xy;
 float x=p.x,y=p.y,d=70.;
 vec2 q=p;
 float wind=sin(2.17*t+.45*sin(.92*t));
 fold=0.;
 if(kind==0.){
   float giant=bell(vec2(606,154),vec2(157,149))*smoothstep(0.,86.,y);
   q.y+=giant*8.*sin(1.26*t);
   d-=giant*8.;
 }else if(kind==1.){
   float hair=smoothstep(976.,1320.,x)*(1.-smoothstep(165.,310.,y));
   float cloth=smoothstep(367.,725.,y)*(1.-smoothstep(1115.,1225.,x))*smoothstep(578.,750.,x);
   float arm=smoothstep(1045.,1310.,x)*smoothstep(210.,347.,y);
   float slack=1.-smoothstep(548.,788.,x);
   float wave=2.5*t-.015*x-.009*y+.46*wind;
   float ripple=2.17*t-.019*y+.012*x+.35*wind;
   float tilt=.063*sin(t*1.16+.5*sin(t*.81))-.052*reach;
   float head=(1.-smoothstep(125.,267.,length((p-vec2(890,142))*vec2(.88,1.))));
   vec2 pivot=p-vec2(891,202);
   q+=head*(mat2(cos(tilt),sin(tilt),-sin(tilt),cos(tilt))*pivot-pivot);
   q.y+=(1.-.51*head)*(13.*sin(1.86*t+.46*sin(.74*t))+6.*sin(.81*t))+74.*entry;
   q.x+=8.*sin(1.29*t);
   q+=hair*vec2(12.*cos(wave)-95.*entry,33.*sin(wave)+45.*entry);
   q+=cloth*vec2(34.*sin(ripple)-49.*entry,16.*cos(ripple)+29.*entry);
   q+=arm*vec2(35.*reach-61.*entry,19.*reach-22.*entry+8.*wind);
   q+=slack*vec2(14.*wind+41.*entry,12.*cos(t*1.7));
   // The crown continues above the crop.
   q.y=mix(y-6.,q.y,smoothstep(0.,103.,y));
   fold=hair*cos(wave)+cloth*cos(ripple);
   d=45.-7.*head-7.*arm*reach+6.*fold;
 }else if(kind==2.){
   float scarf=smoothstep(777.,899.,x)*(1.-smoothstep(580.,618.,y));
   float coat=(1.-smoothstep(540.,680.,x))*smoothstep(534.,731.,y);
   float gust=2.17*t-.026*(x-780.)+.45*sin(.92*t);
   float breath=bell(vec2(716,438),vec2(96,137));
   q.y+=scarf*(18.*sin(gust)+8.*wind)+coat*17.*sin(gust*.83)-4.*breath*wind;
   q.x+=coat*9.*cos(gust)+breath*2.*wind;
   // Undo the screen mirror around the planted feet, after the cloth moves.
   if(reverse>.5)q.x=1428.-q.x;
   d=29.+coat*3.*cos(gust);
 }else if(kind==3.){
   q.x+=90.*(1.-entry)*sign(box.x-600.);
   q.y-=65.*(1.-entry);
   d=35.;
 }else{
   float phase=t*(.55+.032*kind)+kind*8.32;
   vec2 a=p-vec2(1282,229);
   float r=sin(phase)*1.15;
   a.x*=.66+.31*cos(phase*2.4);
   q=vec2(835.+(kind<6.?-1.:1.)*(283.+84.*sin(phase)),442.+129.*cos(phase*.86));
   q+=mat2(cos(r),sin(r),-sin(r),cos(r))*a;
   d=49.+10.*sin(phase);
 }
 gl_Position=projectionMatrix*viewMatrix*vec4((q-vec2(836,470.5))*vec2(1.,-1.)*d/1260.,-d,1.);
}`
const fragmentShader=`
uniform sampler2D art,cue;
uniform vec4 box;
uniform float kind,t,blink,entry;
varying vec2 p;
varying float fold;
void main(){
 vec4 c=texture2D(art,(p-box.xy)/box.zw);
 if(kind==1.){
   if(p.x>792.&&p.x<996.&&p.y>99.&&p.y<163.){
     c.rgb=texture2D(cue,(p-vec2(784,88))/vec2(224,88)).rgb;
     bool left=p.x<880.;
     float h=left?(p.x-827.)/29.:(p.x-949.)/38.;
     float v=p.y-(left?130.+18.*h:137.-15.*h);
     float lid=(left?22.:20.)*(1.-h*h);
     if(abs(h)<1.&&abs(v)<lid+2.&&blink>0.){
       float arc=1.-h*h;
       float line=mix(-lid-2.,lid+1.,blink)+6.*arc*sin(blink*3.14159);
       vec2 skin=vec2(p.x+5.,p.y-48.-6.*arc);
       vec3 lidInk=texture2D(art,(skin-box.xy)/box.zw).rgb;
       float coverage=smoothstep(-.7,1.4,line-v)*smoothstep(0.,.15,blink);
       c.rgb=mix(c.rgb,lidInk*(.87-.17*abs(h)),coverage);
       float lash=1.5+.7*arc+.45*sin(p.x*1.65);
       c.rgb*=1.-.95*(1.-smoothstep(lash-.8,lash+.7,abs(v-line)))*smoothstep(0.,.15,blink);
     }
   }
   float violet=max(0.,c.b-c.g);
   c.rgb+=vec3(.46,.15,.86)*violet*(.74+.65*sin(t*2.57+.008*p.y)+.32*sin(t*4.2-p.x*.017));
   c.rgb*=1.+.14*fold;
   c.a*=1.-entry*smoothstep(242.,585.,p.y);
   c.rgb*=1.-.58*smoothstep(1110.,1210.,p.x)*(1.-smoothstep(176.,252.,p.y));
 }else if(kind==3.){
   vec2 edge=abs((p-box.xy)/box.zw-.5);
   c.a*=entry*.8*(1.-smoothstep(.26,.49,max(edge.x,edge.y)));
 }else if(kind>=4.){
   c.a=smoothstep(.28,.59,c.r)*.69;
 }
 gl_FragColor=c;
}`

export function create(canvas,options){
 const calm=options.calm||matchMedia('(prefers-reduced-motion: reduce)').matches||new URLSearchParams(location.search).has('calm')
 let still=calm||options.webgl===false,along=options.look==='along'
 const pace=new Pace(options.level??0)
 let renderer,frame,previous,time=0,dead=false,running=false
 const maps={},images={},resources=[],scene=new T.Scene()
 const camera=new T.PerspectiveCamera(360/Math.PI*Math.atan(470.5/1260),16/9,1,110)
 const u={reverse:{value:0},t:{value:0},blink:{value:0},reach:{value:0},entry:{value:0},cue:{value:null}}
 let cues,stills
 const keep=x=>{resources.push(x);return x}
 function texture(image){
   const tex=keep(new T.Texture(image))
   tex.flipY=false;tex.generateMipmaps=false;tex.minFilter=T.LinearFilter;tex.needsUpdate=true
   return tex
 }
 function fallback(){
   still=true
   if(options.fallback){stop();options.fallback();return}
   if(!images.alone||dead)return
   if(renderer&&!renderer.getContext().isContextLost())renderer.clear()
   if(!stills)stills=[false,true].map(flag=>{
     const c=document.createElement('canvas');c.width=1672;c.height=941
     const g=c.getContext('2d');g.drawImage(images.alone,0,0)
     g.drawImage(eyes(images.alone,images.glance,flag),784,88)
     return c.toDataURL()
   })
   canvas.style.background='url('+stills[+along]+') center/cover'
 }
 function quality(){renderer.setSize([1920,1600,1280,960][pace.level],[1080,900,720,540][pace.level],false)}
 async function setup(){
   const art={}
   await Promise.all([
     ...['alone','glance'].map(async name=>{images[name]=await image(options,name+'.webp')}),
     ...(still?[]:['alone','hollow','wraith','witness','smokeA']).map(async name=>{art[name]=await bitmap(options,name+'.webp')}),
   ])
   if(dead)return
   const gl=!still&&canvas.getContext('webgl2',{alpha:true,antialias:false,depth:false})
   if(!gl)return fallback()
   renderer=new T.WebGLRenderer({canvas,context:gl,alpha:true})
   renderer.debug.onShaderError=(_,program,v,f)=>{throw Error(gl.getShaderInfoLog(v)+gl.getShaderInfoLog(f))}
   canvas.addEventListener('webglcontextlost',fallback)
   cues=[false,true].map(flag=>texture(eyes(images.alone,images.glance,flag)))
   function layer(name,k,x,y,w,h,box=[x,y,w,h]){
     // From kind 3 on nothing bends, so two triangles are enough.
     const geo=keep(k>2?new T.PlaneGeometry(w,h):new T.PlaneGeometry(w,h,Math.ceil(w/5),Math.ceil(h/5)))
     geo.translate(x+w/2,y+h/2,0)
     const mat=keep(new T.ShaderMaterial({vertexShader,fragmentShader,transparent:true,depthTest:false,side:T.DoubleSide,forceSinglePass:true,
       uniforms:{...u,art:{value:maps[name]??=texture(art[name])},kind:{value:k},box:{value:box}}}))
     const mesh=new T.Mesh(geo,mat);mesh.frustumCulled=false;mesh.renderOrder=scene.children.length;scene.add(mesh)
   }
   layer('hollow',0,0,0,1672,941)
   layer('wraith',1,450,0,1190,800)
   for(let i=4;i<8;i++)layer('alone',i,1264,208,39,41,[0,0,1672,941])
   layer('smokeA',3,354,382,573,400)
   layer('smokeA',3,817,368,515,410)
   layer('witness',2,490,370,430,490)
   for(const tex of [...cues,...Object.values(maps)]){await breath();if(dead||still)return;renderer.initTexture(tex)}
   for(const each of Object.values(art))each.close()
   await introduce(renderer,scene,camera,options)
   if(dead||still)return
   quality();draw(0)
 }
 function draw(t){
   time=t
   if(dead)return
   if(still){
     if(calm)canvas.style.filter='brightness('+(1+.018*Math.sin(t*.57))+')'
     return
   }
   const ease=x=>{x=Math.min(1,Math.max(0,x));return x*x*(3-2*x)}
   u.t.value=t;u.cue.value=cues[+along]
   u.entry.value=1-ease(t/.72)
   let age=t-3.12
   for(let i=1;age>7+1.64*Math.sin(i*2.18);i++)age-=7+1.64*Math.sin(i*2.18)
   u.blink.value=ease(age/.069)-ease((age-.081)/.096)
   u.reach.value=ease((t-.22)/.49)-.8*ease((t-.76)/.8)+.76*ease((age-.37)/.84)-.76*ease((age-1.38)/1.23)
   camera.position.z=-.23*(1-Math.cos(.87*t))
   renderer.render(scene,camera)
 }
 function loop(now){
   const dt=previous?Math.min(.06,(now-previous)/1000):0;previous=now
   if(!still){
     const step=pace.step(now)
     if(step==='skip'){time+=dt;frame=requestAnimationFrame(loop);return}
     if(step==='resize')quality()
     else if(step==='still'){fallback();if(!running)return}
   }
   draw(time+dt);frame=requestAnimationFrame(loop)
 }
 const ready=setup().catch(e=>{console.error(e);fallback()})
 function stop(){running=false;cancelAnimationFrame(frame);frame=previous=0}
 function start(){running=true;return ready.then(()=>{if(running&&!dead&&!frame){if(!still&&pace.begin(performance.now()))quality();frame=requestAnimationFrame(loop)}})}
 async function seek(t){await ready;stop();if(!still&&pace.level){pace.level=0;quality()}draw(Math.max(0,t))}
 function look(dir){along=dir==='along';if(stills)fallback();else if(cues)draw(time)}
 /** Comes out of the smoke again. `at`: how many seconds of it are over already. */
 function appear(at,flip=false){time=at;u.reverse.value=+flip}
 function dispose(){
   dead=true;stop();canvas.removeEventListener('webglcontextlost',fallback)
   resources.forEach(r=>r.dispose());renderer?.dispose()
   canvas.style.background=canvas.style.filter=''
 }
 return {ready,start,stop,seek,look,appear,dispose}
}
