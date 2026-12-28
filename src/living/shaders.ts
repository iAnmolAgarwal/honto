/** Drawn for the lantern festival (uKind 1) and the storm city (uKind 2). uMood is 0 while nobody knows, 1 after a safe landing and 2 after a fall. */
const NOISE = `
float h1(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}
vec3 hue(float h){return clamp(abs(fract(h+vec3(0.,.667,.333))*6.-3.)-1.,0.,1.);}
float fbm(vec2 p){return vn(p)*.55+vn(p*2.1+3.)*.29+vn(p*4.3+7.)*.16;}
`

/** The camera of the opening. `view` is the middle of what it sees, how close it is, and how far it leans. Everywhere else it sees the whole picture. */
export const CAMERA = `vec2 camera(vec2 v,vec4 view){ vec2 q=(v-.5)*vec2(1.778,1.); float c=cos(view.w), s=sin(view.w); return view.xy+vec2(q.x*c-q.y*s,q.x*s+q.y*c)/vec2(1.778,1.)/view.z; }`

export const VERTEX = `#version 300 es
out vec2 v; void main(){vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);v=vec2(p.x*.5+.5,.5-p.y*.5);gl_Position=vec4(p,0,1);}`

/** Picture places run from 0 to 1, across and down. */
export const FRAGMENT = `#version 300 es
precision highp float;
in vec2 v; out vec4 o;
uniform sampler2D uImage,uBones; uniform vec2 uScreen,uPicture,uFocus,uHit,uPush; uniform vec4 uView; uniform float uSince,uMany; uniform vec3 uLight,uLightColour;
uniform float uTime,uKind,uMood,uSway,uWind,uShimmer,uTexture,uGlow;
${NOISE}
${CAMERA}
// One sheet of rain: long thin streaks in slanted columns, each falling at its own time.
float rain(vec2 p,float columns,float speed,float len){
  p.x+=p.y*.13; float c=floor(p.x*columns); float r=h1(vec2(c,columns)); float x=abs(fract(p.x*columns)-.5-(r-.5)*.6);
  float y=fract(p.y*(.7+.5*r)-uTime*speed*(.8+.4*r)+r*17.); float on=step(.45,h1(vec2(c,floor(p.y*(.7+.5*r)-uTime*speed*(.8+.4*r)+r*17.))));
  return on*smoothstep(.09,.0,x)*smoothstep(1.-len,1.,y)*smoothstep(1.,.985,y);
}
void main(){
  vec2 seen=camera(v,uView);
  // The same crop as object-fit: cover
  float want=uScreen.x/uScreen.y, have=uPicture.x/uPicture.y; vec2 k=want>have?vec2(1.,have/want):vec2(want/have,1.); vec2 uv=uFocus+(seen-uFocus)*k;
  uv=(uv-.5)*(1.-2.2*uSway-.004)+.5;
  // A reveal: the camera is a little close and settles back once. No shake and no ripple, because fast moving edges flash.
  float reveal=step(.5,uMood);
  uv=uHit+(uv-uHit)*(1.-.028*reveal*exp(-uSince*1.1));
  vec2 from=(uv-uHit)*vec2(1.78,1.); float away=length(from); float ring=uSince*1.25;
  vec3 b=texture(uBones,uv).rgb;
  // The falling runner never lands: they drift among the rubble.
  if(uMood>1.5){vec2 q=(uv-vec2(.43,.76))/vec2(.10,.17); float m=exp(-dot(q,q)*1.1); uv.y+=(.004*sin(uTime*.9)+.03*exp(-uSince*1.3))*m; }
  vec2 sway=vec2(sin(uTime*.37),.45*sin(uTime*.29+1.3))*uSway;
  uv+=(sway+uPush)*(.35-b.r);
  // The far giant breathes. Its left and right do exactly the same.
  float chest=smoothstep(.75,.1,uv.y)*(1.-b.r*.6); uv.y+=sin(uTime*.7)*.0022*chest; 
  // Wind runs along loose cloth as a wave.
  float g=b.g; uv+=vec2(.35,1.)*uWind*g*sin(uv.x*34.+uTime*2.2+uv.y*11.)*1.2;
  vec3 c=texture(uImage,uv).rgb; float top=max(c.r,max(c.g,c.b)), low=min(c.r,min(c.g,c.b)), sat=top-low;
  vec2 px=v*uScreen;

  {
    // Lamps and windows: only what is already bright breathes, each patch in its own slow time. The patches flow into each other, so no edge shows.
    float r=vn(uv*(uKind>1.5?vec2(64.,40.):vec2(34.,22.))); float beat=.5+.5*sin(uTime*(uKind>1.5?1.1:1.4)+r*6.5);
    float lamp=smoothstep(.42,.8,top)*smoothstep(.08,.3,sat+(uKind>1.5?.12:0.))*(1.-smoothstep(.55,.85,b.r))*(1.-smoothstep(.1,.5,b.b));
    if(uMood>1.5) lamp=0.;
    if(uMood>.5) lamp*=smoothstep(1.6,3.2,uSince); // not while the wave of colour passes
    float many=uMood>.5&&uMood<1.5?1.35:1.; c*=1.+lamp*uShimmer*many*(beat-.55);
    // A soft halo around lamps, from the picture made blurry.
    vec3 h=vec3(0); for(int i=0;i<8;i++){float a=float(i)*.785+.3; vec3 s=texture(uImage,uv+vec2(cos(a),sin(a)*1.78)*.011).rgb; float t=max(s.r,max(s.g,s.b)); h+=s*smoothstep(.55,.95,t);} c+=h/8.*(uMood>1.5?.0:.16)*(.75+.25*sin(uTime*.8));
  }
  // Mist drifts in the dark parts, never over the drawing.
  if(reveal>.5){
    // Safe: colour arrives as a wave from the place where the runner landed. Fallen: the one burning colour floods out from the blow.
    float an=atan(from.y,from.x); float come=smoothstep(-.05,.34,ring*1.15-away-.12*vn(vec2(an*5.,1.))); float t=dot(c,vec3(.3,.59,.11));
    if(uMany>.5){ // lamps only: bright, warm and not the face, the runner or the paint around them
      vec2 r=(uv-vec2(.80,.72))/vec2(.17,.15), fist=(uv-vec2(.225,.56))/vec2(.125,.24), hand=(uv-vec2(.83,.40))/vec2(.17,.15);
      float lamp=smoothstep(.34,.62,top)*smoothstep(.22,.45,sat)*(1.-smoothstep(.05,.3,b.b))*smoothstep(.7,1.4,dot(r,r))*smoothstep(.8,1.3,dot(fist,fist))*smoothstep(.8,1.3,dot(hand,hand))*smoothstep(.0,.12,c.r-c.b)*smoothstep(.70,.62,uv.y)*smoothstep(.09,.17,uv.y);
      // Broad bands, one colour flowing into the next along the arms, like the paint in the drawing.
      float band=vn(uv*vec2(7.,5.)+3.)*1.5+uv.x*.9+uTime*.012; vec3 h=hue(band); c=mix(c,mix(vec3(1.),h,.62)*top*1.12,lamp*.85);
    }
    c=mix(vec3(t)*(uMood<1.5?.68:.5),c,come);
  }
  float dark=smoothstep(.34,.02,top)*(1.-b.r*.7)*smoothstep(.25,.75,uv.y);
  float mist=fbm(vec2(uv.x*3.2-uTime*.035,uv.y*5.+uTime*.012)); vec3 mc=uKind<1.5?vec3(.52,.36,.62):vec3(.2,.52,.6); if(uMood>1.5) mc=c; c+=mc*dark*smoothstep(.45,.85,mist)*.2;

  if(uKind>1.5){
    float d=rain(v*vec2(1.78,1.),58.,1.9,.42)*.34+rain(v*vec2(1.78,1.)+.37,34.,2.5,.5)*.36+rain(v*vec2(1.78,1.)+.71,17.,3.1,.6)*.2;
    vec3 rc=uMood>1.5?vec3(1.,.78,.76):vec3(.72,.92,1.); c+=rc*d*.38*(1.-.4*top);
    // Lightning is only a slow glow of the clouds, the same on both sides.
    float sky=smoothstep(.62,.0,v.y)*(.55+.45*fbm(vec2(abs(v.x-.5)*5.,v.y*4.+2.))); c+=vec3(.55,.82,1.)*uGlow*sky*(.35+.65*(1.-top));
    // Wet roofs catch it.
    c+=vec3(.4,.8,.95)*uGlow*.35*smoothstep(.55,.9,v.y)*top;
  }
  if(uLight.z>0.){
    vec2 q=(uv-uLight.xy)*vec2(1.78,1.); float l=exp(-dot(q,q)/(uLight.z*uLight.z*.32)); float t=dot(c,vec3(.3,.59,.11));
    float beat=.92+.08*sin(uTime*2.1); vec3 lit=uLightColour*t*1.25+uLightColour*.12*beat; lit=mix(lit,vec3(1.),smoothstep(.86,1.,t)*.75); c=mix(c,lit,l*.92);
  }
  // Paper grain that changes eight times a second, like drawings on film. It is far too faint to flicker.
  c+=(h1(floor(px/1.5)+floor(uTime*8.)*17.)-.5)*uTexture*.7;
  if(uKind<1.5) c*=1.-.035*vn(px*vec2(.02,.35));
  if(uKind>1.5) c*=1.-.03*step(.5,fract(px.y/3.));
  o=vec4(c,1.);
}`

/** Small things in the air. Every one has a twin on the other side, so the two towers stay equal. */
export const SPECK_VERTEX = `#version 300 es
precision highp float;
out vec2 q; out float seed; out float alpha; flat out float big;
uniform vec2 uScreen; uniform float uTime,uKind,uMood,uClose,uSince;
float h(float n){return fract(sin(n*127.1+311.7)*43758.5453);}
void main(){
  float n=float(gl_InstanceID); float pair=floor(n*.5), side=mod(n,2.)*2.-1.; seed=h(pair+3.); float r=h(pair+9.7), s=h(pair+21.3);
  // Lantern world: the first sixteen are paper lanterns that rise beside the giant. The rest are embers.
  big=(uKind<1.5&&n<16.&&uMood<.5&&uClose<.5)?1.:0.;
  float speed=big>.5?.008+.007*r:(uMood>1.5?.045+.05*r:.025+.03*r); float life=fract(uTime*speed+s);
  float x=.5+side*(big>.5?mix(.2,.49,seed)+side*.012*r:mix(.04,.52,seed)); x+=(big>.5?.012:.03)*sin(uTime*(.3+r*.5)+s*20.)*side;
  float y=1.08-life*1.2;
  float size=big>.5?mix(.010,.027,r*r):mix(.0022,.0058,r)*(uMood>1.5?1.5:1.);
  alpha=smoothstep(0.,.12,life)*smoothstep(1.,.75,life)*(big>.5?.95:.5);
  // Confetti comes only after the wave of colour has passed, so the two never add up to a flicker.
  if(uMood>.5) alpha*=smoothstep(1.4,3.,uSince); 
  vec2 c=vec2(gl_VertexID%2,gl_VertexID/2)*2.-1.; q=c; vec2 a=vec2(size,size*(big>.5?1.3:1.))*vec2(uScreen.y/uScreen.x,1.)*(big>.5?2.2:2.4);
  float tilt=big>.5?.12*sin(uTime*.6+s*9.):uTime*.8+s*6.; vec2 m=vec2(c.x*cos(tilt)-c.y*sin(tilt),c.x*sin(tilt)+c.y*cos(tilt));
  gl_Position=vec4((x*2.-1.)+m.x*a.x,1.-y*2.+m.y*a.y,0,1);
}`

export const SPECK_FRAGMENT = `#version 300 es
precision highp float;
in vec2 q; in float seed; in float alpha; flat in float big; out vec4 o;
uniform vec3 uOne,uTwo; uniform float uTime,uMood;
vec3 hue(float h){return clamp(abs(fract(h+vec3(0.,.667,.333))*6.-3.)-1.,0.,1.);}
void main(){
  vec3 c=mix(uOne,uTwo,seed);
  if(big>.5){
    vec2 p=q*2.2; float w=.86*sqrt(max(0.,1.-p.y*p.y*.62)); float body=smoothstep(.06,-.06,abs(p.x)-w)*smoothstep(1.06,1.,abs(p.y));
    float ribs=.82+.18*smoothstep(.0,.35,abs(fract(p.y*3.5+.5)-.5)); float core=exp(-dot(p-vec2(0,-.3),p-vec2(0,-.3))*1.1); float cap=smoothstep(.06,-.02,abs(p.x)-.42)*smoothstep(.05,.0,abs(abs(p.y)-1.04)-.08);
    if(uMood>.5) c=mix(c,hue(seed*7.),.75);
    float glow=exp(-dot(q,q)*3.6)*.42*(1.-max(body,cap))*smoothstep(1.,.7,length(q)); c*=vec3(1.,.8,.62); vec3 k=c*(.34+.8*core)*ribs+vec3(1.,.8,.45)*core*.32; float a=max(body,cap); k=mix(k,vec3(.12,.04,.06),cap*(1.-body*.6));
    o=vec4(k*a+c*glow,a*.96+glow*.25)*alpha; return;
  }
  if(uMood>.5&&uMood<1.5) c=mix(vec3(1.),hue(seed*7.),.8);
  float d=abs(q.x)*1.7+abs(q.y); float spark=smoothstep(.55,.3,d); float glow=exp(-dot(q,q)*5.)*.4*smoothstep(1.,.6,length(q));
  bool black=dot(c,vec3(.33))<.2; o=vec4(c*spark+(black?vec3(0):c*glow),spark+(black?0.:glow*.2))*alpha;
}`
