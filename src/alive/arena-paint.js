// Made by Astra in lab/arena3d.
export const vertex=`
varying vec2 pt;
uniform float kind,t,breath,lean,jaw,blink,grip,drop,rise,dust,motion,side,shock,press,curl0,curl1,curl2,curl3,curl4;
float oval(vec2 a,vec2 b){vec2 q=a/b;return exp(-dot(q,q));}
void main(){
 pt=position.xy;
 float x=pt.x,y=pt.y,a=abs(x-836.);
 vec2 p=pt;
 float d=66.;
 if(kind==0.||kind==1.){
   float reset=kind;
   float face=1.-smoothstep(166.,314.,length(vec2(a,(y-142.)*.86)));
   float shoulder=oval(vec2(a-425.,y-225.),vec2(325,175));
   float chest=oval(vec2(a-155.,y-375.),vec2(188,155));
   float edge=smoothstep(0.,100.,y)*(1.-smoothstep(390.-70.*reset,545.-135.*reset,y));
   float bodies=(shoulder+chest)*(1.-face);
   float lift=motion*(sin(t*1.52+a*.018+y*.007)+.47*sin(t*2.03-a*.013));
   float wind=motion*(sin(t*1.69)+.48*sin(t*2.61-a*.014));
   float hair=oval(vec2(a-339.,y-92.),vec2(157,65));
   d-=face*(27.+4.*oval(p-vec2(831,220),vec2(49,97)))+bodies*16.;
   p.y+=edge*(bodies*(-12.*breath+lift*5.+lean*7.)+hair*wind*11.);
   p.x+=smoothstep(0.,84.,836.-a)*(x-836.)*bodies*edge*.012*breath;
   float push=face*(3.6*lean-.96*breath*smoothstep(0.,95.,y));
   p+=(pt-vec2(836,102))*push/d;
   d-=push;
   p.y+=face*edge*(lean*14.-breath*9.+jaw*4.*smoothstep(276.,332.,y));
   p.y+=blink*oval(pt-vec2(761,165),vec2(49,16))*3.;
   // Keep the feet planted. A short gust travels down the loose tails.
   vec2 hood=mix(vec2(1067,591),vec2(836,465),reset);
   float runner=oval(pt-hood,vec2(106,119));
   float sleeve=oval(pt-mix(vec2(1155,764),vec2(940,602),reset),vec2(34,38));
   float tail=reset*oval(pt-vec2(1068,523),vec2(82,47))*smoothstep(916.,1060.,x);
   p.y+=motion*(runner*4.7*sin(2.*t+.45*sin(1.3*t))+sleeve*grip*3.);
   p.y+=tail*(wind*7.+motion*4.*sin(3.31*t+a*.039));
   p.x-=sign(x-836.)*sleeve*grip*2.;
   if(reset==0.)p.x-=14.*smoothstep(676.,804.,y)*oval(pt-vec2(1178,822),vec2(85,73));
   if(reset>0.){
     float gust=smoothstep(-.04,.14,shock)*(1.-smoothstep(.16,.77,shock));
     float hem=oval(pt-vec2(591,703),vec2(129,90));
     p.y-=gust*(hem*(39.+9.*sin(.045*x+shock*9.))+tail*26.);
     p.x-=gust*(hem*17.-tail*9.);
   }
   d-=runner*26.;
 }else if(kind==2.){
   float k=smoothstep(252.,492.,y);
   d=39.-k*12.;
   // Five rays from the wrist. Blend only between fingers, in the empty webbing.
   float finger=mix(curl0,curl1,smoothstep(84.,122.,x));
   finger=mix(finger,curl2,smoothstep(170.,218.,x));
   finger=mix(finger,curl3,smoothstep(273.,396.,x));
   finger=mix(finger,curl4,smoothstep(467.,530.,x));
   float joint=smoothstep(298.,442.,y);
   float tip=smoothstep(385.,530.,y);
   d-=finger*joint*3.;
   p.y+=drop+grip*12.-breath*(16.+k*7.)+press*44.;
   p.y+=finger*(joint*38.-tip*22.-12.*oval(vec2(0,y-318.),vec2(1,44)));
   p.x+=finger*(302.-x)*tip*.096;
   p.x-=grip*11.*(1.-joint);
   p.x+=(306.-x)*k*.068*grip;
   p+=(pt-vec2(306,290))*(.025*grip+.019*lean);
 }else if(kind==3.){
   d=49.;
   p.y+=355.*(1.-rise);
 }else if(kind==5.){
   d=32.;
   float puff=smoothstep(0.,.58,shock);
   p.x+=(x-294.)*.21*puff;
   p.y-=42.*puff;
 }else{
   d=36.;
   p.y+=95.*(1.-dust);
   p.x+=(p.x-305.)*.35*dust;
 }
 if(side>0.)p.x=1672.-p.x;
 gl_Position=projectionMatrix*viewMatrix*vec4((p-vec2(836,470.5))*vec2(1.,-1.)*d/1260.,-d,1.);
}`
export const fragment=`
varying vec2 pt;
uniform sampler2D art,hot,last,trace,sky;
uniform vec4 rect;
uniform float kind,t,mixTime,gaze,blink,jaw,lean,crack,opacity,dim,motion,rise,shock,press;
float spot(vec2 delta,vec2 size){vec2 g=delta/size;return exp(-dot(g,g));}
vec2 gas(vec2 uv){return mix(texture2D(last,uv).ba,texture2D(hot,uv).ba,mixTime);}
void main(){
 vec2 r=pt;
 float x=r.x,y=r.y;
 vec2 e=r-vec2(920,161);
 float gap=0.,seam=0.;
 bool head=kind<1.5&&x>640.&&x<1110.&&y<350.;
 if(head){
   float axis=texture2D(trace,vec2(.5,y/350.)).r;
   float offset=x-axis;
   float split=crack*(1.-smoothstep(300.,336.,y));
   seam=(1.-smoothstep(.2,1.65,abs(offset)))*split*(.72+.24*sin(y*.23));
   r.x-=clamp(offset,-1.,1.)*split*(1.-smoothstep(3.,34.,abs(offset)));
   float lineY=281.-.0051*pow(max(x-832.,0.),2.);
   float opening=jaw*3.7*spot(r-vec2(859,275),vec2(34,24))*smoothstep(828.,841.,x)*(1.-smoothstep(884.,896.,x));
   gap=(1.-smoothstep(max(0.,opening-.45),opening+.1,abs(y-lineY)))*smoothstep(0.,.6,opening);
   r.y+=clamp(lineY-y,-opening,opening);
   r.y-=blink*spot(e,vec2(31,14))*max(0.,7.-.43*(e.y+.33*e.x));
 }
 if(kind==5.){
   float puff=smoothstep(0.,.5,shock);
   vec2 uv=(pt-rect.xy)/rect.zw;
   uv.y+=.028*sin(x*.038+t*2.)+.014*cos(x*.063-y*.031+t*3.);
   vec4 a=texture2D(art,uv);
   vec4 b=texture2D(art,vec2(1.-uv.x,uv.y-.19)*vec2(1.,1.25));
   vec3 fog=mix(a.rgb*a.a,b.rgb,b.a);
   // Use a different scale of the drawn cloud at the front of the bank.
   vec2 q=vec2(506.+uv.x*173.,469.+uv.y*63.);
   fog=mix(fog,texture2D(sky,q/vec2(1672.,941.)).rgb,.33);
   vec2 fine=vec2(519.+uv.x*161.,474.+uv.y*61.);
   fine.x+=19.*sin(y*.034+t*1.4);
   fine.y+=8.*sin(x*.032-t*2.);
   fog=mix(fog,texture2D(sky,fine/vec2(1672.,941.)).rgb,.31);
   float veil=smoothstep(0.,.11,uv.x)*(1.-smoothstep(.73,.90,uv.x))*smoothstep(0.,.24,uv.y)*(1.-smoothstep(.77,1.,(y-530.)/385.));
   float strength=(.75+.25*puff-.54*smoothstep(.38,1.27,shock))*mix(1.,.30+.70*smoothstep(610.,770.,y),smoothstep(.05,.4,shock)); // once the roof stands, the dust lies at its foot
   gl_FragColor=vec4((.015+fog*.71)*(1.-.73*smoothstep(668.,834.,y)),opacity*veil*strength);return;
 }
 vec4 col=texture2D(art,(r-rect.xy)/rect.zw);
 if(col.a<.005)discard;
 vec3 c=col.rgb;
 // The new tips cross a railing. Move only the orange fibres, leaving
 // the architecture locked. Sample across the narrow strip they uncover.
 if(kind==0.&&x>1133.&&x<1360.&&y>475.&&y<690.){
   float along=clamp((x-1133.)/209.,0.,1.);
   float lift=-60.*smoothstep(.06,.94,along)+motion*along*along*(13.*sin(t*2.8-5.4*along)+4.*sin(t*4.1-8.*along));
   vec3 cloth=texture2D(art,(r-vec2(0.,lift))/rect.zw).rgb;
   if(c.r-c.b>.055){
     vec3 above=c,below=c;
     float up=0.,down=0.;
     for(int i=1;i<=24;i++){
       float stepY=float(i);
       if(above.r-above.b>.055){up=stepY;above=texture2D(art,(r-vec2(0.,up))/rect.zw).rgb;}
       if(below.r-below.b>.055){down=stepY;below=texture2D(art,(r+vec2(0.,down))/rect.zw).rgb;}
     }
     c=mix(above,below,up/(up+down));
     c=vec3(c.g);
   }
   vec3 top=texture2D(art,(r-vec2(0.,lift+2.))/rect.zw).rgb;
   vec3 bottom=texture2D(art,(r-vec2(0.,lift-2.))/rect.zw).rgb;
   c*=1.-.86*smoothstep(.06,.23,max(top.r-top.b,bottom.r-bottom.b));
   c=mix(c,cloth,smoothstep(.045,.17,cloth.r-cloth.b));
 }
 if(kind==0.&&y>158.&&y<291.){
   float wrist=spot(vec2(min(x,1672.-x)-321.,y-226.),vec2(119,47));
   c+=wrist*press*vec3(.072);
 }
 if(kind==1.&&y>307.){
   // Feather the painted fill back into the uninterrupted reset sky.
   float edge=min(x,1672.-x);
   float tower=1.-smoothstep(226.,332.,length(vec2(edge-281.,(y-653.)*.95)));
   float boundary=smoothstep(507.,582.,edge+sin(y*.046)*13.);
   float blend=boundary;
   // Keep even the highest aerial submerged until the roof surfaces.
   blend=max(blend,(1.-tower)*(1.-smoothstep(360.,390.,y)));
   blend*=smoothstep(307.,348.,y)*(1.-smoothstep(730.,864.,y));
   c=mix(c,texture2D(sky,pt/vec2(1672.,941.)).rgb,blend);
 }
 if(kind==3.){
   float haze=smoothstep(583.,733.,y+17.*sin(x*.039)+13.*sin(x*.017));
   float altitude=y+355.*(1.-rise);
   col.a*=(1.-haze)*(1.-smoothstep(670.,814.,altitude+sin(x*.043)*14.));
   col.a*=1.-smoothstep(190.,231.,abs(x-286.))*(1.-smoothstep(.21,.54,col.r));
   col.a*=1.-(1.-smoothstep(.12,.37,col.r))*(1.-smoothstep(421.,455.,y));
 }
 if(head){
   c=mix(c,vec3(.073,.051,.043),gap);
   c+=vec3(.97,.26,.02)*seam*(1.-smoothstep(.11,.45,c.r));
   vec2 uv=(pt-vec2(853,214))/vec2(400,-267);
   // Turn the rising plume into the strands above the eye.
   float bend=1.-smoothstep(6.,119.,y);
   uv.x-=bend*bend*(.19+.04*sin(t*2.+y*.049));
   float heat=gas(uv+vec2(.01,.1)).y;
   float bounce=gas(vec2(.22,.31)).x;
   float light=spot(e,vec2(86,81))*(.42+heat+.27*bounce)+spot(r-vec2(868,267),vec2(45,42))*(.17+.22*bounce+.19*lean);
   c+=light*(.44+.56*motion)*smoothstep(.09,.69,c.g)*vec3(.49,-.14,-.32);
   if(abs(e.x)<35.&&abs(e.y)<21.){
     vec2 local=r-vec2(919.,161.+gaze*2.);
     c+=vec3(.14,.24,.09)*smoothstep(.14,.41,c.r-c.g);
     c=mix(c,vec3(.084,.029,.01),1.-smoothstep(.76,1.15,length(local/vec2(2.6-gaze*.9,4.7))));
   }
   if(uv.x>0.&&uv.x<1.&&uv.y>0.&&uv.y<1.){
      vec2 s=gas(uv);
      float grain=fract(52.982*fract(dot(floor(pt*1.7),vec2(.06711,.00584))));
      float curlInk=.13*sin(pt.x*.54+pt.y*.41+t*4.)+.09*sin(pt.x*.26-pt.y*.71+t*6.);
      float den=(1.+curlInk)*s.x*(.88+.24*grain)*smoothstep(0.,.17,uv.y);
      den*=smoothstep(16.,76.,y)*(1.-.29*bend);
      den*=1.-.35*smoothstep(958.,1050.,x);
      float flame=smoothstep(.105,.195,den);
      vec3 f=mix(vec3(.102,.065,.046),vec3(.83,.183,.014),smoothstep(.11,.21,s.y));
      f=mix(f,vec3(1.,.424,.06),smoothstep(.34,.41,s.y));
      f=mix(f,vec3(1.,.76,.35),smoothstep(.68,.9,s.y));
     den*=1.-smoothstep(1030.,1103.,x);
     float lid=smoothstep(-4.,4.,156.-.35*(x-920.)-y);
     float veil=mix(1.,smoothstep(.035,.16,c.r),smoothstep(950.,1030.,x)*.72);
     c=mix(c,f,(flame*.69*(1.-smoothstep(1030.,1103.,x))+.22*smoothstep(.05,.17,den))*lid*veil*(1.-.67*smoothstep(.17,.66,col.g))*(.07+.93*motion));
   }
 }
 // Mask the change of stance in a moving band, so the two silhouettes
 // never linger together when the next round starts.
 float alpha=opacity;
 if(kind==1.||kind==3.||kind==2.){
   float f=kind==2.?1.-opacity:opacity;
   float travel=(kind==3.?y+355.*(1.-rise):y)/941.;
   float reveal=smoothstep(0.,.12,f*1.13-travel);
   alpha=kind==2.?1.-reveal:reveal;
 }
 float corner=smoothstep(196.,266.,abs(x-836.))*(1.-smoothstep(147.,238.,y));
 float labels=smoothstep(258.,351.,abs(x-836.))*smoothstep(660.,735.,y);
 if(kind==2.)c=mix(c,vec3(.08),.15);
 float shade=1.-.54*corner-.54*labels;
 shade*=1.-.73*smoothstep(833.,876.,y);
 shade*=1.-dim*(.45-.29*smoothstep(304.,539.,y));
 gl_FragColor=vec4(mix(vec3(.045),c,shade),col.a*alpha);
}`
