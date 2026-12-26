import {
  Color,
  MathUtils,
  NoToneMapping,
  PerspectiveCamera,
  Scene,
  TextureLoader,
  Vector3,
  WebGLRenderer,
  type IUniform
} from 'three'
import { filmUrl } from '../../shared/lib/filmUrl'
import { createAirflow } from './airflow'
import { drawMarkings, drawTitle } from './artwork'
import { CAR_LAYER, loadCar, type WheelDesign } from './car'
import { createFloor } from './floor'
import { bakeCrust } from './ground'
import { createHall } from './hall'
import { fitLens, type Shown } from './lens'
import { createCounter } from './lettering'
import type { Finish, Textile } from './materials'
import { createMeasures } from './measure'
import { createPost } from './post'
import { createRig } from './rig'
import { castSunShadow } from './shadow'
import { createSigns, type Sign, type Signs } from './signs'
import { createSkyDome } from './skydome'
import { TOP_SPEED, type StageState } from './state'

const MOST_PIXELS = 3.7e6
const LOGO = { width: 120, height: 52 }

export interface Matte {
  left: number
  top: number
  height: number
  words: number
  controls: number
}

export interface Stage {
  canvas: HTMLCanvasElement
  car: {
    paint: { change: (next: Finish) => void; wipe: IUniform<number> }
    cloth: { change: (next: Textile) => void }
    setWheels: (design: WheelDesign) => void
  }
  signs: Pick<Signs, 'place' | 'widthOver'>
  resize: (width: number, height: number, matte?: Matte) => void
  sharpest: () => number
  setSharpness: (ratio: number) => void
  setTall: (isTall: boolean) => void
  frame: (state: StageState, delta: number, fade?: number) => void
  dispose: () => void
}

interface StageOptions {
  canvas: HTMLCanvasElement
  finish: Finish
  textile: Textile
  signs: Record<string, Sign>
  pixelRatio: number
  onProgress: (share: number) => void
}

export async function createStage({
  canvas,
  finish,
  textile,
  signs: texts,
  pixelRatio,
  onProgress
}: StageOptions): Promise<Stage> {
  const renderer = new WebGLRenderer({
    canvas,
    antialias: false,
    powerPreference: 'high-performance',
    alpha: false
  })
  renderer.toneMapping = NoToneMapping
  renderer.autoClear = false
  renderer.debug.checkShaderErrors = import.meta.env.DEV

  const scene = new Scene()
  const camera = new PerspectiveCamera(30, 1, 0.03, 260)
  camera.layers.enable(CAR_LAYER)
  const rig = createRig()

  const [car, ground, air] = await Promise.all([
    loadCar({ rig, finish, textile, cellDetail: 18, onProgress }),
    new TextureLoader().loadAsync(filmUrl('ground.png')),
    createAirflow(rig, 1500)
  ])
  rig.uniforms.uGround.value = ground

  const hall = createHall(rig, {
    wide: drawTitle(['VELOCITY X1'], 2900, 1300),
    tall: drawTitle(['VELOCITY', 'X1'], 1480, 1420)
  })
  const crust = bakeCrust(renderer)
  car.setWheels('blade')
  const shadow = castSunShadow(renderer, car.root)
  const floor = createFloor(rig, drawMarkings(), crust, shadow)
  const signs = createSigns(texts)
  const post = createPost(renderer, 4)
  const sky = createSkyDome(rig)
  const measures = createMeasures(car.size)
  const digits = new Color(1.25, 1.2, 1.12)
  const counters = {
    clock: createCounter('2.1', 3.4, digits),
    power: createCounter('1,200', 2.7, digits),
    range: createCounter('680', 13, digits)
  }
  counters.clock.group.rotation.y = Math.PI
  counters.range.group.rotation.y = 0.9
  scene.add(car.root, hall.group, floor.mesh, sky.mesh, air.group, measures.group, signs.group)
  for (const { group } of Object.values(counters)) scene.add(group)

  renderer.setRenderTarget(post.target)
  await renderer.compileAsync(scene, camera)
  renderer.setRenderTarget(null)

  const target = new Vector3()
  let clock = 0
  let rows = 1
  let sharpness = pixelRatio
  let shown: Shown = { top: 0, height: 1 }

  let clockHeight = 2.3
  function setTall(isTall: boolean) {
    clockHeight = isTall ? 2.6 : 2.3
    const scale = isTall ? 0.43 : 1
    for (const { group } of Object.values(counters)) group.scale.setScalar(scale)
    counters.power.group.position.set(0, isTall ? 2.1 : 2.12, -3.2)
    counters.range.group.position.set(isTall ? -27.5 : -46, isTall ? 8 : 7.4, isTall ? -26 : -40)
    hall.setTall(isTall)
    measures.setTall(isTall)
  }
  setTall(false)

  function setSharpness(ratio: number) {
    sharpness = ratio
    rows = post.fill(Math.min(1, ratio / renderer.getPixelRatio()))
  }

  function resize(
    width: number,
    height: number,
    matte: Matte = { left: 0, top: 0, height, words: height, controls: height }
  ) {
    renderer.setPixelRatio(Math.min(pixelRatio, Math.sqrt(MOST_PIXELS / (width * height))))
    renderer.setSize(width, height, false)
    camera.aspect = width / height
    floor.resize(canvas.width, canvas.height)
    post.resize(canvas.width, canvas.height)
    shown = { top: matte.top / height, height: matte.height / height }
    const levelOf = (pixels: number) => 1 - (pixels - matte.top) / matte.height
    const controls = levelOf(matte.controls)
    const above = Math.max(0.1, levelOf(LOGO.height) - controls)
    const { uMatte, uAside, uLogo, uWords, uBench } = post.uniforms
    uMatte.value.set(shown.top, shown.height)
    uAside.value = matte.left / width
    uLogo.value.set(LOGO.width / width, LOGO.height / height)
    uWords.value = levelOf(matte.words)
    uBench.value.set(controls, controls + 0.44 * above)
    setSharpness(sharpness)
  }

  function frame(state: StageState, delta: number, fade = 1) {
    clock += delta
    const view = state.camera
    const shake = view.shake * 0.012
    camera.position.set(
      view.x + Math.sin(clock * 31) * shake,
      view.y + Math.sin(clock * 37 + 1.3) * shake,
      view.z + Math.sin(clock * 23 + 2.1) * shake
    )
    camera.up.set(Math.sin(view.roll), Math.cos(view.roll), 0)
    target.set(view.tx, view.ty + Math.sin(clock * 41) * shake * 0.6, view.tz)
    camera.lookAt(target)
    const { half, shiftY } = fitLens(view, shown)
    camera.fov = (Math.atan(half) * 360) / Math.PI
    camera.updateProjectionMatrix()
    camera.projectionMatrix.elements[8] = view.shiftX
    camera.projectionMatrix.elements[9] = shiftY
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
    camera.updateMatrixWorld()

    car.update(state, delta)
    car.root.updateMatrixWorld()
    rig.update(state, delta, car.root.matrixWorld)
    hall.update(state, view.z)
    sky.update(state)
    air.update(state, (2 * half) / rows)
    measures.update(state.measures)
    signs.update(state.signs)
    counters.clock.group.position.set(
      0,
      state.clock.ahead < 0 ? -9 : clockHeight,
      state.clock.ahead
    )
    const clearOfLens = MathUtils.smoothstep(Math.abs(state.clock.ahead - view.z), 2.2, 6)
    const levels = {
      clock: state.clock.shown * clearOfLens,
      power: state.power.shown,
      range: state.range.shown
    }
    for (const key of ['clock', 'power', 'range'] as const) {
      counters[key].group.visible = levels[key] > 0.001
      if (levels[key] > 0.001) counters[key].set(state[key].value, levels[key])
    }
    const { uMarkingLevel } = floor.material.uniforms
    if (uMarkingLevel) uMarkingLevel.value = (1 - state.tunnel) * (1 - state.daylight)
    car.setDetail(camera, rows / 4, 3)
    floor.renderMirror(renderer, scene, camera)
    car.setDetail(camera, rows, 1.7)
    post.uniforms.uRush.value =
      state.tunnel *
      Math.min(1, state.speed / TOP_SPEED) *
      (1 - 0.7 * Math.max(state.clock.shown, state.power.shown, state.range.shown))
    post.uniforms.uTime.value = clock
    post.uniforms.uFade.value = fade
    const { low, side, desk, logo } = state.scrims
    post.uniforms.uScrim.value.set(low, side, desk, logo)
    post.uniforms.uDaylight.value = state.daylight
    post.render(scene, camera)
  }

  function dispose() {
    renderer.dispose()
    renderer.forceContextLoss()
  }

  return {
    canvas,
    car: {
      paint: { change: car.paint.change, wipe: car.paint.uniforms.uWipe },
      cloth: { change: car.cloth.change },
      setWheels: car.setWheels
    },
    signs,
    resize,
    sharpest: () => renderer.getPixelRatio(),
    setSharpness,
    setTall,
    frame,
    dispose
  }
}
