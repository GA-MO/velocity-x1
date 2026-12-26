import { gsap } from 'gsap'
import { PerspectiveCamera, Vector3 } from 'three'
import { beforeAll, describe, expect, it, vi } from 'vitest'
import { DEFAULT_CHOICE } from '../configurator'
import {
  createStageState,
  INDOORS,
  OUTDOORS,
  type Finish,
  type Textile,
  type WheelDesign
} from '../stage'
import { createDesk, takeOver } from './desk'
import { pointCamera } from './path'
import { measureRoom } from './room'

const FRAME = 1 / 60
const room = measureRoom({ width: 1440, height: 900, glass: 900 }, 0)
let now = 0

function open(choice = DEFAULT_CHOICE) {
  const car = {
    paint: { change: vi.fn<(finish: Finish) => void>(), wipe: { value: 1 } },
    cloth: { change: vi.fn<(textile: Textile) => void>() },
    setWheels: vi.fn<(design: WheelDesign) => void>()
  }
  const desk = createDesk({ car }, choice, false)
  const run = (seconds: number) => {
    for (let i = 0; i < Math.round(seconds / FRAME); i++) {
      now += FRAME
      gsap.updateRoot(now)
      desk.step(FRAME)
    }
  }
  return { car, desk, run }
}

beforeAll(() => {
  gsap.ticker.remove(gsap.updateRoot)
})

describe('createDesk', () => {
  it('follows the hand, glides on when it lets go and comes to rest', () => {
    const { desk, run } = open()
    for (let i = 0; i < 20; i++) {
      desk.drag(3)
      run(FRAME)
    }
    expect(desk.heading()).toBeCloseTo(95)
    desk.release()
    run(0.2)
    expect(desk.heading()).toBeGreaterThan(100)
    run(4)
    const rest = desk.heading()
    run(1)
    expect(desk.heading()).toBeCloseTo(rest, 2)
  })

  it('turns to an angle the short way round', () => {
    const { desk, run } = open()
    desk.turnTo(350)
    run(0.1)
    expect(desk.heading()).toBeLessThan(35)
    run(2)
    expect(desk.heading()).toBeCloseTo(350, 0)
  })

  it('springs back when a wheel is turned out of sight', () => {
    const { desk, run } = open()
    desk.look('wheels')
    run(2)
    expect(desk.heading()).toBeCloseTo(58)
    desk.drag(300)
    desk.release()
    run(3)
    expect(desk.heading()).toBeLessThanOrEqual(58 + 34.1)
  })

  it('goes back to the chosen view from any angle', () => {
    const { desk, run } = open()
    desk.drag(500)
    desk.release()
    run(1)
    desk.look('cabin')
    run(2)
    expect(desk.heading()).toBeCloseTo(128)
    expect(desk.live.canopy).toBeCloseTo(1)
  })

  it('fits the wheels that were picked last', () => {
    const { car, desk, run } = open()
    desk.choose({ ...DEFAULT_CHOICE, wheels: 'split' })
    run(0.1)
    desk.choose({ ...DEFAULT_CHOICE, wheels: 'disc' })
    run(3)
    expect(car.setWheels).toHaveBeenLastCalledWith('disc')
    expect(car.setWheels).not.toHaveBeenCalledWith('split')
    expect(desk.live.whirl).toBeCloseTo(0)
  })

  it('drives out to the salt and back', () => {
    const { desk, run } = open()
    desk.choose({ ...DEFAULT_CHOICE, set: 'salt' })
    run(3)
    expect(desk.live.exit).toBe(OUTDOORS)
    desk.choose(DEFAULT_CHOICE)
    run(3)
    expect(desk.live.exit).toBe(INDOORS)
  })

  it('leaves nothing running when it closes', () => {
    const { car, desk, run } = open()
    desk.choose({ ...DEFAULT_CHOICE, wheels: 'split', paint: 'white', set: 'salt' })
    desk.look('cabin')
    run(0.1)
    desk.dispose()
    const { exit, turn } = desk.live
    const wipe = car.paint.wipe.value
    run(3)
    expect(desk.live).toMatchObject({ exit, turn })
    expect(car.paint.wipe.value).toBe(wipe)
    expect(car.setWheels).not.toHaveBeenCalledWith('split')
  })
})

const CORNERS = [-0.98, 0.98].flatMap((x) =>
  [0.1, 1.05].flatMap((y) => [-2.35, 2.35].map((z) => new Vector3(x, y, z)))
)

describe('shot', () => {
  it.each([
    { name: 'iPhone 17', width: 852, height: 393, panel: 372 },
    { name: 'iPhone SE', width: 667, height: 375, panel: 330 },
    { name: 'a small Android phone', width: 740, height: 360, panel: 332 }
  ])('keeps the car clear of the controls on $name held sideways', ({ width, height, panel }) => {
    const beside = measureRoom({ width, height, glass: height }, panel)
    const { desk, run } = open()
    const { camera: view } = createStageState()
    for (let turn = 0; turn < 360; turn += 30) {
      desk.turnTo(turn)
      run(2)
      pointCamera(view, desk.shot(beside), beside.aspect)
      const camera = new PerspectiveCamera(view.fov, beside.aspect, 0.03)
      camera.position.set(view.x, view.y, view.z)
      camera.lookAt(view.tx, view.ty, view.tz)
      camera.projectionMatrix.elements[8] = view.shiftX
      camera.updateMatrixWorld()
      const across = CORNERS.map((corner) => ((corner.clone().project(camera).x + 1) / 2) * width)
      expect(Math.min(...across)).toBeGreaterThan(beside.matte.left)
      expect(Math.max(...across)).toBeLessThan(width)
    }
  })
})

describe('takeOver', () => {
  it('leaves the film alone until the visitor has the wheel', () => {
    const { desk } = open({ ...DEFAULT_CHOICE, lamps: 'off', set: 'salt' })
    const state = { ...createStageState(), lamps: 0.8, tail: 0.6, exit: 40 }
    takeOver(state, desk, room, 0)
    expect(state).toMatchObject({ lamps: 0.8, tail: 0.6, exit: 40 })
    takeOver(state, desk, room, 1)
    expect(state).toMatchObject({ lamps: 0, tail: 0, exit: OUTDOORS })
  })

  it('lights the lamps for the last picture even when they are off', () => {
    const { desk, run } = open({ ...DEFAULT_CHOICE, lamps: 'off' })
    desk.look('curtain')
    run(2)
    const state = createStageState()
    takeOver(state, desk, room, 1)
    expect(state.lamps).toBeGreaterThan(0.9)
    expect(state.night).toBeGreaterThan(0.9)
  })
})
