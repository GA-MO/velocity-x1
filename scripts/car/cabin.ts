import { beltLine, skinField } from './body'
import { clamp, curve, mix, smax, smin, smoothstep, type Field, type Vec2, type Vec3 } from './math'
import { createBuilder, finish, hexahedron, quad, strip, type Builder } from './surface'

const tubWidth = curve(
  [-0.66, 0.5],
  [-0.3, 0.575],
  [0.1, 0.6],
  [0.5, 0.57],
  [0.95, 0.475],
  [1.25, 0.33],
  [1.4, 0.24]
)
const rim = (z: number): number => beltLine(z) - 0.016

const WELL = 0.33
const CONSOLE = 0.47

export const tubField: Field = (sx, y, z) => {
  const x = Math.abs(sx)
  const width = tubWidth(z)
  const outer = smax(Math.max(x - width, 0.138 - y, z - 1.38, -0.68 - z), y - rim(z), 0.012)
  const ends = Math.max(z - 1.32, -0.62 - z)
  const well = smax(smax(x - WELL + 0.04 * smoothstep(0.7, 1.3, z), 0.166 - y, 0.05), ends, 0.05)
  const upper = smax(
    smax(x - width + 0.045, mix(CONSOLE, 0.5, smoothstep(0.2, 1.1, z)) - y, 0.04),
    ends,
    0.05
  )
  return smax(outer, -smin(well, upper, 0.02), 0.01)
}

export const inTub = ([x, y, z]: Vec3): number => -skinField(x, y, z) - 0.018

export const cushionField: Field = (sx, y, z) => {
  const x = Math.abs(sx)
  const inner = WELL + 0.024
  const outer = tubWidth(z) - 0.048
  const fold = mix(inner, outer, 0.4)
  const seam = 0.006 * Math.max(0, 1 - Math.abs(x - fold) / 0.007)
  const top = CONSOLE + 0.026 + 0.05 * smoothstep(fold, outer, x) - seam
  return smax(
    smax(Math.max(inner - x, x - outer), Math.max(y - top, CONSOLE - 0.03 - y), 0.018),
    Math.abs(z + 0.115) - 0.38,
    0.03
  )
}

const DECK_FRONT = -0.505
const spine = curve([DECK_FRONT, 0.905], [-0.75, 0.93], [-1.05, 0.935])
const spineHalf = curve([DECK_FRONT, 0.17], [-0.75, 0.15], [-1.05, 0.08])

export const deckField: Field = (sx, y, z) => {
  const x = Math.abs(sx)
  const base = rim(z) - 0.012
  const top = mix(base, Math.max(spine(z), base), smoothstep(1.25, 0.6, x / spineHalf(z)))
  return smax(
    smax((y - top) * 0.8, Math.max(z - DECK_FRONT, -1.08 - z), 0.014),
    Math.max(x - tubWidth(z) + 0.004, 0.46 - y),
    0.01
  )
}

const SEAT_PATH: Vec2[] = [
  [0.42, 0.35],
  [0.3, 0.315],
  [0.15, 0.275],
  [0.02, 0.248],
  [-0.08, 0.252],
  [-0.15, 0.3],
  [-0.21, 0.4],
  [-0.28, 0.54],
  [-0.35, 0.68],
  [-0.41, 0.81],
  [-0.455, 0.92]
]

interface PathHit {
  distance: number
  along: number
  front: number
}

function nearSeat(z: number, y: number): PathHit {
  let best = Number.POSITIVE_INFINITY
  let along = 0
  let front = 1
  let walked = 0
  for (let i = 0; i < SEAT_PATH.length - 1; i++) {
    const [az, ay] = SEAT_PATH[i] ?? [0, 0]
    const [bz, by] = SEAT_PATH[i + 1] ?? [0, 0]
    const ez = bz - az
    const ey = by - ay
    const length = Math.hypot(ez, ey)
    const t = clamp(((z - az) * ez + (y - ay) * ey) / (length * length), 0, 1)
    const dz = z - az - ez * t
    const dy = y - ay - ey * t
    const d = Math.hypot(dz, dy)
    if (d < best) {
      best = d
      along = walked + t * length
      front = Math.sign(dy * -ez + dz * ey) || 1
    }
    walked += length
  }
  return { distance: best, along, front }
}

const SEAT_LENGTH = SEAT_PATH.slice(1).reduce((sum, [z, y], i) => {
  const [pz, py] = SEAT_PATH[i] ?? [0, 0]
  return sum + Math.hypot(z - pz, y - py)
}, 0)

const seatHalf = curve(
  [0, 0.2],
  [0.2, 0.225],
  [0.5, 0.235],
  [0.75, 0.245],
  [0.95, 0.222],
  [1.04, 0.158],
  [1.12, 0.138],
  [1.28, 0.132]
)
const bolster = curve(
  [0, 0.03],
  [0.25, 0.06],
  [0.5, 0.075],
  [0.75, 0.07],
  [0.95, 0.05],
  [1.1, 0.012],
  [1.28, 0.03]
)

const padHeight = (x: number, along: number): number => {
  const half = seatHalf(along)
  const lift = bolster(along) * smoothstep(half - 0.12, half - 0.02, x)
  const head = 0.036 * smoothstep(1.05, 1.12, along)
  return 0.03 + lift + head + 0.006 * Math.cos((x / Math.max(half - 0.1, 0.05)) * 1.4)
}

export const seatPadField: Field = (sx, y, z) => {
  const x = Math.abs(sx)
  const { distance, along, front } = nearSeat(z, y)
  const signed = distance * front
  const half = seatHalf(along)
  const pitch = 0.078
  const phase = Math.abs((((along % pitch) + pitch) % pitch) - pitch / 2)
  const cross = 0.008 * Math.max(0, 1 - (pitch / 2 - phase) / 0.009) * smoothstep(1.05, 1.0, along)
  const rail = 0.01 * Math.max(0, 1 - Math.abs(x - (half - 0.105)) / 0.009)
  const groove = Math.max(x < half - 0.105 ? cross : 0, rail)
  const slab = smax(signed - padHeight(x, along) + groove, -signed + 0.004, 0.012)
  return smax(slab, Math.max(x - half + 0.012, along - SEAT_LENGTH + 0.012, 0.012 - along), 0.022)
}

export const seatShellField: Field = (sx, y, z) => {
  const x = Math.abs(sx)
  const { distance, along, front } = nearSeat(z, y)
  const signed = distance * front
  const half = seatHalf(along) + 0.012
  const lift = (bolster(along) + 0.01) * smoothstep(half - 0.05, half, x)
  const slab = Math.max(signed - 0.01 - lift, -signed - 0.032)
  return smax(slab, Math.max(x - half, along - SEAT_LENGTH - 0.006, -along - 0.004), 0.018)
}

const walked = SEAT_PATH.map((_, i) =>
  SEAT_PATH.slice(1, i + 1).reduce((sum, [z, y], k) => {
    const [pz, py] = SEAT_PATH[k] ?? [0, 0]
    return sum + Math.hypot(z - pz, y - py)
  }, 0)
)
const pathZ = curve(...SEAT_PATH.map(([z], i): Vec2 => [walked[i] ?? 0, z]))
const pathY = curve(...SEAT_PATH.map(([, y], i): Vec2 => [walked[i] ?? 0, y]))

const STRAP = 0.0235

function onSeat(x: number, along: number, lift: number): Vec3 {
  const dz = pathZ(along + 0.02) - pathZ(along - 0.02)
  const dy = pathY(along + 0.02) - pathY(along - 0.02)
  const size = Math.hypot(dz, dy)
  const above = (across: number, off: number): Vec3 => [
    across,
    pathY(along) - (dz / size) * off,
    pathZ(along) + (dy / size) * off
  ]
  const isBuried = (off: number): boolean =>
    [x - STRAP, x, x + STRAP].some((across) => seatPadField(...above(across, off)) < lift)
  let off = padHeight(Math.abs(x), along) + lift
  if (lift > 0) while (isBuried(off)) off += 0.0001
  return above(x, off)
}

const BUCKLE = 0.375

const run = (count: number, point: (t: number) => Vec3): Vec3[] =>
  Array.from({ length: count }, (_, i) => point(i / (count - 1)))

export function harness() {
  const b = createBuilder()
  for (const side of [1, -1]) {
    strip(
      b,
      run(56, (t) =>
        onSeat(
          side * mix(0.082, 0.03, t),
          mix(1.035, BUCKLE, t),
          mix(-0.03, 0.004, smoothstep(0, 0.05, t))
        )
      ),
      [1, 0, 0],
      STRAP,
      0.0014
    )
    strip(
      b,
      run(28, (t) =>
        onSeat(
          side * mix(0.208, 0.026, t),
          mix(0.5, BUCKLE + 0.01, t),
          mix(-0.03, 0.006, smoothstep(0, 0.14, t))
        )
      ),
      [side * 0.5, 0, 0.87],
      STRAP,
      0.0014
    )
  }
  strip(
    b,
    run(16, (t) =>
      onSeat(0, mix(0.17, BUCKLE - 0.01, t), mix(-0.03, 0.004, smoothstep(0, 0.12, t)))
    ),
    [1, 0, 0],
    0.02,
    0.0014
  )
  knob(b, onSeat(0, BUCKLE, 0.004), [0, 0.97, 0.2], 0.036, 0.015, 36)
  return finish(b)
}

const YOKE: Vec3 = [0, 0.616, 0.47]
const TILT = 0.4

function yokeLocal(x: number, y: number, z: number): Vec3 {
  const dy = y - YOKE[1]
  const dz = z - YOKE[2]
  const c = Math.cos(TILT)
  const s = Math.sin(TILT)
  return [x, dy * c + dz * s, dy * s - dz * c]
}

const yokePoint = (u: number, v: number, w: number): Vec3 => {
  const c = Math.cos(TILT)
  const s = Math.sin(TILT)
  return [YOKE[0] + u, YOKE[1] + v * c + w * s, YOKE[2] + v * s - w * c]
}

export const yokeBodyField: Field = (sx, sy, sz) => {
  const [u, v, w] = yokeLocal(Math.abs(sx), sy, sz)
  const pod = smax(
    smax(u - 0.088 + v * 0.12, Math.abs(v) - 0.05, 0.016),
    Math.abs(w + 0.006) - 0.019,
    0.008
  )
  const arm = smax(
    Math.max(u - 0.142, 0.05 - u),
    Math.max(Math.abs(Math.abs(v) - 0.036 - u * 0.09) - 0.0105, Math.abs(w + 0.004) - 0.01),
    0.008
  )
  const column = Math.max(Math.hypot(u, v) - 0.026, Math.abs(w + 0.17) - 0.15)
  const screen = smax(Math.max(u - 0.062, Math.abs(v - 0.006) - 0.03), 0.0115 - w, 0.001)
  return smax(smin(smin(pod, arm, 0.014), column, 0.012), -screen, 0.002)
}

export const yokeGripField: Field = (sx, sy, sz) => {
  const [u, v, w] = yokeLocal(Math.abs(sx), sy, sz)
  const bend = 0.142 + 0.012 * Math.cos(v * 22)
  const radius = Math.hypot((u - bend) / 0.0165, (w - 0.002 - v * v * 1.6) / 0.0145)
  const seam = 0.03 * Math.max(0, 1 - Math.abs(w - 0.002) / 0.0016) * (u > bend ? 0 : 1)
  return smax((radius - 1 + seam) * 0.0145, Math.abs(v) - 0.078, 0.014)
}

function panel(b: Builder, corners: [Vec3, Vec3, Vec3, Vec3]) {
  quad(b, corners, [
    [0, 0],
    [1, 0],
    [1, 1],
    [0, 1]
  ])
}

export function yokeScreen() {
  const b = createBuilder()
  panel(b, [
    yokePoint(0.06, -0.022, 0.0122),
    yokePoint(-0.06, -0.022, 0.0122),
    yokePoint(-0.06, 0.034, 0.0122),
    yokePoint(0.06, 0.034, 0.0122)
  ])
  return finish(b)
}

function knob(b: Builder, centre: Vec3, axis: Vec3, radius: number, height: number, sides = 14) {
  const l = Math.hypot(...axis) || 1
  const n: Vec3 = [axis[0] / l, axis[1] / l, axis[2] / l]
  const helper: Vec3 = Math.abs(n[1]) > 0.8 ? [1, 0, 0] : [0, 1, 0]
  const a: Vec3 = [
    helper[1] * n[2] - helper[2] * n[1],
    helper[2] * n[0] - helper[0] * n[2],
    helper[0] * n[1] - helper[1] * n[0]
  ]
  const al = Math.hypot(...a) || 1
  const p: Vec3 = [a[0] / al, a[1] / al, a[2] / al]
  const q: Vec3 = [n[1] * p[2] - n[2] * p[1], n[2] * p[0] - n[0] * p[2], n[0] * p[1] - n[1] * p[0]]
  const ring = (i: number, r: number, h: number): Vec3 => {
    const t = (i / sides) * Math.PI * 2
    const c = Math.cos(t) * r
    const s = Math.sin(t) * r
    return [
      centre[0] + p[0] * c + q[0] * s + n[0] * h,
      centre[1] + p[1] * c + q[1] * s + n[1] * h,
      centre[2] + p[2] * c + q[2] * s + n[2] * h
    ]
  }
  for (let i = 0; i < sides; i++) {
    quad(b, [
      ring(i, radius, 0),
      ring(i + 1, radius, 0),
      ring(i + 1, radius, height * 0.8),
      ring(i, radius, height * 0.8)
    ])
    quad(b, [
      ring(i, radius, height * 0.8),
      ring(i + 1, radius, height * 0.8),
      ring(i + 1, radius * 0.86, height),
      ring(i, radius * 0.86, height)
    ])
    quad(b, [
      ring(i, radius * 0.86, height),
      ring(i + 1, radius * 0.86, height),
      ring(i + 1, 0, height),
      ring(i, 0, height)
    ])
  }
}

const yokeNormal: Vec3 = [0, Math.sin(TILT), -Math.cos(TILT)]

export function yokeKnobs() {
  const b = createBuilder()
  for (const side of [1, -1])
    knob(b, yokePoint(side * 0.0785, 0.026, 0.013), yokeNormal, 0.0095, 0.009, 24)
  return finish(b)
}

export function startButton() {
  const b = createBuilder()
  knob(b, yokePoint(0, -0.0375, 0.013), yokeNormal, 0.0068, 0.004, 24)
  for (const side of [1, -1])
    knob(b, yokePoint(side * 0.0785, -0.012, 0.013), yokeNormal, 0.0062, 0.004, 20)
  return finish(b)
}

const dashZ = (x: number): number => 0.93 - 0.42 * x * x
const dashY = (x: number): number => 0.672 - 0.03 * x * x

export const dashPadField: Field = (x, y, z) => {
  const dz = (z - dashZ(x)) / 0.12
  const dy = (y - dashY(x) + 0.006 + dz * 0.022) / 0.03
  return smax((Math.hypot(dz, dy) - 1) * 0.03, Math.abs(x) - tubWidth(z) + 0.05, 0.01)
}

export const dashFrameField: Field = (x, y, z) => {
  const front = z - dashZ(x) + 0.115
  const body = smax(Math.abs(front) - 0.016, Math.abs(y - dashY(x) + 0.004) - 0.056, 0.01)
  const pocket = smax(
    Math.abs(y - dashY(x) - 0.004) - 0.041,
    Math.max(front + 0.012, Math.abs(x) - 0.375),
    0.004
  )
  const under =
    smax(
      Math.hypot((z - dashZ(x) - 0.02) / 0.1, (y - dashY(x) + 0.05) / 0.05) - 1,
      y - dashY(x) + 0.03,
      0.2
    ) * 0.05
  return smax(
    smin(smax(body, -pocket, 0.003), under, 0.01),
    Math.abs(x) - tubWidth(z) + 0.046,
    0.008
  )
}

export function dashScreen() {
  const b = createBuilder()
  const count = 24
  const at = (i: number, top: number): Vec3 => {
    const x = mix(0.37, -0.37, i / count)
    return [x, dashY(x) + 0.004 + mix(-0.037, 0.037, top), dashZ(x) - 0.1285]
  }
  for (let i = 0; i < count; i++)
    quad(
      b,
      [at(i, 0), at(i + 1, 0), at(i + 1, 1), at(i, 1)],
      [
        [i / count, 0],
        [(i + 1) / count, 0],
        [(i + 1) / count, 1],
        [i / count, 1]
      ]
    )
  return finish(b)
}

export function pedals() {
  const b = createBuilder()
  for (const [x, w] of [
    [0.1, 0.045],
    [-0.09, 0.03]
  ] satisfies Vec2[]) {
    const face = (d: number): Vec3[] => [
      [x + w, 0.21, 1.13 + d],
      [x - w, 0.21, 1.13 + d],
      [x - w, 0.34, 1.17 + d],
      [x + w, 0.34, 1.17 + d]
    ]
    hexahedron(b, face(-0.006), face(0.006))
  }
  return finish(b)
}

export function cabinGlow() {
  const b = createBuilder()
  for (const side of [1, -1]) {
    const path: Vec3[] = Array.from({ length: 40 }, (_, i): Vec3 => {
      const z = mix(-0.55, 0.86, i / 39)
      return [side * (tubWidth(z) - 0.047), rim(z) - 0.05, z]
    })
    strip(b, path, [0, 1, 0], 0.0022, 0.0018)
  }
  for (const side of [1, -1])
    strip(
      b,
      Array.from({ length: 16 }, (_, i): Vec3 => [
        side * mix(0.262, 0.226, i / 15),
        0.176,
        mix(0.62, 1.26, i / 15)
      ]),
      [0, 1, 0],
      0.002,
      0.0018
    )
  const across: Vec3[] = Array.from({ length: 30 }, (_, i): Vec3 => {
    const x = mix(-0.44, 0.44, i / 29)
    return [x, dashY(x) - 0.058, dashZ(x) - 0.12]
  })
  strip(b, across, [0, 1, 0], 0.0018, 0.0018)
  return finish(b)
}
