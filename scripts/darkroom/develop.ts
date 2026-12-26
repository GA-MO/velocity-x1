import '@fontsource-variable/sofia-sans-extra-condensed/wght-italic.css'
import { CABINS, PAINTS } from '../../src/features/configurator'
import { SIGNS } from '../../src/features/film/cues'
import { hangSigns } from '../../src/features/film/hang'
import { isTall } from '../../src/features/film/path'
import { buildFilm } from '../../src/features/film/script'
import { aimCamera } from '../../src/features/film/shots'
import {
  createStage,
  createStageState,
  everyPortal,
  WHEELS,
  type Stage,
  type StageState
} from '../../src/features/stage'

const STILLS = {
  title: 9.4,
  side: 21.4,
  tail: 29.8,
  air: 36.4,
  flap: 41,
  motors: 48.8,
  coils: 53.4,
  inside: 59,
  cells: 63.4,
  seat: 73,
  speed: 86.5,
  power: 96,
  range: 103.4
}
const SETTLE = 6

type Pose = Partial<Omit<StageState, 'camera'>> & { camera: Partial<StageState['camera']> }

const LOOKS = {
  paint: { camera: { x: 2.6, y: 2.1, z: 3.5, tx: 0.72, ty: 0.66, tz: 1.5, fov: 13 } },
  wheels: { camera: { x: 4.4, y: 0.62, z: 1.95, tx: 0.86, ty: 0.352, tz: 1.42, fov: 12.4 } },
  cabin: {
    camera: { x: 0.35, y: 2.2, z: 1.1, tx: 0, ty: 0.42, tz: -0.12, fov: 15.5 },
    canopy: 3.2,
    cabin: 1.6,
    key: 2.6,
    front: 1.4
  }
} satisfies Record<string, Pose>

async function save(stage: Stage, file: string, width: number, height: number, quality: number) {
  const print = document.createElement('canvas')
  print.width = width
  print.height = height
  const context = print.getContext('2d')
  if (!context) throw new Error('no 2d canvas')
  context.imageSmoothingQuality = 'high'
  context.drawImage(stage.canvas, 0, 0, width, height)
  const photo = await new Promise<Blob | null>((resolve) => {
    print.toBlob(resolve, file.endsWith('jpg') ? 'image/jpeg' : 'image/webp', quality)
  })
  const { ok } = await fetch(`/save/${file}`, { method: 'PUT', body: photo })
  if (!ok) throw new Error(`could not save ${file}`)
}

async function develop() {
  await document.fonts.load('italic 900 40px "Sofia Sans Extra Condensed Variable"')
  const stage = await createStage({
    canvas: document.createElement('canvas'),
    finish: PAINTS.orange.finish,
    textile: CABINS.leather.textile,
    signs: SIGNS,
    pixelRatio: 2,
    onProgress: () => {}
  })
  const state = createStageState()
  const film = buildFilm(state)
  const saved: Promise<void>[] = []

  const still = (time: number, width: number, height: number) => {
    const aspect = width / height
    stage.setTall(isTall(aspect))
    stage.resize(width, height)
    hangSigns(stage, aspect)
    film.time(0.0001).time(time)
    aimCamera(state.camera, time, aspect)
    for (let i = 0; i < SETTLE; i++) stage.frame(state, 0.016)
  }
  for (const [name, time] of Object.entries(STILLS)) {
    still(time, 1600, 900)
    saved.push(save(stage, `film/stills/${name}.webp`, 1600, 900, 0.74))
  }
  still(STILLS.title, 1200, 630)
  saved.push(save(stage, 'og.jpg', 1200, 630, 0.86))

  const swatch = (kind: keyof typeof LOOKS, id: string) => {
    const { camera, ...look }: Pose = LOOKS[kind]
    const pose = createStageState()
    Object.assign(
      pose,
      { key: 1, sides: 0.9, rim: 0.7, front: 0.4, portals: everyPortal(0.7), lamps: 0 },
      look
    )
    Object.assign(pose.camera, camera)
    stage.resize(288, 384)
    for (let i = 0; i < SETTLE; i++) stage.frame(pose, 0.016)
    saved.push(save(stage, `film/swatches/${kind}-${id}.webp`, 288, 384, 0.8))
  }
  for (const [id, { finish }] of Object.entries(PAINTS)) {
    stage.car.paint.change(finish)
    swatch('paint', id)
  }
  stage.car.paint.change(PAINTS.gunmetal.finish)
  for (const design of WHEELS) {
    stage.car.setWheels(design)
    swatch('wheels', design)
  }
  for (const [id, { textile }] of Object.entries(CABINS)) {
    stage.car.cloth.change(textile)
    swatch('cabin', id)
  }
  await Promise.all(saved)
}

develop().then(
  () => {
    document.title = 'done'
  },
  (error: unknown) => {
    document.title = `failed: ${String(error)}`
  }
)
