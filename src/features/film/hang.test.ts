import { PerspectiveCamera, Vector3 } from 'three'
import { describe, expect, it } from 'vitest'
import { createStageState } from '../stage'
import { CUES } from './cues'
import { lift, placeOf } from './hang'
import { isTall } from './path'
import { aimCamera } from './shots'

const RATIO = 5.4
const SIGNS = CUES.flatMap(({ id, hang }) => (hang ? [{ id, hang }] : []))
const SCREENS = [0.46, 0.7, 1.33, 1.6, 1.78, 2.37]

describe('placeOf', () => {
  it.each(SIGNS.flatMap((sign) => SCREENS.map((aspect) => ({ ...sign, aspect }))))(
    'hangs "$id" inside the picture, readable, at $aspect:1',
    ({ hang, aspect }) => {
      const { camera: view } = createStageState()
      aimCamera(view, hang.at, aspect)
      view.shiftY = isTall(aspect) ? lift(1) : 0
      const wanted = isTall(aspect) ? hang.tall : hang.wide
      const place = placeOf(wanted, view, aspect, RATIO)

      const camera = new PerspectiveCamera(view.fov, aspect, 0.03)
      camera.position.set(view.x, view.y, view.z)
      camera.up.set(Math.sin(view.roll), Math.cos(view.roll), 0)
      camera.lookAt(view.tx, view.ty, view.tz)
      camera.projectionMatrix.elements[8] = view.shiftX
      camera.projectionMatrix.elements[9] = view.shiftY
      camera.updateMatrixWorld()
      const seen = (along: number) =>
        new Vector3(
          place.x + Math.cos(place.turn) * along,
          place.y,
          place.z - Math.sin(place.turn) * along
        ).project(camera)

      const half = (place.height * RATIO) / 2
      const [start, middle, end] = [seen(-half), seen(0), seen(half)]
      expect(middle.x).toBeCloseTo(wanted.x, 5)
      expect(middle.y).toBeCloseTo(wanted.y, 5)
      expect(start.x).toBeLessThan(end.x)
      expect(start.x).toBeGreaterThan(-1)
      expect(end.x).toBeLessThan(1)
      expect(place.y).toBeGreaterThan(0)
    }
  )
})
