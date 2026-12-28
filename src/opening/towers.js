// Flight scenery. Local x runs from the inside corner outwards on both roofs.
// Faces share their actual corners. The bevel, parapets and equipment stand
// above the slab, so a grazing camera never stretches them across the floor.
import { THREE, tex } from './engine.js'

export function flightTower(side, far, drop) {
  const left = side < 0
  const art = left ? tex.towerL : tex.towerR
  const group = new THREE.Group()
  group.scale.setScalar(far)
  const uSh = { value: new THREE.Vector4() }
  const near = { value: 0 } // 0 = seen from afar, 1 = the camera stands over the roof
  group.u = { uSh, near }
  const point = (x, z, h) => [
    side * (8.12 + .97*x + .24*z), h-drop, -23.8 + .24*x - .97*z,
  ]
  const width = 6.65, length = 8.25
  const positions = [], coords = [], kinds = [], indices = []
  // A fixed painter's order suffices throughout the flight. Use an atlas in
  // drawing pixels, measured from the inside edge of each tower cutout.
  function face(points, pixels, kind = 0) {
    const i = positions.length / 3
    for (let n = 0; n < 4; n++) {
      positions.push(...point(...points[n]))
      const [x,y] = pixels[n]
      coords.push(left ? 1-x/460 : x/460, 1-y/(left ? 382 : 399))
      kinds.push(kind)
    }
    indices.push(i,i+1,i+2,i,i+2,i+3)
  }
  const rect = (x,y,r,b) => [[x,y],[r,y],[r,b],[x,b]]
  const wall = (a,b,top,bottom,pixels,kind) => face([
    [...a,top],[...b,top],[...b,bottom],[...a,bottom],
  ],pixels,kind)
  const corner = [0,0], out = [width,0], back = [0,length]
  const split = left ? 157 : 140
  const front = left ? 133 : 155
  wall(back,corner,0,-7,[[23,left?91:116],[split,front],[split,368],[37,368]])
  wall(corner,out,0,-7,[[split,front],[431,left?114:132],[421,368],[split,368]])
  for (const [a,b] of [[back,corner],[corner,out]]) {
    wall(a,b,.01,-.12,rect(175,front,389,front+4),2)
  }
  // Keep the actual long fissures, stones and broken slabs of the wide view.
  face([[0,length,0],[width,length,0],[width,0,0],[0,0,0]], left
    ? [[57,78],[315,88],[425,108],[157,129]]
    : [[60,97],[310,106],[412,126],[143,149]],1)
  if (left) {
    wall([.4,length],[2.65,length],.71,-.03,rect(31,43,112,78),3)
    wall([3.2,length],[5.7,length],.34,-.03,rect(210,62,261,75),3)
    wall([width,length],[width,3.55],.89,-.03,rect(371,61,415,98),3)
    wall([4.14,7.65],[6.12,7.65],1.45,-.02,rect(257,30,357,84),3)
    wall([6.06,7.38],[6.78,7.38],2.07,-.03,rect(354,0,380,87),3)
  } else {
    wall([.4,length],[2.65,length],.71,-.03,rect(21,64,102,98),3)
    wall([width,length],[width,3.55],.89,-.03,rect(344,78,402,114),3)
    wall([4.14,7.65],[6.12,7.65],1.45,-.02,rect(241,47,326,101),3)
    wall([6.06,7.38],[6.78,7.38],2.07,-.03,rect(324,0,354,106),3)
  }
  tex.roof.anisotropy=16
  tex.roof.wrapS=tex.roof.wrapT=THREE.MirroredRepeatWrapping
  const geo = new THREE.BufferGeometry()
  for (const [name,data,size] of [['position',positions,3],['uv',coords,2],['kind',kinds,1]]) {
    geo.setAttribute(name,new THREE.Float32BufferAttribute(data,size))
  }
  geo.setIndex(indices)
  const mesh = new THREE.Mesh(geo,new THREE.ShaderMaterial({
    transparent:true, depthTest:false, depthWrite:false, side:THREE.DoubleSide, forceSinglePass:true,
    uniforms:{detail:{value:tex.roof},art:{value:art},hand:{value:tex.handL},uSh,near},
    vertexShader:`
      attribute float kind;
      varying float face;
      varying vec2 at;
      varying vec3 p;
      void main(){
        at=uv; face=kind; p=position;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      uniform sampler2D art,hand,detail;
      uniform vec4 uSh;
      uniform float near;
      varying float face;
      varying vec2 at;
      varying vec3 p;
      void main(){
        vec4 ink=texture2D(art,at,-.45);
        float a=ink.a;
        float k=ink.g/max(.001,a);
        if(face>.5&&face<1.5){
          vec2 slab=vec2(abs(p.x)*.97+p.z*.24,abs(p.x)*.24-p.z*.97);
          float grain=texture2D(detail,(slab-vec2(1.95,24.9))/vec2(7.3,8.8)).g;
          // The small drawing gives the far roof its cracks. Close by they would be stains, so there the stone stands alone.
          k=grain*mix(.46+.63*smoothstep(.05,.88,k),1.03,near);
          a=1.;
        }
        if(face>1.5&&face<2.5){ k*=.25; a=1.; }
        vec2 q=vec2(p.x-uSh.x,(p.y-uSh.y)*.9+(p.z+26.)*.42)/uSh.z+.5;
        float shade=texture2D(hand,q,2.).a;
        k*=1.-smoothstep(.08,.8,shade)*uSh.w;
        gl_FragColor=vec4(vec3(k),a);
      }`,
  }))
  mesh.renderOrder=3
  group.add(mesh)
  return group
}
