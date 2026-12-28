/** When things happen in the opening film, in milliseconds. The pictures (film.js) and the sounds (shared/plans.ts) both take their times from here. */
export const OPENING = {
  eyeOpens: 1620,
  whipDown: 2850,
  stoneCracks: 3470,
  clothPasses: 5100,
  whipAcross: 6900,
  rushIn: 8700,
  /** Nothing is heard from here until the hit. */
  hush: 8950,
  giantRises: 9750,
  hit: 10_170,
  brushWipes: 11_600,
  title: 11_750,
  paperTears: 14_050,
  faceOff: 14_350,
  /** From here the last picture stays, still breathing, for as long as it is needed. */
  ends: 15_200,
} as const
