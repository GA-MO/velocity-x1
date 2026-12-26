export type Point = readonly [x: number, y: number, z: number]

export const FRONT_AXLE = 1.42
export const REAR_AXLE = -1.38
export const FRONT_RADIUS = 0.352
export const REAR_RADIUS = 0.372
export const FRONT_HUB = 0.838
export const REAR_HUB = 0.845
export const REAR_WIDTH = 1.2

export const CANOPY_HINGE = { y: 0.61, z: 1.56 }
export const FLAP_PIVOT = { y: 1.005, z: -2.31 }

export const OPENED_MOTOR: Point = [0.18, 0.332, REAR_AXLE]
export const MOTORS: Point[] = [
  OPENED_MOTOR,
  [-0.18, 0.332, REAR_AXLE],
  [0.16, 0.312, FRONT_AXLE],
  [-0.16, 0.312, FRONT_AXLE]
]

export const LAMPS = {
  upper: { inner: [0.235, 0.349, 2.373], outer: [0.842, 0.513, 2.083] },
  lower: { inner: [0.235, 0.323, 2.383], outer: [0.872, 0.204, 2.12] }
} satisfies Record<string, { inner: Point; outer: Point }>

export interface PackBay {
  x: number
  z: number
  width: number
  depth: number
  layers: number
  across: number
  rows: number
}

export const PACK_FLOOR = 0.145
export const PACK_LAYER = 0.095
export const PACK_BAYS: PackBay[] = [
  { x: 0.465, z: 0.2, width: 0.26, depth: 1.4, layers: 3, across: 5, rows: 32 },
  { x: -0.465, z: 0.2, width: 0.26, depth: 1.4, layers: 3, across: 5, rows: 32 },
  { x: 0, z: -0.8, width: 1.19, depth: 0.45, layers: 2, across: 24, rows: 10 }
]
export const CELLS = PACK_BAYS.reduce((sum, bay) => sum + bay.across * bay.rows * bay.layers, 0)
