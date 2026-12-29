// Made by Astra. `speed` is for one player, whose giant picks somebody in one second instead of three.
import * as T from 'three'
import {furnace} from './gas.js'
import { Pace } from '../shared/pace.ts'
import { breath, image, introduce, kindle } from './load.js'

const ease=x=>{x=Math.min(1,Math.max(0,x));return x*x*(3-2*x)}
// Trace in a 1000 x 600 window starting at (610,320). The last arc of
// each digit returns through the joint where it overlaps the palm.
const fingers=[
 [45,175,160,265,111,388,.55,40,'M144 432 Q99 432 76 378 Q33 307 67 266 L104 206 C135 163 200 198 177 267 L160 309 Q180 340 154 374 Q145 401 144 432'],
 [149,224,182,300,234,454,.46,71,'M184 458 Q157 397 177 356 L205 263 C239 202 334 248 305 324 L285 372 Q343 446 280 509 Q189 539 184 458'],
 [320,287,210,302,421,500,.31,91,'M342 529 Q319 471 333 439 L365 337 C397 262 510 300 487 395 L473 447 Q529 509 462 563 Q381 610 342 529'],
 [550,290,211,300,650,492,-.28,101,'M591 431 C584 373 599 302 657 301 Q729 296 736 411 Q770 490 712 535 Q658 617 578 553 Q540 510 591 431'],
 [729,24,217,260,842,201,-.63,0,'M796 155 C711 123 732 8 804 38 L886 77 Q952 115 922 177 L897 238 Q843 271 767 202 Z']
]
const palm='M210 334 Q213 291 245 301 L310 299 Q409 217 522 257 Q638 270 690 226 Q729 185 776 181 L797 155 Q907 126 906 242 Q911 300 840 348 Q746 388 686 457 L641 506 L490 513 L371 493 L274 401 L221 354 Z'
const vertex=`
varying vec2 p,v;
uniform float t,kind,curl,turn,reach,breath,lift,show;
uniform vec2 drift;
uniform vec4 joint;
float bell(vec2 q){return exp(-dot(q,q));}
void main(){
 v=uv;p=position.xy;
 vec2 q=p,centre=vec2(820,461.25);
 float d=65.;
 if(kind==0.){
   float hair=bell((p-vec2(1430,177))/vec2(210,142));
   float face=bell((p-vec2(1040,270))/vec2(280,260));
   q.y+=smoothstep(0.,120.,p.y)*(hair*18.*sin(t*1.58+p.x*.011)-face*8.*breath);
   q.x-=face*7.*breath;
   d-=face*24.;
 }else if(kind==4.){
   float weight=smoothstep(224.,610.,p.x)*smoothstep(42.,390.,p.y);
   weight*=1.-smoothstep(1360.,1630.,p.x)*smoothstep(408.,613.,p.y);
   float wind=bell((p-vec2(763,464))/vec2(124,67))+.56*bell((p-vec2(832,602))/vec2(142,55));
   q.y+=wind*(12.+17.*lift)*sin(.021*p.x+5.*t+.7*sin(t*2.3));
   q.x+=wind*6.*sin(t*3.15+p.y*.03);
   float hood=bell((p-vec2(1070,380))/vec2(115,100));
   q.y-=hood*7.*breath;
   q+=weight*(vec2(47.*lift,83.*lift+11.*breath)-(p-vec2(1050,530))*.10*lift);
   q.x=mix(q.x,p.x,smoothstep(1530.,1640.,p.x));
   d-=weight*39.;
 }else{
   vec2 a=p-vec2(610,320);
   if(kind==2.){
     vec2 r=a-joint.xy;
     // Carry the skin around the knuckle with the palm.
     float bend=smoothstep(6.,87.,length(r));
     float angle=joint.z*curl*bend;
     float ca=cos(angle),sa=sin(angle);
     // Rotate about the knuckle, advancing the proximal joint into view.
     float extension=smoothstep(0.,1.,(.4-r.y/300.))*curl;
     q+=mat2(ca,sa,-sa,ca)*r-r;
     q.y-=joint.w*extension*bend;
     d-=extension*7.;
   }
   if(kind==3.){
     float head=bell((a-vec2(609,169))/vec2(20,21));
     float look=sin(floor(12.*t)*.15+sin(t*1.12));
     q.x+=head*look*4.+smoothstep(0.,110.,278.-a.y)*3.7*breath;
     q.y+=(278.-a.y)*(1.-show)*.65;
   }
   vec2 pivot=vec2(1160,662);
   float c=cos(turn),s=sin(turn);
   vec2 r=mat2(c,s,-s,c)*(q-pivot);
   d+=-34.+.013*r.y;
   q=pivot+drift+vec2(0,11.*breath)+r*reach*vec2(1.,1.-.55*abs(turn));
 }
 gl_Position=projectionMatrix*vec4((q-centre)*vec2(1,-1)*d/1230.,-d,1.);
}`
const fragment=`
varying vec2 p,v;
uniform sampler2D art,hot,last;
uniform float t,kind,show,lit,curl,shade,mixTime;
uniform vec3 tint;
float glow(vec2 q){return exp(-dot(q,q));}
void main(){
 vec4 ink=texture2D(art,v);
 vec3 col=ink.rgb;
 if(kind==4.){
   float dye=max(0.,col.r-col.b);
   col=mix(col,vec3(col.b)+dye*mix(vec3(.94,.78,.56),tint,smoothstep(.08,.38,dye)),smoothstep(260.,390.,p.y));
   col+=tint*.16*glow((p-vec2(1050,455))/vec2(200,150))*(.8+.2*sin(t*2.5));
 }else if(kind==0.){
   col=vec3(dot(col,vec3(.27,.61,.12)));
   col+=lit*tint*(.16+.04*sin(3.*t))*glow((p-vec2(1081,401))/vec2(160,141));
 }else{
   float dye=max(0.,col.g-col.r);
   vec2 a=p-vec2(610,320);
   float aura=glow((a-vec2(598,255))/vec2(156,120));
   col=vec3(col.r)+dye*mix(vec3(.55),tint*1.32,lit);
   if(kind==3.){
     ink.a*=show;
     float feet=smoothstep(233.,258.,a.y)*(1.-smoothstep(29.,58.,abs(a.x-600.)));
     float rim=1.-smoothstep(.66,1.,length((a-vec2(604,188))/vec2(85,122)));
     ink.a*=max(feet,rim)*smoothstep(.02,.19,dye+col.r);
     ink.a*=smoothstep(0.,14.,min(a.x-475.,690.-a.x));
     ink.a*=1.-smoothstep(280.,285.,a.y);
     vec2 uv=vec2((a.x-600.)/268.+.38,(275.-a.y)/220.+.2);
     float smoke=mix(texture2D(last,uv).b,texture2D(hot,uv).b,mixTime);
     col+=tint*(smoke*.53+.14)*aura;
   }
   if(kind==2.&&a.x>760.)ink.a*=1.-smoothstep(211.,237.,a.y);
   if(kind==5.){
     float under=a.y-202.-.12*(a.x-689.)-.0005*(a.x-689.)*(a.x-689.);
     col*=.68-.59*smoothstep(37.,222.,under);
     ink.a*=smoothstep(0.,47.,under)*(1.-smoothstep(142.,254.,under))*(1.-smoothstep(908.,1270.,a.x));
   }
   col+=lit*tint*aura*(.18+.06*sin(t*2.76+a.x*.014));
   col*=shade*(1.-.27*curl);
 }
 gl_FragColor=vec4(col,ink.a);
}`

export function create(canvas,options){
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(360/Math.PI*Math.atan(461.25/1230),16/9,1,100)
 const u={},resources=[],digits=[],pick=[]
 for(const name of 't show lit shade reach turn breath lift hot last mixTime'.split(' '))u[name]={value:0}
 u.tint={value:new T.Color()};u.drift={value:new T.Vector2()}
 let renderer,fire,next,lights,frame,previous,dead=false,still=false,running=false
 const pace=new Pace(options.level??0)
 let gasOrigin=0,time=0,mode='search',since=0,rate=1,phase=3
 function quality(reset=false){
   renderer.setSize([1920,1600,1280,960][pace.level],[1080,900,720,540][pace.level],false)
   if(reset)fire?.dispose()
   fire=furnace(renderer,[270,192,144,96][pace.level],reset?null:fire,0)
 }
 function layer(image,kind,x,y,w,h,path,joint){
   const sheet=document.createElement('canvas')
   sheet.width=w;sheet.height=h
   const ctx=sheet.getContext('2d')
   ctx.translate(-x,-y)
   if(path)ctx.clip(new Path2D(path))
   if(kind===5){
     // Run the engraved wrist into the dark behind the palm. Follow the
     // curve with narrow overlapping strips, keeping the hatching intact.
     for(let i=0;i<620;i++){
       const y0=202+i*.12+.0005*i*i
       const sx=620+Math.abs((i%246)-123)
       ctx.drawImage(image,sx,102,2,128,689+i,y0,2,302+i*.17)
     }
   }else if(kind===1)ctx.drawImage(image,x,y)
   else ctx.drawImage(image,-610,-320,1640,922.5)
   const art=new T.CanvasTexture(sheet);art.flipY=false
   const geo=new T.PlaneGeometry(w,h,Math.ceil(w/6),Math.ceil(h/6))
   geo.translate(x+610+w/2,y+320+h/2,0)
   const uniforms={...u,art:{value:art},kind:{value:kind},joint:{value:new T.Vector4(...(joint??[]))},curl:{value:0}}
   const mat=new T.ShaderMaterial({vertexShader:vertex,fragmentShader:fragment,uniforms,transparent:true,depthTest:false,side:T.DoubleSide,forceSinglePass:true})
   const mesh=new T.Mesh(geo,mat)
   mesh.frustumCulled=false;mesh.renderOrder=scene.children.length
   scene.add(mesh);resources.push(art,geo,mat)
   if(kind!==4)pick.push(mesh)
   return mesh
 }
 function stars(){
   const geo=new T.BufferGeometry()
   const coords=new T.BufferAttribute(new Float32Array(26*3),3)
   geo.setAttribute('position',coords)
   const mat=new T.ShaderMaterial({uniforms:{size:{value:1},opacity:{value:1}},transparent:true,depthTest:false,
     vertexShader:`uniform float size;void main(){gl_Position=vec4(position.xy,0,1);gl_PointSize=size*position.z;}`,
     fragmentShader:`uniform float opacity;void main(){float r=length(gl_PointCoord-.5);
       gl_FragColor=vec4(1.,1.,1.,opacity*(exp(-r*r*27.)*.48+1.-smoothstep(.03,.103,r)));}`})
   lights=new T.Points(geo,mat);lights.renderOrder=2.5;lights.frustumCulled=false
   scene.add(lights);pick.push(lights);resources.push(mat,geo)
 }
 function fallback(){
   if(still||dead)return
   still=true;stop();options.fallback()
 }
 async function setup(){
   if(options.webgl===false||options.calm||matchMedia('(prefers-reduced-motion: reduce)').matches||new URLSearchParams(location.search).has('calm'))return fallback()
   // One player alone never sees somebody else being lifted up, so there that drawing never comes.
   const runner=image(options,'next.webp');runner.catch(()=>{})
   const [open,base,recess]=await Promise.all(['pick','knuckles','recess'].map(name=>image(options,name+'.webp')))
   const lifted=options.inTurns?null:await runner
   if(dead)return
   const gl=canvas.getContext('webgl2',{antialias:false,depth:false})
   if(!gl?.getExtension('EXT_color_buffer_float'))return fallback()
   renderer=new T.WebGLRenderer({canvas,context:gl})
   renderer.debug.onShaderError=(_,program,v,f)=>{throw Error(gl.getShaderInfoLog(v)+gl.getShaderInfoLog(f))}
   canvas.addEventListener('webglcontextlost',fallback)
   layer(recess,0,-610,-320,1640,923);await breath()
   layer(base,5,689,180,620,580,'M690 234 Q934 177 1309 491 L1309 756 Q942 594 690 418Z')
   layer(base,1,100,120,830,430,palm);await breath()
   layer(open,3,473,50,238,236,'M475 245 L560 54 L707 50 L683 229 L643 260 L657 284 L542 284 L562 256Z')
   stars()
   for(const [x,y,w,h,...data] of fingers)digits.push(layer(open,2,x,y,w,h,data[4],data.slice(0,4)))
   if(lifted)next=layer(lifted,4,-610,-320,1640,923)
   for(const map of resources.filter(each=>each.isTexture)){await breath();if(dead||still)return;renderer.initTexture(map)}
   quality()
   await fire.introduce(options);await introduce(renderer,scene,camera,options)
   await kindle(fire,u,()=>dead||still)
   if(dead||still)return
   renderer.render(scene,camera);draw(0) // once with everything visible, so that nothing has to be sent to the graphics chip later
 }
 function draw(t){
   if(dead||still)return
   time=t
   const a=Math.max(0,t-since)*rate,raise=mode==='raise',searching=mode==='search'
   if(next)next.visible=raise
   for(const mesh of pick)mesh.visible=!raise
   u.t.value=t;u.breath.value=Math.sin(1.43*t+.42*Math.sin(.91*t))
   u.lift.value=1-ease(a/.92)-.045*Math.sin(4*a)*Math.exp(-a)
   if(!raise){
     const s=searching?a:phase,close=searching?0:ease(a/.25),open=ease((a-.26)/.97)
     const near=ease(s/1.12),pass=ease((s-1.24)/.99)
     const hesitate=ease((s-.74)/.51)-ease((s-1.31)/.55)
     const x=64-137*near+112*pass,y=62-89*near+26*pass
     const show=searching?0:ease((a-.61)/.47)
     u.show.value=show;u.lit.value=searching?0:ease((a-.29)/.52)
     u.shade.value=.22+.78*ease(s/.95)*(1-close)+.78*close
     u.reach.value=(.49+.51*near+.11*pass)*(1-close)+1.24*close-.24*open
     u.turn.value=(-.26+.22*near+.12*pass)*(1-close)-.32*(close-open)
     u.drift.value.set(x*(1-close)+42*(close-open),y*(1-close)-62*(close-open))
     digits.forEach((mesh,i)=>{
       const feel=.18+.095*Math.sin(s*3.4+i)+.36*hesitate
       mesh.material.uniforms.curl.value=feel*(1-close)+close-(searching?0:ease((a-.26-.117*i)/.53))
     })
     const points=lights.geometry.attributes.position
     for(let i=0;i<points.count;i++){
       const pull=i===0?close:i===1?hesitate*.82:0
       const px=i?907+((i*179)%571)+14*Math.sin(t+i):1240
       const py=i?470+((i*71)%262)+16*Math.cos(t*1.8+i):573
       points.setXYZ(i,(px+(1260-px)*pull)/820-1,1-(py+(515-py)*pull)/461.25,i?28+11*Math.sin(i*7+t):72)
     }
     points.needsUpdate=true
     lights.material.uniforms.opacity.value=searching?1:1-ease((a-.1)/.14)
     lights.material.uniforms.size.value=renderer.domElement.width/1640
     fire.sample(Math.max(0,t-gasOrigin),u)
   }
   renderer.render(scene,camera)
 }
 function loop(now){
   frame=0
   const dt=previous?(now-previous)/1000:0;previous=now
   const step=pace.step(now)
   if(step==='skip'){time+=Math.min(dt,.1);if(running)frame=requestAnimationFrame(loop);return}
   if(step==='resize')quality()
   else if(step==='still')return fallback()
   draw(time+Math.min(dt,.1))
   if(running)frame=requestAnimationFrame(loop)
 }
 const ready=setup().catch(e=>{console.error(e);fallback()})
 function stop(){running=false;cancelAnimationFrame(frame);frame=previous=0}
 function start(){running=true;return ready.then(()=>{if(running&&!dead&&!still&&!frame){if(pace.begin(performance.now()))quality();frame=requestAnimationFrame(loop)}})}
 async function seek(t){await ready;stop();if(!still&&!dead&&pace.level){pace.level=0;quality(true)}draw(Math.max(0,t))}
 function act(name,colour,speed=1){
   if(mode==='raise')gasOrigin+=time-since
   phase=mode==='search'&&time>since?(time-since)*rate:3
   since=time;rate=speed;mode=name;u.tint.value.set(colour).convertLinearToSRGB()
 }
 function dispose(){
   dead=true;stop();canvas.removeEventListener('webglcontextlost',fallback)
   fire?.dispose();resources.forEach(r=>r.dispose());renderer?.dispose()
 }
 return {ready,start,stop,seek,dispose,search:speed=>act('search','white',speed),take:(c,speed)=>act('take',c,speed),raise:c=>act('raise',c)}
}
