import type { CameraState } from './state'

export interface Shown {
  top: number
  height: number
}

export function fitLens({ fov, shiftY }: Pick<CameraState, 'fov' | 'shiftY'>, shown: Shown) {
  return {
    half: Math.tan((fov * Math.PI) / 360) / shown.height,
    shiftY: shown.height * (1 + shiftY) + 2 * shown.top - 1
  }
}
