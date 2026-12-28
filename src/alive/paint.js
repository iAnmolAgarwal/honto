// Coordinates remain in the source illustrator's 2000 x 622 space.
export const face='M1118 -10 L1126 67 Q1120 128 1139 198 Q1141 232 1172 269 L1200 307 1234 349 1265 381 Q1282 397 1317 383 L1343 366 1381 330 1411 295 1430 257 1468 216 1509 174 1532 109 1570 -10Z'
export const people=[
'M1054 420 L1068 394 Q1078 389 1082 402 L1076 413 1100 427 1131 414 Q1139 410 1145 427 L1171 445 1186 464 1153 450 1113 458 1071 447 1042 430Z',
'M890 278 L912 260 939 277 969 309 983 304 1001 338 1010 360 990 351 977 359 948 349 936 310Z',
'M1474 399 L1483 347 1488 341 1493 347 1490 358 1495 336 Q1500 327 1509 341 L1508 352 1522 363 1537 354 1524 375 1506 372 1503 396 1492 413Z'
]
export const vertex=`
varying vec2 pt;
uniform float kind,t,breath,lean,jaw,blink,reach,dip;
float bell(vec2 a,vec2 size){vec2 d=(pt-a)/size;return exp(-dot(d,d));}
void main(){
  pt=position.xy;
  float x=pt.x,y=pt.y;
  float head=bell(vec2(1310,160),vec2(295,255));
  float shoulder=bell(vec2(945,270),vec2(345,244))+bell(vec2(1630,338),vec2(272,210));
  float crowd=bell(vec2(1290,399),vec2(460,167));
  float nearBody=shoulder+.46*crowd;
  float edge=smoothstep(0.,90.,min(y,622.-y));
  float d=71.-22.*nearBody-22.*head-19.*bell(vec2(1240,540),vec2(315,68));
  vec2 pos=pt;
  if(kind==1.||kind>=5.){
    d=39.-5.*head-3.*bell(vec2(1307,239),vec2(53,96))-1.5*bell(vec2(1402,215),vec2(74,46));
    if(kind>=6.){
      float k=smoothstep(1410.,1710.,x)*smoothstep(0.,18.,y);
      pos.y+=k*(9.*sin(t*1.64-x*.023+kind)+4.*sin(t*2.57-x*.04));
      d-=k*2.;
    }
    float chin=smoothstep(306.,353.,y);
    pos.y+=jaw*4.*chin;
    pos.y+=blink*2.6*bell(vec2(1210,147),vec2(53,14));
    pos.y+=edge*(4.8*breath+3.3*sin(t*.91)+dip*6.);
    pos.x+=edge*(3.7*sin(t*.62)+lean* -6.);
    float push=lean*2.45+.45*breath*edge;
    pos+=(pt-vec2(1320,182))*push/d;
    d-=push;
  }else{
    float wave=sin(t*1.27+x*.011+y*.003)+.44*sin(t*2.04-x*.015);
    pos.y-=edge*(breath*nearBody*7.+crowd*wave*3.+lean*shoulder*4.);
    pos.x+=edge*nearBody*(x-1300.)*.009*breath;
    pos.y+=edge*wave*(bell(vec2(859,93),vec2(133,72))*9.+bell(vec2(1660,112),vec2(150,80))*12.);
    d-=2.*nearBody*breath;
    if(kind>1.5){
      d-=6.;
      pos.y-=reach*6.;
      pos.x+=reach*2.;
    }
  }
  vec2 center=vec2(1178.84444,311.);
  gl_Position=projectionMatrix*viewMatrix*vec4((pos-center)*vec2(1.,-1.)*d/840.,-d,1.);
}`
export const fragment=`
varying vec2 pt;
uniform sampler2D art,hot,last,trace;
uniform vec4 rect;
uniform float kind,t,mixTime,gaze,blink,jaw,lean,crack,joinPower;
uniform vec3 tint;
uniform vec2 spark;
vec4 paper(vec2 r){return texture2D(art,(r-rect.xy)/rect.zw);}
float spot(vec2 delta,vec2 size){vec2 g=delta/size;return exp(-dot(g,g));}
vec2 gas(vec2 uv){return mix(texture2D(last,uv).ba,texture2D(hot,uv).ba,mixTime);}
void main(){
  vec2 r=pt;
  vec2 e=r-vec2(1434.,145.);
  float x=r.x,y=r.y;
  float seam=0.,gap=0.;
  if(kind==1.){
    float axis=texture2D(trace,vec2(.5,y/390.)).r;
    float offset=x-axis;
    float split=crack*smoothstep(0.,12.,390.-y);
    seam=(1.-smoothstep(.23,1.8+.38*sin(y*.42),abs(offset)))*split*(.68+.2*sin(y*.19)+.12*sin(y*.87));
    r.x-=clamp(offset,-1.,1.)*split*1.12*(1.-smoothstep(2.,42.,abs(offset)));
    // Hinge between the actual two arcs of teeth. Uncover dark mouth inside.
    float mouth=spot(r-vec2(1351,312),vec2(45,35));
    float lineY=308.4-.0041*pow(max(0.,x-1321.),2.);
    float opening=mouth*jaw*3.15*(1.-smoothstep(1374.,1385.,x))*smoothstep(1298.,1310.,x);
    gap=1.-smoothstep(max(0.,opening-.42),opening+.15,abs(y-lineY));
    gap*=smoothstep(0.,.5,opening);
    r.y+=clamp(lineY-y,-opening,opening);
    r.y-=blink*spot(e,vec2(34,19))*max(0.,8.-.45*(e.y+.26*e.x));
  }
  vec4 col=paper(r);
  if(col.a<.008)discard;
  vec3 c=col.rgb;
  if(kind==1.||kind>=5.){
    c=mix(c,vec3(.087,.062,.058),gap);
    c+=vec3(.91,.27,.026)*seam*(1.-smoothstep(.11,.43,c.r));
    vec2 uv=(r-vec2(1360,190))/vec2(360,-240);
    float heat=(gas(uv+vec2(.04,.16)).y+gas(uv+vec2(-.08,.13)).y+gas(uv+vec2(.08,.11)).y)*.333;
    float reflected=.5*(gas(vec2(.29,.34)).x+gas(vec2(.38,.42)).x+
          gas(vec2(.26,.32)).x+gas(vec2(.33,.4)).x);
    float light=spot(e,vec2(105,101))*(.32+heat*1.12+.26*reflected)+
      spot(r-vec2(1363,284),vec2(54,59))*(.14+.24*reflected+.18*lean);
    float white=smoothstep(.09,.68,c.g);
    c+=light*white*vec3(.42,-.145,-.31);
    if(kind==1.&&abs(e.x)<40.&&abs(e.y)<23.){
      vec2 local=r-vec2(1432.,141.);
      float core=smoothstep(.12,.41,c.r-c.g);
      float fill=1.-smoothstep(.68,1.,length(local/vec2(6.,6.)));
      c=mix(c,vec3(1.,.34,.035),fill);
      c+=vec3(.14,.23,.085)*max(core,fill)*spot(e,vec2(24,14));
      vec2 pupil=local-vec2(-7.*gaze,2.*gaze);
      pupil.x+=pupil.y*.21;
      float radius=length(pupil/vec2(2.65-gaze*.75,5.1));
      c=mix(c,vec3(.085,.032,.016),1.-smoothstep(.8,1.15,radius));
    }
  }
  if(kind==5.){
    vec2 uv=(pt-vec2(1360,190))/vec2(360,-240);
    if(uv.x>0.&&uv.x<1.&&uv.y>0.&&uv.y<1.){
      vec2 s=gas(uv);
      float grain=fract(52.982*fract(dot(floor(pt*1.7),vec2(.06711,.00584))));
      float curlInk=.13*sin(pt.x*.54+pt.y*.41+t*4.)+.09*sin(pt.x*.26-pt.y*.71+t*6.);
      float den=(1.+curlInk)*s.x*(.88+.24*grain)*smoothstep(0.,.17,uv.y);
      den*=1.-.35*smoothstep(1450.,1510.,x);
      float flame=smoothstep(.105,.195,den);
      vec3 f=mix(vec3(.102,.065,.046),vec3(.83,.183,.014),smoothstep(.11,.21,s.y));
      f=mix(f,vec3(1.,.424,.06),smoothstep(.34,.41,s.y));
      f=mix(f,vec3(1.,.76,.35),smoothstep(.68,.9,s.y));
      float lid=smoothstep(-4.,4.,138.-.25*(x-1434.)-y);
      float veil=mix(1.,smoothstep(.045,.135,c.r),smoothstep(1480.,1540.,x)*.62);
      gl_FragColor=vec4(f,(flame*.55+.20*smoothstep(.05,.17,den))*lid*veil*(1.-.72*smoothstep(.17,.66,col.g)));return;
    }
  }
  if(kind==5.)discard;
  vec2 delta=pt-spark;
  float preserve=smoothstep(.54,1.,length(vec2(e.x,e.y+.25*e.x)/vec2(46.,25.)));
  c+=joinPower*tint*preserve*(.59*spot(delta,vec2(18,33))+.46*spot(delta,vec2(54,84))*smoothstep(.05,.7,c.r));
  gl_FragColor=vec4(c,col.a);
}`
