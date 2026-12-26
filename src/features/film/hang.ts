import { Vector3 } from 'three'
import type { CameraState, Stage } from '../stage'
import { CUES, type Hang } from './cues'
import { isTall } from './path'
import { aimCamera } from './shots'

const FLOOR = 0.006
const EDGE = 0.93

export const lift = (scrim: number): number => -0.2 * scrim

const EMPTY: CameraState = {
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

function lensOf(camera: CameraState, aspect: number) {
  const eye = new Vector3(camera.x, camera.y, camera.z)
  const ahead = new Vector3(camera.tx, camera.ty, camera.tz).sub(eye).normalize()
  const above = new Vector3(Math.sin(camera.roll), Math.cos(camera.roll), 0)
  const right = new Vector3().crossVectors(ahead, above).normalize()
  const up = new Vector3().crossVectors(right, ahead)
  const half = Math.tan((camera.fov * Math.PI) / 360)
  return {
    eye,
    half,
    ray: (x: number, y: number) =>
      ahead
        .clone()
        .addScaledVector(right, (x + camera.shiftX) * half * aspect)
        .addScaledVector(up, (y + camera.shiftY) * half),
    across: (point: Vector3) => {
      const to = point.clone().sub(eye)
      return to.dot(right) / (to.dot(ahead) * half * aspect) - camera.shiftX
    }
  }
}

export function placeOf(hang: Hang, camera: CameraState, aspect: number, ratio: number) {
  const { x, y, size, turn, far, lean = 0, stretch = 1 } = hang
  const lens = lensOf(camera, aspect)
  const ray = lens.ray(x, y)
  const isFlat = far === undefined
  const depth = far ?? (FLOOR - lens.eye.y) / ray.y
  const spot = lens.eye.clone().addScaledVector(ray, depth)
  const angle = (turn * Math.PI) / 180
  const along = new Vector3(Math.cos(angle), 0, -Math.sin(angle))
  let height = size * 2 * depth * lens.half
  const reach = () =>
    Math.max(
      ...[0.5, -0.5].map((side) =>
        Math.abs(lens.across(spot.clone().addScaledVector(along, side * ratio * height)))
      )
    )
  for (let i = 0; i < 40 && reach() > EDGE; i++) height *= 0.95
  return {
    x: spot.x,
    y: spot.y,
    z: spot.z,
    turn: angle,
    lean: (lean * Math.PI) / 180,
    height,
    stretch,
    isFlat
  }
}

export function hangSigns({ signs }: Pick<Stage, 'signs'>, aspect: number) {
  const portrait = isTall(aspect)
  for (const { id, hang } of CUES) {
    if (!hang) continue
    const camera = { ...EMPTY }
    aimCamera(camera, hang.at, aspect)
    camera.shiftY = portrait ? lift(1) : 0
    signs.place(id, placeOf(portrait ? hang.tall : hang.wide, camera, aspect, signs.widthOver(id)))
  }
}
