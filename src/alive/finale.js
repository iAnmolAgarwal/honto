import * as T from 'three'

const files = {
  'lie-caught':'last-safe-lie', 'truth-believed':'last-safe-truth',
  'lie-believed':'last-fall-lie', 'truth-doubted':'last-fall-truth',
  comeback:'comeback', lastFall:'comeback', cameBack:'comeback',
  win:'win', legend:'win', end:'end',
}
// Shader modes follow this order. The first four use half-resolution
// film coordinates, the others use the original 836-wide picture grid.
const acts = Object.keys(files)
const common = `
uniform float layer, t, mode, live, enter, breath, gust;
uniform vec2 size;
vec2 p;
varying vec3 projected;
float bell(vec2 c,vec2 r){vec2 z=(p-c)/r;return exp(-dot(z,z));}
float zone(vec2 c,vec2 r){return 1.-smoothstep(.46,1.,length((p-c)/r));}
`
const vertexShader = common + `
void main(){
  p=vec2(uv.x,1.-uv.y)*size;
  if(layer==1.)p=vec2(426,329)+p/size*vec2(142,146);
  vec2 q=p;
  float x=p.x,y=p.y,d=62.;
  float rim=smoothstep(0.,46.,min(min(x,size.x-x),min(y,size.y-y)));
  float wave=sin(t*2.28+.46*sin(t*.86)-.028*x+.014*y);
  float breeze=wave+.36*sin(3.41*t+.041*x-.026*y);
  float b=breath;
  if(mode<4.){
    bool fall=mode>=2., fury=mode==0.||mode==2.;
    if(layer==1.){
      // The free arm trails the other wrist. Loose tails turn before the torso.
      vec2 root=vec2(507,404);
      float a=.045*sin(1.73*t+.52*sin(.8*t))*live;
      q=root+mat2(cos(a),sin(a),-sin(a),cos(a))*(p-root);
      q.y+=live*3.7*wave*zone(vec2(499,349),vec2(40,31));
      q.x+=live*(3.6*sin(.72*t)+2.2*wave*zone(vec2(493,351),vec2(26,41)));
      q.y+=live*(6.*(1.-exp(-t*.57))+17.*(1.-exp(-t*.031)));
      q.y+=live*breeze*6.*zone(vec2(445,386),vec2(46,55))-b*2.*zone(vec2(514,384),vec2(27,27));
      d=25.+2.*sin(.8*t);
    }else{
      vec2 head=fall?vec2(231,129):vec2(464,113);
      float face=zone(head,fall?vec2(163,188):vec2(212,221));
      float jaw=zone(fall?vec2(250,232):vec2(444,261),fall?vec2(50,48):vec2(70,67));
      float work=sin(3.1*t+.66*sin(t*1.2));
      float hair=bell(vec2(fall?489.:721.,31),vec2(303,65))*(1.-face);
      float shoulder=zone(fall?vec2(559,164):vec2(468,174),fall?vec2(662,189):vec2(691,184))*(1.-face);
      float chest=shoulder*(fall?1.-smoothstep(235.,319.,y):1.-smoothstep(237.,301.,y));
      d-=face*17.+chest*9.+hair*4.;
      float lid=zone(fall?vec2(192,103):vec2(401,60),vec2(43,14))
        +zone(fall?vec2(287,91):vec2(540,77),vec2(39,13));
      vec2 shift=vec2(1.7*sin(.76*t),-b*(fury?5.:3.)+enter*3.)*face;
      shift+=(p-head)*face*(fury?.012:.006)*b;
      if(fury)shift.y+=lid*1.8*b;
      shift.y+=jaw*(fury?5.7*work+2.6:1.5*work);
      shift.y+=hair*8.*breeze-chest*b*(fury?10.:6.);
      shift.x+=chest*(x-head.x)*b*.008;
      float tremor=sin(t*13.2+.53*sin(t*4.))+.4*sin(t*17.1);
      float hand=zone(fall?vec2(819,278):vec2(932,232),fall?vec2(244,174):vec2(83,126));
      shift+=hand*vec2(enter*3.+(fury?1.15*tremor:.6*gust),2.7*b+enter*3.);
      d-=hand*22.;
      if(fall){
        shift.y+=4.6*wave*smoothstep(439.,510.,y);
        shift.y+=enter*(7.*zone(vec2(427,321),vec2(25,32))+6.*zone(vec2(531,294),vec2(44,30)));
      }else{
        float dust=bell(vec2(500,290),vec2(520,43));
        shift.y+=dust*(4.*wave+enter*4.);
        float body=zone(vec2(443,349),vec2(65,75));
        float cloth=zone(vec2(329,341),vec2(112,66));
        float neck=zone(vec2(457,330),vec2(36,32));
        float rise=1.-exp(-.72*t);
        shift.y-=body*(8.*rise+b*3.1)+neck*(2.2*rise+1.2*b);
        shift.x+=body*(2.*rise+1.6*sin(1.27*t));
        shift.y+=cloth*(6.8*breeze+rise*3.7);
        d-=body*24.+cloth*13.+smoothstep(362.,508.,y)*36.;
      }
      q+=shift*live*rim;
    }
  }else if(mode<7.){
    float up=mode==6.?1.:0., tense=mode==5.?1.:0.;
    float lift=enter+.066*sin(5.7*t)*exp(-t*.87);
    float brace=smoothstep(.13,.66,t)+.07*sin(t*2.07);
    float hood=zone(vec2(632,109),vec2(115,104));
    float body=zone(vec2(607,167),vec2(200,188));
    float arm=zone(vec2(713,135),vec2(68,119));
    float glove=zone(vec2(495,360),vec2(59,60));
    float grip=zone(vec2(689,82),vec2(38,41));
    float scarf=zone(vec2(377,205),vec2(135,75));
    float coat=zone(vec2(355,348),vec2(194,120));
    float height=lift*(1.-.73*tense);
    vec2 delta=vec2((4.+up*5.)*height+1.7*sin(t*1.16),-b*4.5-lift*(5.+up*13.+tense*6.));
    q+=delta*max(body,arm);
    q.y-=hood*(height*13.+1.8*b);
    q.x+=(y-104.)*hood*.085*height;
    q.x+=tense*brace*(zone(vec2(520,177),vec2(75,74))*10.-arm*8.);
    q+=(vec2(494,351)-p)*glove*.046*brace;
    q+=(vec2(685,78)-p)*grip*(.036+.1*tense)*brace;
    q.y+=scarf*(12.*breeze-12.*lift-up*8.*lift)+coat*(8.*breeze-9.*lift);
    q.x+=scarf*4.*gust+coat*4.*wave;
    q.y+=rim*bell(vec2(430,66),vec2(121,61))*3.7*sin(t*1.07);
    d-=body*23.+glove*24.+coat*16.+hood*5.;
  }else if(mode<9.){
    float big=mode-7.;
    float bow=smoothstep(.14,1.14,t)+.075*sin(t*1.03);
    float face=zone(vec2(410,78),vec2(134,152));
    float mane=zone(vec2(397,41),vec2(323,95))*(1.-face);
    float chest=zone(vec2(404,189),vec2(272,195));
    float runner=zone(vec2(688,161),vec2(73,126));
    float cape=zone(vec2(483,217),vec2(182,72));
    float scarf=zone(vec2(620,151),vec2(50,29));
    float snap=sin(clamp(t*3.,0.,3.14159));
    q.y+=rim*(face*(bow*(17.+big*7.)-b*3.)+chest*(7.*bow-5.*b)+mane*(9.*breeze-6.*snap));
    q.x+=rim*mane*4.*gust;
    q.y-=runner*(5.*enter+b*3.)+cape*(10.*breeze+snap*12.)+scarf*5.*wave;
    q.x-=cape*(6.*gust+8.*snap);
    d-=face*11.+runner*31.+cape*19.+chest*6.;
  }else{
    float away=.75*enter+.25*(1.-exp(-.12*t));
    float back=zone(vec2(427,178),vec2(159,191));
    float mane=zone(vec2(411,42),vec2(161,77));
    float coat=zone(vec2(146,281),vec2(87,109));
    float hood=zone(vec2(228,96),vec2(85,103));
    float sash=zone(vec2(113,125),vec2(66,66));
    float cloud=zone(vec2(465,320),vec2(217,89));
    q+=(vec2(439,263)-p)*(.126*away*back);
    q.y+=back*(7.*away-4.*b)+rim*mane*8.*breeze;
    q.x+=back*3.*sin(.9*t)+cloud*6.*gust;
    q.y+=cloud*(4.*wave-6.*away);
    q.y-=hood*(enter*5.+3.4*b)+coat*(10.*breeze+7.*enter)+sash*6.*breeze;
    q.x+=coat*6.*gust+hood*1.6*sin(t*1.42);
    d-=hood*30.+coat*23.+sash*17.+back*(13.-7.*away);
  }
  // Relief in drawing space. A small camera push leaves the crop sealed.
  q+=(q-size*.5)*(.004*(1.-cos(t*.61))+.003*(1.-cos(t*.39)))*live*42./d;
  if(layer==0.)q=mix(p,q,smoothstep(0.,12.,min(min(x,size.x-x),min(y,size.y-y))));
  projected=vec3(p*d,d);
  gl_Position=projectionMatrix*viewMatrix*vec4((q-size*.5)*vec2(1.,-1.)*d/720.,-d,1.);
}`
const fragmentShader = common + `
uniform sampler2D art,matte;
uniform float resolution;
void main(){
  if(t==0. && mode<4. && size.x==960. && textureSize(art,0).x==1920 && resolution==1920.){
    gl_FragColor=texelFetch(art,ivec2(gl_FragCoord.x,1080.-gl_FragCoord.y),0);
    return;
  }
  p=projected.xy/projected.z;
  vec3 c=texture2D(art,p/size).rgb;
  float x=p.x,y=p.y;
  if(mode<4.){
    bool fall=mode>=2., fury=mode==0.||mode==2.;
    if(fall && x>427. && x<567. && y>330. && y<474.){
      float mask=texture2D(matte,(p*2.-vec2(818,656))/vec2(342,312)).a;
      if(layer==1.){
        float orange=length(c-vec3(.995,.323,.002));
        gl_FragColor=vec4(c,mask*smoothstep(.029,.14,orange));return;
      }
      vec3 fill=texture2D(art,vec2(348.+(x-427.)*.13,clamp(y,377.,451.))/size).rgb;
      fill=mix(fill,texture2D(art,vec2(x-42.,y-1.)/size).rgb,smoothstep(452.,473.,y));
      c=mix(c,fill,mask);
    }else if(layer==1.)discard;
    if(fury){
      vec2 a=fall?vec2(192,106):vec2(402,63);
      vec2 b=fall?vec2(287,93):vec2(541,80);
      vec2 e=x<(a.x+b.x)*.5?p-a:p-b;
      e.y+=e.x*(x<a.x+43.?-.26:.32);
      float burn=.74+.14*sin(t*3.34)+.09*sin(4.13*t+e.x*.13+e.y*.08);
      float ember=exp(-dot(e/vec2(29,9),e/vec2(29,9)));
      float halo=exp(-dot(e/vec2(52,37),e/vec2(52,37)));
      c+=live*burn*(halo*vec3(.28,-.047,-.086)+ember*vec3(.32,.37,.084));
    }else{
      // Pick up the original black fracture rather than drawing a second one.
      float distanceToCrack=abs(x-(fall?231.+.062*y:468.-.153*y));
      float along=1.-smoothstep(0.,25.,distanceToCrack);
      float advance=smoothstep(y-24.,y+19.,min(268.,t*91.));
      float wave=.66+.28*sin(.037*y-1.58*t+.4*gust);
      float crack=along*advance*smoothstep(0.,fall?54.:24.,y)*(1.-smoothstep(fall?189.:209.,fall?226.:253.,y));
      c+=vec3(.44,.29,.07)*crack*wave*(1.-smoothstep(.21,.48,c.g))*live;
    }
    if(!fall && y>356.){
      float paint=smoothstep(.14,.45,max(c.r,max(c.g,c.b))-min(c.r,min(c.g,c.b)));
      float r=length((p-vec2(433,428))*vec2(.5,1.));
      c+=paint*live*(.068+.056*sin(.08*r-2.*t)+.19*exp(-abs(r-82.*t)*.045));
    }
  }else if(mode<7. || mode==9.){
    if(mode==5.&&x>440.&&x<555.&&y>310.&&y<399.){
      // The far two fingers curl first. Pivot at the knuckles and turn
      // the nails under the palm, exposing the folded trouser leg beneath.
      vec2 local=p*2.-vec2(825,554);
      vec2 wh=vec2(340,310);
      float curl=smoothstep(.13,.56,t-.12*smoothstep(80.,240.,local.x));
      float fold=smoothstep(113.,207.,local.y);
      float base=texture2D(matte,local/wh).a;
      vec3 behind=texture2D(matte,local/wh).rgb;
      vec2 src=local;
      src.y+=curl*fold*56.;
      src.x+=(src.x-170.)*curl*fold*1.62;
      float finger=texture2D(matte,src/wh).a;
      vec3 drawn=texture2D(art,(src+vec2(825,554))/(2.*size)).rgb;
      c=mix(c,behind,base*smoothstep(107.,139.,local.y));
      float shade=zone(vec2(495,365),vec2(60,32));
      c*=1.-.45*curl*shade;
      c=mix(c,drawn*(1.-.47*curl*smoothstep(152.,202.,src.y)),finger);
    }
    vec2 eye=mode==9.?vec2(243,45):vec2(644,89);
    vec2 e=p-eye;
    e.y+=e.x*.42;
    float heat=smoothstep(.16,.76,t)*(.88+.12*sin(t*2.25+.72*gust));
    float iris=exp(-dot(e/vec2(12,2.7),e/vec2(12,2.7)));
    float light=exp(-dot(e/vec2(35,19),e/vec2(35,19)));
    c*=1.-light*(1.-heat)*.98;
    c+=vec3(1.,.28,.022)*heat*(light*.26+iris*.68);
    if(mode==9.){
      float mist=bell(vec2(431,231),vec2(105,119));
      float cloud=texture2D(art,vec2(381.+(x-416.)*.57+7.*sin(t*.77),325.+(y-226.)*.26+6.*sin(t*1.16+x*.04))/size).r;
      c=mix(c,vec3(cloud)*.68,mist*enter*(.37+.2*sin(t*.53+y*.019)));
      c*=1.-.24*smoothstep(514.,691.,x);
    }
  }else{
    float big=mode-7.;
    float chroma=max(c.r,max(c.g,c.b))-min(c.r,min(c.g,c.b));
    vec2 v=p-vec2(673,170);
    float radius=length(v);
    float angle=atan(v.y,v.x);
    float tip=t*(790.+130.*big)-54.+21.*sin(angle*13.)+11.*sin(angle*38.);
    float wet=smoothstep(radius-48.,radius+11.,tip);
    float pulse=exp(-abs(tip-radius)*.013);
    vec3 hue=.55+.45*cos(3.*angle+vec3(.12,2.22,4.31)+radius*.006);
    float pigment=smoothstep(.07,.24,chroma);
    float sky=smoothstep(.64,.96,c.g)*(1.-smoothstep(239.,325.,y));
    sky*=1.-zone(vec2(407,82),vec2(98,122));
    float skyWave=smoothstep(.09,.61,t)*(1.-smoothstep(.84,2.32,t));
    vec3 paper=vec3(dot(c,vec3(.299,.587,.114)));
    c=mix(paper,c,.03+.97*wet);
    c=mix(c,c*(.23+hue*.8),sky*wet*skyWave*(.23+.57*big));
    c+=pigment*(.18*pulse+.044*wet*sin(.043*radius-2.6*t+angle*4.));
    c+=pulse*sky*.13*(hue-.5);
    if(big>0.){
      // Ten long strokes remain in the white sky when the colour wave recedes.
      // Leave the halo clear around the hood and keep the black linework.
      vec2 sun=p-vec2(685,149);
      float r=length(sun), a=atan(sun.y,sun.x);
      float bristle=sin(131.*a+.024*r)+.45*sin(327.*a);
      float ray=cos(10.*a+.45)+.12*bristle;
      float wash=sky*wet*smoothstep(.6,1.65,t)*smoothstep(54.,81.,r+4.*bristle);
      wash*=smoothstep(474.,575.,x)*(1.-smoothstep(210.,300.,r));
      c*=mix(vec3(1.),vec3(1.,.46,.08),wash*(.27+.70*smoothstep(.12,.37,ray)));
    }
  }
  gl_FragColor=vec4(c,1.);
}`

// Trace in a small crop of both fall frames. Carry the frayed black scarf
// and the fingers separately from the sliver of stone just above the hand.
function detailMatte(grip,image){
  if(grip){
    const c=document.createElement('canvas')
    c.width=340;c.height=310
    c.getContext('2d').fill(new Path2D('M109 96 L176 96 178 110 Q209 116 230 137 L240 160 263 180 269 222 259 229 249 190 236 178 232 196 216 196 210 159 198 151 204 189 181 193 168 156 156 151 157 201 136 206 128 165 115 178 106 218 90 222 85 190 95 164Z'))
    // Inpaint the little gaps between fingertips by extending the ink
    // on either side of each finger. Store the tracing in the alpha plane.
    const ctx=c.getContext('2d')
    const mask=ctx.getImageData(0,0,340,310).data
    ctx.drawImage(image,-825,-554)
    const patch=ctx.getImageData(0,0,340,310).data
    const holes=[]
    const light=new Float32Array(340*310)
    for(let i=0;i<light.length;i++){
      const alpha=mask[i*4+3]
      patch[i*4+3]=alpha
      light[i]=alpha?32:patch[i*4+1]
      if(alpha)holes.push(i)
    }
    for(let pass=0;pass<72;pass++){
      for(const i of holes)light[i]=(light[i-340]+light[i+340]+light[i-1]+light[i+1])*.25
    }
    for(const i of holes){
      const x=i%340,y=Math.floor(i/340)
      const grain=light[(226+y%57)*340+Math.floor(93+x*.41)]
      const value=.82*light[i]+.18*grain+5*Math.sin(x*.89+y*.77)
      patch[i*4]=value+5;patch[i*4+1]=value;patch[i*4+2]=value-2
    }
    const tex=new T.DataTexture(new Uint8Array(patch.buffer),340,310)
    tex.needsUpdate=true;tex.magFilter=T.LinearFilter
    tex.flipY=false;tex.generateMipmaps=false;tex.minFilter=T.LinearFilter
    return tex
  }
  const canvas=document.createElement('canvas')
  canvas.width=342;canvas.height=312
  const c=canvas.getContext('2d')
  c.fill(new Path2D('M118 8 Q173 3 254 9 L276 31 284 37 290 26 295 25 292 38 301 37 305 54 279 125 267 166 275 226 244 254 215 248 163 236 146 267 138 287 117 287 103 249 111 218 82 181 51 189 38 82 105 67Z'))
  const tex=new T.CanvasTexture(canvas)
  tex.flipY=false;tex.generateMipmaps=false;tex.minFilter=T.LinearFilter
  return tex
}

// Folded ink chips. Their flight is analytic, so a late join costs one draw
// even a minute into a hold. Each side of the fold turns through the light.
function fragments(uniforms){
  const g=new T.InstancedBufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute([
    -1,0,0, .38,-1,0, 1,0,.26, -.24,.73,-.65,
  ],3))
  g.setIndex([0,1,2,0,2,3])
  const data=Float32Array.from({length:144*4},(_,i)=>{
    const n=Math.sin((i+3)*154.12)*6769.72
    return n-Math.floor(n)
  })
  g.setAttribute('seed',new T.InstancedBufferAttribute(data,4))
  const material=new T.ShaderMaterial({
    uniforms,transparent:true,depthTest:false,depthWrite:false,forceSinglePass:true,side:T.DoubleSide,
    vertexShader:`
    attribute vec4 seed;
    uniform vec2 size;
    uniform float t,mode,live;
    varying vec4 pigment;
    void main(){
      float k=seed.x,f=seed.y,z=seed.z,w=seed.w;
      bool victory=mode==7.||mode==8.;
      bool fury=mode==0.||mode==2.;
      bool fall=mode==2.||mode==3.;
      float age=fract(t*(.057+.094*z)+f);
      float spin=t*(1.36+z*2.7)+w*43.;
      vec2 place=vec2(k*size.x,age*size.y);
      float alpha=smoothstep(0.,.17,age)*(1.-smoothstep(.77,1.,age));
      float angle=spin*.62;
      float lengthwise=1.3+3.3*w*w;
      float depth=27.+z*27.;
      vec3 colour=vec3(.81,.78,.71);
      float thick=.32+1.1*w;
      if(victory){
        colour=.51+.48*cos(k*51.+vec3(.1,2.23,4.27));
        if(w>.35){
          float flight=max(0.,t-.11-f*.22);
          float path=1.-exp(-2.84*flight);
          angle=2.52+k*1.67;
          if(k<.22)angle=-1.4+k*9.;
          float travel=(.25+.75*z)*(mode==8.?835.:606.);
          place=vec2(674,178)+vec2(cos(angle),.58*sin(angle))*path*travel;
          place.y+=flight*flight*69.-56.*flight;
          angle+=.47*flight;
          depth-=19.*path;
          lengthwise=2.4+(1.-path)*42.*z;
          thick=1.+1.8*w;
          alpha=smoothstep(0.,.16,flight)*(1.-smoothstep(.56,1.37,flight));
        }else{
          place.x+=age*89.+sin(spin*.71)*19.;
          alpha*=.76*smoothstep(.36,1.8,t);
          thick*=1.8;
        }
        alpha*=smoothstep(53.,101.,length(place-vec2(404,88)));
      }else if(mode<4.){
        if(fall&&w>.52){
          float a=max(0.,t-.24*f);
          place=vec2(778.+(k-.5)*369.,311.+63.*z);
          place+=vec2(97.*(k-.54)*a,171.*a*a-57.*z*a);
          alpha=smoothstep(0.,.29,a)*(1.-smoothstep(.72,1.23,a));
          thick*=1.96;lengthwise*=1.72;
          colour=vec3(.19+.56*k);
        }else{
          place.x+=sin(spin*.32)*29.-66.*age;
          alpha*=.56;
          if(fury&&w>.68)colour=vec3(1.,.41,.08);
          if(fall)colour*=.43;
          alpha*=smoothstep(98.,173.,length(place-(fall?vec2(237,139):vec2(464,134))));
        }
      }else{
        place.y=size.y-place.y;
        place.x+=age*138.+sin(spin*.38)*31.;
        angle=-.86+.29*sin(spin);
        colour=vec3(1.,.4,.055);
        alpha*=.84*smoothstep(231.,421.,place.x);
        if(mode==9.){
          colour=vec3(.62,.59,.58);
          alpha*=.46*(1.-smoothstep(436.,608.,place.x));
        }
      }
      float turn=position.y*cos(spin)+position.z*sin(spin);
      vec2 local=vec2(position.x*lengthwise,turn*thick)*34./depth;
      vec2 q=place+mat2(cos(angle),sin(angle),-sin(angle),cos(angle))*local;
      pigment=vec4(colour*(.88+.14*turn),alpha*live*(1.-smoothstep(.79,.92,place.y/size.y)));
      gl_Position=projectionMatrix*viewMatrix*vec4((q-.5*size)*vec2(1.,-1.)*depth/720.,-depth,1.);
    }`,
    fragmentShader:'varying vec4 pigment;void main(){gl_FragColor=pigment;}',
  })
  const mesh=new T.Mesh(g,material)
  mesh.frustumCulled=false;mesh.renderOrder=2
  return mesh
}

export function create(canvas,options) {
  const scene=new T.Scene(), camera=new T.PerspectiveCamera(42,16/9,1,100)
  const u={matte:{value:null},layer:{value:0},size:{value:new T.Vector2()},art:{value:null}}
  for(const key of ['t','mode','live','enter','breath','gust','resolution'])u[key]={value:0}
  let renderer,mesh,runner,chips,active,queued,loading,requested,frame=0,last=0,time=0,slow=0
  let running=false,failed=false,dead=false,level=options.level??0
  const ease=x=>{x=T.MathUtils.clamp(x,0,1);return x*x*(3-2*x)}
  function quality(){
    const width=[1920,1600,1280,960][level]
    renderer.setSize(width,width*9/16,false)
    u.resolution.value=width
  }
  function stop(){ running=false; cancelAnimationFrame(frame); frame=last=0 }
  function fallback(){
    if(dead||failed)return
    failed=true;stop();options.fallback()
  }
  function error(e){console.error(e);fallback()}
  function setup(){
    if(options.webgl===false)return fallback()
    const gl=canvas.getContext('webgl2',{antialias:false,alpha:false,preserveDrawingBuffer:true})
    if(!gl)return fallback()
    renderer=new T.WebGLRenderer({canvas,context:gl})
    gl.disable(gl.DITHER)
    renderer.debug.onShaderError=(_,program,v,f)=>{throw Error(gl.getShaderInfoLog(v)+gl.getShaderInfoLog(f))}
    canvas.addEventListener('webglcontextlost',fallback)
    mesh=new T.Mesh(new T.PlaneGeometry(2,2,248,140),new T.ShaderMaterial({
      uniforms:u,vertexShader,fragmentShader,depthTest:false,depthWrite:false,side:T.DoubleSide,
    }))
    mesh.frustumCulled=false;scene.add(mesh)
    runner=new T.Mesh(new T.PlaneGeometry(2,2,48,48),new T.ShaderMaterial({
      uniforms:{...u,layer:{value:1}},vertexShader,fragmentShader,transparent:true,
      depthTest:false,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
    }))
    runner.frustumCulled=false;scene.add(runner)
    chips=fragments(u);scene.add(chips);quality()
  }
  const ready=Promise.resolve().then(()=>{if(!dead)setup()}).catch(error)
  function draw(s){
    if(!active||dead||failed)return
    time=s
    const m=acts.indexOf(active.name)
    const live=m<4?ease(s/.54):1
    const inhale=m===0||m===2?2.48:1.37
    u.t.value=s;u.live.value=live;u.enter.value=ease(s/1.08)
    u.breath.value=live*Math.sin(inhale*s+.51*Math.sin(s*.81)+.26*Math.sin(s*.39))
    u.gust.value=Math.sin(2.43*s+.78*Math.sin(s*.97))+.39*Math.sin(s*3.57)
    chips.visible=s>0
    runner.visible=(m===2||m===3)&&s>0
    renderer.render(scene,camera)
  }
  function loop(now){
    frame=0
    if(!running||dead||failed||!active)return
    const dt=last?(now-last)/1000:0;last=now
    slow=Math.max(0,slow+(dt>(level===3?1/17:.021)?2:-1))
    if(level<3&&slow>=8){level++;quality();slow=0}
    else if(slow>=24)return fallback()
    try{draw(time+Math.min(.1,dt))}catch(e){error(e);return}
    frame=requestAnimationFrame(loop)
  }
  function wake(){
    if(running&&active&&!frame&&!dead&&!failed)frame=requestAnimationFrame(loop)
  }
  function start(){running=true;return ready.then(wake)}

  // Preparation may overlap a still-loading entrance. Only an explicit
  // change of act can take ownership of the canvas away from that entrance.
  function prepare(name){
    const file=files[name]
    if(dead||failed||active?.file===file)return ready
    if(loading?.file===file)return loading.done
    if(queued?.file===file)return queued.done
    const job=queued={file,image:new Image()}
    job.image.src=options.url(file+'.webp')
    job.done=Promise.all([ready,job.image.decode()]).then(()=>{
      if(dead||failed)return
      job.decoded=true
      if(loading===job)show(requested,job)
    }).catch(e=>{if(loading===job||queued===job)error(e)})
    return job.done
  }
  function show(name,job){
    if(dead||failed)return
    if(job!==active){
      const art=new T.Texture(job.image)
      job.image=null
      art.flipY=false;art.generateMipmaps=false;art.minFilter=T.LinearFilter;art.needsUpdate=true
      u.art.value?.dispose();u.art.value=art
      active=job;loading=null
    }
    active.name=name
    const m=acts.indexOf(name)
    if(m===2||m===3||m===5){
      u.matte.value??=detailMatte(m===5,u.art.value.image)
    }else{
      u.matte.value?.dispose();u.matte.value=null
    }
    u.mode.value=m;u.size.value.set(m<4?960:836,m<4?540:470.25)
    camera.fov=360/Math.PI*Math.atan(u.size.value.y/1440)
    camera.updateProjectionMatrix()
    last=slow=0
    canvas.style.visibility=''
    draw(0);wake()
  }
  function act(name){
    if(dead||failed)return
    requested=name
    if(loading?.file===files[name])return
    if(active?.file===files[name]){
      try{show(name,active)}catch(e){error(e)}
      return
    }
    canvas.style.visibility='hidden'
    cancelAnimationFrame(frame);frame=0
    u.matte.value?.dispose();u.matte.value=null
    u.art.value?.dispose();u.art.value=active=null
    void prepare(name)
    loading=queued;queued=null
    if(loading.decoded){
      try{show(name,loading)}catch(e){error(e)}
    }
  }
  async function seek(s){
    stop();await ready
    if(!active)await loading?.done
    draw(Math.max(0,s))
  }
  function dispose(){
    dead=true;stop();canvas.removeEventListener('webglcontextlost',fallback)
    u.matte.value?.dispose();u.matte.value=null
    u.art.value?.dispose();u.art.value=active=loading=queued=null
    chips?.geometry.dispose();chips?.material.dispose()
    runner?.geometry.dispose();runner?.material.dispose()
    mesh?.geometry.dispose();mesh?.material.dispose();renderer?.dispose()
  }
  const api={ready,start,stop,seek,dispose,prepare,after:act}
  for(const name of acts.slice(4))api[name]=()=>act(name)
  return api
}
