export const PORTAL_COUNT = 12
export const TOP_SPEED = 74
export const INDOORS = 300
export const OUTDOORS = -160

export interface CameraState {
  x: number
  y: number
  z: number
  tx: number
  ty: number
  tz: number
  fov: number
  roll: number
  shake: number
  shiftX: number
  shiftY: number
}

interface Measures {
  long: number
  tall: number
  wide: number
  base: number
}

interface Readout {
  value: number
  shown: number
}

interface Scrims {
  low: number
  side: number
  desk: number
  logo: number
}

export interface StageState {
  camera: CameraState
  portals: Record<string, number>
  key: number
  sides: number
  rim: number
  front: number
  boot: number
  lamps: number
  tail: number
  tunnel: number
  ember: number
  daylight: number
  night: number
  exit: number
  title: number
  speed: number
  whirl: number
  flap: number
  clay: number
  scrims: Scrims
  ghost: number
  roll: number
  isolate: number
  motor: number
  pack: number
  charge: number
  canopy: number
  cabin: number
  screens: number
  pace: number
  flow: number
  measures: Measures
  clock: Readout & { ahead: number }
  power: Readout
  range: Readout
  signs: Record<string, number>
}

export const everyPortal = (level: number): Record<string, number> =>
  Object.fromEntries(Array.from({ length: PORTAL_COUNT }, (_, i) => [i, level]))

export const createStageState = (): StageState => ({
  camera: {
    x: 0,
    y: 0.62,
    z: 7.4,
    tx: 0,
    ty: 0.42,
    tz: 2,
    fov: 26,
    roll: 0,
    shake: 0,
    shiftX: 0,
    shiftY: 0
  },
  portals: everyPortal(0),
  key: 0,
  sides: 0,
  rim: 0,
  front: 0,
  boot: 1,
  lamps: 1,
  tail: 0,
  tunnel: 0,
  ember: 0,
  daylight: 0,
  night: 0,
  exit: INDOORS,
  title: 0,
  speed: 0,
  whirl: 0,
  flap: 0,
  clay: 0,
  scrims: { low: 0, side: 0, desk: 0, logo: 0 },
  ghost: 0,
  roll: 0,
  isolate: 0,
  motor: 0,
  pack: 0,
  charge: 0,
  canopy: 0,
  cabin: 0,
  screens: 0,
  pace: 0,
  flow: 0,
  measures: { long: 0, tall: 0, wide: 0, base: 0 },
  clock: { value: 0, shown: 0, ahead: 9 },
  power: { value: 0, shown: 0 },
  range: { value: 0, shown: 0 },
  signs: {}
})
