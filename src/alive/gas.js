import * as T from 'three'
import { introduce } from './load.js'

// Domain in drawing pixels: (1360,190) bottom left. Velocity in drawing px/s.
/** `lean`: 1 bends the flame to the side, as on the first screen. 0 lets it rise straight. */
export function furnace(renderer,width,previous,lean=1) {
  const height=width*2/3, targets=[]
  function buffer(){
    const b=new T.WebGLRenderTarget(width,height,{type:T.HalfFloatType,depthBuffer:false})
    targets.push(b)
    return b
  }
  let a=buffer(),b=buffer(),temp=buffer(),div=buffer(),p=buffer(),q=buffer()
  const scene=new T.Scene(),camera=new T.Camera(),quad=new T.Mesh(new T.PlaneGeometry(2,2))
  quad.frustumCulled=false
  scene.add(quad)
  const U={state:{},pressure:{},divergence:{value:div.texture},time:{},dx:{value:new T.Vector2(1/width,1/height)},cell:{value:360/width}}
  const materials=[]
  function pass(body){
    const m=new T.ShaderMaterial({uniforms:U,depthTest:false,depthWrite:false,
      vertexShader:'varying vec2 v; void main(){v=uv; gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader:`
      varying vec2 v;
      uniform vec2 dx;
      uniform float time,cell;
      uniform sampler2D state,pressure,divergence;
      #define X vec2(dx.x,0.)
      #define Y vec2(0.,dx.y)
      vec4 S(vec2 r){return texture2D(state,r);}
      float P(vec2 r){return texture2D(pressure,r).x;}
      float curl(vec2 r){return (S(r+X).y-S(r-X).y-S(r+Y).x+S(r-Y).x)*.5;}
      float line(vec2 r,vec2 l,vec2 h,float w){
        vec2 d=h-l;return 1.-smoothstep(.2,w,length(r-l-d*clamp(dot(r-l,d)/dot(d,d),0.,1.)));
      }
      void main(){${body}}`})
    materials.push(m)
    return (out,input)=>{
      U.state.value=input.texture
      U.pressure.value=p.texture
      quad.material=m
      renderer.setRenderTarget(out)
      renderer.render(scene,camera)
    }
  }
  const advance=pass(`
    vec2 r=vec2(1360.,190.)+v*vec2(360.,-240.);
    vec4 s=S(v-S(v).xy*dx/(30.*cell));
    float t=time;
    float fire=line(r,vec2(1418,145),vec2(1460,133),8.);
    float split=line(r,vec2(1464,153),vec2(1518,128),3.)+
      line(r,vec2(1493,127),vec2(1534,104),3.)+
      line(r,vec2(1527,122),vec2(1587,92),3.);
    float jets=.54+.38*sin(.39*r.x+t*3.1)+.24*sin(.63*r.x-t*2.);
    float feed=fire*max(.08,jets)+split*(.34+.22*sin(r.x*.23-t*3.));
    vec2 g=vec2(abs(curl(v+X))-abs(curl(v-X)),abs(curl(v+Y))-abs(curl(v-Y)));
    vec2 swirl=vec2(g.y,-g.x)/max(.01,length(g))*curl(v);
    float wind=${(72*lean).toFixed(1)}+26.*sin(t*1.69)+25.*sin(t*3.31+v.y*9.);
    vec2 force=vec2((wind-s.x)*2.,337.*s.a-34.*s.b+49.-s.y*.56);
    force+=vec2(414.*sin(40.*v.y-t*5.),545.*sin(69.*v.x-t*4.7))*s.b;
    s.xy=clamp(s.xy*.976+(force+9.*swirl)/30.+feed*vec2(${(8*lean).toFixed(1)},28.+10.*sin(t*7.+r.x*.24)),vec2(-80.),vec2(205.));
    s.ba=min(vec2(1.),s.ba*vec2(.96,.944)+feed*vec2(.42,.74));
    vec2 edge=min(v,1.-v);
    s.ba*=smoothstep(0.,.05,min(edge.x,edge.y));
    gl_FragColor=s;`)
  const measure=pass('gl_FragColor=vec4(.5*(S(v+X).x-S(v-X).x+S(v+Y).y-S(v-Y).y));')
  const relax=pass('gl_FragColor=vec4(.25*(P(v+X)+P(v-X)+P(v+Y)+P(v-Y)-texture2D(divergence,v).x));')
  const project=pass('vec4 s=S(v);s.xy-=.5*vec2(P(v+X)-P(v-X),P(v+Y)-P(v-Y));gl_FragColor=s;')
  let tick=0,former=null
  function reset(){
    renderer.setClearColor(0,0)
    for(const target of targets){renderer.setRenderTarget(target);renderer.clear()}
    renderer.setRenderTarget(null)
    tick=-75
  }
  reset()
  // Carry the field across adaptive resolution changes without extinguishing it.
  if(previous){
    const copy=pass('gl_FragColor=S(v);')
    const old=previous.snapshot()
    copy(a,old.a);copy(b,old.b)
    tick=old.tick
    renderer.setRenderTarget(null)
    former=previous
  }
  return {
    snapshot(){return {a,b,tick}},
    /** Gets its shaders ready before it burns. What they draw into `temp` is drawn over by the first step. */
    introduce(options){
      const all=new T.Scene()
      for(const material of materials){const each=new T.Mesh(quad.geometry,material);each.frustumCulled=false;all.add(each)}
      return introduce(renderer,all,camera,options,temp)
    },
    sample(t,u){
      const n=Math.floor(t*30)
      if(tick>n)reset()
      while(tick<n){
        U.time.value=++tick/30
        advance(temp,a)
        measure(div,temp)
        for(let i=0;i<6;i++){relax(q,temp);[p,q]=[q,p]}
        project(b,temp);[a,b]=[b,a]
        former?.dispose();former=null
      }
      renderer.setRenderTarget(null)
      u.hot.value=a.texture;u.last.value=b.texture;u.mixTime.value=t*30-n
    },
    dispose(){former?.dispose();for(const x of [...materials,...targets,quad.geometry])x.dispose()}
  }
}
