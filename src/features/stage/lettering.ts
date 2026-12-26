import {
  CustomBlending,
  DoubleSide,
  Group,
  MathUtils,
  Mesh,
  OneFactor,
  OneMinusSrcAlphaFactor,
  PlaneGeometry,
  RedFormat,
  ShaderMaterial,
  type CanvasTexture,
  type Color
} from 'three'
import { DISPLAY_FONT, draw } from './artwork'

export const glyph = (size: number): string => `italic 900 ${size}px "${DISPLAY_FONT}"`

const SIZE = 420
const GLYPH = glyph(SIZE)
export const CAP = 0.7
const PAD = 0.16

let ruler: CanvasRenderingContext2D | null = null
export function widthOf(text: string, size = SIZE): number {
  ruler ??= document.createElement('canvas').getContext('2d')
  if (!ruler) return size
  ruler.font = glyph(size)
  return ruler.measureText(text).width
}

const premultiplied = {
  side: DoubleSide,
  transparent: true,
  depthWrite: false,
  blending: CustomBlending,
  blendSrc: OneFactor,
  blendDst: OneMinusSrcAlphaFactor
} as const

const VERTEX = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }`

function plane(aspect: number, height: number, stretch: number) {
  const width = (height / CAP) * (1 + PAD) * aspect
  return new PlaneGeometry(width, (height / CAP) * (1 + PAD) * stretch)
}

const canvasHeight = Math.round(SIZE * (1 + PAD))
const baseline = canvasHeight / 2 + (SIZE * CAP) / 2

export function createLettering(text: string, height: number, color: Color, stretch = 1) {
  const width = Math.ceil(widthOf(text) + SIZE * 0.34)
  const paint = (c: CanvasRenderingContext2D) => {
    c.fillStyle = '#000'
    c.fillRect(0, 0, width, canvasHeight)
    c.font = GLYPH
    c.fillStyle = '#fff'
    c.textAlign = 'center'
    c.fillText(text, width / 2, baseline)
  }
  const texture = draw(width, canvasHeight, paint, RedFormat)
  const uniforms = {
    uText: { value: texture },
    uReveal: { value: 0 },
    uLevel: { value: 1 },
    uColor: { value: color }
  }
  const mesh = new Mesh(
    plane(width / canvasHeight, height, stretch),
    new ShaderMaterial({
      ...premultiplied,
      uniforms,
      vertexShader: VERTEX,
      fragmentShader: `
        varying vec2 vUv;
        uniform sampler2D uText;
        uniform float uReveal;
        uniform float uLevel;
        uniform vec3 uColor;
        void main() {
          float slant = vUv.x + (vUv.y - 0.5) * -0.08;
          float shown = 1.0 - smoothstep(uReveal * 1.2 - 0.1, uReveal * 1.2 - 0.08, slant);
          float ink = texture2D(uText, vUv).r * shown * uLevel;
          float edge = exp(-abs(uReveal * 1.2 - 0.09 - slant) * 60.0) * step(uReveal, 0.995) * step(0.005, uReveal);
          gl_FragColor = vec4(uColor * ink + vec3(1.0, 0.3, 0.02) * ink * edge * 6.0, ink);
        }`
    })
  )
  return { mesh, uniforms, width: (width / canvasHeight) * (height / CAP) * (1 + PAD) }
}

export type Lettering = ReturnType<typeof createLettering>

let strip: { texture: CanvasTexture; aspect: number } | null = null
export function digitStrip() {
  if (strip) return strip
  const digit = Math.ceil(Math.max(...Array.from('0123456789', (d) => widthOf(d))) + 24)
  const cell = Math.round(SIZE * 0.86)
  const paint = (c: CanvasRenderingContext2D) => {
    c.fillStyle = '#000'
    c.fillRect(0, 0, digit, cell * 10)
    c.font = GLYPH
    c.fillStyle = '#fff'
    c.textAlign = 'center'
    for (let i = 0; i < 10; i++)
      c.fillText(String(i), digit / 2, cell * i + cell / 2 + (SIZE * CAP) / 2)
  }
  const texture = draw(digit, cell * 10, paint, RedFormat)
  strip = { texture, aspect: digit / cell }
  return strip
}

const isMark = (character: string): boolean => character === ',' || character === '.'

export function createCounter(pattern: string, height: number, color: Color) {
  const { texture, aspect } = digitStrip()
  const tall = (height / CAP) * 0.86
  const wide = tall * aspect
  const gap = wide * 0.46
  const total = Array.from(pattern).reduce((sum, c) => sum + (isMark(c) ? gap : wide * 0.93), 0)
  const decimals = pattern.split('.')[1]?.length ?? 0
  const least = 10 ** decimals
  const shutter = decimals > 0 ? 1 : 3
  const digits = Array.from(pattern).filter((c) => !isMark(c)).length
  const columns: { material: ShaderMaterial; place: number }[] = []
  const marks: { mark: Lettering; from: number }[] = []
  const group = new Group()
  let x = -total / 2
  let seen = 0
  for (const character of pattern) {
    if (isMark(character)) {
      const mark = createLettering(character, height, color)
      mark.mesh.position.x = x + gap / 2 - wide * 0.02
      mark.uniforms.uReveal.value = 1
      group.add(mark.mesh)
      marks.push({ mark, from: character === ',' ? 999.5 : 0 })
      x += gap
      continue
    }
    const material = new ShaderMaterial({
      ...premultiplied,
      uniforms: {
        uDigits: { value: texture },
        uTurn: { value: 0 },
        uSmear: { value: 0 },
        uShown: { value: 0 },
        uColor: { value: color }
      },
      vertexShader: VERTEX,
      fragmentShader: `
        varying vec2 vUv;
        uniform sampler2D uDigits;
        uniform float uTurn;
        uniform float uSmear;
        uniform float uShown;
        uniform vec3 uColor;
        float digitAt(float turn) {
          return textureGrad(uDigits, vec2(vUv.x, 1.0 - fract((turn + 1.0 - vUv.y) / 10.0)), dFdx(vUv) * vec2(1.0, 0.1), dFdy(vUv) * vec2(1.0, 0.1)).r;
        }
        void main() {
          float ink = 0.0;
          for (int i = -4; i <= 4; i++) ink += digitAt(uTurn + float(i) * uSmear / 9.0) / 9.0;
          if (uSmear > 0.4) {
            float every = 0.0;
            for (int i = 0; i < 10; i++) every += digitAt(float(i)) / 10.0;
            ink = mix(ink, every, smoothstep(0.4, 1.0, uSmear));
          }
          float rolling = clamp(uSmear * 6.0 + abs(fract(uTurn + 0.5) - 0.5) * 8.0, 0.0, 1.0);
          float slot = mix(0.02, 0.3, rolling);
          ink = ink * uShown * smoothstep(0.0, slot, vUv.y) * (1.0 - smoothstep(1.0 - slot, 1.0, vUv.y));
          gl_FragColor = vec4(uColor * ink, ink);
        }`
    })
    const mesh = new Mesh(new PlaneGeometry(wide, tall), material)
    mesh.position.x = x + wide * 0.465
    group.add(mesh)
    x += wide * 0.93
    seen++
    columns.push({ material, place: digits - seen })
  }
  group.traverse((node) => node.layers.enable(1))

  let last = 0
  function set(value: number, shown: number) {
    const count = value * least
    const rush = Math.abs(count - last) * shutter
    last = count
    let carry = MathUtils.smoothstep(count % 1, 0.62, 1)
    for (const { material, place } of columns.toReversed()) {
      const { uTurn, uSmear, uShown } = material.uniforms
      const whole = Math.floor(count / 10 ** place + 1e-6) % 10
      const isLeading = place > decimals && count < 10 ** place - 0.5
      if (uTurn) uTurn.value = whole + carry
      if (uSmear) uSmear.value = Math.min(1, rush / 10 ** place)
      if (uShown) uShown.value = isLeading ? 0 : shown
      carry = whole === 9 && carry > 0.9 ? (carry - 0.9) * 10 : 0
    }
    for (const { mark, from } of marks) mark.uniforms.uLevel.value = value >= from ? shown : 0
  }
  return { group, set, width: total }
}
