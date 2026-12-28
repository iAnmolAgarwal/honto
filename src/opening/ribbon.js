import { THREE } from './engine.js'

// The two frayed edges share one spine. Integrating unit tangents keeps the
// length constant even at the crest. The slit is cut in material coordinates.
export function ribbon() {
  const steps = 80
  const geometry = new THREE.PlaneGeometry(1, 1, steps, 1)
  const position = geometry.attributes.position
  position.setUsage(THREE.DynamicDrawUsage)
  const material = new THREE.ShaderMaterial({
    transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true,
    uniforms: { light: { value: 1 } },
    vertexShader: `varying vec2 cloth;
      void main(){cloth=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec2 cloth; uniform float light;
      void main(){
        float s=cloth.x, y=cloth.y;
        float split=.48+.12*sin(11.*s);
        float edge=min(min(y,1.-y),abs(y-split)-.28*(s-.56));
        edge=min(edge,5.*(1.-s-.08*sin(13.*y)-.035*sin(38.*y)));
        edge+=.012*sin(58.*s+3.*y);
        if(edge<0.) discard;
        float ink=smoothstep(.026,.068,edge);
        float seam=abs(y-(.44+.32*sin(s*10.+.3)));
        ink*=1.-.88*(1.-smoothstep(.006,.021,seam))*(1.-smoothstep(.0,.14,s));
        float fold=.85+.15*sin(15.*s+4.*y)-.34*smoothstep(.91,1.,sin(19.*s-5.*y));
        gl_FragColor=vec4(mix(vec3(.034),vec3(1.,.37,.064)*fold,ink)*light,1.);
      }`,
  })
  const mesh = new THREE.Mesh(geometry, material)
  mesh.frustumCulled = false
  mesh.renderOrder = 5.1
  // Pinch the gathered root into a small binding, inked on its silhouette.
  const binding = new THREE.Mesh(new THREE.SphereGeometry(.10, 20, 14), new THREE.ShaderMaterial({
    uniforms: material.uniforms, depthTest: false, depthWrite: false, transparent: true,
    vertexShader: `varying vec3 n;
      void main(){n=normalMatrix*normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec3 n; uniform float light;
      void main(){
        vec3 v=normalize(n);
        float crease=abs(v.y+.48*v.x+.21);
        float shade=smoothstep(.32,.55,v.z)*smoothstep(.03,.14,crease);
        gl_FragColor=vec4(light*mix(vec3(.035),vec3(1.,.37,.065)*(.78+.22*v.y),shade),1.);
      }`,
  }))
  binding.scale.set(.74,1.,.67)
  binding.renderOrder=5.2
  mesh.add(binding)
  mesh.stream = (time, length, halfWidth, slope, light) => {
    material.uniforms.light.value = light
    let x = 0, y = 0, z = 0
    for (let i = 0; i <= steps; i++) {
      const s = i / steps, phase = 7.8*s - 3.3*time
      const angle = slope + (.32+.46*s)*Math.sin(phase)
      const twist = .72*Math.sin(phase-.7)
      const width = halfWidth*(1-.26*s)*(.41+.59*Math.min(1, s*7))
      const dx = Math.cos(angle), dy = Math.sin(angle)
      const dz = .19*Math.cos(phase)
      const stride = length/steps/Math.sqrt(1+dz*dz)
      for (const side of [-1,1]) {
        const w = width*side
        position.setXYZ(side > 0 ? i : i+steps+1, x-dy*w*Math.cos(twist), y+dx*w*Math.cos(twist), z+w*Math.sin(twist))
      }
      x += dx*stride
      y += dy*stride
      z += dz*stride
    }
    position.needsUpdate = true
    mesh.visible = true
  }
  return mesh
}
