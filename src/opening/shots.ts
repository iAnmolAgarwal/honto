/**
 * The opening of a world without ink layers: five of its own drawings under a moving camera, then the painted title, then the face-off.
 * It hits the same moments as the film (cues.ts), with the same cuts, and like there the picture depends only on the time.
 */
import * as THREE from 'three'
import { BONES, type Bones } from '../living/bones'
import { LONG_AGO, paintValues, sketch, speckValues, specksIn, WHOLE, type Values, type View } from '../living/look'
import { CAMERA, FRAGMENT, SPECK_FRAGMENT, SPECK_VERTEX, VERTEX } from '../living/shaders'
import { picture, type Picture } from '../shared/pictures'
import { WORLDS, type WorldName } from '../shared/world'
import { OPENING } from './cues'
import { clamp, lerp, load, makePost, makeTitle, on, outExpo, seg, smooth, stones, type Stone } from './engine.js'
import type { FilmSize, OpeningFilm } from './film.js'
import { makeTransitions, seconds, type Cut, type CutOptions } from './transitions.js'

const AT = Object.fromEntries(Object.entries(OPENING).map(([name, ms]) => [name, ms / 1000])) as Record<keyof typeof OPENING, number>

/** What the camera has to know about a world's drawings. */
interface Look {
  /** The runner's eyes in the hood, as [across, down, half width, half height] of the picture on screen. */
  readonly eyes: readonly [number, number, number, number]
  /** What moves around them. */
  readonly bones: Bones
  /** The colour of the cloth that flies past the lens. */
  readonly cloth: readonly [number, number, number]
  /** How far down the dark hangs that hides the giant: over its fingers, and above the roofs. The second number is how much lower it is between the towers. */
  readonly dark: readonly [height: number, between: number]
}
const LOOKS: Readonly<Record<Exclude<WorldName, 'ink'>, Look>> = {
  lantern: {
    eyes: [0.322, 0.423, 0.1, 0.07], cloth: [0.5, 0.13, 0.1], dark: [0.61, 0.02],
    bones: { close: true, face: [0.32, 0.25, 0.12, 0.1, 1], depth: [[0.32, 0.2, 0.2, 0.2, 0.9], [0.4, 0.75, 0.5, 0.35, 0.8]], cloth: [[0.82, 0.42, 0.24, 0.22, 1], [0.8, 0.8, 0.25, 0.14, 0.6]] },
  },
  // The masts on these roofs reach higher than the fingers beside them.
  storm: {
    eyes: [0.572, 0.545, 0.13, 0.16], cloth: [0.28, 0.32, 0.4], dark: [0.57, 0.05],
    bones: { close: true, face: [0.57, 0.31, 0.12, 0.12, 1], depth: [[0.52, 0.26, 0.24, 0.24, 0.9], [0.4, 0.75, 0.5, 0.3, 0.8]], cloth: [[0.1, 0.62, 0.2, 0.2, 0.7]] },
  },
}

/** One moment of a shot. Whatever is left out is off. */
interface Frame {
  readonly picture: Picture
  readonly view: View
  /** The dark that hides the giant until it rises. 0 is where it hangs, and below that it is torn away upwards, in heights of the picture. */
  readonly veil?: number
  /** How far a shadow has slid off the picture, from 0 to 1. */
  readonly lit?: number
  /** How far the runner's eyes are open. */
  readonly eyes?: number
  /** Speed lines towards the middle of the screen, from 0 to 1. */
  readonly lines?: number
  readonly stones?: (i: number, random: readonly number[]) => Stone | null
  readonly fade?: number
  readonly bottom?: number
  /** How much of the light is left, over the title as well. */
  readonly light?: number
  /** Seconds into the painting of the title. */
  readonly title?: number
}

interface Shot {
  readonly at: number
  /** `q` is the seconds since the shot's own start, a little below 0 while the cut before it still moves. `moving` is false for people who asked for less motion. */
  readonly run: (q: number, moving: boolean) => Frame
  /** The moment that stands still for them. */
  readonly stands: number
  /** The cut into the shot, with its middle on the shot's start. */
  readonly cut?: Cut
  readonly how?: CutOptions
}

/** Keeps the camera inside the picture, also when it leans. */
function inside(x: number, y: number, zoom: number, lean = 0): View {
  const half = (0.5 / zoom) * (1 + Math.abs(lean) * 1.6)
  const at = { x: clamp(x, half, 1 - half), y: clamp(y, half, 1 - half) }
  return { ...at, zoom, lean, push: [(at.x - 0.5) * 0.06, (at.y - 0.5) * 0.05] }
}
/** The camera is knocked aside once and comes back. It never shakes, because an edge that goes to and fro is a flicker. */
const knock = (since: number, size: number): number => (since > 0 ? size * Math.exp(-since * 6) * smooth(seg(since, 0, 0.06)) : 0)

/** The camera's picture stays open this long, in seconds. */
const SHUTTER = 0.12
/** Far enough for the dark to be gone. */
const TORN = -0.9

/** A shadow slides off the hood. The eyes snap open and look at you. */
function hood([ex, ey]: readonly number[]) {
  return (q: number): Frame => {
    const snap = outExpo(seg(q, 1.62, 1.95)), slow = smooth(seg(q, -0.2, 1.6))
    return {
      picture: 'hood', lit: Math.pow(seg(q, -0.2, 1.5), 1.3), eyes: outExpo(seg(q, 1.62, 1.78)),
      view: inside(lerp(lerp(ex! + 0.12, ex! + 0.03, slow), ex!, snap), lerp(lerp(0.54, 0.5, slow), ey! + 0.04, snap), lerp(1.3, 1.45, slow) + 0.16 * snap + 0.05 * Math.max(0, q - 1.62), lerp(0.05, -0.03, snap)),
    }
  }
}

/** Tight on the hand while the stone cracks under it. Then up and back: somebody small on an island in the air. */
function platform(q: number): Frame {
  const cracks = AT.stoneCracks - AT.whipDown, up = outExpo(seg(q, 0.95, 1.85)), since = q - cracks
  const view = inside(lerp(0.565 - 0.008 * q, 0.5, up), lerp(0.87, 0.72, up) - knock(since, 0.02), lerp(2.35 + 0.08 * q, 1.72 - 0.05 * seg(q, 1, 2.4), up), lerp(-0.07, 0.025, up))
  return {
    picture: 'platform', veil: 0, view, bottom: 0.2,
    stones: (i, r) => {
      const fallen = since - r[0]! * 0.45
      if (i > 34 || fallen <= 0) return null
      const side = i % 2 ? 1 : -1
      return chip(view, 0.5 + side * (0.1 + 0.09 * r[1]!) + side * fallen * 0.05 * r[2]!, 0.93 + 0.05 * r[3]! - 0.13 * fallen * r[4]! + 0.42 * fallen * fallen, (0.006 + 0.022 * r[5]! ** 3) * view.zoom, fallen, r)
    },
  }
}

/** One tower, from far away to right above its roof: the same flight for LEFT and RIGHT, mirrored. */
export const tower = (side: -1 | 1) => (q: number): Frame => {
  const near = outExpo(seg(q, 0, 1.4)), late = clamp((q + 0.2) / 2)
  return {
    picture: 'platform', veil: 0,
    view: inside(0.5 + side * lerp(0.17, 0.325, near), lerp(0.66, 0.765, near), lerp(1.35, 2.12, near) + 0.14 * late, side * lerp(0.09, -0.02 - 0.015 * late, near)),
    lines: 0.7 * (1 - smooth(seg(q, 0.3, 0.75))),
  }
}

const HUSH = AT.hush - AT.rushIn, RISE = AT.giantRises - AT.rushIn, HIT = AT.hit - AT.rushIn
/** The camera looks up from the runner into the dark. Then the dark tears open upwards, and the giant has been there all along. */
function rise(q: number, moving: boolean): Frame {
  const tense = seg(q, 0, RISE), k = seg(q, RISE, HIT), up = k <= 0 ? 0 : 1 - Math.pow(1 - k, 2.2), z = Math.max(0, q - HIT)
  const back = smooth(seg(z, 0, 1.6)), kick = z > 0 && moving ? Math.exp(-z * 7) : 0
  const tilt = smooth(seg(q, HUSH + 0.35, RISE)), view = inside(0.5, lerp(0.73, 0.32, tilt) + 0.18 * back, 1.45 + 0.06 * tense - 0.38 * back + 0.05 * kick)
  return {
    picture: 'platform', veil: lerp(0.12 * tilt, TORN, up), view, bottom: 0.2 * (1 - back),
    lines: 0.7 * smooth(k) * (1 - smooth(seg(z, 0.05, 0.4))),
    // Small stones lift off the platform before anything is seen.
    stones: (i, r) => {
      const a = q - 0.35 - r[0]! * 0.7, b = Math.max(0, q - RISE)
      if (i > 60 || a <= 0) return null
      return chip(view, 0.5 + (r[3]! - 0.5) * 0.5 * (1 + b), 0.96 - 0.05 * a * a * (1 + r[1]!) - b * (0.35 + 0.9 * r[2]!) + 0.35 * b * b, (0.003 + 0.02 * r[5]! ** 3) * view.zoom * (1 - 0.8 * seg(z, 0.2, 1.4)), a, r)
    },
  }
}

const PAINTED = 33 / 24
/** The paper starts to tear here. White that is torn away in full light would flash. */
const GOES_DARK = AT.paperTears - 0.1 - AT.title
/** Its face sinks into the dark, and the title is painted over it. */
const name = (q: number, moving: boolean): Frame => ({ picture: 'giant', view: inside(0.62, 0.4, 1.16 + 0.03 * Math.max(0, q)), fade: 0.3, title: q, light: moving ? lerp(1, 0.32, smooth(seg(q, GOES_DARK - 0.55, GOES_DARK))) : 1 })
/** The face-off, exactly as it stands in every round. */
const arena = (q: number): Frame => ({ picture: 'platform', view: { ...WHOLE, zoom: 1 + 0.05 * (1 - outExpo(seg(q, -0.2, 0.9))) } })

/** A stone at a place in the picture. */
const chip = (view: View, x: number, y: number, s: number, turned: number, r: readonly number[]): Stone => ({
  p: [(x - view.x) * view.zoom * WIDE * 2, -(y - view.y) * view.zoom * 2, r[7]!], s, r: [turned * 5 * (r[8]! - 0.5) + r[6]! * 6, turned * 4, 0],
})
const WIDE = 16 / 9

const DARK = `
precision highp float;
in vec2 v; out vec4 o;
uniform vec4 uView,uEyes; uniform vec3 uInk; uniform vec2 uVeil; uniform float uLit,uOpen,uTime;
float h1(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}
${CAMERA}
void main(){
  vec2 q=camera(v,uView);
  // Clouds of dark with a torn lower edge, the same on both sides. They leave out whoever crouches in front of them.
  vec2 m=vec2(abs(q.x-.5),q.y); float torn=(vn(m*vec2(9.,5.)+vec2(uTime*.05,uTime*.1))-.5)*.10+(vn(m*vec2(30.,16.))-.5)*.03;
  float low=uVeil.x+uVeil.y*(1.-smoothstep(.33,.38,m.x));
  vec2 r=(q-vec2(.5,.74))/vec2(.10,.21); float a=smoothstep(.055,-.075,q.y-low+torn)*smoothstep(.75,1.15,dot(r,r)); a*=step(-.2,uVeil.x);
  // The first shadow slides off along a slanting edge.
  float edge=q.x*.8+(1.-q.y)*.6; a=max(a,(1.-smoothstep(-.22,.0,uLit*1.9-edge+(vn(q*7.)-.5)*.12))*step(uLit,.999));
  vec3 c=uInk*.55; float lid=(1.-uOpen)*(1.-smoothstep(.5,1.,length((q-uEyes.xy)/uEyes.zw))); c=mix(c,vec3(.012),lid*(1.-a)); a=max(a,lid);
  o=vec4(c*a,a);
}`

const raw = (vertex: string, fragment: string, more: { readonly transparent?: boolean } = {}) => new THREE.RawShaderMaterial({
  glslVersion: THREE.GLSL3, vertexShader: vertex.replace('#version 300 es', ''), fragmentShader: fragment.replace('#version 300 es', ''), uniforms: {}, depthTest: false, depthWrite: false,
  ...(more.transparent && { transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }),
})
const tell = (material: THREE.RawShaderMaterial, values: Values): void => {
  for (const [name, value] of Object.entries(values)) (material.uniforms[name] ??= { value: null }).value = value.length === 1 ? value[0] : value
}
/** A shape whose corners the shader makes up from their numbers. */
function shape(corners: readonly number[], material: THREE.Material, order: number, many?: number): THREE.Mesh {
  const geometry = many === undefined ? new THREE.BufferGeometry() : Object.assign(new THREE.InstancedBufferGeometry(), { instanceCount: many })
  geometry.setIndex([...corners])
  const mesh = new THREE.Mesh(geometry, material)
  mesh.frustumCulled = false
  mesh.renderOrder = order
  return mesh
}

const breath = () => new Promise((resolve) => { setTimeout(resolve) })

/** Loads and prepares everything. Resolves when the first play will be as smooth as the second. */
export async function openShots(canvas: HTMLCanvasElement, gl: WebGL2RenderingContext, { width, height, shrink }: FilmSize, world: Exclude<WorldName, 'ink'>): Promise<OpeningFilm> {
  const living = WORLDS[world].living!
  const bonesOf = (name: Picture): Bones | undefined => (name === 'hood' ? LOOKS[world].bones : BONES[name])
  const names = ['hood', 'platform', 'giant'] as const
  const images = names.map((name) => picture(name))
  await Promise.all([load(['title', 'rocks'], shrink).whole, document.fonts.load('100px Big'), ...images.map((image) => image.decode())])

  const renderer = new THREE.WebGLRenderer({ canvas, context: gl })
  renderer.setPixelRatio(1)
  renderer.setSize(width, height, false)
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace
  const texture = (source: HTMLImageElement | HTMLCanvasElement) => {
    const made = new THREE.Texture(source)
    Object.assign(made, { flipY: false, colorSpace: THREE.NoColorSpace, generateMipmaps: false, minFilter: THREE.LinearFilter, needsUpdate: true })
    return made
  }
  const drawings = new Map<Picture, { readonly image: THREE.Texture; readonly bones: THREE.Texture; readonly size: readonly [number, number] }>(
    names.map((name, i) => [name, { image: texture(images[i]!), bones: texture(sketch(bonesOf(name))), size: [images[i]!.naturalWidth, images[i]!.naturalHeight] }]))

  const scene = new THREE.Scene()
  const camera = new THREE.OrthographicCamera(-WIDE, WIDE, 1, -1, -10, 10)
  const paint = raw(VERTEX, FRAGMENT)
  const specks = raw(SPECK_VERTEX, SPECK_FRAGMENT, { transparent: true })
  const dark = raw(VERTEX, DARK, { transparent: true })
  const floating = shape([0, 1, 2, 2, 1, 3], specks, 1, living.amount)
  floating.material = specks
  specks.side = THREE.DoubleSide
  const rubble = stones(61, 11)
  rubble.renderOrder = 3
  rubble.u.uExp.value = 0.62
  scene.add(shape([0, 1, 2], paint, 0), floating, shape([0, 1, 2], dark, 2), rubble)
  const post = makePost(renderer, width, height)
  const cuts = makeTransitions(renderer)
  const title = makeTitle(subtitle())
  const shade = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, depthTest: false })
  const over = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), shade)
  over.renderOrder = 1
  title.add(over)
  const ink = new THREE.Color().setStyle(getComputedStyle(document.documentElement).getPropertyValue('--ink').trim(), THREE.LinearSRGBColorSpace)

  const shots: readonly Shot[] = [
    { at: 0, run: hood(LOOKS[world].eyes), stands: 1.62 + 0.6 },
    { at: AT.whipDown, run: platform, stands: 1.9, cut: 'T1', how: { dir: [0, -1], seed: 3, soft: 1 } },
    { at: AT.clothPasses, run: tower(-1), stands: 1.1, cut: 'T3', how: { dir: [-1, 0], seed: 5, cloth: LOOKS[world].cloth } },
    { at: AT.whipAcross, run: tower(1), stands: 1.1, cut: 'T1', how: { dir: [1, 0], seed: 9, soft: 1 } },
    { at: AT.rushIn, run: rise, stands: HIT + 1.5, cut: 'T5', how: { focus: [0.5, 0.42], seed: 2, soft: 1 } },
    { at: AT.title, run: name, stands: 1.9, cut: 'T2', how: { dir: [1, 0], seed: 6 } },
    { at: AT.faceOff, run: arena, stands: 1, cut: 'T4', how: { seed: 4 } },
  ]

  function drawShot(shot: Shot, t: number, moving: boolean, target: THREE.WebGLRenderTarget | null): void {
    const q = moving ? t - shot.at : shot.stands
    const frame = shot.run(q, moving)
    const { image, bones, size } = drawings.get(frame.picture)!
    const about = bonesOf(frame.picture)
    const moment = { seconds: moving ? t : 3, since: LONG_AGO, colour: null, view: frame.view }
    tell(paint, paintValues(living, frame.picture, about, size, [width, height], moment))
    Object.assign(paint.uniforms, { uImage: { value: image }, uBones: { value: bones } })
    tell(specks, speckValues(living, about, [width, height], moment))
    floating.visible = specksIn(living, about) > 0 && frame.veil === undefined && frame.title === undefined
    tell(dark, { uView: [frame.view.x, frame.view.y, frame.view.zoom, frame.view.lean], uEyes: LOOKS[world].eyes, uInk: ink.toArray(), uVeil: [LOOKS[world].dark[0] + (frame.veil ?? TORN), LOOKS[world].dark[1]], uLit: [frame.lit ?? 1], uOpen: [frame.eyes ?? 1], uTime: [moment.seconds] })
    rubble.visible = frame.stones !== undefined && moving
    if (frame.stones && moving) rubble.place(frame.stones)

    post.reset()
    post.u.uTime.value = on(moment.seconds, 12)
    post.u.uVig.value = 0.35
    post.u.uBot.value = frame.bottom ?? 0
    post.u.uFade.value = frame.fade ?? 1
    if (moving) {
      smear(frame.view, shot.run(q - SHUTTER, true).view)
      post.u.uLn.value.set(0.5, 0.5, frame.lines ?? 0, shot.at)
      post.u.uLnC.value = 0.4
    }
    shade.opacity = 1 - (frame.light ?? 1)
    if (frame.title !== undefined) letter(frame.title, t, moving)
    post.draw(scene, camera, target, frame.title === undefined ? null : title)
  }

  /** Whatever the camera passes is smeared along its way. Without this every small light would flicker while the camera is fast. A slow camera stays sharp. */
  function smear(now: View, then: View): void {
    const across = (now.x - then.x) * now.zoom, down = (now.y - then.y) * now.zoom, closer = 1 - then.zoom / now.zoom
    const much = (by: number) => by * smooth(seg(Math.abs(by), 0.004, 0.022))
    post.u.uDir.value.set(much(across), -much(down))
    post.u.uRad.value.set(0.5, 0.5, much(closer))
  }

  /** The strokes of the title land one by one, as in the film, but the white of it stands still. */
  function letter(q: number, t: number, moving: boolean): void {
    const painted = on(q, 48) - 0.1
    const { uT, uS, uK, uTime } = title.u
    uTime.value = moving ? on(t, 12) : 0
    uT.value = clamp(painted / PAINTED) * 1.05
    uS.value = seg(q, 0.18 + PAINTED, 0.52 + PAINTED)
    uK.value = q > 1.5 ? 1 + 0.012 * (q - 1.5) : 1
  }

  const [before, after] = [0, 1].map(() => new THREE.WebGLRenderTarget(width, height, { depthBuffer: false })) as [THREE.WebGLRenderTarget, THREE.WebGLRenderTarget]
  function renderAt(at: number, calm: boolean): void {
    const t = Math.max(0, at), moving = !calm
    const half = (shot: Shot): number => (shot.cut ? seconds(shot.cut, calm) / 2 : 0)
    const i = Math.max(0, shots.findLastIndex((shot) => t >= shot.at - half(shot)))
    const shot = shots[i]!, h = half(shot)
    if (!shot.cut || t >= shot.at + h) { drawShot(shot, t, moving, null); return }
    drawShot(shots[i - 1]!, t, moving, before)
    drawShot(shot, t, moving, after)
    cuts.draw(shot.cut, before.texture, after.texture, (t - shot.at + h) / (2 * h), { ...shot.how, calm })
  }
  // A warm-up uploads every picture and compiles every shader. It takes a breath after each frame, so the page stays alive meanwhile.
  await cuts.compile()
  for (const shot of shots) for (const late of [0, 0.5, 1.6]) { await breath(); renderAt(shot.at + late, false) }
  return { renderAt }
}

function subtitle(): HTMLCanvasElement {
  const canvas = document.createElement('canvas')
  canvas.width = 2048
  canvas.height = 256
  const pen = canvas.getContext('2d')!
  pen.fillStyle = '#000'
  pen.fillRect(0, 0, 2048, 256)
  pen.fillStyle = '#fff'
  pen.font = '224px Big'
  pen.textAlign = 'center'
  pen.textBaseline = 'middle'
  pen.fillText('Truth or lie?', 1024, 136, 2000)
  return canvas
}
