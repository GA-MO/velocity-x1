import {
  LinearFilter,
  LinearMipmapLinearFilter,
  Matrix4,
  MeshBasicMaterial,
  OrthographicCamera,
  RedFormat,
  Scene,
  Vector3,
  WebGLRenderTarget,
  type Object3D,
  type WebGLRenderer
} from 'three'
import { CAR_LAYER } from './car'
import { SUN } from './shaders/sky'

const HALF_LENGTH = 3
const BIAS = new Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1)

export function castSunShadow(renderer: WebGLRenderer, car: Object3D) {
  const target = new WebGLRenderTarget(1024, 256, {
    format: RedFormat,
    minFilter: LinearMipmapLinearFilter,
    magFilter: LinearFilter,
    generateMipmaps: true
  })
  const sun = new OrthographicCamera(-HALF_LENGTH, HALF_LENGTH, 1.35, -0.15, 1, 40)
  sun.layers.set(CAR_LAYER)
  sun.position.copy(new Vector3(...SUN).multiplyScalar(20))
  sun.lookAt(0, 0, 0)
  sun.updateMatrixWorld()
  const plate = new Scene()
  plate.overrideMaterial = new MeshBasicMaterial({ color: '#ffffff' })
  plate.add(car)
  renderer.setRenderTarget(target)
  renderer.setClearColor(0x000000, 1)
  renderer.clear()
  renderer.render(plate, sun)
  renderer.setRenderTarget(null)
  plate.remove(car)
  plate.overrideMaterial.dispose()
  return {
    target,
    matrix: new Matrix4().copy(BIAS).multiply(sun.projectionMatrix).multiply(sun.matrixWorldInverse)
  }
}

export type SunShadow = ReturnType<typeof castSunShadow>

export const SHADOW_GLSL = `
uniform sampler2D uShadow;
uniform mat4 uShadowMatrix;
float sunShade(vec3 p) {
  vec2 uv = (uShadowMatrix * vec4(p, 1.0)).xy;
  float away = max(-dot(p.xz, normalize(SUN.xz)), 0.0);
  vec2 edge = step(vec2(0.0), uv) * step(uv, vec2(1.0));
  return 1.0 - textureLod(uShadow, uv, log2(1.0 + away * 1.5)).r * edge.x * edge.y;
}`
