import { expect, it } from 'vitest'
import { timecode } from './timecode'

it.each([
  [0, '00:00:00'],
  [0.5, '00:00:12'],
  [59.99, '00:59:23'],
  [60, '01:00:00'],
  [112, '01:52:00']
])('reads %s s as minutes, seconds and frames', (seconds, text) => {
  expect(timecode(seconds)).toBe(text)
})
