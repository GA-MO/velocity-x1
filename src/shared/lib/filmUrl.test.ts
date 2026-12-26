import { afterEach, expect, it, vi } from 'vitest'
import { filmUrl } from './filmUrl'

afterEach(() => vi.unstubAllEnvs())

it.each([
  ['/', '/film/x1.glb'],
  ['/velocity-x1/', '/velocity-x1/film/x1.glb'],
  ['/velocity-x1', '/velocity-x1/film/x1.glb'],
  ['', '/film/x1.glb'],
  ['./', './film/x1.glb'],
  ['https://cdn.example.com/x1/', 'https://cdn.example.com/x1/film/x1.glb']
])('serves the car from the base %o', (base, url) => {
  vi.stubEnv('BASE_URL', base)
  expect(filmUrl('x1.glb')).toBe(url)
})
