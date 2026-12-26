import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  DataTexture,
  Group,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  Points,
  RGBAIntegerFormat,
  ShaderMaterial,
  ShortType
} from 'three'
import { filmUrl } from '../../shared/lib/filmUrl'
import type { Rig } from './rig'
import type { StageState } from './state'

const PATH_GLSL = `
  precision highp isampler2D;
  uniform isampler2D uPaths;
  uniform mat4 uCar;
  uniform float uFlap;
  uniform float uPixel;
  uniform float uTime;
  uniform float uFlow;

  float sq(float x) { return x * x; }

  vec4 pathAt(int index, int line) {
    vec4 q = vec4(texelFetch(uPaths, ivec2(clamp(index, 0, POINTS - 1), line), 0)) / 6000.0;
    q.z -= 0.65;
    float aft = smoothstep(0.0, 1.0, (-2.0 - q.z) / 1.5);
    float overWing = exp(-sq((q.y - 1.05) / 0.4)) * exp(-sq(sq(q.x / 0.95)));
    q.y += uFlap * aft * overWing * (0.28 + 0.42 * smoothstep(0.0, 1.0, (-2.6 - q.z) / 3.0));
    q.w += uFlap * overWing * (1.0 - smoothstep(0.0, 0.7, abs(q.z + 2.2))) * 0.2;
    return q;
  }
  float hash11(float p) {
    p = fract(p * 0.1031);
    p *= p + 33.33;
    p *= p + p;
    return fract(p);
  }`

const TINT_GLSL = `
  vec3 airTint(float speed) {
    return mix(vec3(0.74, 0.78, 0.82), vec3(1.5, 0.3, 0.012), smoothstep(0.64, 0.86, speed));
  }`

export async function createAirflow(rig: Rig, sparks: number) {
  const buffer = await fetch(filmUrl('flow.bin')).then((response) => {
    if (!response.ok) throw new Error(`flow.bin answered ${response.status}`)
    return response.arrayBuffer()
  })
  const [lines = 0, points = 0] = new Int16Array(buffer, 0, 2)
  const paths = new DataTexture(
    new Int16Array(buffer, 4),
    points,
    lines,
    RGBAIntegerFormat,
    ShortType
  )
  paths.internalFormat = 'RGBA16I'
  paths.needsUpdate = true

  const uniforms = {
    uPaths: { value: paths },
    uCar: { value: rig.uniforms.uCarInverse.value.clone() },
    uFlap: { value: 0 },
    uPixel: { value: 0.001 },
    uTime: rig.uniforms.uTime,
    uFlow: { value: 0 }
  }
  const shared = {
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    uniforms,
    defines: { POINTS: points }
  }

  const strip = new InstancedBufferGeometry()
  const corners = new Float32Array(points * 2 * 3)
  const index: number[] = []
  for (let i = 0; i < points; i++) {
    corners.set([i, -1, 0, i, 1, 0], i * 6)
    if (i > 0) index.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2 - 1, i * 2 + 1, i * 2)
  }
  strip.setAttribute('position', new BufferAttribute(corners, 3))
  strip.setAttribute(
    'aLine',
    new InstancedBufferAttribute(
      Float32Array.from({ length: lines }, (_, i) => i),
      1
    )
  )
  strip.setIndex(index)
  strip.instanceCount = lines

  const ribbons = new Mesh(
    strip,
    new ShaderMaterial({
      ...shared,
      vertexShader: `
        ${PATH_GLSL}
        attribute float aLine;
        varying float vAlong;
        varying float vAcross;
        varying float vSpeed;
        varying float vSeed;
        varying float vThin;
        void main() {
          int i = int(position.x);
          int line = int(aLine);
          vec4 here = pathAt(i, line);
          vec3 ahead = (uCar * vec4(pathAt(i + 1, line).xyz, 1.0)).xyz;
          vec3 behind = (uCar * vec4(pathAt(i - 1, line).xyz, 1.0)).xyz;
          vec3 world = (uCar * vec4(here.xyz, 1.0)).xyz;
          vec3 toEye = cameraPosition - world;
          float distance = length(toEye);
          vec3 side = normalize(cross(ahead - behind, toEye));
          float width = 0.0052;
          float least = uPixel * distance * 0.9;
          vAlong = position.x / float(POINTS - 1);
          width *= smoothstep(0.0, 0.3, vAlong);
          vThin = min(1.0, width / least);
          world += side * position.y * max(width, least);
          vAcross = position.y;
          vSpeed = here.w;
          vSeed = hash11(aLine + 3.0);
          gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.0);
        }`,
      fragmentShader: `
        varying float vAlong;
        varying float vAcross;
        varying float vSpeed;
        varying float vSeed;
        varying float vThin;
        uniform float uTime;
        uniform float uFlow;
        ${TINT_GLSL}
        void main() {
          float drawn = 1.0 - smoothstep(uFlow * 1.2 - 0.12, uFlow * 1.2, vAlong + vSeed * 0.08);
          if (drawn < 0.002) discard;
          float k = fract(vAlong * 1.4 - uTime * (0.34 + 0.14 * vSeed) + vSeed * 7.0);
          float trail = k * k * k * (1.0 - smoothstep(0.985, 1.0, k));
          float ends = smoothstep(0.0, 0.26, vAlong) * (1.0 - smoothstep(0.78, 1.0, vAlong));
          float profile = 1.0 - vAcross * vAcross;
          vec3 color = airTint(vSpeed) * (0.085 + 1.5 * trail);
          gl_FragColor = vec4(color * profile * ends * drawn * mix(0.3, 1.0, vThin), 1.0);
        }`
    })
  )
  ribbons.frustumCulled = false

  const cloud = new BufferGeometry()
  cloud.setAttribute('position', new BufferAttribute(new Float32Array(sparks * 3), 3))
  cloud.setAttribute(
    'aSeed',
    new BufferAttribute(
      Float32Array.from({ length: sparks }, (_, i) => i),
      1
    )
  )
  const dust = new Points(
    cloud,
    new ShaderMaterial({
      ...shared,
      vertexShader: `
        ${PATH_GLSL}
        attribute float aSeed;
        varying float vSpeed;
        varying float vLight;
        void main() {
          float a = hash11(aSeed + 11.0);
          float b = hash11(aSeed * 1.7 + 41.0);
          int line = int(a * ${lines}.0);
          float along = fract(b + uTime * (0.16 + 0.1 * hash11(aSeed + 77.0)));
          float q = along * float(POINTS - 1);
          vec4 here = mix(pathAt(int(q), line), pathAt(int(q) + 1, line), fract(q));
          vec3 drift = vec3(hash11(aSeed + 5.0), hash11(aSeed + 6.0), hash11(aSeed + 7.0)) - 0.5;
          here.xyz += drift * (0.05 + 0.32 * smoothstep(0.62, 1.0, along));
          here.y = max(here.y, 0.02);
          vec4 view = viewMatrix * uCar * vec4(here.xyz, 1.0);
          gl_Position = projectionMatrix * view;
          float size = 0.007 + 0.008 * hash11(aSeed + 9.0);
          gl_PointSize = clamp(size / (uPixel * -view.z), 1.5, 14.0);
          vSpeed = here.w;
          vLight = smoothstep(0.0, 0.1, along) * (1.0 - smoothstep(0.7, 1.0, along)) * (1.0 - smoothstep(uFlow * 1.2 - 0.12, uFlow * 1.2, along));
        }`,
      fragmentShader: `
        varying float vSpeed;
        varying float vLight;
        ${TINT_GLSL}
        void main() {
          vec2 p = gl_PointCoord * 2.0 - 1.0;
          float glow = max(0.0, 1.0 - dot(p, p));
          gl_FragColor = vec4(airTint(vSpeed) * glow * glow * vLight * 1.7, 1.0);
        }`
    })
  )
  dust.frustumCulled = false

  const group = new Group()
  group.add(ribbons, dust)
  group.renderOrder = 4

  function update(state: StageState, pixel: number) {
    group.visible = state.flow > 0.002
    if (!group.visible) return
    uniforms.uCar.value.copy(rig.uniforms.uCarInverse.value).invert()
    uniforms.uFlap.value = state.flap
    uniforms.uFlow.value = state.flow
    uniforms.uPixel.value = pixel
  }

  return { group, update }
}
