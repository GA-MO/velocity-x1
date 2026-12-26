import { CELLS, MOTORS } from '../../shared/lib/anatomy'
import {
  BATTERY_KWH,
  HORSEPOWER,
  MINUTES_FLAT_OUT,
  RANGE_KM,
  SPRINT_METRES,
  SPRINT_SECONDS,
  thousands
} from '../../shared/lib/figures'
import type { SceneId } from './scenes'

export interface Hang {
  x: number
  y: number
  size: number
  turn: number
  far?: number
  lean?: number
  stretch?: number
}

interface Cue {
  id: string
  scene: SceneId
  from: number
  to: number
  body: string
  title?: string[]
  number?: string
  hang?: { at: number; wide: Hang; tall: Hang; isDark?: boolean }
}

export const CUES: Cue[] = [
  {
    id: 'roof',
    scene: 'exterior',
    from: 19,
    to: 22.6,
    title: ['The roof stops', 'at your belt'],
    body: '1,089 mm from road to canopy. Every line here is measured off the model.',
    hang: {
      at: 21.4,
      wide: { x: 0, y: 0.52, far: 9, size: 0.12, turn: 90 },
      tall: { x: 0, y: -0.3, size: 0.048, turn: 18, stretch: 1.1 }
    }
  },
  {
    id: 'tail',
    scene: 'exterior',
    from: 28.2,
    to: 30.8,
    title: ['The same X,', 'front and back'],
    body: 'So you know what just passed you.',
    hang: {
      at: 29.8,
      wide: { x: 0.3, y: -0.5, size: 0.085, turn: 180, stretch: 1.7 },
      tall: { x: 0, y: -0.24, size: 0.055, turn: 180, stretch: 1.7 }
    }
  },
  {
    id: 'sits',
    scene: 'aero',
    from: 34,
    to: 38.4,
    title: ['The faster it goes,', 'the harder it sits'],
    body: 'The side channels carry clean air to the wing. White is slow, orange is fast.',
    hang: {
      at: 36.4,
      wide: { x: 0, y: 0.55, far: 9, size: 0.12, turn: 90 },
      tall: { x: 0, y: 0.6, far: 9, size: 0.05, turn: 150 }
    }
  },
  {
    id: 'flap',
    scene: 'aero',
    from: 39.4,
    to: 42.2,
    body: 'Brake, and the flap stands up. The air helps with the stopping.'
  },
  {
    id: 'motors',
    scene: 'powertrain',
    from: 45.6,
    to: 49.8,
    title: ['Four motors.', 'No waiting.'],
    body: `One for each wheel, ${HORSEPOWER / MOTORS.length} horsepower apiece.`,
    hang: {
      at: 48.8,
      wide: { x: 0.36, y: -0.38, size: 0.095, turn: 90, stretch: 1.3 },
      tall: { x: 0, y: 0.72, far: 8.4, size: 0.05, turn: 26 }
    }
  },
  {
    id: 'flat',
    scene: 'powertrain',
    from: 52,
    to: 55,
    title: ['The size of', 'a cake tin'],
    body: 'Two rotors spin either side of 24 copper coils. No gears in between.',
    hang: {
      at: 53.4,
      wide: { x: -0.42, y: 0.55, far: 1.9, size: 0.16, turn: 48 },
      tall: { x: 0, y: 0.62, far: 3.4, size: 0.08, turn: 48 },
      isDark: true
    }
  },
  {
    id: 'battery',
    scene: 'battery',
    from: 57.6,
    to: 60.8,
    title: ['You sit inside', 'the battery'],
    body: 'It wraps the seat on three sides and stays below your elbows.',
    hang: {
      at: 59,
      wide: { x: -0.05, y: 0.68, far: 9, size: 0.11, turn: 70 },
      tall: { x: 0, y: 0.72, far: 7, size: 0.05, turn: 20 }
    }
  },
  {
    id: 'cells',
    scene: 'battery',
    from: 61.6,
    to: 66.8,
    body: `${thousands(CELLS)} cells, ${BATTERY_KWH} kWh, 888 volts. Flat out, they empty in ${Math.round(MINUTES_FLAT_OUT)} minutes.`
  },
  {
    id: 'seat',
    scene: 'cockpit',
    from: 71.4,
    to: 74.4,
    title: ['One seat.', 'Dead centre.'],
    body: 'The canopy tips forward like a jet. Step over the sill and drop in.',
    hang: {
      at: 73,
      wide: { x: -0.62, y: 0.04, size: 0.075, turn: 165, stretch: 1.35 },
      tall: { x: -0.02, y: 0.7, size: 0.042, turn: 165, stretch: 1.5 }
    }
  },
  {
    id: 'sprint',
    scene: 'performance',
    from: 84.6,
    to: 89.4,
    number: String(SPRINT_SECONDS),
    title: ['Seconds to 100'],
    body: `In ${Math.round(SPRINT_METRES)} metres of road, from a standstill.`
  },
  {
    id: 'power',
    scene: 'performance',
    from: 93.4,
    to: 97.8,
    number: thousands(HORSEPOWER),
    title: ['Horsepower'],
    body: 'Four motors, all at once.'
  },
  {
    id: 'range',
    scene: 'performance',
    from: 101.2,
    to: 105,
    number: String(RANGE_KM),
    title: ['Kilometres'],
    body: 'On one charge, estimated. That is London to Edinburgh.'
  }
]

export const SIGNS = Object.fromEntries(
  CUES.flatMap(({ id, title, hang }) =>
    title && hang
      ? [[id, { lines: title.map((line) => line.toUpperCase()), isDark: hang.isDark ?? false }]]
      : []
  )
)
