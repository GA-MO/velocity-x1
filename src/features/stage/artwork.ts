import {
  CanvasTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  RedFormat,
  RepeatWrapping,
  RGBAFormat,
  RGFormat,
  type PixelFormat
} from 'three'
import { FRONT_AXLE, REAR_AXLE } from '../../shared/lib/anatomy'

export const DISPLAY_FONT = 'Sofia Sans Extra Condensed Variable'

export function draw(
  width: number,
  height: number,
  paint: (context: CanvasRenderingContext2D) => void,
  format: PixelFormat = RGBAFormat
): CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d')
  if (context) paint(context)
  const texture = new CanvasTexture(canvas)
  texture.format = format
  texture.minFilter = LinearMipmapLinearFilter
  texture.magFilter = LinearFilter
  texture.anisotropy = 8
  return texture
}

export function drawTitle(lines: string[], width: number, baseline: number): CanvasTexture {
  const paint = (c: CanvasRenderingContext2D) => {
    c.fillStyle = '#000'
    c.fillRect(0, 0, 4096, 1726)
    c.fillStyle = '#fff'
    c.textAlign = 'center'
    const size = lines.length > 1 ? 740 : 1000
    c.font = `italic 900 ${size}px "${DISPLAY_FONT}"`
    const longest = Math.max(...lines.map((line) => c.measureText(line).width))
    c.translate(2048, baseline)
    c.scale(width / longest, 1)
    lines.toReversed().forEach((line, i) => c.fillText(line, 0, -i * size * 0.77))
  }
  return draw(4096, 1726, paint, RedFormat)
}

function paintSidewall(c: CanvasRenderingContext2D) {
  c.fillStyle = '#000'
  c.fillRect(0, 0, 2048, 96)
  c.textBaseline = 'middle'
  c.textAlign = 'center'
  c.font = `italic 900 104px "${DISPLAY_FONT}"`
  c.fillStyle = '#f00'
  for (const [text, x, stretch] of [
    ['VELOCITY', 512, 2.05],
    ['X1', 1536, 2.05]
  ] satisfies [string, number, number][]) {
    c.save()
    c.translate(x, 54)
    c.scale(stretch, 1)
    c.fillText(text, 0, 0)
    c.restore()
  }
  c.fillStyle = '#0f0'
  for (const [from, to] of [
    [960, 1330],
    [1742, 2030],
    [18, 64]
  ] satisfies [number, number][])
    c.fillRect(from, 44, to - from, 12)
}

export function drawSidewall(): CanvasTexture {
  const texture = draw(2048, 96, paintSidewall, RGFormat)
  texture.wrapS = RepeatWrapping
  return texture
}

const METRES = 9
const SIZE = 2048
const px = (metres: number): number => (metres / METRES + 0.5) * SIZE

export function drawMarkings(): CanvasTexture {
  const paint = (c: CanvasRenderingContext2D) => {
    c.fillStyle = '#000'
    c.fillRect(0, 0, SIZE, SIZE)
    const line = (
      x0: number,
      z0: number,
      x1: number,
      z1: number,
      weight: number,
      color: string
    ) => {
      c.strokeStyle = color
      c.lineWidth = weight
      c.beginPath()
      c.moveTo(px(x0), px(z0))
      c.lineTo(px(x1), px(z1))
      c.stroke()
    }
    const white = '#c00000'
    const orange = '#00ff00'
    for (const side of [-1, 1]) {
      line(side * 1.5, -3.6, side * 1.5, 3.6, 3, white)
      for (let i = -36; i <= 36; i++) {
        const major = i % 5 === 0
        line(side * 1.5, i / 10, side * (major ? 1.68 : 1.57), i / 10, major ? 3 : 1.5, white)
      }
      for (const axle of [FRONT_AXLE, REAR_AXLE])
        line(side * 1.12, axle, side * 1.5, axle, 5, orange)
    }
    for (const [x, z] of [
      [-2.6, 3.2],
      [2.6, 3.2],
      [-2.6, -3.2],
      [2.6, -3.2]
    ] satisfies [number, number][]) {
      line(x - 0.12, z, x + 0.12, z, 3, white)
      line(x, z - 0.12, x, z + 0.12, 3, white)
    }
  }
  return draw(SIZE, SIZE, paint, RGFormat)
}
