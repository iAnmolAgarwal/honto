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
        // Material-space cuts keep the loose fibres attached during a twist.
        float burr=.019*sin(83.*s)+.014*sin(169.*s+5.*y)+.008*sin(331.*s);
        float edge=min(y-.047,.95-y)+burr;
        float fork=.46+.07*sin(11.*s);
        edge=min(edge,abs(y-fork)-.51*(s-.45)+burr);
        edge=min(edge,abs(y-.79+.035*sin(18.*s))-.31*(s-.71));
        float tip=y<fork ? .994-1.38*abs(y-.101) : (y<.8 ? .883-1.47*abs(y-.72) : .953-1.4*abs(y-.896));
        edge=min(edge,2.2*(tip-s+.009*sin(113.*y)));
        if(edge<0.) discard;
        float seam=abs(y-.48-.27*sin(9.*s+.14));
        float vein=abs(y-.24-.14*sin(8.*s+1.3));
        float stroke=min(edge-.033-burr*.6,min(seam-.054+.17*s,vein-.029+abs(s-.36)*.13));
        float ink=smoothstep(-.012,.012,stroke);
        float fold=seam<.125 && s<.45 ? .68 : 1.;
        gl_FragColor=vec4(mix(vec3(.034),vec3(1.,.37,.064)*fold,ink)*light,1.);
      }`,
  })
  const mesh = new THREE.Mesh(geometry, material)
  mesh.frustumCulled = false
  mesh.renderOrder = 5.1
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
