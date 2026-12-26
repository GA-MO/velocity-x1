import { describe, expect, it } from 'vitest'
import { isTall } from './path'
import { matteFor, measureRoom } from './room'

const PHONES = [
  { name: 'iPhone 17 in Safari', width: 402, height: 754, glass: 714 },
  { name: 'iPhone SE in Safari', width: 375, height: 629, glass: 547 },
  { name: 'a small Android phone in Chrome', width: 360, height: 736, glass: 680 },
  { name: 'the phone the shots were drawn on', width: 390, height: 844, glass: 844 }
]
const HEADER = 64
const DRAWN = matteFor({ width: 390, height: 844, glass: 844 })
const WIDTHS = [320, 360, 402, 540, 673, 701, 768, 820, 960, 1024, 1366]
const HEIGHTS = [450, 568, 648, 780, 900, 1024, 1180, 1366]

describe('matteFor', () => {
  it.each(PHONES)('keeps the shot between the header and the words on $name', (screen) => {
    const { top, height, words } = matteFor(screen)
    const level = (pixels: number) => (pixels - top) / height
    expect(level(HEADER)).toBeCloseTo(HEADER / DRAWN.height, 2)
    expect(level(words)).toBeGreaterThan(DRAWN.words / DRAWN.height - 0.03)
  })

  it.each([0, 24, 56, 84])('keeps a tall screen tall under %i pixels of browser bars', (bars) => {
    for (const width of WIDTHS)
      for (const height of HEIGHTS) {
        const matte = matteFor({ width, height, glass: height - bars })
        expect(isTall(width / matte.height), `${width} by ${height}`).toBe(isTall(width / height))
      }
  })

  it('never crops the sides of a wide shot on a squarish window', () => {
    for (const width of WIDTHS)
      for (const height of [360, 440, ...HEIGHTS]) {
        const matte = matteFor({ width, height, glass: height })
        if (isTall(width / matte.height)) continue
        expect(width / matte.height, `${width} by ${height}`).toBeGreaterThan(1.27)
        expect(matte.top + matte.height).toBeLessThanOrEqual(height + 0.001)
      }
  })

  it.each([
    { width: 667, height: 375, glass: 375 },
    { width: 852, height: 393, glass: 393 }
  ])('leaves the header the share it has on a laptop at $width by $height', (screen) => {
    const { top, height } = matteFor(screen)
    expect((HEADER - top) / height).toBeCloseTo(HEADER / 900, 5)
    expect(top + height).toBeCloseTo(screen.height, 5)
  })

  it.each([
    { width: 390, height: 844, glass: 844 },
    { width: 768, height: 1024, glass: 1024 },
    { width: 1440, height: 900, glass: 900 }
  ])('uses the whole picture at $width by $height', (screen) => {
    expect(matteFor(screen)).toMatchObject({ top: 0, height: screen.height })
  })
})

describe('measureRoom', () => {
  it.each([...PHONES, { name: 'half a phone', width: 360, height: 370, glass: 370 }])(
    'sets the car midway between the header and the controls on $name',
    (screen) => {
      const { matte, lift } = measureRoom(screen, 330)
      const car = matte.top + ((1 + lift) / 2) * matte.height
      expect(car - HEADER).toBeCloseTo(matte.controls - car, 5)
    }
  )
})
