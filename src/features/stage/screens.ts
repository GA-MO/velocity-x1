import { Color, DoubleSide, ShaderMaterial, type CanvasTexture } from 'three'
import { DISPLAY_FONT, draw } from './artwork'
import { digitStrip } from './lettering'

const WHITE = '#f4f4f0'
const ORANGE = '#ff4d00'
const GREY = '#6b6b6b'

const drawDash = (): CanvasTexture =>
  draw(2048, 205, (c) => {
    c.fillStyle = '#050505'
    c.fillRect(0, 0, 2048, 205)
    c.textBaseline = 'middle'
    c.fillStyle = WHITE
    c.textAlign = 'center'
    c.font = `italic 900 190px "${DISPLAY_FONT}"`
    c.fillText('X1', 1024, 108)
    c.strokeStyle = ORANGE
    c.lineWidth = 7
    c.lineJoin = 'round'
    c.beginPath()
    const track: [number, number][] = [
      [300, 150],
      [360, 60],
      [470, 44],
      [520, 90],
      [610, 70],
      [650, 120],
      [560, 160],
      [430, 132],
      [300, 150]
    ]
    track.forEach(([x, y], i) => (i === 0 ? c.moveTo(x, y) : c.lineTo(x, y)))
    c.stroke()
    c.fillStyle = WHITE
    c.beginPath()
    c.arc(610, 70, 11, 0, 7)
    c.fill()
    for (let i = 0; i < 40; i++) {
      c.fillStyle = i > 27 ? ORANGE : WHITE
      c.save()
      c.translate(1390 + i * 13, 160)
      c.transform(1, 0, -0.32, 1, 0, 0)
      c.fillRect(0, -44 - i * 1.6, 8, 44 + i * 1.6)
      c.restore()
    }
    c.textAlign = 'left'
    c.font = `700 54px "${DISPLAY_FONT}"`
    c.fillStyle = WHITE
    c.fillText('POWER', 1392, 46)
    c.fillStyle = GREY
    c.fillText('S1', 60, 60)
    c.fillText('S2', 60, 104)
    c.fillText('S3', 60, 148)
    c.fillStyle = WHITE
    c.fillText('24.318', 112, 60)
    c.fillText('31.902', 112, 104)
    c.fillStyle = ORANGE
    c.fillText('—', 112, 148)
  })

const drawYoke = (): CanvasTexture =>
  draw(768, 358, (c) => {
    c.fillStyle = '#050505'
    c.fillRect(0, 0, 768, 358)
    for (let i = 0; i < 15; i++) {
      c.fillStyle = i > 9 ? ORANGE : WHITE
      c.fillRect(34 + i * 47, 20, 36, 14)
    }
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.font = `600 44px "${DISPLAY_FONT}"`
    c.fillStyle = GREY
    c.fillText('KM/H', 640, 292)
    c.fillStyle = ORANGE
    c.font = `800 60px "${DISPLAY_FONT}"`
    c.fillText('READY', 112, 300)
  })

interface Lit {
  uniforms?: ShaderMaterial['uniforms']
  declarations?: string
  picture: string
}

function createScreen(
  texture: CanvasTexture,
  gain: number,
  { uniforms, declarations, picture }: Lit
) {
  return new ShaderMaterial({
    side: DoubleSide,
    uniforms: {
      uImage: { value: texture },
      uLevel: { value: 0 },
      uPace: { value: 0 },
      uGain: { value: new Color(gain, gain, gain) },
      ...uniforms
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      varying vec2 vUv;
      uniform sampler2D uImage;
      uniform float uLevel;
      uniform float uPace;
      uniform vec3 uGain;
      ${declarations ?? ''}
      void main() {
        float wipe = smoothstep(0.0, 0.05, uLevel * 1.1 - abs(vUv.x - 0.5) * 2.0);
        vec3 image = pow(texture2D(uImage, vUv).rgb, vec3(2.2));
        ${picture}
        float edge = exp(-abs(uLevel * 1.1 - abs(vUv.x - 0.5) * 2.0) * 40.0) * step(uLevel, 0.99) * step(0.005, uLevel);
        gl_FragColor = vec4(image * uGain * wipe + vec3(1.0, 0.3, 0.03) * edge * 3.0 + vec3(0.004), 1.0);
      }`
  })
}

export const createDash = () =>
  createScreen(drawDash(), 1.5, {
    picture: `
        float along = (vUv.x - 0.677 + (0.22 - vUv.y) * 0.032) / 0.262;
        float isBar = step(0.0, along) * step(vUv.y, 0.62);
        image *= mix(1.0, mix(1.0, 0.1, step(uPace * 0.92 + 0.08, along)), isBar);`
  })

export const createYoke = () =>
  createScreen(drawYoke(), 1.6, {
    uniforms: { uDigits: { value: digitStrip().texture } },
    declarations: 'uniform sampler2D uDigits;',
    picture: `
        image *= mix(1.0, step(vUv.x, 0.045 + uPace * 0.93) * 0.88 + 0.12, step(0.88, vUv.y));
        vec2 at = (vUv - vec2(0.235, 0.12)) / vec2(0.17, 0.72);
        float column = floor(at.x);
        if (column >= 0.0 && column < 3.0 && at.y > 0.0 && at.y < 1.0) {
          float speed = floor(uPace * 100.0 + 0.5);
          float digit = mod(floor(speed / pow(10.0, 2.0 - column) + 0.001), 10.0);
          vec2 cell = vec2(fract(at.x), 1.0 - (digit + 1.0 - at.y) / 10.0);
          image = max(image, vec3(0.9) * textureGrad(uDigits, cell, dFdx(at), dFdy(at) * 0.1).r);
        }`
  })
