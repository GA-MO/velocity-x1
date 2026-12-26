import { gsap } from 'gsap'
import { CABINS, PAINTS, type Category, type Choice } from '../configurator'
import { INDOORS, OUTDOORS, type Stage, type StageState } from '../stage'
import { isTall, type Shot } from './path'
import type { Room } from './room'

export type View = Category | 'curtain'

interface Setup extends Omit<Shot, 'at'> {
  whole: number
  canopy: number
  dim: number
  reach: number
}

const VIEWS: Record<View, Setup> = {
  paint: {
    turn: 35,
    rise: 7,
    away: 7.8,
    x: 0,
    y: 0.52,
    z: 0.1,
    fov: 30,
    roll: 0,
    shift: 0,
    span: 0,
    whole: 1,
    canopy: 0,
    dim: 0,
    reach: Infinity
  },
  wheels: {
    turn: 58,
    rise: 6,
    away: 4,
    x: 0.6,
    y: 0.4,
    z: 1.2,
    fov: 30,
    roll: 0,
    shift: -0.1,
    span: 1,
    whole: 0,
    canopy: 0,
    dim: 0,
    reach: 34
  },
  cabin: {
    turn: 128,
    rise: 37,
    away: 3.5,
    x: 0,
    y: 0.62,
    z: 0.2,
    fov: 36,
    roll: 0,
    shift: -0.1,
    span: 1.25,
    whole: 0,
    canopy: 1,
    dim: 0,
    reach: 46
  },
  curtain: {
    turn: -10,
    rise: 1.5,
    away: 8.2,
    x: 0,
    y: 0.44,
    z: 1,
    fov: 24,
    roll: 0,
    shift: -0.42,
    span: 1.5,
    whole: 0,
    canopy: 0,
    dim: 0.93,
    reach: 0
  }
}

const lap = (degrees: number) => ((degrees % 360) + 360) % 360

const OUTLINE = [
  [1, -2.4],
  [-1, -2.4],
  [0.95, 2.2],
  [-0.95, 2.2],
  [0, 2.58]
] as const

function roomForCar(turn: number, away: number): number {
  const [sin, cos] = [Math.sin((turn * Math.PI) / 180), Math.cos((turn * Math.PI) / 180)]
  const reach = OUTLINE.map(
    ([x, z]) => (Math.abs(x * cos - z * sin) * away) / (away - x * sin - z * cos)
  )
  return 1.03 * reach.reduce((sum, half) => sum + half ** 8, 0) ** (1 / 8)
}

export function createDesk({ car }: Pick<Stage, 'car'>, initial: Choice, still: boolean) {
  const pace = still ? 0 : 1
  const live = {
    ...VIEWS.paint,
    exit: initial.set === 'salt' ? OUTDOORS : INDOORS,
    lamps: initial.lamps === 'on' ? 1 : 0,
    whirl: 0
  }
  const { paint, cloth, setWheels } = car
  let choice = initial
  let view: View = 'paint'
  let yaw = 0
  let speed = 0
  let moved = 0
  let held = false
  let aim: number | null = null
  let settling: gsap.core.Tween | null = null
  let swap: gsap.core.Timeline | null = null

  setWheels(initial.wheels)

  function choose(next: Choice) {
    if (next.paint !== choice.paint) {
      paint.change(PAINTS[next.paint].finish)
      gsap.fromTo(
        paint.wipe,
        { value: 0 },
        { value: 1, duration: 1.3 * pace, ease: 'power2.inOut', overwrite: true }
      )
    }
    if (next.wheels !== choice.wheels) {
      swap?.kill()
      swap = gsap
        .timeline()
        .to(live, { whirl: 46, duration: 0.42 * pace, ease: 'power2.in' })
        .call(() => setWheels(next.wheels))
        .to(live, { whirl: 0, duration: 0.9 * pace, ease: 'power3.out' })
    }
    if (next.cabin !== choice.cabin) cloth.change(CABINS[next.cabin].textile)
    if (next.lamps !== choice.lamps)
      gsap.to(live, {
        lamps: next.lamps === 'on' ? 1 : 0,
        duration: 0.5 * pace,
        ease: 'power2.out',
        overwrite: 'auto'
      })
    if (next.set !== choice.set)
      gsap.to(live, {
        exit: next.set === 'salt' ? OUTDOORS : 60,
        duration: 2.2 * pace,
        ease: 'power2.inOut',
        overwrite: 'auto',
        onComplete: () => {
          live.exit = next.set === 'salt' ? OUTDOORS : INDOORS
        }
      })
    choice = next
  }

  function grab() {
    settling?.kill()
    settling = null
    aim = null
    speed = 0
  }

  function look(next: View) {
    if (next === view) return
    view = next
    const { canopy, reach, ...shot } = VIEWS[next]
    const whole = Math.round((yaw + live.turn - shot.turn) / 360) * 360
    const duration = 1.5 * pace
    gsap.to(live, { ...shot, canopy, duration, ease: 'power3.inOut', overwrite: 'auto' })
    live.reach = reach
    grab()
    yaw -= whole
    const from = { yaw }
    settling = gsap.to(from, {
      yaw: 0,
      duration,
      ease: 'power3.inOut',
      onUpdate: () => {
        yaw = from.yaw
      }
    })
  }

  function drag(degrees: number) {
    if (!held) grab()
    held = true
    const isBeyond = Math.abs(yaw) > live.reach && Math.sign(degrees) === Math.sign(yaw)
    const turn = degrees * (isBeyond ? 0.18 : 1)
    yaw += turn
    moved += turn
  }

  function step(delta: number) {
    if (delta <= 0) return
    if (held) {
      speed += (moved / delta - speed) * Math.min(1, delta * 24)
      moved = 0
      return
    }
    if (aim !== null) {
      yaw += (aim - yaw) * (1 - Math.exp(-delta * 12))
      if (Math.abs(aim - yaw) < 0.05) grab()
      return
    }
    yaw += speed * delta
    speed *= Math.exp(-delta * 4.2)
    if (Math.abs(yaw) > live.reach && !settling?.isActive()) {
      yaw += (Math.sign(yaw) * live.reach - yaw) * Math.min(1, delta * 9)
      speed = 0
    }
  }

  return {
    live,
    lift: ({ lift, aspect }: Room) => (isTall(aspect) ? lift : lift + (0.06 - lift) * live.dim),
    dispose: () => {
      swap?.kill()
      settling?.kill()
      gsap.killTweensOf([live, paint.wipe])
    },
    choose,
    look,
    drag,
    step,
    release: () => {
      held = false
    },
    turnTo: (degrees: number) => {
      const { reach } = live
      const turn = degrees - lap(live.turn + yaw)
      const nearest = turn - Math.round(turn / 360) * 360
      grab()
      aim = Math.max(-reach, Math.min(reach, yaw + nearest))
    },
    heading: () => lap(live.turn + yaw),
    dial: () => lap(live.turn + (aim ?? yaw)),
    shot: ({ aside }: Room) => ({
      ...live,
      turn: live.turn + yaw,
      shift: live.shift - aside * (1 - live.dim),
      span:
        (live.span + live.whole * roomForCar(live.turn + yaw, live.away)) *
        (aside > 0 ? 1.15 / (1 - aside) : 1)
    })
  }
}

export type Desk = ReturnType<typeof createDesk>

export function takeOver(state: StageState, desk: Desk, { aside }: Room, hands: number) {
  const { live } = desk
  const blend = (from: number, to: number) => from + (to - from) * hands
  state.exit = hands > 0.999 ? live.exit : blend(Math.min(state.exit, 80), Math.min(live.exit, 80))
  if (state.exit >= 79.9) state.exit = INDOORS
  const lamps = Math.max(live.lamps, live.dim)
  state.lamps = blend(state.lamps, lamps)
  state.tail = blend(state.tail, lamps)
  state.night = blend(state.night, live.dim)
  state.canopy = blend(state.canopy, live.canopy)
  state.cabin = blend(state.cabin, live.canopy)
  state.screens = blend(state.screens, live.canopy)
  const { scrims } = state
  scrims.desk = hands * (1 - live.dim)
  scrims.low = blend(scrims.low, 0.62)
  const outdoors = Math.max(0, live.exit / OUTDOORS)
  scrims.side = aside > 0 ? scrims.desk * (1 - 0.5 * outdoors) : 0
}
