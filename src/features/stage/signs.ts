import {
  Color,
  CustomBlending,
  DoubleSide,
  Group,
  Mesh,
  OneFactor,
  OneMinusSrcAlphaFactor,
  PlaneGeometry,
  RedFormat,
  ShaderMaterial
} from 'three'
import { draw } from './artwork'
import { CAP, glyph, widthOf } from './lettering'

const SIZE = 340
const LEADING = 0.79
const SLANT = Math.tan((12 * Math.PI) / 180)
const MARGIN = 0.1

export interface Sign {
  lines: string[]
  isDark?: boolean
}

interface SignPlace {
  x: number
  y: number
  z: number
  turn: number
  lean: number
  height: number
  stretch: number
  isFlat: boolean
}

const LIGHT = new Color(1.18, 1.15, 1.09)
const DARK = new Color(0.012, 0.012, 0.013)

function createSign({ lines, isDark = false }: Sign) {
  const last = lines.length - 1
  const shift = (i: number) => (last - i) * LEADING * SLANT * SIZE
  const width = Math.ceil(
    Math.max(...lines.map((line, i) => widthOf(line, SIZE) + shift(i))) + SIZE * 0.36
  )
  const height = Math.ceil(SIZE * (LEADING * last + CAP + MARGIN * 2))
  const texture = draw(
    width,
    height,
    (c) => {
      c.fillStyle = '#000'
      c.fillRect(0, 0, width, height)
      c.font = glyph(SIZE)
      c.fillStyle = '#fff'
      lines.forEach((line, i) =>
        c.fillText(line, SIZE * 0.1 + shift(i), SIZE * (MARGIN + CAP + i * LEADING))
      )
    },
    RedFormat
  )
  const uniforms = {
    uText: { value: texture },
    uDrawn: { value: 0 },
    uInk: { value: isDark ? DARK : LIGHT }
  }
  const slant = (SLANT * height) / width
  const mesh = new Mesh(
    new PlaneGeometry(width / SIZE / CAP, height / SIZE / CAP),
    new ShaderMaterial({
      side: DoubleSide,
      transparent: true,
      depthWrite: false,
      blending: CustomBlending,
      blendSrc: OneFactor,
      blendDst: OneMinusSrcAlphaFactor,
      uniforms,
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: `
        varying vec2 vUv;
        uniform sampler2D uText;
        uniform float uDrawn;
        uniform vec3 uInk;
        void main() {
          float at = (vUv.x - (vUv.y - 0.5) * ${slant.toFixed(5)} + ${(slant / 2).toFixed(5)}) / ${(1 + slant).toFixed(5)};
          float head = min(uDrawn, 1.0) * 1.03 - at;
          float tail = at - max(uDrawn - 1.0, 0.0) * 1.03;
          float shown = smoothstep(0.0, 0.004, head) * smoothstep(0.0, 0.004, tail);
          float ink = texture2D(uText, vUv).r * shown;
          float edge = (exp(-head * 46.0) * step(uDrawn, 0.999) + exp(-tail * 46.0) * step(1.001, uDrawn)) * ink;
          gl_FragColor = vec4(uInk * ink + vec3(1.0, 0.3, 0.02) * edge * 5.0, ink);
        }`
    })
  )
  mesh.layers.enable(1)
  mesh.renderOrder = 3
  mesh.visible = false
  return { mesh, uniforms, ratio: width / SIZE / CAP }
}

export function createSigns(texts: Record<string, Sign>) {
  const group = new Group()
  const signs = new Map(Object.entries(texts).map(([id, sign]) => [id, createSign(sign)]))
  for (const { mesh } of signs.values()) group.add(mesh)

  return {
    group,
    widthOver: (id: string): number => signs.get(id)?.ratio ?? 1,
    place(id: string, { x, y, z, turn, lean, height, stretch, isFlat }: SignPlace) {
      const mesh = signs.get(id)?.mesh
      if (!mesh) return
      mesh.position.set(x, y, z)
      mesh.rotation.set(isFlat ? -Math.PI / 2 : 0, isFlat ? 0 : turn, isFlat ? turn : lean, 'YXZ')
      mesh.scale.set(height, height * stretch, 1)
    },
    update(levels: Record<string, number>) {
      for (const [id, { mesh, uniforms }] of signs) {
        const level = levels[id] ?? 0
        mesh.visible = level > 0.001 && level < 1.999
        uniforms.uDrawn.value = level
      }
    }
  }
}

export type Signs = ReturnType<typeof createSigns>
