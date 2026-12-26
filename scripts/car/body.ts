import { FRONT_AXLE, FRONT_RADIUS, REAR_AXLE, REAR_RADIUS } from '../../src/shared/lib/anatomy'
import type { Opening } from './hem'
import { constant, curve, smax, smin, smoothstep, type Field } from './math'
import { axleCylinder, outline, pod } from './shapes'

const hull = pod({
  cx: constant(0),
  cy: curve(
    [2.42, 0.31],
    [2, 0.32],
    [1.6, 0.35],
    [1.2, 0.38],
    [0.8, 0.4],
    [0.3, 0.42],
    [-0.3, 0.44],
    [-0.9, 0.46],
    [-1.5, 0.5],
    [-2, 0.54],
    [-2.4, 0.58]
  ),
  halfWidth: curve(
    [2.42, 0.66],
    [2, 0.72],
    [1.6, 0.76],
    [1.2, 0.8],
    [0.8, 0.84],
    [0.3, 0.86],
    [-0.3, 0.86],
    [-0.9, 0.82],
    [-1.5, 0.78],
    [-2, 0.74],
    [-2.4, 0.7]
  ),
  top: curve(
    [2.42, 0.06],
    [2.2, 0.118],
    [1.9, 0.17],
    [1.6, 0.205],
    [1.2, 0.245],
    [0.8, 0.272],
    [0.3, 0.288],
    [-0.3, 0.295],
    [-0.9, 0.295],
    [-1.5, 0.275],
    [-2, 0.245],
    [-2.4, 0.21]
  ),
  bottom: curve([2.42, 0.17], [2, 0.2], [1.6, 0.24], [0.8, 0.28], [-1, 0.3], [-2.4, 0.3]),
  power: curve([2.42, 3.4], [1.2, 3.4], [0, 3.6], [-2.4, 3.4]),
  front: 2.44,
  back: -2.7,
  frontRound: 0.06
})

const fenderPod = pod({
  cx: curve([2.44, 0.765], [1.9, 0.79], [1.42, 0.8], [0.9, 0.805], [0.3, 0.78]),
  cy: constant(0.42),
  halfWidth: curve([2.44, 0.185], [1.9, 0.205], [1.42, 0.212], [0.9, 0.18], [0.3, 0.09]),
  top: curve(
    [2.44, 0.09],
    [2.2, 0.205],
    [1.85, 0.32],
    [1.42, 0.388],
    [1, 0.362],
    [0.6, 0.275],
    [0.2, 0.16]
  ),
  bottom: curve([2.44, 0.3], [1.9, 0.32], [0.3, 0.32]),
  power: curve([2.44, 3.3], [1.42, 3.5], [0.3, 2.6]),
  front: 2.44,
  back: 0,
  frontRound: 0.07,
  backRound: 0.3,
  lean: constant(-0.05)
})

const haunchPod = pod({
  cx: curve([0.3, 0.74], [-0.4, 0.8], [-0.9, 0.825], [-1.38, 0.83], [-1.9, 0.812], [-2.4, 0.775]),
  cy: constant(0.5),
  halfWidth: curve(
    [0.3, 0.08],
    [-0.4, 0.15],
    [-0.9, 0.2],
    [-1.38, 0.212],
    [-1.9, 0.2],
    [-2.4, 0.175]
  ),
  top: curve([0.3, 0.12], [-0.4, 0.235], [-0.9, 0.345], [-1.38, 0.4], [-1.9, 0.385], [-2.4, 0.36]),
  bottom: constant(0.36),
  power: curve([0.3, 2.5], [-1.38, 3.1], [-2.4, 3.2]),
  front: 0.55,
  back: -2.7,
  frontRound: 0.45,
  lean: constant(-0.08)
})

const canopyBase = curve(
  [1.6, 0.5],
  [1.3, 0.54],
  [0.95, 0.59],
  [0.5, 0.635],
  [0, 0.65],
  [-2.4, 0.65]
)
const canopyCrown = curve(
  [1.6, 0.545],
  [1.42, 0.61],
  [1.2, 0.705],
  [0.95, 0.815],
  [0.6, 0.97],
  [0.2, 1.07],
  [-0.2, 1.088],
  [-0.7, 1.035],
  [-1.3, 0.94],
  [-2.3, 0.835]
)

const canopyWidth = curve(
  [1.6, 0.2],
  [1.35, 0.36],
  [0.95, 0.5],
  [0.55, 0.575],
  [0.15, 0.6],
  [-0.35, 0.555],
  [-0.9, 0.42],
  [-1.5, 0.22],
  [-2.2, 0.06]
)

const canopyPod = pod({
  cx: constant(0),
  cy: canopyBase,
  halfWidth: canopyWidth,
  top: (z) => canopyCrown(z) - canopyBase(z),
  bottom: constant(0.3),
  power: curve([1.6, 2.2], [0.2, 2.7], [-0.9, 2.3], [-2.2, 2]),
  front: 1.66,
  back: -2.5,
  frontRound: 0.24,
  backRound: 0.3
})

const channelPod = pod({
  cx: curve([1.1, 1.06], [0.4, 1.03], [-0.4, 1], [-1, 0.98]),
  cy: curve([1.1, 0.27], [0.4, 0.31], [-0.4, 0.39], [-1, 0.46]),
  halfWidth: curve([1.1, 0.1], [0.7, 0.24], [0.2, 0.28], [-0.4, 0.24], [-1, 0.16]),
  top: curve([1.1, 0.1], [0.4, 0.15], [-0.4, 0.18], [-1, 0.16]),
  bottom: curve([1.1, 0.12], [0.4, 0.16], [-0.4, 0.22], [-1, 0.24]),
  power: constant(2.4),
  front: 1.25,
  back: -0.93,
  frontRound: 0.5,
  backRound: 0.16
})

const intakePod = pod({
  cx: constant(0.872),
  cy: constant(0.45),
  halfWidth: constant(0.076),
  top: constant(0.09),
  bottom: constant(0.12),
  power: constant(3.4),
  front: -0.6,
  back: -1.2,
  frontRound: 0.02,
  backRound: 0.02
})

const swept = (x: number, z: number): number =>
  z +
  0.36 * Math.abs(x / 0.95) ** 2.2 * smoothstep(1.1, 2.3, z) -
  0.12 * Math.abs(x / 0.95) ** 2.5 * smoothstep(-1.6, -2.4, z)

const facet = (
  angle: number,
  cx: (z: number) => number,
  cy: (z: number) => number,
  reach: (z: number) => number
): Field => {
  const c = Math.cos(angle)
  const s = Math.sin(angle)
  return (x, y, z) => (x - cx(z)) * c + (y - cy(z)) * s - reach(z)
}

const fenderFacet = facet(
  0.92,
  constant(0.81),
  constant(0.42),
  curve(
    [2.44, 0.225],
    [2.1, 0.292],
    [1.7, 0.37],
    [1.42, 0.392],
    [1.1, 0.392],
    [0.7, 0.37],
    [0.2, 0.33]
  )
)

const haunchFacet = facet(
  0.86,
  constant(0.82),
  constant(0.5),
  curve(
    [0.4, 0.3],
    [-0.2, 0.318],
    [-0.7, 0.352],
    [-1.1, 0.392],
    [-1.38, 0.402],
    [-1.9, 0.38],
    [-2.4, 0.335]
  )
)

export const canopyField: Field = (x, y, z) => canopyPod(Math.abs(x), y, z)

const frontFender: Field = (x, y, z) => smax(fenderPod(x, y, z), fenderFacet(x, y, z), 0.012)
const haunch: Field = (x, y, z) => smax(haunchPod(x, y, z), haunchFacet(x, y, z), 0.012)

export const lampTop = curve(
  [0.1, 0.325],
  [0.17, 0.345],
  [0.3, 0.388],
  [0.62, 0.488],
  [0.885, 0.548],
  [1.1, 0.59]
)

const NOSE = 2.452
const RAKE = 0.32

const crest = curve(
  [0, 0.398],
  [0.12, 0.4],
  [0.3, 0.424],
  [0.62, 0.518],
  [0.885, 0.575],
  [1.1, 0.612]
)

const visor: Field = (x, y, z) => {
  const front = z + RAKE * Math.max(y - 0.3, 0)
  const behind = Math.max(2.33 - z, 0)
  const top = crest(x) - 1.15 * behind * behind
  const side = (x - 0.985 + 0.24 * (y - 0.2)) * 0.972
  return smax(
    smax((y - top) * 0.92, (front - NOSE) * 0.95, 0.045),
    Math.max(side, 0.06 - y, 1.7 - z),
    0.05
  )
}

const tailTop = curve(
  [0, 0.735],
  [0.3, 0.73],
  [0.46, 0.732],
  [0.6, 0.768],
  [0.72, 0.81],
  [0.9, 0.85]
)

const ducktail: Field = (x, y, z) => {
  const ahead = Math.max(z + 2.4, 0)
  const top = tailTop(x) + 0.032 - 0.9 * ahead * ahead
  return smax((y - top) * 0.92, Math.max(x - 0.96, 0.4 - y, z + 1.9), 0.03)
}

export const skinField: Field = (sx, y, sz) => {
  const x = Math.abs(sx)
  const z = swept(x, sz)
  let d = smin(hull(x, y, z), frontFender(x, y, z), 0.07)
  d = smin(d, visor(x, y, z), 0.11)
  d = smin(d, haunch(x, y, z), 0.12)
  d = smin(d, canopyPod(x, y, z), 0.045)
  d = smin(d, ducktail(x, y, z), 0.06)
  d = smax(d, 0.105 - y, 0.03)
  d = smax(d, -2.3 - z - (y - 0.6) * 0.35, 0.02)
  return d
}

const lampOutline = outline(
  [
    [0.17, 0.335],
    [0.3, 0.392],
    [0.62, 0.49],
    [0.836, 0.538],
    [0.866, 0.516],
    [0.902, 0.215],
    [0.87, 0.18],
    [0.3, 0.296]
  ],
  0.01
)

const mouthOutline = outline(
  [
    [-0.4, 0.262],
    [0, 0.262],
    [0.86, 0.076],
    [0.86, 0],
    [-0.4, 0]
  ],
  0.01
)

const ductOutline = outline(
  [
    [-0.4, 2.12],
    [0.02, 2.12],
    [0.44, 1.7],
    [0.4, 1.46],
    [-0.4, 1.46]
  ],
  0.02
)

const LAMP_BACK = 2.2

export const lampCarve: Field = (sx, y, sz) => {
  const x = Math.abs(sx)
  const z = swept(x, sz)
  const depth = 2.42 - z
  const roof = (y - lampTop(x) + 0.4 * depth) * 0.9
  return Math.max(lampOutline(x, y) + depth * 0.05, roof - 0.01, LAMP_BACK - z)
}

const LOUVRES = [1.6, 1.545, 1.49, 1.435, 1.38, 1.325]

const louvreCarve: Field = (sx, y, z) => {
  const x = Math.abs(sx)
  let slot = Number.POSITIVE_INFINITY
  for (const centre of LOUVRES)
    slot = Math.min(slot, Math.abs(z - centre - (x - 0.8) * 0.5 + (y - 0.8) * 0.8) - 0.0085)
  return smax(slot, Math.max(Math.abs(x - 0.785) - 0.082, 0.7 - y), 0.01)
}

export const mouthCarve: Field = (sx, y, sz) => {
  const x = Math.abs(sx)
  const z = swept(x, sz)
  const back = 1.98 - 0.45 * smoothstep(0.15, 0.115, y)
  return Math.max(mouthOutline(x, y) + (2.42 - z) * 0.05, back - z)
}

export const ductCarve: Field = (sx, y, sz) => {
  const x = Math.abs(sx)
  const floor = 0.33 + (2.12 - sz) * 0.24
  return smax(ductOutline(x, sz), floor - y, 0.01)
}

const recessOutline = outline(
  [
    [-0.4, 0.45],
    [0.3, 0.45],
    [0.64, 0.4],
    [0.9, 0.365],
    [0.925, 0.5],
    [0.905, 0.76],
    [0.84, 0.81],
    [0.72, 0.812],
    [0.6, 0.765],
    [0.46, 0.725],
    [-0.4, 0.735]
  ],
  0.012
)

export const tailCarve: Field = (sx, y, sz) => {
  const x = Math.abs(sx)
  const z = swept(x, sz)
  const plane = -2.3 - z - (y - 0.6) * 0.35
  return Math.max(recessOutline(x, y) - plane * 0.12, -plane - 0.1)
}

export const diffuserRamp = curve(
  [-1.2, 0.02],
  [-1.55, 0.09],
  [-1.9, 0.2],
  [-2.2, 0.31],
  [-2.6, 0.44]
)

export const diffuserHalf = (z: number): number => 0.6 + 0.26 * smoothstep(-1.72, -1.98, z)

const diffuserCarve: Field = (sx, y, z) => {
  const x = Math.abs(sx)
  const side = x - diffuserHalf(z)
  return smax(y - diffuserRamp(z), side, 0.02)
}

export const frontArch: Field = (sx, y, z) =>
  axleCylinder(FRONT_RADIUS, FRONT_AXLE, FRONT_RADIUS + 0.034, 0.668, 2)(Math.abs(sx), y, z)
export const rearArch: Field = (sx, y, z) =>
  axleCylinder(REAR_RADIUS, REAR_AXLE, REAR_RADIUS + 0.034, 0.64, 2)(Math.abs(sx), y, z)

const BELT: [number, number][] = [
  [1.7, 0.598],
  [1.42, 0.612],
  [1.2, 0.652],
  [0.95, 0.684],
  [0.6, 0.718],
  [0.2, 0.74],
  [-0.2, 0.765],
  [-0.5, 0.815],
  [-0.98, 0.93]
]

export const beltLine = curve(...BELT)

const glassTail = (z: number, y: number): number => (-0.98 - z) * 0.61 + (y - 0.93) * 0.792

export const glassRegion: Field = (sx, y, z) =>
  Math.max((beltLine(z) - y) * 0.94, glassTail(z, y), Math.abs(sx) - canopyWidth(z) - 0.07)

export const panelField: Field = (x, y, z) =>
  smax(skinField(x, y, z), -channelPod(Math.abs(x), y, z), 0.03)

export const intakeCarve: Field = (sx, y, z) => intakePod(Math.abs(sx), y, z)

export const OPENINGS: Opening[] = [
  { carve: lampCarve, round: 0.005, depth: 0.03 },
  { carve: mouthCarve, round: 0.006, depth: 0.028 },
  { carve: ductCarve, round: 0.006, depth: 0.024 },
  { carve: louvreCarve, round: 0.0035, depth: 0.022 },
  { carve: intakeCarve, round: 0.008, depth: 0.028 },
  { carve: frontArch, round: 0.007, depth: 0.04 },
  { carve: rearArch, round: 0.007, depth: 0.04 },
  { carve: tailCarve, round: 0.006, depth: 0.026 },
  { carve: diffuserCarve, round: 0.006, depth: 0.026 },
  { carve: glassRegion, round: 0.004, depth: 0.014 }
]

export function unsweep(x: number, z: number): number {
  let guess = z
  for (let i = 0; i < 24; i++) guess += z - swept(x, guess)
  return guess
}
