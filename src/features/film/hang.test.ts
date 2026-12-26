import { Object3D, PerspectiveCamera, Vector3 } from 'three'
import { describe, expect, it } from 'vitest'
import { createStageState, type CameraState } from '../stage'
import { CUES, type Hang } from './cues'
import { lift, placeOf } from './hang'
import { isTall } from './path'
import { matteFor } from './room'
import { aimCamera } from './shots'

const WIDEST_LETTER = 0.64
const TWO_LINES = 1.07
const CAPTION = 151
const SIGNS = CUES.flatMap(({ id, hang, title = [] }) =>
  hang ? [{ id, hang, ratio: WIDEST_LETTER * Math.max(...title.map((line) => line.length)) }] : []
)
const SCREENS = [0.46, 0.61, 0.7, 0.895, 1.33, 1.6, 1.78, 1.99, 2.41]
const PHONES = [
  { name: 'iPhone 17', width: 402, height: 754, glass: 714 },
  { name: 'iPhone SE', width: 375, height: 629, glass: 547 },
  { name: 'a small Android phone', width: 360, height: 736, glass: 680 },
  { name: 'an unfolded phone', width: 673, height: 780, glass: 724 },
  { name: 'a squarer unfolded phone', width: 690, height: 768, glass: 712 },
  { name: 'the widest unfolded phone', width: 701, height: 780, glass: 724 }
]

function shotOf({ at, wide, tall }: { at: number; wide: Hang; tall: Hang }, aspect: number) {
  const { camera: view } = createStageState()
  aimCamera(view, at, aspect)
  view.shiftY = isTall(aspect) ? lift(1) : 0
  return { view, wanted: isTall(aspect) ? tall : wide }
}

function filmWith(view: CameraState, aspect: number) {
  const camera = new PerspectiveCamera(view.fov, aspect, 0.03)
  camera.position.set(view.x, view.y, view.z)
  camera.up.set(Math.sin(view.roll), Math.cos(view.roll), 0)
  camera.lookAt(view.tx, view.ty, view.tz)
  camera.projectionMatrix.elements[8] = view.shiftX
  camera.projectionMatrix.elements[9] = view.shiftY
  camera.updateMatrixWorld()
  return camera
}

describe('placeOf', () => {
  it.each(SIGNS.flatMap((sign) => SCREENS.map((aspect) => ({ ...sign, aspect }))))(
    'hangs "$id" inside the picture, readable, at $aspect:1',
    ({ hang, ratio, aspect }) => {
      const { view, wanted } = shotOf(hang, aspect)
      const place = placeOf(wanted, view, aspect, ratio)
      const camera = filmWith(view, aspect)
      const seen = (along: number) =>
        new Vector3(
          place.x + Math.cos(place.turn) * along,
          place.y,
          place.z - Math.sin(place.turn) * along
        ).project(camera)

      const half = (place.height * ratio) / 2
      const [start, middle, end] = [seen(-half), seen(0), seen(half)]
      expect(middle.x).toBeCloseTo(wanted.x, 5)
      expect(middle.y).toBeCloseTo(wanted.y, 5)
      expect(start.x).toBeLessThan(end.x)
      expect(start.x).toBeGreaterThan(-1)
      expect(end.x).toBeLessThan(1)
      expect(place.y).toBeGreaterThan(0)
    }
  )

  it.each(SIGNS.flatMap((sign) => PHONES.map((phone) => ({ ...sign, ...phone }))))(
    'hangs "$id" clear of the caption on $name',
    ({ hang, ratio, width, height, glass }) => {
      const matte = matteFor({ width, height, glass })
      const aspect = width / matte.height
      const { view, wanted } = shotOf(hang, aspect)
      const {
        x,
        y,
        z,
        turn,
        lean,
        isFlat,
        height: size,
        stretch
      } = placeOf(wanted, view, aspect, ratio)
      const sign = new Object3D()
      sign.position.set(x, y, z)
      sign.rotation.set(isFlat ? -Math.PI / 2 : 0, isFlat ? 0 : turn, isFlat ? turn : lean, 'YXZ')
      sign.scale.set(size, size * stretch, 1)
      sign.updateMatrixWorld()
      const camera = filmWith(view, aspect)
      const lowest = [-1, 1].flatMap((side) =>
        [-TWO_LINES, TWO_LINES].map((edge) => {
          const corner = new Vector3((side * ratio) / 2, edge, 0).applyMatrix4(sign.matrixWorld)
          return matte.top + ((1 - corner.project(camera).y) / 2) * matte.height
        })
      )
      expect(Math.max(...lowest)).toBeLessThan(glass - CAPTION)
    }
  )
})
