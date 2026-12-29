/** The drawings of the opening, in the order in which it needs them. */

/** Without these it can't begin: the face in the hood under the hand's shadow, its eye, and the clouds. */
export const BEGINNING = ['hoodcut', 'eye', 'P1', 'handL', 'smokeA', 'smokeB'] as const
/** After three seconds the camera lands on the platform. */
export const LANDING = ['platform', 'crouch', 'rocks'] as const
/** After five it flies over the towers. The giant and the title come later still. */
export const FLIGHTS = ['roof', 'towerL', 'towerR'] as const
export const LAST = ['handR', 'title'] as const
export type Drawing = (typeof BEGINNING)[number] | (typeof LANDING)[number] | (typeof FLIGHTS)[number] | (typeof LAST)[number]

/** How far each drawing comes out of the picture. These four lie flat. */
export const RELIEFS = ([...BEGINNING, ...LANDING, ...FLIGHTS, ...LAST] as const).filter((name) => !['title', 'roof', 'rocks', 'eye'].includes(name))

/** A phone draws it at half the size, from drawings that are half as wide. They are made by lab/opening-small.mjs. */
export const drawingUrl = (name: Drawing, small: boolean): string => `/opening/${small ? 'small/' : ''}${name}.webp`
export const reliefUrl = (name: Drawing): string => `/opening/${name}.z.png`

/** A screen with fewer pixels, or a phone. */
export const smallOpening = (): boolean => Math.max(screen.width, screen.height, innerWidth) * devicePixelRatio < 1400 || matchMedia('(pointer: coarse)').matches
