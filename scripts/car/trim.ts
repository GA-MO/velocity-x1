import { FLAP_PIVOT } from '../../src/shared/lib/anatomy'
import { diffuserHalf, diffuserRamp, lampTop, unsweep } from './body'
import { loft, plate, solid, type Quad } from './loft'
import { around } from './machined'
import { curve, mix, smax, smoothstep, type Field, type Vec2, type Vec3 } from './math'
import { createBuilder, finish, hexahedron, strip } from './surface'

export const SPLITTER = { half: 1.002, back: 1.84, nose: 2.495, corner: 0.07 }

const splitterFront = (x: number): number => {
  const over = Math.max(0, x - (SPLITTER.half - SPLITTER.corner))
  const cut = SPLITTER.corner - Math.sqrt(Math.max(SPLITTER.corner ** 2 - over ** 2, 0))
  return unsweep(x, SPLITTER.nose) - cut
}

function slab(top: Vec3[], drop: (point: Vec3) => Vec3): Vec3[] {
  return [...top, ...top.toReversed().map(drop)]
}

const both = <T>(build: (side: 1 | -1) => T): T[] => [build(1), build(-1)]

export function splitter() {
  const count = 72
  const sections = Array.from({ length: count + 1 }, (_, i) => {
    const s = Math.sin(((i / count) * 2 - 1) * (Math.PI / 2))
    const x = s * SPLITTER.half
    const y = 0.086 + 0.055 * smoothstep(0.84, 0.99, Math.abs(x))
    const front = splitterFront(Math.abs(x))
    const row: Vec3[] = [
      [x, y + 0.008, SPLITTER.back],
      [x, y + 0.01, SPLITTER.back + 0.004],
      [x, y + 0.01, front - 0.012],
      [x, y + 0.0085, front - 0.005],
      [x, y + 0.004, front - 0.0005]
    ]
    return slab(row, ([px, py, pz]) => [px, 2 * y - py, pz])
  })
  const fences = both((side) =>
    plate(
      [
        [2.02, 0.1],
        [1.84, 0.1],
        [1.84, 0.235],
        [1.9, 0.235]
      ],
      (z, y, depth) => [side * (0.992 + depth), y, z],
      0.006,
      0.006
    )
  )
  return solid([loft(sections), ...fences])
}

const SILL_LIP = Array.from({ length: 9 }, (_, k) => -0.09 + k * 0.01)

const sillPlan = curve([1.0, 0.985], [0.6, 0.965], [0.1, 0.955], [-0.4, 0.965], [-0.98, 1.0])

export function sills() {
  const count = 64
  return solid(
    both((side) =>
      loft(
        Array.from({ length: count + 1 }, (_, i) => {
          const z = mix(-0.985, 1.02, i / count)
          const edge = sillPlan(z)
          const kick = 0.13 * smoothstep(-0.45, -0.98, z)
          const at = (x: number, rise: number): Vec3 => [
            side * x,
            0.092 + kick * smoothstep(edge - 0.09, edge, x) + rise,
            z
          ]
          const across = [0.5, 0.7, ...SILL_LIP.map((x) => edge + x)]
          const row = [...across.map((x) => at(x, 0.01)), at(edge - 0.004, 0.0085), at(edge, 0.004)]
          const under = [
            ...across.map((x) => at(x, -0.01)),
            at(edge - 0.004, -0.0085),
            at(edge, -0.004)
          ]
          return [...row, ...under.toReversed()]
        })
      )
    )
  )
}

const FLOOR_FRONT = 1.86
export const floorField: Field = (sx, y, z) => {
  const x = Math.abs(sx)
  return Math.max(Math.abs(y - 0.1) - 0.012, x - 0.62, z - FLOOR_FRONT, -1.5 - z)
}

const camber = curve([-1, -0.16], [-0.5, -0.02], [0.1, 0.045], [0.6, 0.02], [1, -0.06])
const foilThickness = curve([-1, 0.012], [-0.5, 0.07], [0.2, 0.115], [0.7, 0.09], [1, 0.02])

export const WING_SPAN = 0.88
const wingSweep = (x: number): number => 0.06 * (x / WING_SPAN) ** 2
const wingDroop = (x: number): number => 0.035 * (x / WING_SPAN) ** 2

function aerofoil(half: number, tilt: number): Vec2[] {
  const count = 24
  const c = Math.cos(tilt)
  const s = Math.sin(tilt)
  const side = (sign: 1 | -1): Vec2[] =>
    Array.from({ length: count + 1 }, (_, i): Vec2 => {
      const u = -Math.cos((i / count) * Math.PI)
      const nose = Math.sqrt(Math.max(1 - (Math.max(u - 0.84, 0) / 0.16) ** 2, 0))
      const body = Math.max(foilThickness(u) * half, 0.0013) * nose
      const z = u * half
      const y = camber(u) * half + sign * body
      return [z * c + y * s, y * c - z * s]
    })
  return [...side(1), ...side(-1).toReversed()]
}

function span(profile: Vec2[], half: number, z: number, y: number): Quad[] {
  const count = 44
  return loft(
    Array.from({ length: count + 1 }, (_, i) => {
      const x = mix(-half, half, i / count)
      return profile.map(([lz, ly]): Vec3 => [x, y + ly - wingDroop(x), z + lz - wingSweep(x)])
    })
  )
}

export const WING = { z: -2.17, y: 0.965 }

export function wing() {
  const plates = both((side) =>
    plate(
      [
        [0.16, -0.04],
        [0.1, -0.1],
        [-0.2, -0.13],
        [-0.27, 0.085],
        [-0.2, 0.095],
        [0.12, 0.02]
      ],
      (lz, ly, depth) => [
        side * (WING_SPAN + depth),
        WING.y + ly - wingDroop(WING_SPAN),
        WING.z + lz - wingSweep(WING_SPAN)
      ],
      0.0065
    )
  )
  const fin = plate(
    [
      [-1.03, 0.966],
      [-1.4, 0.982],
      [-2.02, 0.975],
      [-2.2, 0.965],
      [-2.24, 0.8],
      [-1.4, 0.86],
      [-1.03, 0.94]
    ],
    (z, y, depth) => [depth, y, z],
    0.0055,
    0.008
  )
  return solid([span(aerofoil(0.125, 0.1), WING_SPAN, WING.z, WING.y), ...plates, fin])
}

export function flap() {
  return solid([
    span(aerofoil(0.066, 0.42), WING_SPAN - 0.012, FLAP_PIVOT.z - 0.055, FLAP_PIVOT.y + 0.022)
  ])
}

export function flapEdge() {
  const b = createBuilder()
  const edge = Array.from({ length: 33 }, (_, i): Vec3 => {
    const x = mix(-WING_SPAN + 0.012, WING_SPAN - 0.012, i / 32)
    return [x, FLAP_PIVOT.y + 0.051 - wingDroop(x), FLAP_PIVOT.z - 0.117 - wingSweep(x)]
  })
  strip(b, edge, [0, 1, 0], 0.0035, 0.0035)
  return finish(b)
}

function ledPath(from: Vec3, to: Vec3, count = 28): Vec3[] {
  return Array.from({ length: count }, (_, i): Vec3 => {
    const t = i / (count - 1)
    const x = from[0] + (to[0] - from[0]) * t
    const y = from[1] + (to[1] - from[1]) * t
    return [x, y, unsweep(x, from[2] + (to[2] - from[2]) * t)]
  })
}

const mirrored = (path: Vec3[]): Vec3[] => path.map(([x, y, z]): Vec3 => [-x, y, z]).toReversed()

export function headlights() {
  const b = createBuilder()
  const upper = ledPath([0.235, 0.349, 2.39], [0.842, 0.513, 2.335])
  const lower = ledPath([0.235, 0.323, 2.4], [0.872, 0.204, 2.4])
  for (const path of [upper, lower]) {
    strip(b, path, [0, 1, 0], 0.0065, 0.016)
    strip(b, mirrored(path), [0, 1, 0], 0.0065, 0.016)
  }
  return finish(b)
}

export function taillights() {
  const b = createBuilder()
  const upper = ledPath([0.11, 0.625, -2.255], [0.868, 0.785, -2.29])
  const lower = ledPath([0.11, 0.59, -2.245], [0.888, 0.445, -2.2])
  for (const path of [upper, lower]) {
    strip(b, path, [0, 1, 0], 0.0065, 0.016)
    strip(b, mirrored(path), [0, 1, 0], 0.0065, 0.016)
  }
  return finish(b)
}

const stem = (s: number): Vec3 => {
  const [a, b, c] = [(1 - s) ** 2, 2 * s * (1 - s), s * s]
  return [
    0.735 * a + 0.79 * b + 0.985 * c,
    0.655 * a + 0.822 * b + 0.832 * c,
    0.605 * a + 0.575 * b + 0.505 * c
  ]
}

const podSize = (t: number): number => Math.sqrt(1 - (1 - Math.min(t / 0.62, 1)) ** 2.4)

const arm = (side: 1 | -1): Quad[] =>
  loft(
    Array.from({ length: 17 }, (_, i) => {
      const s = i / 16
      const [x, y, z] = stem(s)
      const [px, py] = stem(s - 0.01)
      const [qx, qy] = stem(s + 0.01)
      const size = Math.hypot(qx - px, qy - py)
      const [nx, ny] = [-(qy - py) / size, (qx - px) / size]
      return around(20, (a): Vec3 => {
        const off = Math.sin(a) * 0.0068 * (0.72 + 0.28 * Math.cos(a))
        return [side * (x + nx * off), y + ny * off, z + Math.cos(a) * mix(0.06, 0.036, s)]
      })
    })
  )

const pod = (side: 1 | -1): Quad[] =>
  loft(
    Array.from({ length: 15 }, (_, i) => {
      const t = i / 14
      const size = Math.max(podSize(t), 0.08) * (1 - 0.1 * smoothstep(0.8, 1, t))
      return around(28, (a): Vec3 => {
        const [c, s] = [Math.cos(a), Math.sin(a)]
        const bulge = (Math.abs(c) ** 3.2 + Math.abs(s) ** 3.2) ** (-1 / 3.2)
        return [
          side * (0.988 + c * bulge * 0.054 * size),
          0.834 + s * bulge * 0.021 * size,
          mix(0.592, 0.436, t)
        ]
      })
    })
  )

export function mirrors() {
  return solid(both((side) => [arm(side), pod(side)]).flat(), 0.7)
}

const lampFloor = (x: number): number => (x < 0.3 ? 0.31 : 0.296 - (x - 0.3) * 0.204)

function plateAt(
  b: Parameters<typeof hexahedron>[0],
  x: number,
  half: number,
  corners: [number, number][],
  side: 1 | -1
) {
  const face = (dx: number): Vec3[] =>
    corners.map(([z, y]): Vec3 => [side * (x + dx), y, unsweep(x, z)])
  hexahedron(b, side > 0 ? face(half) : face(-half), side > 0 ? face(-half) : face(half))
}

export function lampVanes() {
  const b = createBuilder()
  both((side) => {
    for (let i = 0; i < 6; i++) {
      const x = 0.39 + i * 0.086
      const low = lampFloor(x) + 0.012
      const high = lampTop(x) - 0.012
      plateAt(
        b,
        x,
        0.0018,
        [
          [2.19, low],
          [2.33, low],
          [2.285, high],
          [2.19, high]
        ],
        side
      )
    }
  })
  return finish(b)
}

const LENSES = [0.47, 0.557, 0.643, 0.729, 0.815]

export function lampHousings() {
  const b = createBuilder()
  both((side) => {
    LENSES.forEach((x, i) => {
      const h = 0.013 + i * 0.0032
      const y = (lampFloor(x) + lampTop(x)) / 2
      const z = unsweep(x, 2.292)
      const ring = (depth: number, grow: number): Vec3[] =>
        [
          [-1, -1],
          [1, -1],
          [1, 1],
          [-1, 1]
        ].map(([u = 0, v = 0]): Vec3 => [side * x + u * (h + grow), y + v * (h + grow), z + depth])
      hexahedron(b, ring(0, 0.004), ring(-0.09, 0.004))
    })
  })
  return finish(b)
}

export function lampLenses() {
  const b = createBuilder()
  both((side) => {
    LENSES.forEach((x, i) => {
      const h = 0.013 + i * 0.0032
      const y = (lampFloor(x) + lampTop(x)) / 2
      const z = unsweep(x, 2.292) + 0.0012
      const corner = (u: number, v: number): Vec3 => [side * x + u * h, y + v * h, z]
      const t = i / LENSES.length
      const base = b.positions.length / 3
      for (const [u, v] of [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1]
      ] satisfies [number, number][]) {
        b.positions.push(...corner(u, v))
        b.normals.push(0, 0, 1)
        b.uvs.push(t, 0.5)
      }
      b.indices.push(base, base + 1, base + 2, base, base + 2, base + 3)
    })
  })
  return finish(b)
}

export function mouthSlats() {
  const b = createBuilder()
  both((side) => {
    for (const x of [0.12, 0.3]) {
      const roof = 0.262 - x * 0.217
      plateAt(
        b,
        x,
        0.003,
        [
          [2.16, 0.09],
          [2.43, 0.092],
          [2.36, roof],
          [2.16, roof]
        ],
        side
      )
    }
  })
  return finish(b)
}

const underside = (z: number): number => smax(0.1, diffuserRamp(z) - 0.014, 0.03)

const strake = (x: number, side: 1 | -1): Quad[] => {
  const end = unsweep(x, -2.284)
  const roof = [end, -2.14, -1.98, -1.82, -1.7].map((z): Vec2 => [z, underside(z)])
  return plate(
    [...roof, [-1.6, 0.098], [end + 0.05, 0.118]],
    (z, y, depth) => [side * (x + (-1.6 - z) * 0.05 + depth), y, z],
    0.0045,
    0.004
  )
}

export function diffuser() {
  const sheet = loft(
    Array.from({ length: 49 }, (_, i) => {
      const s = mix(-1, 1, i / 48)
      const end = unsweep(Math.abs(s) * 0.86, -2.292)
      const row = (rise: number): Vec3[] =>
        Array.from({ length: 25 }, (_edge, k) => {
          const z = mix(-1.47, end, k / 24)
          return [s * (diffuserHalf(z) + 0.004), underside(z) + rise, z]
        })
      return [...row(0.004), ...row(-0.004).toReversed()]
    })
  )
  return solid([
    sheet,
    ...both((side) => [0.12, 0.29, 0.46, 0.612].map((x) => strake(x, side))).flat()
  ])
}

export function rainLight() {
  const b = createBuilder()
  strip(
    b,
    [
      [-0.05, 0.4, -2.235],
      [0.05, 0.4, -2.235]
    ],
    [0, 1, 0],
    0.012,
    0.01
  )
  return finish(b)
}
