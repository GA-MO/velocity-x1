import type { CameraState } from '../stage'

export interface Shot {
  at: number
  turn: number
  rise: number
  away: number
  x: number
  y: number
  z: number
  fov: number
  roll: number
  shift: number
  span: number
}

type Framing = Partial<Omit<Shot, 'at'>>

export type ShotKey = Framing & { at: number; tall?: Framing }

const REST: Omit<Shot, 'at'> = {
  turn: 0,
  rise: 0,
  away: 8,
  x: 0,
  y: 0.45,
  z: 0,
  fov: 30,
  roll: 0,
  shift: 0,
  span: 1.6
}
const CHANNELS = ['turn', 'rise', 'away', 'x', 'y', 'z', 'fov', 'roll', 'shift', 'span'] as const

function slopes(at: number[], values: number[]): number[] {
  const steps = values
    .slice(1)
    .map((v, i) => (v - (values[i] ?? v)) / ((at[i + 1] ?? 0) - (at[i] ?? 0)))
  return values.map((_, i) => {
    const before = steps[i - 1]
    const after = steps[i]
    if (before === undefined || after === undefined || before * after <= 0) return 0
    const spanBefore = (at[i] ?? 0) - (at[i - 1] ?? 0)
    const spanAfter = (at[i + 1] ?? 0) - (at[i] ?? 0)
    const a = 2 * spanAfter + spanBefore
    const b = spanAfter + 2 * spanBefore
    return (a + b) / (a / before + b / after)
  })
}

function channel(at: number[], values: number[]) {
  const slope = slopes(at, values)
  return (time: number): number => {
    const next = at.findIndex((t) => t > time)
    if (next === 0) return values[0] ?? 0
    if (next === -1) return values.at(-1) ?? 0
    const start = at[next - 1] ?? 0
    const span = (at[next] ?? 0) - start
    const t = (time - start) / span
    const from = values[next - 1] ?? 0
    const to = values[next] ?? 0
    const leave = (slope[next - 1] ?? 0) * span
    const arrive = (slope[next] ?? 0) * span
    const u = 1 - t
    return (
      (1 + 2 * t) * u * u * from + t * u * u * leave + t * t * (3 - 2 * t) * to - t * t * u * arrive
    )
  }
}

const read = (f: ((time: number) => number) | undefined, time: number) => f?.(time) ?? 0

export function createPath(keys: ShotKey[], isTall: boolean) {
  const shots: Shot[] = []
  for (const { tall, ...key } of keys)
    shots.push({ ...REST, ...shots.at(-1), ...key, ...(isTall ? tall : {}) })
  const at = shots.map((shot) => shot.at)
  const [turn, rise, away, x, y, z, fov, roll, shift, span] = CHANNELS.map((name) =>
    channel(
      at,
      shots.map((shot) => shot[name])
    )
  )
  return (time: number): Omit<Shot, 'at'> => ({
    turn: read(turn, time),
    rise: read(rise, time),
    away: read(away, time),
    x: read(x, time),
    y: read(y, time),
    z: read(z, time),
    fov: read(fov, time),
    roll: read(roll, time),
    shift: read(shift, time),
    span: read(span, time)
  })
}

const RAD = Math.PI / 180

export const isTall = (aspect: number): boolean => aspect < 0.9

export function pointCamera(camera: CameraState, shot: Omit<Shot, 'at'>, aspect: number) {
  const flat = Math.cos(shot.rise * RAD) * shot.away
  camera.x = shot.x + flat * Math.sin(shot.turn * RAD)
  camera.y = Math.max(0.12, shot.y + Math.sin(shot.rise * RAD) * shot.away)
  camera.z = shot.z + flat * Math.cos(shot.turn * RAD)
  camera.tx = shot.x
  camera.ty = shot.y
  camera.tz = shot.z
  const planned = Math.tan((shot.fov * RAD) / 2) * Math.max(1, Math.min(1.35, 1.72 / aspect))
  const needed = shot.span / shot.away / aspect
  const half = isTall(aspect) ? needed * Math.max(1, aspect / 0.5) : Math.max(planned, needed)
  camera.fov = (2 * Math.atan(half)) / RAD
  camera.roll = shot.roll
  camera.shiftX = isTall(aspect) ? 0 : shot.shift
}
