import * as body from './body'
import * as cabin from './cabin'
import * as drive from './drivetrain'
import { bothSides, clip, edgeOf, hem } from './hem'
import type { Field } from './math'
import { meshField, type Bounds, type Mesh } from './mesher'
import { SEAMS, seams } from './seams'
import { inward } from './surface'
import * as trim from './trim'
import * as wheel from './wheels'

export interface Part {
  name: string
  build: (scale: number) => Mesh & { uvs?: Float32Array }
  triangles: number
  error?: number
  occludes?: boolean
  mapped?: boolean
  glossy?: boolean
  wheel?: boolean
  set?: 'pack' | 'motor' | 'chassis'
}

const HALF: Bounds = { min: [-0.015, 0, -2.6], max: [1.14, 1.2, 2.6] }
const FRONT: Bounds = { min: [0, 0, 1.2], max: [1.14, 0.9, 2.6] }
const REAR: Bounds = { min: [0, 0, -2.6], max: [1.14, 1.15, -1.1] }

const CABIN: Bounds = { min: [0, 0.1, -0.72], max: [0.64, 1, 1.44] }
const YOKE: Bounds = { min: [0, 0.54, 0.38], max: [0.2, 0.8, 0.84] }
const PACK: Bounds = { min: [0, 0.1, -1.08], max: [0.64, 0.5, 0.96] }

const motor = (name: string, build: Part['build']): Part => ({
  name,
  build,
  triangles: 1e6,
  glossy: true,
  set: 'motor'
})

const edge = edgeOf(body.panelField, body.OPENINGS)

function shell(scale: number): Mesh {
  const cell = 0.0046 * scale
  const skin = meshField(body.panelField, { bounds: HALF, cell, mirror: false, rounded: true })
  const half = clip(skin, body.panelField, ([x]) => x, cell)
  const open = clip(half, body.panelField, (p) => edge(p).level, cell)
  return bothSides(hem(open, body.panelField, edge, cell))
}

const LINER_GAP = 0.005

function liner(carve: Field, depth: number, bounds: Bounds, cell: number): Mesh {
  const inside: Field = (x, y, z) =>
    Math.max(carve(x, y, z) + LINER_GAP, body.skinField(x, y, z) + depth)
  return inward(
    clip(
      meshField(inside, { bounds, cell, mirror: true }),
      inside,
      (p) => -(body.skinField(...p) + depth + cell * 0.6),
      cell
    )
  )
}

const CANOPY: Bounds = { min: [0, 0.55, -1.2], max: [0.8, 1.2, 1.7] }

function canopySkin(rise: number, cell: number, level: (region: number) => number): Mesh {
  const surface: Field = (x, y, z) => body.skinField(x, y, z) - rise
  return clip(
    meshField(surface, { bounds: CANOPY, cell, mirror: true, rounded: true }),
    surface,
    (p) => level(body.glassRegion(...p)),
    cell
  )
}

const underSkin: Field = (x, y, z) => body.skinField(x, y, z) + 0.026

export const PARTS: Part[] = [
  { name: 'shell', triangles: 130_000, glossy: true, build: shell },
  {
    name: 'glass',
    triangles: 9000,
    glossy: true,
    occludes: false,
    build: (s) => canopySkin(-0.001, 0.009 * s, (region) => 0.003 - region)
  },
  {
    name: 'canopyFrit',
    triangles: 4000,
    glossy: true,
    occludes: false,
    build: (s) =>
      canopySkin(-0.0004, 0.006 * s, (region) => Math.min(0.003 - region, region + 0.024))
  },
  {
    name: 'ductLamp',
    triangles: 5000,
    build: (s) => liner(body.lampCarve, 0.02, FRONT, 0.007 * s)
  },
  {
    name: 'ductMouth',
    triangles: 2000,
    build: (s) => liner(body.mouthCarve, 0.009, FRONT, 0.008 * s)
  },
  {
    name: 'ductHood',
    triangles: 2500,
    build: (s) => liner(body.ductCarve, 0.012, FRONT, 0.007 * s)
  },
  {
    name: 'ductLouvre',
    triangles: 400,
    error: 0.004,
    build: (s) => {
      return clip(
        meshField(underSkin, {
          bounds: { min: [0.6, 0.6, 1.15], max: [1, 0.9, 1.8] },
          cell: 0.012 * s,
          mirror: true
        }),
        underSkin,
        ([x, y, z]) =>
          Math.min(0.1 - Math.abs(Math.abs(x) - 0.785), 0.24 - Math.abs(z - 1.47), y - 0.62),
        0.012 * s
      )
    }
  },
  {
    name: 'ductIntake',
    triangles: 1500,
    build: (s) =>
      liner(
        (x, y, z) => Math.max(body.intakeCarve(x, y, z), -body.rearArch(x, y, z) + 0.006),
        0.016,
        { min: [0.7, 0.25, -1.3], max: [1.1, 0.65, -0.5] },
        0.006 * s
      )
  },
  {
    name: 'archFront',
    triangles: 3000,
    build: (s) => liner(body.frontArch, 0.03, { min: [0, 0, 0.85], max: [1.14, 1, 2] }, 0.01 * s)
  },
  {
    name: 'archRear',
    triangles: 3500,
    build: (s) => liner(body.rearArch, 0.03, { min: [0, 0, -2], max: [1.14, 1, -0.7] }, 0.01 * s)
  },
  {
    name: 'ductTail',
    triangles: 4000,
    build: (s) => liner(body.tailCarve, 0.012, REAR, 0.007 * s)
  },
  { name: 'carbonDiffuser', triangles: 1e6, build: trim.diffuser },
  { name: 'carbonSplitter', triangles: 1e6, build: trim.splitter },
  { name: 'carbonSill', triangles: 1e6, build: trim.sills },
  {
    name: 'carbonFloor',
    triangles: 600,
    build: () =>
      meshField(trim.floorField, {
        bounds: { min: [0, 0, -1.6], max: [0.7, 0.2, 1.95] },
        cell: 0.02,
        mirror: true
      })
  },
  { name: 'carbonWing', triangles: 1e6, build: trim.wing },
  { name: 'carbonFlap', triangles: 1e6, build: trim.flap },
  { name: 'flapEdge', triangles: 1e6, occludes: false, build: trim.flapEdge },
  { name: 'carbonMirror', triangles: 1e6, build: trim.mirrors },
  { name: 'carbonSlats', triangles: 1e6, build: trim.mouthSlats },
  { name: 'steelVanes', triangles: 1e6, build: trim.lampVanes },
  { name: 'ductHousings', triangles: 1e6, build: trim.lampHousings },
  {
    name: 'seams',
    triangles: 1e6,
    occludes: false,
    build: () => seams(body.panelField, (p) => edge(p).level > 0, SEAMS)
  },
  { name: 'lampBlades', triangles: 1e6, occludes: false, build: trim.headlights },
  { name: 'lampLenses', triangles: 1e6, occludes: false, build: trim.lampLenses },
  { name: 'tailBlades', triangles: 1e6, occludes: false, build: trim.taillights },
  { name: 'tailRain', triangles: 1e6, occludes: false, build: trim.rainLight },
  { name: 'wheelTyre', triangles: 1e6, wheel: true, build: wheel.tyre },
  { name: 'wheelDisc', triangles: 1e6, wheel: true, build: wheel.brakeDisc },
  { name: 'wheelHoles', triangles: 1e6, wheel: true, occludes: false, build: wheel.drillHoles },
  { name: 'wheelNut', triangles: 1e6, wheel: true, glossy: true, build: wheel.lockNut },
  { name: 'wheelCaliper', triangles: 1e6, wheel: true, glossy: true, build: wheel.caliper },
  { name: 'rimBlade', triangles: 1e6, wheel: true, glossy: true, build: wheel.bladeRim },
  { name: 'rimSplit', triangles: 1e6, wheel: true, glossy: true, build: wheel.splitRim },
  { name: 'rimDisc', triangles: 16_000, wheel: true, glossy: true, build: wheel.discRim },
  { name: 'wheelVeil', triangles: 1e6, wheel: true, occludes: false, build: wheel.spinVeil },
  {
    name: 'cabinTub',
    triangles: 9000,
    build: (s) =>
      clip(
        meshField(cabin.tubField, { bounds: CABIN, cell: 0.008 * s, mirror: true }),
        cabin.tubField,
        cabin.inTub,
        0.008 * s
      )
  },
  {
    name: 'cabinDeck',
    triangles: 5000,
    build: (s) =>
      clip(
        meshField(cabin.deckField, {
          bounds: { min: [0, 0.44, -1.12], max: [0.64, 1, -0.46] },
          cell: 0.007 * s,
          mirror: true
        }),
        cabin.deckField,
        cabin.inTub,
        0.007 * s
      )
  },
  {
    name: 'cabinCushion',
    triangles: 4000,
    build: (s) => meshField(cabin.cushionField, { bounds: CABIN, cell: 0.0055 * s, mirror: true })
  },
  {
    name: 'cabinSeat',
    triangles: 15_000,
    build: (s) =>
      meshField(cabin.seatPadField, {
        bounds: { min: [0, 0.2, -0.6], max: [0.3, 1.02, 0.5] },
        cell: 0.0042 * s,
        mirror: true
      })
  },
  {
    name: 'cabinSeatShell',
    triangles: 6000,
    build: (s) =>
      meshField(cabin.seatShellField, {
        bounds: { min: [0, 0.18, -0.62], max: [0.3, 1.02, 0.5] },
        cell: 0.005 * s,
        mirror: true
      })
  },
  { name: 'cabinHarness', triangles: 1e6, build: cabin.harness },
  {
    name: 'cabinYoke',
    triangles: 7000,
    build: (s) => meshField(cabin.yokeBodyField, { bounds: YOKE, cell: 0.0024 * s, mirror: true })
  },
  {
    name: 'cabinGrip',
    triangles: 3000,
    build: (s) => meshField(cabin.yokeGripField, { bounds: YOKE, cell: 0.0022 * s, mirror: true })
  },
  {
    name: 'cabinYokeScreen',
    triangles: 1e6,
    mapped: true,
    occludes: false,
    build: cabin.yokeScreen
  },
  { name: 'cabinKnobs', triangles: 1e6, build: cabin.yokeKnobs },
  { name: 'cabinStart', triangles: 1e6, build: cabin.startButton },
  {
    name: 'cabinDashPad',
    triangles: 5000,
    build: (s) =>
      meshField(cabin.dashPadField, {
        bounds: { min: [0, 0.55, 0.6], max: [0.6, 0.76, 1.12] },
        cell: 0.004 * s,
        mirror: true
      })
  },
  {
    name: 'cabinDashFrame',
    triangles: 12_000,
    error: 0.0004,
    build: (s) =>
      meshField(cabin.dashFrameField, {
        bounds: { min: [0, 0.52, 0.6], max: [0.6, 0.8, 1.12] },
        cell: 0.0028 * s,
        mirror: true
      })
  },
  {
    name: 'cabinDashScreen',
    triangles: 1e6,
    mapped: true,
    occludes: false,
    build: cabin.dashScreen
  },
  { name: 'cabinPedals', triangles: 1e6, build: cabin.pedals },
  { name: 'cabinGlow', triangles: 1e6, occludes: false, build: cabin.cabinGlow },
  { name: 'chassisArms', triangles: 1e6, set: 'chassis', build: drive.suspension },
  { name: 'chassisFrames', triangles: 1e6, set: 'chassis', build: drive.subframes },
  {
    name: 'chassisInverters',
    triangles: 5000,
    set: 'chassis',
    build: (s) =>
      meshField(drive.inverterField, {
        bounds: { min: [0, 0.46, -1.56], max: [0.24, 0.66, 1.6] },
        cell: 0.0045 * s,
        mirror: true
      })
  },
  { name: 'cables', triangles: 1e6, mapped: true, set: 'chassis', build: drive.cables },
  {
    name: 'packTray',
    triangles: 6000,
    set: 'pack',
    build: (s) => meshField(drive.packTrayField, { bounds: PACK, cell: 0.0062 * s, mirror: true })
  },
  {
    name: 'packLid',
    triangles: 9000,
    error: 0.008,
    set: 'pack',
    build: (s) => meshField(drive.packLidField, { bounds: PACK, cell: 0.0052 * s, mirror: true })
  },
  { name: 'packPlate', triangles: 1e6, set: 'pack', occludes: false, build: drive.packPlate },
  { name: 'packBars', triangles: 1e6, set: 'pack', occludes: false, build: drive.packBars },
  motor('motorBell', drive.motorBell),
  motor('motorRotor', drive.motorRotor),
  motor('motorMagnets', drive.motorMagnets),
  motor('motorCoils', drive.motorCoils),
  motor('motorCores', drive.motorCores),
  motor('motorRing', drive.motorRing),
  motor('motorShaft', drive.motorShaft)
]
