import { SPRINT_SECONDS } from '../../shared/lib/figures'

export const SCENES = [
  { id: 'opening', number: '00', name: 'Opening', from: 0 },
  { id: 'exterior', number: '01', name: 'Exterior', from: 17 },
  { id: 'aero', number: '02', name: 'Aerodynamics', from: 31 },
  { id: 'powertrain', number: '03', name: 'Powertrain', from: 43 },
  { id: 'battery', number: '04', name: 'Battery', from: 57 },
  { id: 'cockpit', number: '05', name: 'Cockpit', from: 69 },
  { id: 'performance', number: '06', name: 'Performance', from: 78 },
  { id: 'configurator', number: '07', name: 'Your cut', from: 106 }
] as const

export const FILM_SECONDS = 112
export const PACE = 19
export const HOLD = 70
export const ENDING = 70
export const PLAY_RATE = 1.3

export const LAUNCH = 79.4
export const SPRINT = SPRINT_SECONDS * PLAY_RATE

export type Scene = (typeof SCENES)[number]
export type SceneId = Scene['id']

export const sceneAt = (time: number): Scene =>
  SCENES.findLast((scene) => time >= scene.from) ?? SCENES[0]

export const STILLS = [
  1,
  9.4,
  21.4,
  25.6,
  29.8,
  36.4,
  41,
  48.8,
  53.4,
  62.6,
  73,
  77.8,
  87,
  96,
  103.4,
  FILM_SECONDS
]

export const landingOf = ({ from }: Scene): number =>
  from === 0 ? 0 : (STILLS.find((at) => at >= from) ?? FILM_SECONDS)
