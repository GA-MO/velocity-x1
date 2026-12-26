import { Color, MathUtils, Matrix4, Texture, Vector2, Vector3 } from 'three'
import { createNoise, CRUST_TILE } from './ground'
import { RECT_COUNT } from './shaders/light'
import { NOISE_SIZE } from './shaders/noise'
import { INDOORS, PORTAL_COUNT, type StageState } from './state'

export const PORTAL_SPACING = 4
const PORTAL_CYCLE = PORTAL_SPACING * 8
export const PORTAL_FIRST = -6
export const PORTAL_OFFSET = 2

const ROAD = CRUST_TILE * NOISE_SIZE

const RINGS_A_SECOND = 2.4
const fadeAt = (speed: number, spacing: number): number =>
  MathUtils.smoothstep(speed, 0.7 * RINGS_A_SECOND * spacing, RINGS_A_SECOND * spacing)

export const fadeRings = (faded: Vector3, speed: number): Vector3 =>
  faded.set(
    fadeAt(speed, PORTAL_SPACING),
    fadeAt(speed, PORTAL_SPACING * 2),
    fadeAt(speed, PORTAL_SPACING * 4)
  )

export function ringLevel(index: number, faded: Vector3): number {
  const place = ((index % 8) + 8) % 8
  if (place === 0) return 1
  if (place % 2 === 1) return 1 - faded.x
  return 1 - (place === 4 ? faded.z : faded.y)
}

const WARM_WHITE = new Color(1, 0.965, 0.92)
const COOL_WHITE = new Color(0.93, 0.965, 1)
export const RACING_ORANGE = new Color('#ff4d00')

interface RectSource {
  at: [number, number, number]
  u: [number, number, number]
  v: [number, number, number]
  tint: Color
  gain: number
  level: (state: StageState) => number
}

const RECTS: RectSource[] = [
  {
    at: [0, 4.7, 0.2],
    u: [0.95, 0, 0],
    v: [0, 0, 3.1],
    tint: WARM_WHITE,
    gain: 3.4,
    level: (s) => s.key
  },
  {
    at: [5.4, 2.5, 0],
    u: [0, 0.17, 0],
    v: [0, 0, -3.8],
    tint: WARM_WHITE,
    gain: 5.5,
    level: (s) => s.sides
  },
  {
    at: [-5.4, 2.5, 0],
    u: [0, 0.17, 0],
    v: [0, 0, 3.8],
    tint: WARM_WHITE,
    gain: 5.5,
    level: (s) => s.sides
  },
  {
    at: [0, 2.9, -7.8],
    u: [3.4, 0, 0],
    v: [0, 0.22, 0],
    tint: COOL_WHITE,
    gain: 9,
    level: (s) => s.rim
  },
  {
    at: [0, 3.4, 8.8],
    u: [-2.6, 0, 0],
    v: [0, 0.2, 0],
    tint: WARM_WHITE,
    gain: 3.2,
    level: (s) => s.front
  },
  {
    at: [0, 2.4, -11.6],
    u: [5.4, 0, 0],
    v: [0, 1, 0],
    tint: WARM_WHITE,
    gain: 0.32,
    level: (s) => s.title
  }
]

const vectors = (pick: (rect: RectSource) => [number, number, number]) =>
  RECTS.map((r) => new Vector3(...pick(r)))

const PORTAL_WHITE = new Color(1, 0.97, 0.93).multiplyScalar(26)

export function createRig() {
  const uniforms = {
    uRectAt: { value: vectors((r) => r.at) },
    uRectU: { value: vectors((r) => r.u).map((v) => v.normalize()) },
    uRectV: { value: vectors((r) => r.v).map((v) => v.normalize()) },
    uRectN: { value: RECTS.map((r) => new Vector3(...r.u).cross(new Vector3(...r.v)).normalize()) },
    uRectHalf: { value: RECTS.map((r) => new Vector2(Math.hypot(...r.u), Math.hypot(...r.v))) },
    uRectColor: { value: Array.from({ length: RECT_COUNT }, () => new Color(0, 0, 0)) },
    uPortal: { value: new Float32Array(PORTAL_COUNT) },
    uPortalColor: { value: PORTAL_WHITE.clone() },
    uAccentLight: { value: RACING_ORANGE.clone().multiplyScalar(22) },
    uTravel: { value: 0 },
    uFaded: { value: new Vector3() },
    uMerged: { value: 0 },
    uRoad: { value: 0 },
    uDaylight: { value: 0 },
    uNight: { value: 0 },
    uStreak: { value: 0 },
    uTunnel: { value: 0 },
    uExit: { value: INDOORS },
    uHaze: { value: new Color(0, 0, 0) },
    uGround: { value: new Texture() },
    uNoise: { value: createNoise() },
    uCarInverse: { value: new Matrix4() },
    uLampGlow: { value: 0 },
    uTailGlow: { value: 0 },
    uGhost: { value: 0 },
    uIsolate: { value: 0 },
    uRoll: { value: 0 },
    uPack: { value: 0 },
    uCabinGlow: { value: 0 },
    uTime: { value: 0 }
  }

  let travel = 0

  function update(state: StageState, delta: number, carWorld: Matrix4) {
    const day = 1 - state.night
    RECTS.forEach((rect, i) => {
      uniforms.uRectColor.value[i]
        ?.copy(rect.tint)
        .multiplyScalar(rect.gain * rect.level(state) * day)
    })
    let lit = 0
    for (let i = 0; i < PORTAL_COUNT; i++) {
      const level = (state.portals[i] ?? 0) * day
      uniforms.uPortal.value[i] = level
      lit += level / PORTAL_COUNT
    }
    uniforms.uRoad.value = (uniforms.uRoad.value + state.speed * delta) % ROAD
    travel += state.speed * delta
    if (state.speed < 0.5) {
      travel -= Math.round(travel / PORTAL_SPACING) * PORTAL_SPACING
      travel -= travel * Math.min(1, delta * 2.5)
    }
    travel = ((travel + PORTAL_CYCLE / 2) % PORTAL_CYCLE) - PORTAL_CYCLE / 2
    uniforms.uTravel.value = travel
    const faded = fadeRings(uniforms.uFaded.value, state.speed)
    uniforms.uMerged.value = ((4 * faded.x + 2 * faded.y + faded.z) / 8) * state.tunnel
    uniforms.uStreak.value = state.speed * 0.022
    uniforms.uTunnel.value = state.tunnel
    uniforms.uDaylight.value = state.daylight
    uniforms.uNight.value = state.night
    uniforms.uRoll.value = state.roll
    uniforms.uPortalColor.value.copy(PORTAL_WHITE).multiplyScalar(1 - 0.94 * state.ember)
    uniforms.uExit.value = state.exit
    const haze =
      0.0025 +
      lit * 0.02 +
      (state.key + state.sides) * 0.008 * day +
      state.tunnel * 0.02 +
      state.daylight * 0.5
    uniforms.uHaze.value.setRGB(haze, haze, haze * (1.04 - 0.06 * state.daylight))
    uniforms.uLampGlow.value = state.lamps * state.boot * (1 - state.isolate)
    uniforms.uTailGlow.value = state.tail * (1 - state.isolate)
    uniforms.uGhost.value = state.ghost
    uniforms.uIsolate.value = state.isolate
    uniforms.uPack.value = state.pack
    uniforms.uCabinGlow.value = state.cabin
    uniforms.uTime.value += delta
    uniforms.uCarInverse.value.copy(carWorld).invert()
  }

  return { uniforms, update, travel: () => travel }
}

export type Rig = ReturnType<typeof createRig>
