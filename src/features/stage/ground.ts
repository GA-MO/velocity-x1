import {
  DataTexture,
  Float32BufferAttribute,
  LinearFilter,
  LinearMipmapLinearFilter,
  PlaneGeometry,
  RedFormat,
  RepeatWrapping,
  ShaderMaterial,
  WebGLRenderTarget,
  type WebGLRenderer
} from 'three'
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js'
import { NOISE_SIZE } from './shaders/noise'

const fract = (x: number) => x - Math.floor(x)

function hash(x: number, y: number): number {
  const a = fract(x * 0.1031)
  const b = fract(y * 0.1031)
  const shift = a * (b + 33.33) + b * (a + 33.33) + a * (a + 33.33)
  return fract((a + b + shift * 2) * (a + shift))
}

export function createNoise(): DataTexture {
  const data = Uint8Array.from({ length: NOISE_SIZE * NOISE_SIZE }, (_, i) =>
    Math.round(hash(i % NOISE_SIZE, Math.floor(i / NOISE_SIZE)) * 255)
  )
  const texture = new DataTexture(data, NOISE_SIZE, NOISE_SIZE, RedFormat)
  texture.wrapS = RepeatWrapping
  texture.wrapT = RepeatWrapping
  texture.magFilter = LinearFilter
  texture.minFilter = LinearFilter
  texture.needsUpdate = true
  return texture
}

export const CRUST_TILE = 23
export const CRUST_REACH = 0.3

export function bakeCrust(renderer: WebGLRenderer): WebGLRenderTarget {
  const target = new WebGLRenderTarget(2048, 2048, {
    minFilter: LinearMipmapLinearFilter,
    magFilter: LinearFilter,
    generateMipmaps: true,
    wrapS: RepeatWrapping,
    wrapT: RepeatWrapping,
    anisotropy: 8,
    depthBuffer: false
  })
  const quad = new FullScreenQuad(
    new ShaderMaterial({
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = vec4(position.xy, 0.0, 1.0);
        }`,
      fragmentShader: `
        varying vec2 vUv;
        const float PLATES = 20.0;
        const float WAVES = 30.0;
        vec2 hash22(vec2 p) {
          vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.103, 0.0973));
          q += dot(q, q.yzx + 33.33);
          return fract((q.xx + q.yz) * q.zy);
        }
        vec2 wave(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(hash22(mod(i, WAVES)), hash22(mod(i + vec2(1.0, 0.0), WAVES)), f.x),
            mix(hash22(mod(i + vec2(0.0, 1.0), WAVES)), hash22(mod(i + 1.0, WAVES)), f.x),
            f.y
          );
        }
        vec2 centre(vec2 cell) { return 0.18 + 0.64 * hash22(mod(cell, PLATES)); }
        void main() {
          vec2 p = vUv * PLATES + wave(vUv * WAVES) * 0.3;
          vec2 cell = floor(p);
          vec2 f = fract(p);
          vec2 home = vec2(0.0);
          float best = 8.0;
          for (int y = -1; y <= 1; y++)
            for (int x = -1; x <= 1; x++) {
              vec2 g = vec2(float(x), float(y));
              vec2 r = g + centre(cell + g) - f;
              float d = dot(r, r);
              if (d < best) {
                best = d;
                home = r;
              }
            }
          float border = 8.0;
          vec2 lean = vec2(0.0);
          for (int y = -2; y <= 2; y++)
            for (int x = -2; x <= 2; x++) {
              vec2 g = vec2(float(x), float(y));
              vec2 r = g + centre(cell + g) - f;
              vec2 across = r - home;
              if (dot(across, across) < 1e-4) continue;
              float d = dot(0.5 * (home + r), normalize(across));
              if (d < border) {
                border = d;
                lean = normalize(across);
              }
            }
          float metres = border * ${CRUST_TILE.toFixed(1)} / PLATES;
          vec2 slope = lean * smoothstep(0.0, 0.04, metres);
          gl_FragColor = vec4(metres / ${CRUST_REACH.toFixed(1)}, slope * 0.5 + 0.5, 1.0);
        }`,
      depthTest: false,
      depthWrite: false
    })
  )
  renderer.setRenderTarget(target)
  quad.render(renderer)
  renderer.setRenderTarget(null)
  quad.material.dispose()
  quad.dispose()
  return target
}

const mirrored = (steps: number[]): number[] => [...steps.toReversed().map((v) => -v), 0, ...steps]

const reach = (from: number, to: number, step: number): number[] =>
  Array.from({ length: Math.round((to - from) / step) }, (_, i) => from + (i + 1) * step)

export function createGroundPlane(): PlaneGeometry {
  const across = mirrored([...reach(0, 7, 0.875), 9, 14, 30, 90, 600])
  const along = mirrored([
    ...reach(0, 9, 0.75),
    ...reach(9, 45, 1.5),
    ...reach(45, 110, 5),
    200,
    600
  ])
  const plane = new PlaneGeometry(1, 1, across.length - 1, along.length - 1)
  const positions = along.flatMap((z) => across.flatMap((x) => [x, 0, z]))
  plane.setAttribute('position', new Float32BufferAttribute(positions, 3))
  return plane
}
