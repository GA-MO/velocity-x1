import {
  FRONT_AXLE,
  FRONT_RADIUS,
  PACK_BAYS,
  PACK_FLOOR,
  PACK_LAYER,
  REAR_AXLE,
  REAR_RADIUS,
  type PackBay
} from '../../src/shared/lib/anatomy'
import { loft, solid, type Quad } from './loft'
import { around, circle, pierced, polar, ringOf, sector, turned } from './machined'
import { mix, smax, smin, type Field, type Vec2, type Vec3 } from './math'
import type { Mesh } from './mesher'
import {
  createBuilder,
  finish,
  hexahedron,
  quad,
  smoothNormals,
  strip,
  type Builder
} from './surface'

const TAU = Math.PI * 2

function tube(b: Builder, path: Vec3[], radius: number, sides = 10) {
  const count = path.length
  const rings = path.map((p, i): Vec3[] => {
    const before = path[Math.max(i - 1, 0)] ?? p
    const after = path[Math.min(i + 1, count - 1)] ?? p
    const t: Vec3 = [after[0] - before[0], after[1] - before[1], after[2] - before[2]]
    const l = Math.hypot(...t) || 1
    const helper: Vec3 = Math.abs(t[1] / l) > 0.9 ? [1, 0, 0] : [0, 1, 0]
    const a: Vec3 = [
      t[1] * helper[2] - t[2] * helper[1],
      t[2] * helper[0] - t[0] * helper[2],
      t[0] * helper[1] - t[1] * helper[0]
    ]
    const al = Math.hypot(...a) || 1
    const u: Vec3 = [a[0] / al, a[1] / al, a[2] / al]
    const v: Vec3 = [
      (u[1] * t[2] - u[2] * t[1]) / l,
      (u[2] * t[0] - u[0] * t[2]) / l,
      (u[0] * t[1] - u[1] * t[0]) / l
    ]
    return Array.from({ length: sides + 1 }, (_, s): Vec3 => {
      const w = (s / sides) * TAU
      const c = Math.cos(w) * radius
      const d = Math.sin(w) * radius
      return [p[0] + u[0] * c + v[0] * d, p[1] + u[1] * c + v[1] * d, p[2] + u[2] * c + v[2] * d]
    })
  })
  for (let i = 0; i < count - 1; i++)
    for (let s = 0; s < sides; s++) {
      const p0 = rings[i]?.[s]
      const p1 = rings[i]?.[s + 1]
      const p2 = rings[i + 1]?.[s + 1]
      const p3 = rings[i + 1]?.[s]
      if (!p0 || !p1 || !p2 || !p3) continue
      const u0 = i / (count - 1)
      const u1 = (i + 1) / (count - 1)
      quad(
        b,
        [p0, p1, p2, p3],
        [
          [u0, s / sides],
          [u0, (s + 1) / sides],
          [u1, (s + 1) / sides],
          [u1, s / sides]
        ]
      )
    }
}

function bezier(points: Vec3[], count: number): Vec3[] {
  return Array.from({ length: count }, (_, i): Vec3 => {
    let level = points
    const t = i / (count - 1)
    while (level.length > 1)
      level = level.slice(1).map((q, k): Vec3 => {
        const p = level[k] ?? q
        return [mix(p[0], q[0], t), mix(p[1], q[1], t), mix(p[2], q[2], t)]
      })
    return level[0] ?? [0, 0, 0]
  })
}

const rounded = (b: Builder): Mesh & { uvs: Float32Array } => {
  const mesh = finish(b)
  smoothNormals(mesh, 0.5)
  return mesh
}

const mirrorX = ([x, y, z]: Vec3): Vec3 => [-x, y, z]

export function suspension() {
  const b = createBuilder()
  const corner = (axle: number, hub: number, reach: number, side: 1 | -1) => {
    const at = (x: number, y: number, z: number): Vec3 => [side * x, y, axle + z]
    const rod = (from: Vec3, to: Vec3, radius: number) => tube(b, [from, to], radius, 10)
    for (const z of [-0.15, 0.15]) {
      rod(at(0.29, 0.19, z), at(reach, hub - 0.15, 0), 0.0115)
      rod(at(0.31, 0.45, z * 0.85), at(reach - 0.03, hub + 0.12, 0), 0.01)
    }
    rod(at(0.31, 0.3, -0.13), at(reach, hub - 0.02, -0.12), 0.0085)
    rod(at(reach - 0.05, hub - 0.13, 0.03), at(0.33, 0.56, 0.03), 0.0095)
    rod(at(0.22, hub, 0), at(reach + 0.06, hub, 0), 0.019)
    rod(at(reach, hub - 0.17, 0), at(reach, hub + 0.14, 0), 0.02)
    const spring = bezier([at(0.31, 0.57, 0.06), at(0.31, 0.57, 0.33)], 72).map(
      ([x, y, z], i): Vec3 => {
        const a = (i / 72) * TAU * 8
        return [x + Math.cos(a) * 0.03, y + Math.sin(a) * 0.03, z]
      }
    )
    tube(b, spring, 0.0042, 6)
    rod(at(0.31, 0.57, 0.02), at(0.31, 0.57, 0.38), 0.014)
  }
  for (const side of [1, -1] satisfies (1 | -1)[]) {
    corner(FRONT_AXLE, FRONT_RADIUS, 0.7, side)
    corner(REAR_AXLE, REAR_RADIUS, 0.68, side)
  }
  return rounded(b)
}

export function subframes() {
  const b = createBuilder()
  const beam = (from: Vec3, to: Vec3, w: number, h: number) => {
    const horizontal = Math.abs(to[0] - from[0]) > Math.abs(to[2] - from[2])
    const face = (p: Vec3): Vec3[] =>
      [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1]
      ].map(([u = 0, v = 0]): Vec3 =>
        horizontal ? [p[0], p[1] + v * h, p[2] + u * w] : [p[0] + u * w, p[1] + v * h, p[2]]
      )
    hexahedron(b, face(from), face(to))
  }
  for (const side of [1, -1]) {
    beam([side * 0.26, 0.2, 1.0], [side * 0.24, 0.2, 1.9], 0.022, 0.035)
    beam([side * 0.3, 0.45, 1.0], [side * 0.26, 0.44, 1.72], 0.018, 0.022)
    beam([side * 0.24, 0.24, 1.9], [side * 0.16, 0.27, 2.26], 0.045, 0.05)
    beam([side * 0.28, 0.2, -1.02], [side * 0.26, 0.2, -1.82], 0.022, 0.035)
    beam([side * 0.31, 0.47, -1.02], [side * 0.29, 0.47, -1.75], 0.018, 0.022)
    beam([side * 0.26, 0.24, -1.82], [side * 0.2, 0.38, -2.16], 0.04, 0.045)
    for (const z of [1.18, 1.66, -1.12, -1.62])
      beam([side * 0.28, 0.21, z], [side * 0.29, 0.45, z], 0.015, 0.012)
  }
  for (const [z, y] of [
    [1.12, 0.2],
    [1.72, 0.2],
    [1.72, 0.44],
    [-1.12, 0.2],
    [-1.75, 0.2],
    [-1.75, 0.47]
  ] satisfies [number, number][])
    beam([-0.3, y, z], [0.3, y, z], 0.018, 0.018)
  beam([-0.42, 0.3, 2.28], [0.42, 0.3, 2.28], 0.03, 0.05)
  beam([-0.6, 0.42, -2.18], [0.6, 0.42, -2.18], 0.025, 0.04)
  return finish(b)
}

const inverterBox =
  (cy: number, cz: number): Field =>
  (sx, y, z) => {
    const x = Math.abs(sx)
    const slab = smax(smax(x - 0.2, Math.abs(z - cz) - 0.13, 0.02), Math.abs(y - cy) - 0.045, 0.01)
    const fin = Math.abs((((x % 0.02) + 0.02) % 0.02) - 0.01) - 0.004
    return smax(slab, -Math.max(-fin, cy + 0.022 - y, Math.abs(z - cz) - 0.105, x - 0.172), 0.002)
  }

export const inverterField: Field = (x, y, z) =>
  Math.min(inverterBox(0.535, FRONT_AXLE)(x, y, z), inverterBox(0.575, REAR_AXLE)(x, y, z))

export function cables() {
  const b = createBuilder()
  const run = (points: Vec3[], radius = 0.0105) => {
    tube(b, bezier(points, 26), radius, 10)
    tube(b, bezier(points.map(mirrorX), 26), radius, 10)
  }
  for (const lane of [0, 0.03]) {
    run([
      [0.44 + lane, 0.34, 0.95],
      [0.44 + lane, 0.36, 1.12],
      [0.32 + lane, 0.52, 1.1],
      [0.13 + lane, 0.54, 1.18],
      [0.13 + lane, 0.54, 1.27]
    ])
    run([
      [0.4 + lane, 0.3, -1.0],
      [0.4 + lane, 0.34, -1.12],
      [0.3 + lane, 0.52, -1.02],
      [0.13 + lane, 0.58, -1.1],
      [0.13 + lane, 0.58, -1.24]
    ])
  }
  for (const z of [-0.055, 0, 0.055]) {
    run(
      [
        [0.13, 0.49, FRONT_AXLE + z],
        [0.13, 0.46, FRONT_AXLE + z],
        [0.16, 0.45, FRONT_AXLE + z * 1.2],
        [0.16, 0.44, FRONT_AXLE + z * 1.2]
      ],
      0.0075
    )
    run(
      [
        [0.13, 0.53, REAR_AXLE + z],
        [0.13, 0.5, REAR_AXLE + z],
        [0.18, 0.49, REAR_AXLE + z * 1.2],
        [0.18, 0.48, REAR_AXLE + z * 1.2]
      ],
      0.0075
    )
  }
  return rounded(b)
}

const onAxis = (u: number, v: number, depth: number): Vec3 => [depth, v, u]
const facing =
  (x: number) =>
  (u: number, v: number, depth: number): Vec3 => [x + depth, v, u]

const HARD = 0.8

const bellRib = (angle: number): Quad[] =>
  loft(
    Array.from({ length: 7 }, (_, i) => {
      const r = mix(0.036, 0.135, i / 6)
      const half = mix(0.0062, 0.0042, i / 6)
      const top = mix(0.0375, 0.0265, (i / 6) ** 0.8)
      const at = (t: number, x: number): Vec3 => polar(r, angle + t / r, x)
      return [
        at(-half, 0.014),
        at(-half, top - 0.0014),
        at(-half + 0.0014, top),
        at(half - 0.0014, top),
        at(half, top - 0.0014),
        at(half, 0.014)
      ]
    })
  )

const bellBolt = (angle: number): Quad[] => {
  const at: Vec2 = [Math.cos(angle) * 0.1412, Math.sin(angle) * 0.1412]
  return pierced(circle(0.0052, 6, at), [circle(0.0024, 6, at)], facing(0.0315), 0.0022, 0.0006)
}

export function motorBell() {
  return solid(
    [
      turned(ringOf(0.1318, 0.15, 0, 0.0302, 0.0016), 120),
      turned(ringOf(0.03, 0.134, 0.0095, 0.0165, 0.001), 120),
      turned(
        [
          [0.0425, 0.0085],
          [0.0425, 0.0415],
          [0.0408, 0.0432],
          [0.031, 0.0432],
          [0.0296, 0.0418],
          [0.0296, 0.0375],
          [0.0212, 0.0375],
          [0.0196, 0.036],
          [0.0196, 0.0085]
        ],
        96
      ),
      ...around(12, bellRib),
      ...around(12, (a) => bellBolt(a + Math.PI / 12))
    ],
    HARD
  )
}

export const motorRotor = () =>
  solid(
    [
      pierced(
        circle(0.132, 120),
        [
          circle(0.0215, 48),
          ...around(8, (a) => circle(0.0118, 32, [Math.cos(a) * 0.055, Math.sin(a) * 0.055]))
        ],
        onAxis,
        0.0035,
        0.0009
      ),
      turned(ringOf(0.0196, 0.033, -0.009, 0.009, 0.0012), 72)
    ],
    HARD
  )

export const motorMagnets = () =>
  solid(
    around(20, (a) =>
      pierced(sector(a, 0.139, 0.0815, 0.1262, 0.0032), [], facing(-0.0055), 0.0028, 0.0009)
    ),
    HARD
  )

export const motorCoils = () =>
  solid(
    around(24, (a) =>
      pierced(
        sector(a, 0.1225, 0.0745, 0.1328, 0.0062),
        [sector(a, 0.056, 0.0868, 0.1204, 0.003)],
        onAxis,
        0.0125,
        0.0026
      )
    ),
    0.5
  )

export const motorCores = () =>
  solid(
    around(24, (a) => pierced(sector(a, 0.047, 0.088, 0.1192, 0.0022), [], onAxis, 0.0139, 0.0008)),
    HARD
  )

const groove = (x: number): Vec2[] => [
  [0.1485, x - 0.003],
  [0.1448, x - 0.0022],
  [0.1448, x + 0.0022],
  [0.1485, x + 0.003]
]

export function motorRing() {
  return solid(
    [
      turned(
        [
          [0.1485, -0.013],
          ...groove(-0.0062),
          ...groove(0.0062),
          [0.1485, 0.013],
          [0.147, 0.0145],
          [0.1362, 0.0145],
          [0.1346, 0.0129],
          [0.1346, -0.0129],
          [0.1362, -0.0145],
          [0.147, -0.0145]
        ],
        120
      ),
      turned(ringOf(0.058, 0.0732, -0.0125, 0.0125, 0.0014), 96)
    ],
    HARD
  )
}

export function motorShaft() {
  const teeth = around(20, (a): Vec2[] =>
    [
      [-0.062, 0.0166],
      [-0.034, 0.0184],
      [0.034, 0.0184],
      [0.062, 0.0166]
    ].map(([t = 0, r = 0]): Vec2 => [Math.cos(a + t) * r, Math.sin(a + t) * r])
  ).flat()
  const spline = (x: number): Quad[] =>
    pierced(teeth, [circle(0.009, 32)], facing(x), 0.019, 0.0012)
  return solid(
    [
      turned(ringOf(0.009, 0.0186, -0.072, 0.072, 0.001), 72),
      turned(ringOf(0.015, 0.0226, -0.0145, 0.0145, 0.0016), 72),
      spline(0.092),
      spline(-0.092)
    ],
    HARD
  )
}

const bay = (b: PackBay, x: number, z: number, grow: number): number =>
  smax(Math.abs(x - b.x) - b.width / 2 - grow, Math.abs(z - b.z) - b.depth / 2 - grow, 0.02)

const eachBay =
  (build: (b: PackBay, x: number, y: number, z: number) => number): Field =>
  (x, y, z) =>
    Math.min(...PACK_BAYS.map((b) => build(b, x, y, z)))

export const packTrayField: Field = eachBay((b, x, y, z) => {
  const outer = smax(bay(b, x, z, 0.012), Math.max(0.126 - y, y - 0.168), 0.006)
  const inner = Math.max(bay(b, x, z, 0.002), 0.134 - y)
  return smax(outer, -inner, 0.003)
})

export const packLidField: Field = eachBay((b, x, y, z) => {
  const top = PACK_FLOOR + b.layers * PACK_LAYER
  const plate = smax(bay(b, x, z, 0.012), Math.abs(y - top - 0.004) - 0.007, 0.006)
  const long = b.depth > b.width
  const u = long ? (z - b.z) / b.depth : (x - b.x) / b.width
  const v = long ? (x - b.x) / b.width : (z - b.z) / b.depth
  const repeat = 3
  const cell = u * repeat - Math.floor(u * repeat + 0.5)
  const scale = (long ? b.width : b.depth) * 0.6
  const arm = Math.abs(Math.abs(cell) - Math.abs(v)) * scale - 0.011
  const rib = smax(smax(arm, bay(b, x, z, -0.018), 0.006), Math.abs(y - top - 0.012) - 0.007, 0.005)
  return smin(plate, rib, 0.006)
})

export function packPlate() {
  const b = createBuilder()
  for (const { x, z, width, depth } of PACK_BAYS) {
    const long = depth > width
    const span = long ? width : depth
    const length = long ? depth : width
    const lanes = Math.round(span / 0.043)
    const path: Vec3[] = []
    for (let i = 0; i < lanes; i++) {
      const across = -span / 2 + (span / lanes) * (i + 0.5)
      const ends = i % 2 === 0 ? [-1, 1] : [1, -1]
      for (const e of ends) {
        const reach = (e * (length - 0.03)) / 2
        const steps = 8
        for (let k = 0; k <= steps; k++) {
          if (e !== ends[1]) continue
          const p = mix(-reach, reach, k / steps)
          path.push(long ? [x + across, 0, z + p] : [x + p, 0, z + across])
        }
      }
    }
    strip(b, path, [0, 1, 0], 0.0035, 0.0125)
  }
  return finish(b)
}

export function packBars() {
  const b = createBuilder()
  for (const { x, z, width, depth } of PACK_BAYS) {
    const long = depth > width
    const span = long ? depth : width
    const across = long ? width : depth
    const count = Math.round(span / 0.0832)
    for (let i = 0; i < count; i++) {
      const p = -span / 2 + (span / count) * (i + 0.5)
      const from: Vec3 = long
        ? [x - across / 2 + 0.012, 0, z + p]
        : [x + p, 0, z - across / 2 + 0.012]
      const to: Vec3 = long
        ? [x + across / 2 - 0.012, 0, z + p]
        : [x + p, 0, z + across / 2 - 0.012]
      strip(b, [from, to], [0, 1, 0], 0.0009, 0.0125)
    }
  }
  return finish(b)
}
