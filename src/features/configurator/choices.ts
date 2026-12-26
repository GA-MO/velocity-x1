import * as z from 'zod/mini'
import type { Finish, Textile, WheelDesign } from '../stage'

interface PaintOption {
  name: string
  finish: Finish
}

export const PAINTS = {
  orange: {
    name: 'Racing orange',
    finish: { color: '#ff7208', roughness: 0.42, metalness: 0.3, flake: 0.12, weave: 0 }
  },
  black: {
    name: 'Carbon black',
    finish: { color: '#070707', roughness: 0.34, metalness: 0.25, flake: 0.05, weave: 0 }
  },
  gunmetal: {
    name: 'Gunmetal',
    finish: { color: '#5c5f64', roughness: 0.42, metalness: 0.55, flake: 0.24, weave: 0 }
  },
  white: {
    name: 'Warm white',
    finish: { color: '#efeee8', roughness: 0.5, metalness: 0, flake: 0.04, weave: 0 }
  },
  raw: {
    name: 'Raw carbon',
    finish: { color: '#171718', roughness: 0.44, metalness: 0.3, flake: 0, weave: 1 }
  }
} as const satisfies Record<string, PaintOption>

export const WHEEL_SETS = {
  blade: { name: 'Turbine' },
  split: { name: 'Split five' },
  disc: { name: 'Aero disc' }
} as const satisfies Record<WheelDesign, { name: string }>

interface CabinOption {
  name: string
  textile: Textile
}

export const CABINS = {
  leather: {
    name: 'Warm white leather',
    textile: { color: '#e9e6df', roughness: 0.55, kind: 'leather' }
  },
  suede: {
    name: 'Black suede',
    textile: { color: '#1d1d1d', roughness: 0.94, kind: 'suede' }
  },
  knit: {
    name: 'Gunmetal knit',
    textile: { color: '#5a5c60', roughness: 0.86, kind: 'knit' }
  },
  orange: {
    name: 'Orange suede',
    textile: { color: '#d94a0c', roughness: 0.92, kind: 'suede' }
  }
} as const satisfies Record<string, CabinOption>

export const SETS = { studio: { name: 'Studio' }, salt: { name: 'Salt flat' } } as const

const pick = <const T extends string>(options: readonly T[], fallback: T) =>
  z.catch(z.prefault(z.enum(options), fallback), fallback)

export const choiceSchema = z.object({
  paint: pick(['orange', 'black', 'gunmetal', 'white', 'raw'], 'orange'),
  wheels: pick(['blade', 'split', 'disc'], 'blade'),
  cabin: pick(['leather', 'suede', 'knit', 'orange'], 'leather'),
  lamps: pick(['on', 'off'], 'on'),
  set: pick(['studio', 'salt'], 'studio')
})

export type Choice = z.infer<typeof choiceSchema>

export const DEFAULT_CHOICE: Choice = choiceSchema.parse({})
