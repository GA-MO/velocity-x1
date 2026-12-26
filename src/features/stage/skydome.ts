import { BackSide, Mesh, ShaderMaterial, SphereGeometry } from 'three'
import type { Rig } from './rig'
import { LIGHT_GLSL } from './shaders/light'
import type { StageState } from './state'

export function createSkyDome(rig: Rig) {
  const mesh = new Mesh(
    new SphereGeometry(200, 48, 24),
    new ShaderMaterial({
      side: BackSide,
      depthWrite: false,
      uniforms: rig.uniforms,
      vertexShader: `
        varying vec3 vRay;
        void main() {
          vRay = position;
          gl_Position = projectionMatrix * viewMatrix * vec4(position + cameraPosition, 1.0);
          gl_Position.z = gl_Position.w;
        }`,
      fragmentShader: `
        varying vec3 vRay;
        ${LIGHT_GLSL}
        void main() {
          gl_FragColor = vec4(skyLight(normalize(vRay), 0.0), 1.0);
        }`
    })
  )
  mesh.frustumCulled = false
  mesh.renderOrder = 2
  return {
    mesh,
    update: (state: StageState) => {
      mesh.visible = state.exit < 200
    }
  }
}
