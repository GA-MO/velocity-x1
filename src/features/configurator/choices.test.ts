import { describe, expect, it } from 'vitest'
import { CABINS, choiceSchema, DEFAULT_CHOICE, PAINTS, SETS, WHEEL_SETS } from './choices'

describe('choiceSchema', () => {
  it('fills an empty link with the car from the film', () => {
    expect(choiceSchema.parse({})).toEqual({
      paint: 'orange',
      wheels: 'blade',
      cabin: 'leather',
      lamps: 'on',
      set: 'studio'
    })
  })

  it.each([
    ['an unknown paint', { paint: 'chrome' }],
    ['an empty value', { paint: '' }],
    ['a number', { paint: 7 }],
    ['the same key twice', { paint: ['black', 'white'] }],
    ['null', { paint: null }],
    ['an inherited name', { paint: 'constructor' }]
  ])('falls back on %s and keeps the rest', (_, search) => {
    expect(choiceSchema.parse({ wheels: 'disc', ...search })).toEqual({
      ...DEFAULT_CHOICE,
      wheels: 'disc'
    })
  })

  it('accepts every option on offer', () => {
    for (const paint of Object.keys(PAINTS)) expect(choiceSchema.parse({ paint }).paint).toBe(paint)
    for (const wheels of Object.keys(WHEEL_SETS))
      expect(choiceSchema.parse({ wheels }).wheels).toBe(wheels)
    for (const cabin of Object.keys(CABINS)) expect(choiceSchema.parse({ cabin }).cabin).toBe(cabin)
    for (const set of Object.keys(SETS)) expect(choiceSchema.parse({ set }).set).toBe(set)
  })
})
