// The drawing engine of the opening: flat drawings bent into reliefs, moved by shaders. Made in lab/opening, where every part can be tried alone.
import * as THREE from 'three';
export { THREE };
export const W = 1672, H = 941, TAN = Math.tan(20 * Math.PI / 180), ASP = 16 / 9;
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, k) => a + (b - a) * k;
export const seg = (t, a, b) => clamp((t - a) / (b - a));
export const smooth = x => x * x * (3 - 2 * x);
export const outExpo = x => x >= 1 ? 1 : 1 - Math.pow(2, -10 * x);
export const outCubic = x => 1 - Math.pow(1 - x, 3);
export const inCubic = x => x * x * x;
export const outBack = (x, s = 1.9) => 1 + (s + 1) * Math.pow(x - 1, 3) + s * Math.pow(x - 1, 2);
export const on = (t, n) => Math.floor(t * n + 1e-4) / n;
export const hash = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
export const rng = seed => () => hash(seed += 1.618);
/** World point that sits on picture pixel (px,py) of the locked arena, `d` in front of the base camera. */
export const ray = (px, py, d) => new THREE.Vector3((px / W - .5) * 2 * TAN * ASP * d, -(py / H - .5) * 2 * TAN * d, -d);
/** Depth at which picture row `py` meets the horizontal plane `drop` below the camera. */
export const floorDepth = (py, drop) => drop / (2 * TAN * Math.max(.02, py / H - .5));

export const NOISE = `
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){return vn(p)*.5+vn(p*2.1+3.)*.27+vn(p*4.3+7.)*.15+vn(p*8.7)*.08;}
float dots(vec2 px,float s){vec2 q=mat2(.7071,-.7071,.7071,.7071)*px/s;q=fract(q)-.5;return length(q);}`;

const cardVert = `
varying vec2 vUv; varying vec3 vW; varying vec3 vN;
uniform vec2 uAnchor,uWindR,uAsp; uniform float uTime,uAmp,uFreq,uSpd,uFinger,uCurl,uJaw,uBreath; uniform vec4 uSmear,uGaps; uniform vec2 uSquash,uStill; uniform float uExt;
void main(){
  vUv=uv; vec3 p=position; vec2 iu=vec2(uv.x,1.-uv.y);
  vec2 r=(iu-uAnchor)*uAsp; float R=length(r)+1e-4; float w=smoothstep(uWindR.x,uWindR.y,R);
  if(uExt>0.) w*=1.-smoothstep(.42,.62,R); if(uStill.y>0.) w*=1.-smoothstep(uStill.x,uStill.y,iu.x);
  float s=sin(R*uFreq-uTime*uSpd)+.45*sin(R*uFreq*2.3-uTime*uSpd*1.7+iu.y*9.+iu.x*4.);
  vec2 perp=vec2(-r.y,r.x)/R; p.xy+=vec2(perp.x,-perp.y)*s*w*uAmp; p.z+=cos(R*uFreq-uTime*uSpd)*w*uAmp*.8;
  // fingers: each one drifts on its own
  float fw=smoothstep(.45,1.,iu.y); vec4 gp=smoothstep(uGaps-.03,uGaps+.03,vec4(iu.x)); float which=gp.x+gp.y+gp.z+gp.w; p.y+=fw*uFinger*sin(uTime*1.3+which*1.7); p.z+=fw*uFinger*1.5*sin(uTime*.9+which*2.1);
  // smear: everything behind the anchor is dragged out along -x
  float sw=smoothstep(uSmear.y,uSmear.z,uAnchor.x-iu.x); p.x-=sw*uSmear.x*(1.+.35*sin(iu.y*31.+uSmear.w)); p.y+=sw*uSmear.x*.10*sin(iu.y*17.+iu.x*9.+uSmear.w);
  // squash about the feet
  float k=1.-iu.y; p.y-=k*uSquash.x; p.x+=k*uSquash.y;
  // glove closing
  float f=smoothstep(.80,.83,iu.y); float th=smoothstep(.62,.72,iu.x)*smoothstep(.72,.80,iu.y);
  p.y+=uCurl*f*(iu.y-.80)*8.9; p.z+=uCurl*f*.6*sin((iu.y-.8)*15.7); p.x-=uCurl*th*.75; p.x+=uCurl*f*(1.-th)*.18;
  // roar: the lower jaw drops
  float j=smoothstep(.40,.62,iu.y)*(1.-smoothstep(.66,.95,iu.y))*(1.-smoothstep(.10,.26,abs(iu.x-.545))); p.y-=uJaw*j; p.z+=uJaw*j*.6;
  p.z+=uBreath*smoothstep(.62,.18,iu.y)*(.6+.4*sin(iu.x*6.283));
  vN=normalize(mat3(modelMatrix)*normal); vec4 w4=modelMatrix*vec4(p,1.); vW=w4.xyz; gl_Position=projectionMatrix*viewMatrix*w4;
}`;
const cardFrag = `
varying vec2 vUv; varying vec3 vW; varying vec3 vN;
uniform sampler2D map,uShTex,uEyeTex; uniform float uOp,uExp,uLit,uBoil,uTime,uBW,uGone,uFlat,uTile,uSat; uniform vec3 uL; uniform vec4 uSh,uPaint,uReveal,uGlow; uniform vec2 uPx; uniform float uWS; uniform vec4 uRise; uniform vec4 uEye; uniform vec2 uCut; uniform float uExt;
${NOISE}
void main(){
  vec2 uv=vUv; if(uTile>0.){uv.y=abs(fract(uv.y*uTile*.5)*2.-1.);uv=mix(vec2(.07,.36),vec2(.60,.62),uv);}
  vec2 ou=uv; if(uExt>0.) uv=1.-abs(1.-mod(uv,2.));
  if(uBoil>0.) uv+=(vec2(vn(uv*38.+floor(uTime*8.)*7.),vn(uv*38.+floor(uTime*8.)*7.+50.))-.5)*uBoil/uPx;
  vec4 c=texture2D(map,uv); float a=c.a; vec3 k=a>0.?c.rgb/a:vec3(0);
  if(uCut.x>0.) a*=smoothstep(uCut.x,uCut.y,1.-vUv.y);
  if(uTile>0.) a=1.;
  if(a<=0.) discard; // nothing is drawn here: no need to work out its light
  float mx=max(k.r,max(k.g,k.b)),mn=min(k.r,min(k.g,k.b)); bool org=k.r>.42&&k.b<.40&&k.g<k.r*.78&&k.r-k.g>.18&&(k.g>k.b*1.05);
  if(uBW>0.&&!org){ // paint arrives from a point, with spiky edges; until then the drawing is white
    vec3 q=vW-uPaint.xyz; float an=atan(q.y,q.x); float sp=(vn(vec2(an*9.,3.))+.6*vn(vec2(an*27.,9.)))*.55; float on=smoothstep(.0,.03,uPaint.w*(.62+sp)-length(q.xy));
    k=mix(vec3(mix(mn,mx,.85)),k,on);
  }
  if(uReveal.w>=0.){ vec3 q=vW-uReveal.xyz; float an=atan(q.y,q.x); a*=smoothstep(0.,.25,uReveal.w*(.55+.9*vn(vec2(an*14.,1.)))-length(q.xy)); }
  // the giant's hand shadow, projected through the whole set, with a screentone edge
  if(uSh.w>0.){ vec3 w3=vW/uWS; vec2 sq=vec2(w3.x-uSh.x,(w3.y-uSh.y)*.9+(w3.z+26.)*.42)/uSh.z+.5; vec2 sb=step(vec2(0.),sq)*step(sq,vec2(1.)); float shade=texture2D(uShTex,sq,2.5).a*sb.x*sb.y; float d=dots(gl_FragCoord.xy,7.); float s=smoothstep(.0,.18,shade-d*.9+.12)*smoothstep(.02,.10,shade); if(!org)k*=1.-s*uSh.w; }
  if(uLit>0.){ vec3 n=normalize(vN); float l=dot(n,normalize(uL)); float d2=dots(gl_FragCoord.xy,6.); float sh=smoothstep(-.12,.12,l+.22-d2*.35);
  k*=mix(1.,.30+.70*sh,uLit); }
  k=org?k*mix(1.,uExp,.4):clamp((k-.02)*uExp,0.,1.);
  if(uEye.w>0.){ // the runner's eye is its own drawing. It opens along its own slant: uEye.x is how far, uEye.y how bright
    vec2 e=(vec2(vUv.x,1.-vUv.y)-vec2(.694,.4125))*vec2(622.,668.); float ca=cos(-.50),sa=sin(-.50); e=mat2(ca,-sa,sa,ca)*e; e.y/=max(.02,uEye.x); e=mat2(ca,sa,-sa,ca)*e;
    vec2 q=(e/vec2(622.,668.)+vec2(.694,.4125)-vec2(.594796,.338462))/vec2(.231309,.138462); vec2 bx=step(vec2(.002),q)*step(q,vec2(.998)); vec4 ey=texture2D(uEyeTex,vec2(q.x,1.-q.y))*bx.x*bx.y*uEye.y; vec2 gl=(vUv.xy*vec2(1.,-1.)+vec2(0.,1.)-vec2(.694,.4125))*vec2(622.,668.); gl=mat2(ca,-sa,sa,ca)*gl/vec2(74.,34.); k+=vec3(.85,.13,.0)*.42*exp(-dot(gl,gl)*1.6)*smoothstep(.1,1.,uEye.x)*uEye.y; k=k*(1.-ey.a)+ey.rgb*1.06; }
  if(uExt>0.){ float up=ou.y-1.; if(up>-.086){ vec2 q=vec2((ou.x-.505)*1.778,ou.y-.80); float an=atan(q.y,q.x)+.05*sin(length(q)*9.+q.x*3.), r=length(q);
    float st=smoothstep(.50,.60,vn(vec2(an*30.,r*1.6))*.62+.34*vn(vec2(an*95.,r*4.))+.12*vn(vec2(an*260.,r*9.))); float hair=smoothstep(.62,.25,abs(q.x)-.35*max(0.,up)); // hair near the head, storm strokes outside it
    vec3 far=vec3(mix(.05+.55*st*(.55+.45*vn(ou*9.)),.03+.30*st*st,hair))*smoothstep(1.5,.25,r)*uExp*smoothstep(.15,.0,up); k=mix(k,far,smoothstep(-.035-.05*vn(vec2(ou.x*40.,1.)),.012,up)); } // only above the drawing
    float sd=max(0.,abs(ou.x-.5)-.5); if(abs(ou.x-.5)>.489){ vec2 q2=vec2(ou.x-.505,ou.y-.70); float a2=atan(q2.y,q2.x); float s2=smoothstep(.55,.66,vn(vec2(a2*34.,length(q2)*2.5))*.7+.4*vn(vec2(a2*90.,length(q2)*7.))); k=mix(k,vec3(.05+.34*s2)*uExp,smoothstep(-.01,.05,abs(ou.x-.5)-.5)*smoothstep(.70,.80,ou.y+.10*vn(vec2(ou.x*9.,2.)))); } k*=1.-.93*smoothstep(0.,.30,sd); k*=1.-smoothstep(.0,.12,-ou.y)*.9; }
  if(uRise.w>0.){ vec2 q=vec2((ou.x-.505)*1.778,(1.-ou.y)-.16); float an=atan(q.y,q.x); float f=min(length(q/vec2(.27,.33)),length((q-vec2(0.,.50))/vec2(1.05,.40))); float sp=vn(vec2(an*13.,1.))*.6+vn(vec2(an*41.,5.))*.4; float lim=uRise.x*(.75+1.1*sp*sp); lim*=mix(1.,1.6,smoothstep(.1,.5,q.y)); a*=smoothstep(lim,lim*.97-.01,f); k*=mix(1.,smoothstep(lim,lim*.55,f),uRise.y); }
  if(uFlat>0.) k=mix(k,vec3(uGlow.rgb),uFlat);
  a*=uOp; gl_FragColor=vec4(k*a,a);
}`;

const blank = new THREE.DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1); blank.needsUpdate = true;
export const tex = {};
/** Where each drawing sits on the 1672 by 941 picture that they were cut from. */
const meta = {
  P1: { x: 0, y: 0, w: 1672, h: 941 },
  towerL: { x: 83.5, y: 562, w: 456.25, h: 379 },
  towerR: { x: 1142.25, y: 542.25, w: 460, h: 398.75 },
  handL: { x: 42.5, y: 180.25, w: 545, h: 344.5 },
  handR: { x: 1087.5, y: 174, w: 542.5, h: 350.5 },
  platform: { x: 493.25, y: 822.75, w: 613.5, h: 118.25 },
  crouch: { x: 527.25, y: 541, w: 467.75, h: 389.25 },
  tails: { x: 549, y: 587, w: 199, h: 99.25 },
  hoodcut: { x: 0, y: 0, w: 622, h: 668 },
  smokeA: { x: 0, y: 0, w: 215, h: 113 },
  smokeB: { x: 0, y: 0, w: 275, h: 124 },
};
/** The packed drawings stay, about 5 MB: after a game the film is made again, and the network may be gone by then. */
const packed = new Map();
const file = async src => { if (!packed.has(src)) { const got = await fetch(src); if (!got.ok) throw new Error(`${src}: ${got.status}`); packed.set(src, await got.blob()); } return packed.get(src); };
/** `shrink` makes the textures half as wide and high, for phones. */
export async function load(names, shrink) {
  await Promise.all(names.map(async n => {
    const src = `/opening/${n}.${n === 'title' ? 'png' : 'webp'}`; let t;
    if (shrink) { const im = new Image(); im.src = src; await im.decode(); t = new THREE.Texture(half(im)); t.premultiplyAlpha = true; }
    else { // unpacked in the background, ready for the graphics chip. An ordinary image would be unpacked once more on the way there, and everything would stand still meanwhile
      const im = await createImageBitmap(await file(src), { premultiplyAlpha: 'premultiply', colorSpaceConversion: 'none', imageOrientation: 'flipY' });
      t = new THREE.Texture(im); t.flipY = false; t.onUpdate = () => { t.onUpdate = null; im.close(); };
    }
    t.anisotropy = 8; t.colorSpace = THREE.NoColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.needsUpdate = true; tex[n] = t;
    if (['title', 'roof', 'rocks', 'eye'].includes(n)) return; const z = await createImageBitmap(await file(`/opening/${n}.z.png`), { colorSpaceConversion: 'none' }); const c = document.createElement('canvas'); c.width = z.width; c.height = z.height; const g = c.getContext('2d'); g.drawImage(z, 0, 0); const d = g.getImageData(0, 0, z.width, z.height).data;
    t.userData.z = (u, v) => { const x = clamp(u * (z.width - 1), 0, z.width - 1.001), y = clamp(v * (z.height - 1), 0, z.height - 1.001), i = x | 0, j = y | 0, a = x - i, b = y - j, q = (I, J) => d[(Math.min(J, z.height - 1) * z.width + Math.min(I, z.width - 1)) * 4] / 255; return lerp(lerp(q(i, j), q(i + 1, j), a), lerp(q(i, j + 1), q(i + 1, j + 1), a), b); };
  }));
}

const half = im => { const c = document.createElement('canvas'); c.width = im.width >> 1; c.height = im.height >> 1; const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(im, 0, 0, c.width, c.height); return c; };

/** A drawing turned into a relief: every vertex sits on its own viewing ray at its own depth, so from the base camera it is exactly the drawing. */
export function card(name, { d = 24, map = { s: 1, ox: 0, oy: 0 }, depth, puff = 0, pivot, nx = 60, ny = 44, order = 3, rect, ext, ortho } = {}) {
  const m = rect || meta[name], pos = [], uvs = [], idx = [], z = tex[name].userData.z, piv = pivot || [m.x + m.w / 2, m.y + m.h / 2];
  const X = x => map.ox + x * map.s, Y = y => map.oy + y * map.s, c = ray(X(piv[0]), Y(piv[1]), pivot && pivot[2] || d);
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) {
    const u = ext ? lerp(ext[0], ext[2], i / nx) : i / nx, v = ext ? lerp(ext[1], ext[3], j / ny) : j / ny, px = X(m.x + u * m.w), py = Y(m.y + v * m.h); const D = (depth ? depth(px, py, u, v) : d) - puff * z(u, v);
    const p = ray(px, py, ortho ? d : D); if (ortho) p.z = -D; p.sub(c); pos.push(p.x, p.y, p.z); uvs.push(u, 1 - v);
    if (i < nx && j < ny) { const a = j * (nx + 1) + i; idx.push(a, a + nx + 1, a + 1, a + 1, a + nx + 1, a + nx + 2); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2)); g.setIndex(idx); g.computeVertexNormals();
  const V2 = (a, b) => ({ value: new THREE.Vector2(a, b) }), V4 = (a, b, c, d) => ({ value: new THREE.Vector4(a, b, c, d) }), F = v => ({ value: v });
  const u = { map: { value: tex[name] }, uShTex: { value: tex.handL || blank }, uAnchor: V2(.5, .5), uWindR: V2(.2, .8), uAsp: V2(1, m.h / m.w), uTime: F(0), uAmp: F(0), uFreq: F(9), uSpd: F(9), uFinger: F(0), uCurl: F(0), uJaw: F(0), uBreath: F(0), uSmear: V4(0, 0, 1, 0), uSquash: V2(0, 0), uOp: F(1), uExp: F(1), uLit: F(0), uBoil: F(0), uBW: F(0), uGone: F(0), uFlat: F(0), uTile: F(0), uSat: F(1), uL: { value: new THREE.Vector3(0, 1, .4) }, uSh: V4(0, 0, 1, 0), uPaint: V4(0, 0, 0, 0), uReveal: V4(0, 0, 0, -1), uGlow: V4(1, 1, 1, 1), uPx: V2(m.w, m.h), uEye: V4(1, 0, 0, 0), uCut: V2(0, 0), uWS: F(1), uRise: V4(0, 0, 0, 0), uExt: F(ext ? 1 : 0), uGaps: V4(.2, .4, .6, .8), uStill: V2(0, 0), uEyeTex: { value: tex.eye || blank } };
  const mat = new THREE.ShaderMaterial({ uniforms: u, vertexShader: cardVert, fragmentShader: cardFrag, transparent: true, premultipliedAlpha: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide });
  mat.blending = THREE.CustomBlending; mat.blendSrc = THREE.OneFactor; mat.blendDst = THREE.OneMinusSrcAlphaFactor;
  const mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false; mesh.renderOrder = order; mesh.userData = { home: c.clone(), order, defaults: Object.fromEntries(Object.entries(u).map(([k, v]) => [k, v.value && v.value.clone && !v.value.isTexture ? v.value.clone() : v.value])) }; mesh.position.copy(c); mesh.u = u; return mesh;
}
export function resetCard(m) { m.position.copy(m.userData.home); m.rotation.set(0, 0, 0); m.scale.set(1, 1, 1); m.renderOrder = m.userData.order; for (const [k, v] of Object.entries(m.userData.defaults)) { const c = m.u[k]; if (c.value && c.value.copy && !c.value.isTexture) c.value.copy(v); else c.value = v; } }

/** Stones: hand-drawn rocks flying through real 3D space, tumbling and turning towards the lens. */
export function stones(n, seed) {
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0], 3)); g.setIndex([0, 1, 2, 2, 1, 3]); g.instanceCount = n;
  const A = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4), Q = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3); g.setAttribute('aA', A); g.setAttribute('aQ', Q);
  const mat = new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, uniforms: { map: { value: tex.rocks }, uExp: { value: 1 }, uL: { value: new THREE.Vector3() } }, vertexShader: `attribute vec4 aA; attribute vec3 aQ; varying vec2 vT; void main(){ float c=cos(aQ.x),s=sin(aQ.x); vec2 p=mat2(c,s,-s,c)*(position.xy*vec2(1.,aQ.y)); vec4 v=viewMatrix*vec4(aA.xyz,1.); v.xy+=p*aA.w*1.35; vT=(vec2(mod(aQ.z,6.),3.-floor(aQ.z/6.))+position.xy*.49+.5)/vec2(6.,4.); gl_Position=projectionMatrix*v; }`,
    fragmentShader: `varying vec2 vT; uniform sampler2D map; uniform float uExp; void main(){ vec4 c=texture2D(map,vT); gl_FragColor=vec4(c.rgb*uExp,c.a); }` });
  mat.blending = THREE.CustomBlending; mat.blendSrc = THREE.OneFactor; mat.blendDst = THREE.OneMinusSrcAlphaFactor;
  const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.u = mat.uniforms; const r = Array.from({ length: n }, (_, i) => Array.from({ length: 12 }, (_, j) => hash(seed * 3.1 + i * 13.7 + j * 1.31))), STONE = [0, 1, 2, 3, 4];
  m.place = fn => { const L = []; for (let i = 0; i < n; i++) { const q = fn(i, r[i]); if (q && q.s > 0) L.push([q, i]); } L.sort((a, b) => a[0].p[2] - b[0].p[2]); L.forEach(([q, i], k) => { A.setXYZW(k, ...q.p, q.s); Q.setXYZ(k, q.r[2] + q.r[0], .62 + .38 * Math.abs(Math.cos(q.r[1])), STONE[i % 5]); }); g.instanceCount = L.length; A.needsUpdate = Q.needsUpdate = true; }; return m;
}

/** Dry-brush strokes in 3D: used for speed lines (parallel) and for the paint burst (radial). */
export function strokes(list) {
  const A = { position: [], aO: [], aDir: [], aP: [], aCol: [] }, idx = []; list.forEach((s, i) => { for (const [x, y] of [[0, -1], [0, 1], [1, -1], [1, 1]]) { A.position.push(x, y, s.seed ?? i * .37); A.aO.push(...s.o); A.aDir.push(...s.dir); A.aP.push(s.len, s.w, s.delay || 0, s.speed || 1); A.aCol.push(...s.col); } const b = i * 4; idx.push(b, b + 1, b + 2, b + 2, b + 1, b + 3); });
  const G = new THREE.BufferGeometry(); for (const [k, v] of Object.entries(A)) G.setAttribute(k, new THREE.Float32BufferAttribute(v, k === 'aP' ? 4 : 3)); G.setIndex(idx);
  const mat = new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, uniforms: { uT: { value: 0 }, uMode: { value: 0 }, uSpan: { value: 60 }, uOp: { value: 1 }, uBase: { value: new THREE.Vector3() }, uKeep: { value: 1 } }, vertexShader: `attribute vec3 aO,aDir,aCol; attribute vec4 aP; uniform float uT,uMode,uSpan,uKeep; uniform vec3 uBase; varying vec2 vQ; varying vec3 vC; varying float vS,vL;
    void main(){ vec3 d=normalize(aDir); vec3 a,b; float w=aP.y; float life=1.;
      if(uMode<.5){ vec3 o=aO; o+=d*(mod(dot(aO,d)+uT*aP.w*90.,uSpan)-uSpan*.5-dot(aO,d)); a=uBase+o; b=a+d*aP.x; }
      else { float t=max(0.,uT-aP.z); float g=1.-exp(-t*11.); float over=1.+.35*exp(-t*5.)*sin(t*14.); float head=aP.x*g*over; float tail=aP.x*(1.-exp(-max(0.,t-.05)*(6.+4.*aP.w)))*mix(.96,.10+.25*aP.w,uKeep); a=uBase+aO+d*tail; b=uBase+aO+d*max(head,tail); a.y-=t*t*2.6*(1.-uKeep); b.y-=t*t*3.0*(1.-uKeep); life=step(.0001,t)*(1.-smoothstep(.10,.34+.45*aP.w,t)*.98); }
      vec3 p=mix(a,b,position.x); vec3 side=normalize(cross(d,cameraPosition-p)); p+=side*position.y*w*life; vQ=position.xy; vC=aCol; vS=position.z; vL=length(b-a)/max(w,.001); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
    fragmentShader: `varying vec2 vQ; varying vec3 vC; varying float vS,vL; uniform float uOp,uMode; ${NOISE}
    void main(){ float x=vQ.x,y=vQ.y; float prof=uMode<.5?pow(sin(3.14159*pow(x,.75)),.8):pow(smoothstep(0.,.62,x),1.2)*pow(max(0.,1.-smoothstep(.60,1.,x)),.75); float rag=(vn(vec2(x*vL*.55,y*2.5+vS*91.))-.5)*.75+(vn(vec2(x*vL*1.9,y*5.+vS*37.))-.5)*.35; float m=prof*(uMode>.5?.62+rag*1.25:.72+rag*.6)-abs(y); float aa=fwidth(m); float a=smoothstep(-aa,aa,m);
      float dry=vn(vec2(x*vL*.10+vS*9.,y*9.+vS*50.)); a*=mix(1.,smoothstep(.30,.38,dry+(x-.25)*.9),uMode<.5?.9:.85); vec3 c=vC; if(uMode>.5) c*=mix(1.,.72,step(.62,vn(vec2(x*vL*.3,y*3.+vS*5.)))); gl_FragColor=vec4(c,a*uOp);}` });
  const m = new THREE.Mesh(G, mat); m.frustumCulled = false; m.u = mat.uniforms; return m;
}

export function makePost(renderer, width, height) {
  const rt = new THREE.WebGLRenderTarget(width, height, { samples: 4, depthBuffer: false }); const u = { t: { value: rt.texture }, uRad: { value: new THREE.Vector3(.5, .5, 0) }, uDir: { value: new THREE.Vector2() }, uInk: { value: 0 }, uTh: { value: .4 }, uInv: { value: 0 }, uFade: { value: 1 }, uVig: { value: .5 }, uLn: { value: new THREE.Vector4(.5, .5, 0, 0) }, uLnC: { value: 1 }, uTime: { value: 0 }, uCon: { value: 1 }, uBot: { value: 0 } };
  const m = new THREE.ShaderMaterial({ depthTest: false, uniforms: u, vertexShader: `varying vec2 v; void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}`, fragmentShader: `varying vec2 v; uniform sampler2D t; uniform vec3 uRad; uniform vec2 uDir; uniform vec4 uLn; uniform float uInk,uTh,uInv,uFade,uVig,uLnC,uTime,uCon,uBot; ${NOISE}
    void main(){ vec3 c; vec2 q=v; float n=h21(gl_FragCoord.xy+fract(uTime)*61.);
      if(uRad.z>0.||dot(uDir,uDir)>0.){ c=vec3(0); float s=0.; for(int i=0;i<18;i++){ float k=(float(i)+n)/18.; vec2 o=(uRad.xy-v)*uRad.z*k+uDir*(k-.5); float w=1.-k*.5; c+=texture2D(t,clamp(v+o,.001,.999)).rgb*w; s+=w; } c/=s; } else c=texture2D(t,v).rgb;
      c=clamp((c-.5)*uCon+.5,0.,1.);
      if(uInk>0.){ float l=max(max(c.r,c.g),c.b); float g=(vn(gl_FragCoord.xy*.35)-.5)*.10; vec3 k=vec3(smoothstep(uTh-.03,uTh+.03,l+g)); k=mix(k,1.-k,uInv); k=mix(k,vec3(1.,.33,.02),step(.30,c.r-c.b)*step(c.g,c.r*.8)); c=mix(c,k,uInk); }
      if(uLn.z>0.){ vec2 p=(v-uLn.xy)*vec2(1.778,1.); float an=atan(p.y,p.x)/6.28318+.5, r=length(p); float a1=an*190.; float id=floor(a1); float hh=h21(vec2(id,uLn.w)); float wd=.10+.38*h21(vec2(id,uLn.w+3.)); float st=mix(.95,.30,uLn.z)+hh*.55; float ln=step(.45,hh)*smoothstep(wd,wd-.10,abs(fract(a1)-.5)*(1.+st/max(r-st+.02,.02)*.05)-.0)*smoothstep(st,st+.35,r); float dr=vn(vec2(a1*2.,r*14.+uLn.w)); ln*=smoothstep(.18,.36,dr+r*.35); c=mix(c,vec3(uLnC),ln*min(1.,uLn.z*1.3)); }
      vec2 e=v-.5; c*=1.-uVig*smoothstep(.25,.95,dot(e,e)*2.2); c*=1.-uBot*smoothstep(.20,.0,v.y);
      c+=(n-.5)*.028; gl_FragColor=vec4(c*uFade,1.);}` });
  const s = new THREE.Scene(); s.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m)); const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); s.children[0].frustumCulled = false;
  return { u, /** On a slow computer the edges of stones and birds go without smoothing: 15% of the work for 0.1% of the picture. */ resize(w, h) { rt.dispose(); rt.samples = w < 1920 ? 0 : 4; rt.setSize(w, h); }, draw(scene, camera, target = null, over = null) { renderer.setClearColor(0, 0); renderer.setRenderTarget(rt); renderer.clear(); renderer.render(scene, camera); renderer.setRenderTarget(target); renderer.render(s, cam); if (over) { const ac = renderer.autoClear; renderer.autoClear = false; renderer.render(over, cam); renderer.autoClear = ac; } renderer.setRenderTarget(null); }, reset() { u.uRad.value.set(.5, .5, 0); u.uDir.value.set(0, 0); u.uInk.value = 0; u.uInv.value = 0; u.uTh.value = .4; u.uFade.value = 1; u.uVig.value = .5; u.uLn.value.set(.5, .5, 0, 0); u.uLnC.value = 1; u.uCon.value = 1; u.uBot.value = 0; } };
}

/** Drawn clouds all the way round the camera, so a whip of the camera never leaves the picture. */
export function inkSky() {
  const u = { map: { value: tex.P1 }, uTime: { value: 0 }, uExp: { value: 1 }, uBack: { value: new THREE.Vector4(0, .1, -1, 0) }, uSh: { value: 0 } };
  const m = new THREE.Mesh(new THREE.SphereGeometry(1500, 32, 20), new THREE.ShaderMaterial({ side: THREE.BackSide, depthTest: false, depthWrite: false, uniforms: u, vertexShader: 'varying vec3 d; void main(){ d=position; gl_Position=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.); }', fragmentShader: `varying vec3 d; uniform sampler2D map; uniform float uTime,uExp,uSh; uniform vec4 uBack; ${NOISE}
    // Four copies of the clouds, blended at their seams. Most pixels lie in one or two of them. The size of the detail comes from outside, because a pixel can't work it out inside a branch.
    float c1(vec2 q,vec2 dx,vec2 dy){ q=1.-abs(1.-mod(q,2.)); return textureGrad(map,vec2(q.x,.015+.29*q.y),dx,dy).g; }
    float cl(vec2 q){ vec2 dx=dFdx(q)*vec2(1.,.29), dy=dFdy(q)*vec2(1.,.29); vec2 f=abs(fract(q+.5)-.5); vec2 w=smoothstep(vec2(.26),vec2(.10),f+.05*(vn(q*9.)-.5)); float a=0.,b=0.,c=0.,d=0.; if(w.y<1.){ if(w.x<1.) a=c1(q,dx,dy); if(w.x>0.) b=c1(q+vec2(.5,.13),dx,dy); } if(w.y>0.){ if(w.x<1.) c=c1(q+vec2(.23,.5),dx,dy); if(w.x>0.) d=c1(q+vec2(.73,.5),dx,dy); } return mix(mix(a,b,w.x),mix(c,d,w.x),w.y); }
    void main(){ vec3 n=normalize(d); float az=atan(n.x,-n.z), el=asin(clamp(n.y,-1.,1.)); vec2 w=vec2(vn(vec2(az*3.,el*4.)),vn(vec2(az*3.+9.,el*4.)))*.15;
      float a=cl(vec2(az*.62+.31+uTime*.012,el*1.5+.62)+w), b=cl(vec2(az*1.05-uTime*.02,el*2.3+.1)-w); float c=max(a*.75,b*.95*smoothstep(.35,.7,fbm(vec2(az*2.+4.,el*3.))));
      float bk=max(0.,dot(n,normalize(uBack.xyz))); float g=uBack.w*(pow(bk,9.)*.75+pow(bk,60.)*.5); vec3 t=normalize(cross(normalize(uBack.xyz),vec3(0,1,0))), up=cross(t,normalize(uBack.xyz)); float an=atan(dot(n,up),dot(n,t)); float r=1.-bk;
      float dt=dots(gl_FragCoord.xy,9.); float cb=fbm(vec2(az*5.+uTime*.05,el*11.)+w*8.); float lite=g*smoothstep(.22,.70,cb+.35*pow(bk,30.)); float tone=smoothstep(-.10,.12,lite-dt*.60); c=c*(1.+1.1*g)+lite*(.10+.42*tone);
      c*=mix(1.,.25,smoothstep(.02,-.35,n.y)); gl_FragColor=vec4(vec3(clamp(c*uExp,0.,.92)),1.); }` }));
  m.frustumCulled = false; m.renderOrder = -10; m.u = u; return m;
}

/** The painted title and the line below it. T: 0 to 1 = the brush at work. */
export function makeTitle(fontCanvas) {
  const sub = new THREE.CanvasTexture(fontCanvas); sub.colorSpace = THREE.NoColorSpace; const u = { map: { value: tex.title }, sub: { value: sub }, uT: { value: 0 }, uS: { value: 0 }, uK: { value: 1 }, uShake: { value: new THREE.Vector2() }, uTime: { value: 0 } };
  const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ transparent: true, depthTest: false, uniforms: u, vertexShader: 'varying vec2 v; void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: `varying vec2 v; uniform sampler2D map,sub; uniform float uT,uS,uK,uTime; uniform vec2 uShake; ${NOISE}
    void main(){ vec2 p=(v-.5-uShake)/uK+.5; vec2 q=(p-vec2(.5,.595))/vec2(.74,.74*1.7778/2.)+.5; float a=0.; vec4 c=texture2D(map,clamp(q,.002,.998)); vec2 bx=step(vec2(.002),q)*step(q,vec2(.998)); { float br=vn(vec2(c.b*34.,c.r*5.))*.6+vn(vec2(c.b*95.,c.r*9.+3.))*.4; float on=smoothstep(0.,.005,uT-c.r*1.02-.026*(br-.3)); a=smoothstep(.35,.65,c.g)*on*bx.x*bx.y; }
      vec2 s=(p-vec2(.5,.120))/vec2(.64,.64*1.7778/8.)+.5; vec2 sx=step(vec2(.002),s)*step(s,vec2(.998)); { float b=texture2D(sub,clamp(s,.002,.998)).r; a=max(a,sx.x*sx.y*smoothstep(.35,.65,b)*smoothstep(0.,.035,uS*1.15-s.x-.06*(1.-s.y))); }
      gl_FragColor=vec4(vec3(.97),a); }` }));
  m.frustumCulled = false; m.u = u; const s = new THREE.Scene(); s.add(m); s.u = u; return s;
}

/** A flock, small and quick, so a roof can be read as huge. place(i, r) gives {p:[x,y,z], s, flap, yaw}. */
export function birds(n, seed) {
  const V = 18, g = new THREE.BufferGeometry(), P = new THREE.BufferAttribute(new Float32Array(n * V * 3), 3); g.setAttribute('position', P); const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0xe8e8e6, side: THREE.DoubleSide, depthTest: false })); m.frustumCulled = false;
  const r = Array.from({ length: n }, (_, i) => Array.from({ length: 8 }, (_, j) => hash(seed + i * 7.7 + j * 2.3)));
  // a pointed body, and on each side a wing that bends: the arm lifts first, the hand follows
  const shape = f => { const e = [.72, .75 * f, -.05], w = s => [[0, 0, .26], [s * e[0], e[1], .16], [0, 0, -.16], [0, 0, -.16], [s * e[0], e[1], .16], [s * e[0], e[1], -.20], [s * e[0], e[1], .16], [s * 1.55, .35 * f, -.42], [s * e[0], e[1], -.20]].slice(0, 9); return [...w(1).slice(0, 6), ...w(1).slice(6), ...w(-1).slice(0, 6), ...w(-1).slice(6)]; };
  m.place = fn => { for (let i = 0; i < n; i++) { const b = fn(i, r[i]); if (!b) { for (let k = 0; k < V; k++) P.setXYZ(i * V + k, 0, -9999, 0); continue; } const c = Math.cos(b.yaw), s = Math.sin(b.yaw); shape(b.flap).forEach(([x, y, z], k) => P.setXYZ(i * V + k, b.p[0] + b.s * (x * c + z * s), b.p[1] + b.s * y, b.p[2] + b.s * (z * c - x * s))); } P.needsUpdate = true; }; return m;
}

/** The real floor of a roof: sharp slabs where the camera skims it, melting into the drawing at the edges. poly: [x, z] corners at size 1. */
export function roofFloor(poly, y, far, flip) {
  const c = poly.reduce((a, p) => [a[0] + p[0] / poly.length, a[1] + p[1] / poly.length], [0, 0]), pos = [], uv = [], e = [], idx = [];
  const put = (p, k) => { pos.push(p[0] * far, y * far, p[1] * far); uv.push((p[0] * flip + 16) / 8, (p[1] + 34) / 5.6); e.push(k); };
  const ins = poly.map(p => { const d = Math.hypot(p[0] - c[0], p[1] - c[1]); return p.map((v, i) => c[i] + (v - c[i]) * (1 - .45 / d)); }); put(c, 1);
  poly.forEach((p, i) => { put(p, 0); put(ins[i], 1); }); const n = poly.length; for (let i = 0; i < n; i++) { const a = 1 + i * 2, b = 1 + (i + 1) % n * 2; idx.push(0, a + 1, b + 1, a, a + 1, b + 1, a, b + 1, b); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('e', new THREE.Float32BufferAttribute(e, 1)); g.setIndex(idx);
  tex.roof.wrapS = tex.roof.wrapT = THREE.MirroredRepeatWrapping; tex.roof.anisotropy = 16; tex.roof.needsUpdate = true;
  const u = { map: { value: tex.roof }, uShTex: { value: tex.handL }, uSh: { value: new THREE.Vector4(0, 0, 1, 0) }, uExp: { value: 1 }, uWS: { value: far } };
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, uniforms: u, vertexShader: 'attribute float e; varying float vE; varying vec2 vT; varying vec3 vW; void main(){ vE=e; vT=uv; vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }', fragmentShader: `varying float vE; varying vec2 vT; varying vec3 vW; uniform sampler2D map,uShTex; uniform vec4 uSh; uniform float uExp,uWS; ${NOISE}
    void main(){ float k=texture2D(map,vT).g; k=clamp((k-.06)*1.12,0.,1.); vec3 w3=vW/uWS; vec2 q=vec2(w3.x-uSh.x,(w3.y-uSh.y)*.9+(w3.z+26.)*.42)/uSh.z+.5; vec2 sb=step(vec2(0.),q)*step(q,vec2(1.)); float shade=texture2D(uShTex,q,2.5).a*sb.x*sb.y; if(uSh.w>0.){ float s=smoothstep(.0,.18,shade-dots(gl_FragCoord.xy,7.)*.9+.12)*smoothstep(.02,.10,shade); k*=1.-s*uSh.w; }
      float a=smoothstep(.15,.55,vE+.5*(vn(vT*70.)-.5)); gl_FragColor=vec4(vec3(k*uExp),a); }` }));
  m.frustumCulled = false; m.renderOrder = 3.1; m.u = u; return m;
}
