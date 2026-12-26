import { LAMPS, type Point } from '../../shared/lib/anatomy'
import { createPath, pointCamera, type ShotKey } from './path'

export const OPENING: ShotKey = {
  at: 0,
  turn: -10,
  rise: 1.5,
  away: 5.3,
  x: 0,
  y: 0.44,
  z: 2,
  fov: 22,
  span: 1.02
}

const mirrored = ([x, y, z]: Point): Point => [-x, y, z]

export const BLADES: { id: string; inner: Point; outer: Point }[] = [
  { id: 'upper left', ...LAMPS.upper },
  { id: 'lower left', ...LAMPS.lower },
  { id: 'upper right', inner: mirrored(LAMPS.upper.inner), outer: mirrored(LAMPS.upper.outer) },
  { id: 'lower right', inner: mirrored(LAMPS.lower.inner), outer: mirrored(LAMPS.lower.outer) }
]

const start = createPath([OPENING], false)(0)

export function headlightsOnScreen(aspect: number) {
  const camera = {
    x: 0,
    y: 0,
    z: 0,
    tx: 0,
    ty: 0,
    tz: 0,
    fov: 0,
    roll: 0,
    shake: 0,
    shiftX: 0,
    shiftY: 0
  }
  pointCamera(camera, start, aspect)
  const ahead = [camera.tx - camera.x, camera.ty - camera.y, camera.tz - camera.z] as const
  const flat = Math.hypot(ahead[0], ahead[2])
  const far = Math.hypot(flat, ahead[1])
  const half = Math.tan((camera.fov * Math.PI) / 360)

  const project = ([x, y, z]: Point) => {
    const [dx, dy, dz] = [x - camera.x, y - camera.y, z - camera.z]
    const along = (dx * ahead[0] + dz * ahead[2]) / flat
    const depth = (along * flat + dy * ahead[1]) / far
    const across = (dz * ahead[0] - dx * ahead[2]) / flat
    const up = (dy * flat - along * ahead[1]) / far
    return {
      x: 50 + (50 * across) / (depth * half * aspect),
      y: 50 - (50 * up) / (depth * half)
    }
  }
  return BLADES.map(({ id, inner, outer }) => ({ id, from: project(inner), to: project(outer) }))
}
