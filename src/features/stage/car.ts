import { Color, Group, MathUtils, Mesh, Object3D, type BufferGeometry, type Material } from 'three'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import {
  CANOPY_HINGE,
  FLAP_PIVOT,
  FRONT_AXLE,
  FRONT_HUB,
  FRONT_RADIUS,
  REAR_AXLE,
  REAR_HUB,
  REAR_RADIUS,
  REAR_WIDTH
} from '../../shared/lib/anatomy'
import { filmUrl } from '../../shared/lib/filmUrl'
import { drawSidewall } from './artwork'
import { createDetail, type Level } from './detail'
import { createDrivetrain, type Nodes } from './drivetrain'
import {
  createCarbon,
  createGhost,
  createGlass,
  createLampGlow,
  createPaint,
  createPlain,
  createRubber,
  createTextile,
  createVeil,
  type Finish,
  type Textile
} from './materials'
import { measureCar } from './measure'
import { RACING_ORANGE, type Rig } from './rig'
import { createDash, createYoke } from './screens'
import type { StageState } from './state'

export const CAR_LAYER = 1

export const WHEELS = ['blade', 'split', 'disc'] as const
export type WheelDesign = (typeof WHEELS)[number]

const HUBS = [1, -1].flatMap((side) => [
  { x: side * FRONT_HUB, y: FRONT_RADIUS, z: FRONT_AXLE, width: 1, isFront: true },
  { x: side * REAR_HUB, y: REAR_RADIUS, z: REAR_AXLE, width: REAR_WIDTH, isFront: false }
])

const RIM_NODE: Record<WheelDesign, string> = {
  blade: 'rimBlade',
  split: 'rimSplit',
  disc: 'rimDisc'
}
const WHEEL_PARTS = ['wheelTyre', 'wheelDisc', 'wheelHoles', 'wheelNut']
const EYES = { y: 0.9, z: -0.1 }

const GHOSTED = /^(shell|glass|carbonWing|carbonSplitter|carbonSill|carbonDiffuser|cabinSeatShell)$/

interface CarOptions {
  rig: Rig
  finish: Finish
  textile: Textile
  cellDetail: number
  onProgress: (share: number) => void
}

function setUniform(
  material: { uniforms: Record<string, { value: unknown }> },
  name: string,
  value: number
) {
  const uniform = material.uniforms[name]
  if (uniform) uniform.value = value
}

const isMesh = (node: Object3D): node is Mesh<BufferGeometry, Material> => node instanceof Mesh

export async function loadCar({ rig, finish, textile, cellDetail, onProgress }: CarOptions) {
  const loader = new GLTFLoader()
  loader.setMeshoptDecoder(MeshoptDecoder)
  const gltf = await loader.loadAsync(filmUrl('x1.glb'), (event) => {
    if (event.total > 0) onProgress(event.loaded / event.total)
  })
  const nodes: Nodes = new Map<string, Mesh<BufferGeometry, Material>>()
  const levels = new Map<string, Level[]>()
  gltf.scene.traverse((node: Object3D) => {
    if (!isMesh(node)) return
    const [name = '', lighter] = node.name.split('@')
    const level = { geometry: node.geometry, edge: Number(node.userData['edge']) }
    levels.set(name, [...(levels.get(name) ?? []), level])
    if (!lighter) nodes.set(name, node)
  })
  const detail = createDetail(levels)

  const size = measureCar(nodes.values())

  const paint = createPaint(rig, finish)
  const cloth = createTextile(rig, textile)
  const ghost = createGhost(rig)
  const glass = createGlass(rig)
  const carbon = createCarbon(rig)
  const inner = createCarbon(rig, 'interior')
  const duct = createPlain(rig, { color: '#0a0a0b', roughness: 0.62, metalness: 0.2 })
  const seam = createPlain(rig, { color: '#020202', roughness: 0.9 })
  const unit = (name: string) => nodes.get(name) ?? new Object3D()
  const rubber = createRubber(rig, unit('wheelTyre'), drawSidewall())
  const veil = createVeil(rig, unit('wheelVeil'))
  const steel = createPlain(rig, { color: '#7d7c7a', roughness: 0.36, metalness: 0.92 }, 'wheels')
  const forged = createPlain(rig, { color: '#8d8e90', roughness: 0.36, metalness: 0.62 }, 'wheels')
  const hole = createPlain(rig, { color: '#050505', roughness: 0.8 }, 'wheels')
  const brake = createPlain(
    rig,
    { color: '#ff4d00', roughness: 0.38, metalness: 0.1, clearcoat: 1, clearcoatRoughness: 0.08 },
    'wheels'
  )
  const webbing = createPlain(rig, { color: '#f04800', roughness: 0.82 }, 'seat')
  const button = createPlain(rig, { color: '#f04800', roughness: 0.6 }, 'interior')
  const knob = createPlain(rig, { color: '#8e8d8a', roughness: 0.3, metalness: 0.95 }, 'interior')
  const grip = createPlain(rig, { color: '#141414', roughness: 0.86 }, 'interior')
  const seatBack = createPlain(
    rig,
    { color: '#3c3e41', roughness: 0.36, metalness: 0.5, clearcoat: 1, clearcoatRoughness: 0.08 },
    'seat'
  )

  const cool = new Color(0.92, 0.96, 1)
  const ember = new Color(1, 0.13, 0.012)
  const lamps = {
    blades: createLampGlow(cool.clone().multiplyScalar(16), 26, 0.235, 0.637),
    lenses: createLampGlow(cool.clone().multiplyScalar(20), 1, 0.2, 0.8),
    tail: createLampGlow(ember.clone().multiplyScalar(9), 30, 0.11, 0.76),
    rain: createLampGlow(ember.clone().multiplyScalar(7), 6, 0, 0.055),
    flap: createLampGlow(RACING_ORANGE.clone().multiplyScalar(14), 1, -0.5, 2),
    cabin: createLampGlow(new Color(1, 0.22, 0.015).multiplyScalar(5), 1, 0, 1)
  }
  for (const lamp of Object.values(lamps)) lamp.uniforms['uCarInverse'] = rig.uniforms.uCarInverse
  const screens = { dash: createDash(), yoke: createYoke() }

  const drivetrain = createDrivetrain(rig, nodes, cellDetail, detail)

  const table: [string, Material, 'body' | 'cabin' | 'seat' | 'canopy' | 'lights'][] = [
    ['shell', paint.material, 'body'],
    ['glass', glass.material, 'canopy'],
    ['canopyFrit', duct, 'canopy'],
    ['duct', duct, 'body'],
    ['arch', duct, 'body'],
    ['carbon', carbon, 'body'],
    ['steel', duct, 'body'],
    ['seams', seam, 'body'],
    ['lampBlades', lamps.blades, 'lights'],
    ['lampLenses', lamps.lenses, 'lights'],
    ['tailBlades', lamps.tail, 'lights'],
    ['tailRain', lamps.rain, 'lights'],
    ['flapEdge', lamps.flap, 'body'],
    ['cabinSeatShell', seatBack, 'seat'],
    ['cabinSeat', cloth.seat, 'seat'],
    ['cabinCushion', cloth.material, 'cabin'],
    ['cabinDashPad', cloth.material, 'cabin'],
    ['cabinGrip', grip, 'cabin'],
    ['cabinHarness', webbing, 'seat'],
    ['cabinStart', button, 'cabin'],
    ['cabinKnobs', knob, 'cabin'],
    ['cabinPedals', knob, 'cabin'],
    ['cabinYokeScreen', screens.yoke, 'cabin'],
    ['cabinDashScreen', screens.dash, 'cabin'],
    ['cabinGlow', lamps.cabin, 'cabin'],
    ['cabin', inner, 'cabin']
  ]

  const root = new Group()
  const groups = {
    body: new Group(),
    cabin: new Group(),
    seat: new Group(),
    canopy: new Group(),
    lights: new Group()
  }
  const ghosts = new Group()
  groups.canopy.position.set(0, CANOPY_HINGE.y, CANOPY_HINGE.z)
  root.add(...Object.values(groups), ghosts, drivetrain.group)

  for (const [name, mesh] of nodes) {
    const entry = table.find(([prefix]) => name.startsWith(prefix))
    if (!entry) continue
    const [, material, home] = entry
    mesh.material = material
    if (home !== 'cabin' && home !== 'seat') mesh.layers.enable(CAR_LAYER)
    if (home === 'canopy') mesh.position.sub(groups.canopy.position)
    if (GHOSTED.test(name)) {
      const outline = new Mesh(mesh.geometry, ghost)
      outline.scale.copy(mesh.scale)
      outline.position.copy(mesh.position)
      if (home === 'canopy') outline.position.add(groups.canopy.position)
      outline.renderOrder = 6
      ghosts.add(outline)
      detail.track(name, outline)
    }
    groups[home].add(mesh)
    detail.track(name, mesh)
  }
  const glassMesh = nodes.get('glass')
  if (glassMesh) glassMesh.renderOrder = 5

  const part = (name: string, material: Material): Mesh | null => {
    const source = nodes.get(name)
    if (!source) return null
    const copy = new Mesh(source.geometry, material)
    copy.position.copy(source.position)
    copy.scale.copy(source.scale)
    copy.layers.enable(CAR_LAYER)
    detail.track(name, copy)
    return copy
  }
  const wheelMaterial: Record<string, Material> = {
    wheelTyre: rubber,
    wheelDisc: steel,
    wheelHoles: hole,
    wheelNut: brake
  }

  const wheels = new Group()
  root.add(wheels)
  const corners = HUBS.map((hub) => {
    const corner = new Group()
    corner.position.set(hub.x, hub.y, hub.z)
    corner.scale.set(Math.sign(hub.x) * hub.width, hub.y / FRONT_RADIUS, hub.y / FRONT_RADIUS)
    const spinner = new Group()
    for (const name of WHEEL_PARTS) {
      const mesh = part(name, wheelMaterial[name] ?? steel)
      if (mesh) spinner.add(mesh)
    }
    const rims = WHEELS.map((design) => {
      const mesh = part(RIM_NODE[design], forged)
      if (mesh) spinner.add(mesh)
      return { design, mesh }
    })
    const blur = part('wheelVeil', veil)
    if (blur) {
      blur.renderOrder = 3
      corner.add(blur)
    }
    const caliper = part('wheelCaliper', brake)
    const fixed = new Group()
    if (caliper) fixed.add(caliper)
    if (!hub.isFront) fixed.rotation.x = Math.PI
    corner.add(spinner, fixed)
    wheels.add(corner)
    return { spinner, rims, blur }
  })

  let fitted: WheelDesign = 'blade'
  function setWheels(design: WheelDesign) {
    fitted = design
  }

  const flap = new Group()
  flap.position.set(0, FLAP_PIVOT.y, FLAP_PIVOT.z)
  groups.body.add(flap)
  for (const name of ['carbonFlap', 'flapEdge']) {
    const mesh = nodes.get(name)
    if (!mesh) continue
    mesh.position.sub(flap.position)
    flap.add(mesh)
  }

  let angle = 0
  function update(state: StageState, delta: number) {
    angle = (angle + (state.speed / 0.36 + state.whirl) * delta) % (Math.PI * 2)
    const spin = Math.abs(state.speed) / 0.36 + state.whirl
    const veiled = Math.min(1, Math.max(0, (spin - 22) / 48))
    setUniform(veil, 'uVeil', veiled)
    for (const { spinner, rims, blur } of corners) {
      spinner.rotation.x = angle
      if (blur) blur.visible = veiled > 0
      for (const { mesh, design } of rims)
        if (mesh) mesh.visible = design === fitted && veiled < 0.75
    }
    flap.rotation.x = state.flap * 0.75
    groups.canopy.rotation.x = state.canopy * 0.72
    const { x, y, z } = state.camera
    glass.uniforms.uOpen.value = state.canopy
    glass.uniforms.uInside.value =
      1 - MathUtils.smoothstep(Math.hypot(x, y - EYES.y, z - EYES.z), 0.6, 1.3)
    paint.uniforms.uClay.value = state.clay
    const bodyShown = state.ghost < 0.999
    groups.body.visible = bodyShown
    groups.canopy.visible = bodyShown
    groups.lights.visible = state.isolate < 0.99
    const present = 1 - state.isolate
    groups.seat.visible = state.isolate < 0.99
    groups.cabin.visible = state.isolate < 0.99 && state.pack < 0.36
    ghosts.visible = state.ghost > 0.001 && state.isolate < 0.99
    wheels.visible = state.isolate < 0.99 && state.pack < 0.36
    drivetrain.update(state, delta)
    setUniform(lamps.blades, 'uLevel', state.lamps * present)
    setUniform(lamps.blades, 'uBoot', state.boot)
    setUniform(lamps.lenses, 'uLevel', state.lamps * present * Math.max(0, state.boot * 4 - 3))
    setUniform(lamps.tail, 'uLevel', state.tail * present)
    setUniform(lamps.rain, 'uLevel', state.tail * present)
    setUniform(lamps.cabin, 'uLevel', state.cabin)
    setUniform(lamps.flap, 'uLevel', Math.min(1, Math.max(0, state.flap * 1.6)))
    for (const lamp of [lamps.blades, lamps.lenses, lamps.tail, lamps.rain])
      setUniform(lamp, 'uShade', 0.045 * (state.key + state.sides + 0.05) * present)
    for (const screen of [screens.dash, screens.yoke]) {
      setUniform(screen, 'uLevel', state.screens)
      setUniform(screen, 'uPace', state.pace)
    }
  }

  return { root, size, paint, cloth, setWheels, update, setDetail: detail.choose }
}
