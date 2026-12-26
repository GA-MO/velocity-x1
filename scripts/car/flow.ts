import { writeFileSync } from 'node:fs'
import path from 'node:path'
import * as anatomy from '../../src/shared/lib/anatomy'
import * as body from './body'
import { at, clamp, gradient, mix, smoothstep, type Field, type Vec3 } from './math'
import { SPLITTER, WING, WING_SPAN } from './trim'

const LINES = 176
const POINTS = 112
const SCALE = 6000
const OFFSET = 0.65
const FROM = 4.3
const TO = -5.7
const STEP = 0.03
const SKIN = 0.03
const RELAX = 60

const wheel =
  (x: number, y: number, z: number, radius: number): Field =>
  (px, py, pz) => {
    const side = Math.abs(Math.abs(px) - x) - 0.16
    const around = Math.hypot(py - y, pz - z) - radius
    return Math.max(side, around)
  }

const wheels = [
  wheel(anatomy.FRONT_HUB, anatomy.FRONT_RADIUS, anatomy.FRONT_AXLE, anatomy.FRONT_RADIUS),
  wheel(anatomy.REAR_HUB, anatomy.REAR_RADIUS, anatomy.REAR_AXLE, anatomy.REAR_RADIUS)
]

const blade =
  (half: number, centre: [number, number], size: [number, number]): Field =>
  (x, y, z) =>
    Math.max(
      Math.abs(x) - half,
      Math.abs(y - centre[0]) - size[0],
      Math.abs(z - centre[1]) - size[1]
    )

const wing = blade(WING_SPAN, [WING.y - 0.01, WING.z - 0.05], [0.03, 0.17])
const lip = blade(SPLITTER.half, [0.09, 2.12], [0.014, 0.28])

const hull: Field = (x, y, z) =>
  Math.min(
    body.panelField(x, y, z),
    body.canopyField(x, y, z),
    wing(x, y, z),
    lip(x, y, z),
    ...wheels.map((field) => field(x, y, z))
  )

function near(p: Vec3): { gap: number; normal: Vec3 } {
  const slope = gradient(hull, ...p, 0.006)
  const size = Math.max(Math.hypot(...slope), 0.2)
  return { gap: hull(...p) / size, normal: [slope[0] / size, slope[1] / size, slope[2] / size] }
}

let seed = 7
const random = (): number => {
  seed = (seed * 1664525 + 1013904223) % 4294967296
  return seed / 4294967296
}

function velocity(p: Vec3): { v: Vec3; speed: number } {
  const { gap, normal } = near(p)
  const hold = 1 / (1 + (Math.max(gap, 0) / 0.34) ** 2) ** 1.4
  const into = -normal[2]
  const attached = into > 0 ? hold * (1 - 0.72 * smoothstep(0.35, 0.8, into)) : hold
  const v: Vec3 = [
    -normal[0] * into * attached,
    -normal[1] * into * attached,
    -1 - normal[2] * into * attached
  ]
  if (Math.hypot(...v) < 0.35) {
    v[0] += Math.sign(p[0] || 1) * 0.12
    v[1] += p[1] > 0.32 ? 0.35 : -0.2
  }
  const behind = smoothstep(-2.1, -3.2, p[2])
  for (const side of [-1, 1]) {
    const dx = p[0] - side * 0.92
    const dy = p[1] - 1.0
    const swirl = (0.055 * side * behind) / (dx * dx + dy * dy + 0.03)
    v[0] += -dy * swirl
    v[1] += dx * swirl
  }
  v[1] += 0.1 * behind * Math.exp(-((p[0] / 0.8) ** 2)) * smoothstep(1.5, 0.3, p[1])
  const size = Math.hypot(...v)
  return { v, speed: clamp((size * (1 + 0.6 * hold * (1 - Math.abs(into)))) / 1.6, 0, 1) }
}

interface Line {
  points: number[][]
  closest: number
}

function relax(points: number[][]): number[][] {
  let line = points
  for (let pass = 0; pass < RELAX; pass++)
    line = line.map((p, i) => {
      const [before, after] = [line[i - 1], line[i + 1]]
      if (!before || !after) return p
      const [x = 0, y = 0, z = 0, speed = 0] = p.map((v, k) =>
        mix(v, (at(before, k) + at(after, k)) / 2, 0.5)
      )
      const { gap, normal } = near([x, y, z])
      const push = Math.max(SKIN - gap, 0)
      return [
        x + normal[0] * push,
        Math.max(y + normal[1] * push, 0.035),
        z + normal[2] * push,
        speed
      ]
    })
  return line
}

function trace(start: Vec3): Line {
  let p: Vec3 = start
  let travelled = 0
  let closest = 9
  const raw: number[][] = [[...p, 0.62, 0]]
  for (let i = 0; i < 1400 && p[2] > TO; i++) {
    const first = velocity(p)
    const middle: Vec3 = [
      p[0] + first.v[0] * STEP * 0.5,
      p[1] + first.v[1] * STEP * 0.5,
      p[2] + first.v[2] * STEP * 0.5
    ]
    const { v, speed } = velocity(middle)
    const next: Vec3 = [p[0] + v[0] * STEP, Math.max(p[1] + v[1] * STEP, 0.035), p[2] + v[2] * STEP]
    const { gap, normal } = near(next)
    if (gap < SKIN) for (const axis of [0, 1, 2] as const) next[axis] += normal[axis] * (SKIN - gap)
    travelled += Math.hypot(next[0] - p[0], next[1] - p[1], next[2] - p[2])
    p = next
    if (p[2] < 2.4 && p[2] > -2.4) closest = Math.min(closest, gap)
    raw.push([...p, speed, travelled])
  }
  const smooth = raw.map((_, i) => {
    const around = raw.slice(Math.max(0, i - 4), i + 5)
    return [0, 1, 2, 3, 4].map((k) => around.reduce((sum, q) => sum + at(q, k), 0) / around.length)
  })
  const points: number[][] = []
  let cursor = 0
  for (let i = 0; i < POINTS; i++) {
    const goal = (travelled * i) / (POINTS - 1)
    while (cursor < smooth.length - 2 && at(smooth[cursor + 1] ?? [], 4) < goal) cursor++
    const a = smooth[cursor] ?? []
    const b = smooth[cursor + 1] ?? a
    const span = Math.max(at(b, 4) - at(a, 4), 1e-6)
    const t = clamp((goal - at(a, 4)) / span, 0, 1)
    points.push([0, 1, 2, 3].map((k) => mix(at(a, k), at(b, k), t)))
  }
  return { points, closest }
}

const started = performance.now()
const candidates: Line[] = []
for (let row = 0; row < 15; row++)
  for (let column = 0; column < 30; column++) {
    const x = mix(-1.22, 1.22, (column + random() * 0.7 + 0.15) / 30)
    const y = mix(0.05, 1.5, ((row + random() * 0.7 + 0.15) / 15) ** 1.15)
    candidates.push(trace([x, y, FROM]))
  }
const chosen = candidates
  .map((line) => ({ line, rank: line.closest + random() * 0.24 }))
  .toSorted((a, b) => a.rank - b.rank)
  .slice(0, LINES)
  .map(({ line }) => ({ line, order: random() }))
  .toSorted((a, b) => a.order - b.order)

const data = new Int16Array(2 + LINES * POINTS * 4)
data[0] = LINES
data[1] = POINTS
chosen.forEach(({ line }, row) =>
  relax(line.points).forEach(([x = 0, y = 0, z = 0, speed = 0], i) =>
    data.set(
      [x, y, z + OFFSET, speed].map((value) => Math.round(clamp(value, -5.4, 5.4) * SCALE)),
      2 + (row * POINTS + i) * 4
    )
  )
)
writeFileSync(
  path.join(import.meta.dirname, '../../public/film/flow.bin'),
  new Uint8Array(data.buffer)
)
console.log(
  `${LINES} lines of ${POINTS} points, ${(data.byteLength / 1024).toFixed(0)} kB, ${Math.round(performance.now() - started)} ms`
)
