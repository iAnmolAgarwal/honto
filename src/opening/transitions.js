// Anime cuts between any two pictures. Every one is a pure function of p (0 = first picture, 1 = second picture).
//   const cuts = makeTransitions(renderer);
//   cuts.draw('T1', picA, picB, p, { dir: [1, 0], focus: [.5, .5], seed: 1, calm: false, target: null });
// picA and picB are three.js textures: cuts.texture(imageOrCanvasOrVideo), or renderTarget.texture for a live scene.
import * as THREE from 'three';

export const TRANSITIONS = {
  T1: { name: 'Whip', frames: 9, says: 'The camera whips: the light smears, a trace of the outline and the colour stay' },
  T2: { name: 'Brush', frames: 15, says: 'Three wet brush strokes paint over the picture' },
  T3: { name: 'Cloth', frames: 13, says: 'A torn cloth flies past the lens' },
  T4: { name: 'Torn paper', frames: 18, says: 'The picture rips down the middle' },
  T5: { name: 'Rush', frames: 12, says: 'We dive in, and the speed lines become the next picture' },
};
export const CALM_FRAMES = 20;
/** While p is below the first number only the first picture is on the screen, above the second only the second one. Calculated from the shaders below, for the 16:9 opening. */
const ALONE = { T1: [.35, .69], T2: [.26, 1], T3: [.24, .69], T4: [.20, 1], T5: [.25, .74] };
export const seen = (id, p, calm = false) => p <= 0 ? [true, false] : p >= 1 ? [false, true] : calm ? [true, true] : [p < ALONE[id][1], p > ALONE[id][0]];
export const seconds = (id, calm = false) => (calm ? CALM_FRAMES : TRANSITIONS[id].frames) / 24;

const HEAD = `
varying vec2 v; uniform sampler2D A,B; uniform float p,seed,asp; uniform vec2 dir,foc; uniform vec3 cloth; uniform float soft;
float h1(vec2 q){q=fract(q*vec2(123.34,456.21));q+=dot(q,q+45.32);return fract(q.x*q.y);}
float vn(vec2 q){vec2 i=floor(q),f=fract(q);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}
float lj(float x,float s){float i=floor(x),f=fract(x);return mix(h1(vec2(i,s)),h1(vec2(i+1.,s)),f);}
float fbm(vec2 q){return vn(q)*.55+vn(q*2.1+3.)*.28+vn(q*4.3+7.)*.17;}
float ring(float a,float n,float s){float x=a*n;float i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(h1(vec2(mod(i,n),s)),h1(vec2(mod(i+1.,n),s)),f);}
vec2 mir(vec2 u){return 1.-abs(1.-mod(u,2.));}
vec3 a_(vec2 u){return texture2D(A,mir(u)).rgb;} vec3 b_(vec2 u){return texture2D(B,mir(u)).rgb;}
float lum(vec3 c){return max(max(c.r,c.g),c.b);} float S(float a,float b,float x){return smoothstep(a,b,x);}
`;
const BODY = {
T1: `uniform sampler2D As,Bs; // small smoothed copies, only for tracing one clean outline
  float cub(sampler2D t,vec2 u){ u=mir(u)*vec2(192.,108.)-.5; vec2 f=fract(u); u-=f; vec2 w0=(1.-f)*(1.-f)*(1.-f)/6., w1=(4.-6.*f*f+3.*f*f*f)/6., w3=f*f*f/6., w2=1.-w0-w1-w3; vec2 g0=w0+w1, g1=w2+w3; vec4 h=vec4(u-.5+w1/g0+0.,u+1.5+w3/g1)/vec4(192.,108.,192.,108.);
    return g0.y*(g0.x*texture2D(t,h.xy).r+g1.x*texture2D(t,h.zy).r)+g1.y*(g0.x*texture2D(t,h.xw).r+g1.x*texture2D(t,h.zw).r); }
  float line_(sampler2D t,vec2 u){ float l=cub(t,u); vec2 e=vec2(.0008,0.); float g=length(vec2(cub(t,u+e.xy)-l,(cub(t,u+e.yx*asp)-l)))/.0008+1e-3; return S(.00150,.00085,abs(l-.36)/g)*S(6.,11.,g); }
  float hue(vec3 c){ return S(.22,.40,lum(c)-min(min(c.r,c.g),c.b)); }
  void main(){ // the smear is the picture's own light, dragged by the camera; a thin outline and the one colour survive it
  vec2 n=vec2(-dir.y,dir.x); float ac=dot((v-.5)*vec2(asp,1.),n); float x=p*2.; float hair=lj(ac*150.,seed+2.), row=vn(vec2(ac*26.,seed))*.5+hair*.5; float m=S(row*.30+.35,row*.30+.39,p);
  float go=p<.5?.42*x*x*x:.42, come=p>.5?.42*pow(2.-x,3.):.42; float bell=exp(-pow((p-.5)/.21,2.)); if(p<.02||p>.98)bell=0.; float L=.42*bell*(.55+.9*hair)*(1.+soft);
  float j=h1(gl_FragCoord.xy); vec3 ca=vec3(0),cb=vec3(0),pa=vec3(0),pb=vec3(0),ha=vec3(0),hb=vec3(0); float wa=0.,wb=0.;
  float strand=S(.53,.60,vn(vec2(ac*95.,dot(v,dir)*1.3+seed)))*S(.10,.40,bell), half_=S(.40,.60,p); // most pixels show one picture, and most have no strand of colour: only what is seen is read
  for(int i=0;i<30;i++){ float k=(float(i)+j)/30.-.5; float t=1.-abs(k)*1.7;
    if(m<1.){ vec3 a=a_(v+dir*(go+k*L)); ca+=a; pa=max(pa,a*t); } if(m>0.){ vec3 b=b_(v+dir*(-come+k*L)); cb+=b; pb=max(pb,b*t); }
    if(strand>0.){ if(half_<1.){ vec3 a2=a_(v+dir*(go*.5+k*1.5*bell)); float qa=hue(a2)*t; if(qa>wa){wa=qa;ha=a2;} } if(half_>0.){ vec3 b2=b_(v+dir*(-come*.5+k*1.5*bell)); float qb=hue(b2)*t; if(qb>wb){wb=qb;hb=b2;} } } }
  ca=mix(ca/30.,pa,.40*bell*(1.-soft)); cb=mix(cb/30.,pb,.40*bell*(1.-soft)); vec3 c=mix(ca,cb,m); c*=mix(1.,.45+.75*S(.25,.75,hair),bell*.75*(1.-.8*soft))*(1.-.7*soft*bell);
  float w=mix(wa,wb,half_)*strand; c=mix(c,mix(ha,hb,half_),w*.90*(1.-soft));
  if(soft<=0.){ float ol=line_(As,v+dir*go*.30)*S(.06,.25,p)*(1.-S(.48,.66,p)), ol2=line_(Bs,v-dir*come*.30)*S(.42,.58,p)*(1.-S(.70,.88,p)); float broken=S(.50,.72,vn(vec2(ac*5.+seed,dot(v,dir)*2.2))); c=mix(c,vec3(.94),max(ol,ol2)*.30*broken); } gl_FragColor=vec4(c,1.); }`,
T2: `void main(){ vec3 c=a_(v); float an=-.13; vec2 q=(v-.5)*vec2(asp,1.); q=mat2(cos(an),-sin(an),sin(an),cos(an))*q;
  for(int i=0;i<3;i++){ float fi=float(i); float sg=(i==1?-1.:1.)*(dir.x<0.?-1.:1.); float y0=.40-.40*fi; float y=q.y-y0; float x=(q.x*sg)/(asp*1.16)+.5; y+=.05*sin(x*3.1+fi*2.); if(abs(y)>.33) continue;
    float br=vn(vec2(y*46.+fi*31.,seed+x*1.3)), fine=vn(vec2(y*170.+fi*17.,seed+x*3.)); float hh=.275+.05*(vn(vec2(x*5.,fi+seed))-.5)+.03*(vn(vec2(x*40.,fi*7.))-.5); float side=S(hh+.012*(br-.4),hh-.010+.012*(br-.4),abs(y)); if(side<=0.) continue;
    float t=(p-.17*fi)/.66; float F=pow(clamp(t/.55,0.,1.),1.6)*1.5-.12, Z=pow(clamp((t-.40)/.60,0.,1.),1.4)*1.62-.12; float curve=.16*(1.-pow(abs(y)/.30,2.));
    float lead=x-curve+br*.13+fine*.05, tail=x-curve*.6+br*.38+fine*.14; float fr=S(F+.0015,F-.0015,lead)*side; if(fr>0.){ vec3 was=c; vec3 ink=vec3(.018+.05*S(.62,.9,fine)*S(F-.5,F,lead)); float wet=S(F-.018,F-.006,lead)*S(.45,.6,br); ink+=wet*.35; c=mix(was,mix(ink,b_(v),S(Z+.012,Z-.012,tail)),fr); } }
  c=mix(c,b_(v),S(.95,1.,p)); gl_FragColor=vec4(c,1.); }`,
T3: `void main(){ float sg=dir.x<0.?-1.:1.; vec2 q=(v-.5)*vec2(asp,1.); q.x*=sg; float lift=q.y+.16*q.x; float X=q.x/asp+.5; float go=-.55+p*2.95;
  float wave=.07*sin(lift*4.+p*9.+seed); float lead=go+wave-.55*lift*lift+.20*(lj(lift*4.5+3.,seed)-.5)+.09*(lj(lift*17.,seed+1.)-.5)+.03*(lj(lift*60.,seed+6.)-.5);
  float to=lj(lift*5.5+seed,2.),t2=lj(lift*21.+seed,5.),t3=lj(lift*75.,9.); float trail=go-.80+wave*1.3+.62*(to-.5)+.30*(t2-.5)+.10*(t3-.5);
  float sh=S(lead+.10,lead,X); vec3 c; if(X<trail){ c=b_(v+vec2(sg*.05*pow(1.-p,2.),0.)); c*=1.-.75*S(trail-.10,trail,X); }
  else if(X<lead){ float s=lead-X, k=.86; float bow=.10*sin(s*4.5+seed)+.16*(s-.3)*sin(lift*2.+seed);
    for(int n=0;n<3;n++){ float N=n==0?5.5:n==1?13.:31.; float y=(lift+bow*(1.+.25*float(n)))*N+float(n)*3.7; float id=floor(y), a=h1(vec2(id,seed+float(n))), b=h1(vec2(id,seed+9.+float(n))); float x=(s-a*.55)/(.22+.55*b); float pr=x>0.&&x<1.?pow(x,.55)*pow(1.-x,.35)*1.35:0.; float th=(n==0?.40:n==1?.27:.20)*pr*(.35+.65*b); float o=fract(y)-.5+(n==0?.20:.10)*(vn(vec2(s*(n==0?26.:14.),id*7.))-.5);
      float hat=S(.55,.45,abs(fract((s*asp+lift*.8)*58.)-.5)*2.); k=mix(k,.05,S(th,th-.04,abs(o))); if(n==0) k=min(k,mix(.86,.10,hat*S(th+.16,th+.10,abs(o-.10))*step(.02,pr))); }
    float ed=min(s,X-trail); k=mix(.02,k,S(.004,.010,ed)); c=vec3(k)*cloth; }
  else c=a_(v)*(1.-.75*sh);
  gl_FragColor=vec4(c,1.); }`,
T4: `float jag(float y){ return .5+.13*(lj(y*3.3,seed)-.5)+.050*(lj(y*13.,seed+2.)-.5)+.014*(lj(y*61.,seed+5.)-.5); }
  void main(){ float grow=S(0.,.24,p); float o=clamp((p-.20)/.80,0.,1.); float d=.78*o*o*(1.6-.6*o); vec2 bq=(v-.5)*(1.-.10*pow(1.-o,2.))+.5; float shade=1.; bool hit=false; vec3 paper=vec3(0);
    for(int i=0;i<2;i++){ float s=i==0?-1.:1.; float r=s*-.30*o*o; vec2 piv=vec2((.5+s*.35)*asp,-.10); vec2 q=v*vec2(asp,1.)-vec2(s*d*asp,-.10*o*o)-piv; q=mat2(cos(r),-sin(r),sin(r),cos(r))*q+piv; q.x/=asp; float e=(q.x-jag(q.y))*s; float inq=step(q.y,1.)*step(-.002,q.x)*step(q.x,1.002);
      float w=(.003+.015*lj(q.y*23.,seed+s)*lj(q.y*7.,seed+s+4.)+.004*lj(q.y*90.,seed))*S(0.,.3,p)*step(1.-q.y,grow*1.02); if(e>0.&&inq>0.){ hit=true; paper=a_(q); float fib=vn(vec2(q.y*160.,q.x*220.)); if(e<w){ paper=vec3(.80+.16*fib); paper*=1.-.5*S(w*.75,w,e); } else paper*=1.-.35*S(w+.03,w,e)*S(0.,.2,p); } else { float dist=-e; shade*=1.-.75*S(.09,.0,dist)*step(.01,o); } }
    vec3 c=hit?paper:b_(bq)*shade; c=mix(c,b_(v),S(.97,1.,p)); gl_FragColor=vec4(c,1.); }`,
T5: `void main(){ vec2 q=v-foc; float an=atan(q.y,q.x*asp)/6.28318+.5, r=length(q*vec2(asp,1.)); float za=1./(1.+6.*pow(p/.6,3.)), o=1.-S(.40,1.,p), zb=1.-.42*o*o*o; float j=h1(gl_FragCoord.xy);
  float L=.55*S(.05,.5,p)*(1.-S(.55,.95,p)); vec3 ca=vec3(0),cb=vec3(0);
  float w=ring(an,170.,seed)*.55+ring(an,47.,seed+3.)*.45; float m=S(w*.36+.30,w*.36+.36,p+.10*(r-.5)*(1.-p));
  for(int i=0;i<16;i++){ float k=1.-L*(float(i)+j)/16.; if(m<1.) ca+=a_(foc+q*za*k); if(m>0.) cb+=b_(foc+q*zb*k); } vec3 c=mix(ca,cb,m)/16.; c*=1.-.75*soft*S(.05,.35,p)*(1.-S(.55,.95,p));
  float amt=S(.08,.45,p)*(1.-S(.60,.95,p))*(1.-.8*soft); float tw=floor(p*8.)*(1.-soft); float l1=ring(an,210.,seed+tw),l2=ring(an,120.,seed+20.+tw); float inn=mix(.75,.10,amt); float reach=S(inn,inn+.30,r+.25*l2); c=mix(c,vec3(.015),S(.58,.64,l1)*reach*amt*(1.-.4*soft)); c=mix(c,vec3(mix(.90,.40,soft)),S(.86,.90,l2)*reach*amt); gl_FragColor=vec4(c,1.); }`,
SMALL: `void main(){ float s=0.; for(int y=-4;y<=4;y++)for(int x=-4;x<=4;x++){ vec2 o=vec2(float(x),float(y)); float w=1.; s+=lum(texture2D(A,mir(v+o*vec2(1./560.,1./315.))).rgb)*w; } gl_FragColor=vec4(s/81.); }`,
BLUR: `void main(){ float s=0.,q=0.; for(int y=-3;y<=3;y++)for(int x=-3;x<=3;x++){ vec2 o=vec2(float(x),float(y)); float w=exp(-dot(o,o)/3.6); s+=texture2D(A,mir(v+o/vec2(192.,108.))).r*w; q+=w; } gl_FragColor=vec4(s/q); }`,
PLAIN: `void main(){ gl_FragColor=vec4((p<.5?texture2D(A,v):texture2D(B,v)).rgb,1.); }`,
CALM: `void main(){ float n=fbm(v*vec2(asp,1.)*2.4+seed); float t=p*1.5-.25; gl_FragColor=vec4(mix(a_(v),b_(v),S(n-.25,n+.25,t)),1.); }`,
};

export function makeTransitions(renderer) {
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), scene = new THREE.Scene(), mats = {};
  const u = { A: { value: null }, B: { value: null }, p: { value: 0 }, seed: { value: 1 }, asp: { value: 16 / 9 }, dir: { value: new THREE.Vector2(1, 0) }, foc: { value: new THREE.Vector2(.5, .5) }, cloth: { value: new THREE.Vector3(1, 1, 1) }, soft: { value: 0 }, As: { value: null }, Bs: { value: null } };
  const small = () => new THREE.WebGLRenderTarget(192, 108, { type: THREE.HalfFloatType, depthBuffer: false }), tmp = small(), As = small(), Bs = small();
  const pass = (id, src, to) => { u.A.value = src; quad.material = mat(id); renderer.setRenderTarget(to); renderer.render(scene, cam); };
  const mat = id => mats[id] ||= new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: u, vertexShader: 'varying vec2 v; void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: HEAD + BODY[id] });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat('T1')); quad.frustumCulled = false; scene.add(quad);
  return {
    texture(src) { const t = src.tagName === 'VIDEO' ? new THREE.VideoTexture(src) : new THREE.Texture(src); t.colorSpace = THREE.NoColorSpace; t.minFilter = THREE.LinearFilter; t.generateMipmaps = false; t.needsUpdate = true; return t; },
    draw(id, a, b, p, { dir = [1, 0], focus = [.5, .5], seed = 1, calm = false, aspect = 16 / 9, target = null, cloth = [1, 1, 1], soft = 0 } = {}) {
      u.A.value = a; u.B.value = b; u.p.value = Math.min(1, Math.max(0, p)); u.seed.value = seed; u.asp.value = aspect; u.dir.value.set(...dir); u.foc.value.set(...focus); u.cloth.value.set(...cloth); u.soft.value = soft;
      if (id === 'T1' && !calm && soft <= 0 && p > 0 && p < 1) { pass('SMALL', a, tmp); pass('BLUR', tmp.texture, As); pass('SMALL', b, tmp); pass('BLUR', tmp.texture, Bs); u.A.value = a; u.As.value = As.texture; u.Bs.value = Bs.texture; }
      quad.material = mat(p <= 0 || p >= 1 ? 'PLAIN' : calm ? 'CALM' : id); renderer.setRenderTarget(target); renderer.render(scene, cam); renderer.setRenderTarget(null);
    },
    /** Compiles the shaders of all cuts in the background. */
    compile() { const all = new THREE.Scene(); for (const id of Object.keys(BODY)) all.add(new THREE.Mesh(quad.geometry, mat(id))); return renderer.compileAsync(all, cam); },
  };
}
