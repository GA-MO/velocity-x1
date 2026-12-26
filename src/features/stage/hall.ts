import {
  AdditiveBlending,
  BackSide,
  BoxGeometry,
  Group,
  InstancedBufferAttribute,
  InstancedMesh,
  Matrix4,
  Mesh,
  PlaneGeometry,
  ShaderMaterial,
  type Texture
} from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { PORTAL_FIRST, PORTAL_OFFSET, PORTAL_SPACING, ringLevel, type Rig } from './rig'
import { LIGHT_GLSL } from './shaders/light'
import { OUTDOORS, type StageState } from './state'

const FRAMES = 52
const HALF = 7
const ROOF = 5

const WORLD_VERTEX = `
  varying vec3 vWorld;
  varying vec3 vNormalWorld;
  void main() {
    #ifdef USE_INSTANCING
    vec4 world = modelMatrix * instanceMatrix * vec4(position, 1.0);
    #else
    vec4 world = modelMatrix * vec4(position, 1.0);
    #endif
    vWorld = world.xyz;
    vNormalWorld = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * world;
  }`

const AIR = `
  void stopAtExit() { if (vWorld.z > uExit) discard; }
  vec3 throughAir(vec3 color) {
    float distance = length(vWorld - cameraPosition);
    float fade = 1.0 - exp(-sq(distance * 0.026));
    vec3 eye = normalize(vWorld - cameraPosition);
    vec3 far = uExit > 200.0 || eye.z < 0.0 ? uHaze * 1.4 : mix(skyLight(vec3(eye.x, 0.01, eye.z), 0.1), uHaze * 1.4, smoothstep(0.0, 60.0, uExit - vWorld.z));
    return mix(color, far, fade);
  }`

const box = (w: number, h: number, d: number, x: number, y: number, z: number) =>
  new BoxGeometry(w, h, d).translate(x, y, z)

const slab = (width: number, height: number, x: number, y: number) =>
  new PlaneGeometry(width, height).translate(x, y, 0)

export function createHall(rig: Rig, titles: { wide: Texture; tall: Texture }) {
  const group = new Group()

  const walls = new Mesh(
    new BoxGeometry(HALF * 2 + 1.2, ROOF + 1.4, 220).translate(0, (ROOF + 1.4) / 2 - 0.02, 0),
    new ShaderMaterial({
      side: BackSide,
      uniforms: rig.uniforms,
      vertexShader: WORLD_VERTEX,
      fragmentShader: `
        varying vec3 vWorld;
        varying vec3 vNormalWorld;
        ${LIGHT_GLSL}
        ${AIR}
        void main() {
          stopAtExit();
          vec3 n = -vNormalWorld;
          float along = vWorld.z + uTravel;
          float smear = clamp(uStreak * 2.0, 0.0, 1.0);
          bool isWall = abs(n.x) > 0.5;
          float rib = isWall ? along : vWorld.x;
          float wave = sin(rib * 25.13);
          float keep = (isWall ? 1.0 - smear : 1.0) * (1.0 - smoothstep(0.2, 0.9, fwidth(rib * 4.0)));
          float seam = smoothstep(0.486, 0.496, abs(fract(along) - 0.5)) * (1.0 - smear);
          float rail = isWall ? softBox(vWorld.y - 2.05, 0.03, 0.02) + softBox(vWorld.y - 0.62, 0.02, 0.02) : 0.0;
          vec3 tilt = normalize(n + (isWall ? vec3(0.0, 0.0, wave) : vec3(wave, 0.0, 0.0)) * 0.35 * keep);
          vec3 light = stageIrradiance(vWorld, tilt);
          light += portalLight(vWorld.z, 0.75) * 0.42;
          float dirt = fbm(vec2(mix(along, 2.0, smear) * 0.7, vWorld.y * 0.9));
          vec3 albedo = vec3(mix(0.016, 0.05, smear)) * mix(0.6, 1.2, dirt) * (1.0 - seam * 0.7) * mix(1.0, 0.45, rail);
          float work = workLight(vWorld.z);
          albedo = mix(albedo, vec3(0.74, 0.735, 0.715) * mix(0.97, 1.0, dirt) * (1.0 - 0.05 * keep * wave) * (1.0 - 0.3 * seam), work);
          gl_FragColor = vec4(throughAir(albedo * light * 0.318), 1.0);
        }`
    })
  )
  group.add(walls)

  const frameGeometry = mergeGeometries([
    box(HALF * 2 + 0.6, 0.34, 0.44, 0, ROOF + 0.2, 0),
    box(HALF * 2 + 0.6, 0.05, 0.6, 0, ROOF + 0.38, 0),
    box(0.3, ROOF, 0.4, HALF + 0.12, ROOF / 2, 0),
    box(0.3, ROOF, 0.4, -HALF - 0.12, ROOF / 2, 0),
    box(0.06, ROOF, 0.56, HALF + 0.24, ROOF / 2, 0),
    box(0.06, ROOF, 0.56, -HALF - 0.24, ROOF / 2, 0)
  ])
  const frames = new InstancedMesh(
    frameGeometry,
    new ShaderMaterial({
      uniforms: rig.uniforms,
      vertexShader: WORLD_VERTEX,
      fragmentShader: `
        varying vec3 vWorld;
        varying vec3 vNormalWorld;
        ${LIGHT_GLSL}
        ${AIR}
        void main() {
          stopAtExit();
          vec3 light = stageIrradiance(vWorld, vNormalWorld) + portalLight(vWorld.z, 0.5) * 0.22;
          float fade = 1.0 - clamp(uStreak * 1.4, 0.0, 0.92);
          gl_FragColor = vec4(throughAir(mix(vec3(0.07), vec3(0.5, 0.496, 0.48), workLight(vWorld.z)) * light * 0.318 * fade), 1.0);
        }`
    }),
    FRAMES
  )
  frames.frustumCulled = false

  const tubeGeometry = mergeGeometries([
    box(HALF * 2 - 0.7, 0.04, 0.15, 0, ROOF - 0.0, 0),
    box(0.04, ROOF, 0.15, HALF - 0.05, ROOF / 2, 0),
    box(0.04, ROOF, 0.15, -HALF + 0.05, ROOF / 2, 0)
  ])
  const tint = new InstancedBufferAttribute(new Float32Array(FRAMES * 3), 3)
  tubeGeometry.setAttribute('aTint', tint)
  const tubes = new InstancedMesh(
    tubeGeometry,
    new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
      uniforms: rig.uniforms,
      vertexShader: `
        attribute vec3 aTint;
        varying vec3 vTint;
        varying float vDistance;
        varying float vZ;
        void main() {
          vTint = aTint;
          vec4 world = instanceMatrix * vec4(position, 1.0);
          vZ = world.z;
          vec4 view = viewMatrix * world;
          vDistance = length(view.xyz);
          gl_Position = projectionMatrix * view;
        }`,
      fragmentShader: `
        varying vec3 vTint;
        varying float vDistance;
        varying float vZ;
        uniform float uExit;
        void main() {
          if (vZ > uExit) discard;
          gl_FragColor = vec4(vTint * exp(-vDistance * 0.02), 1.0);
        }`
    }),
    FRAMES
  )
  tubes.frustumCulled = false
  tubes.renderOrder = -1
  group.add(frames, tubes)

  const lines = new Mesh(
    mergeGeometries([
      box(0.03, 0.09, 220, HALF + 0.05, 1.15, 0),
      box(0.03, 0.09, 220, -HALF - 0.05, 1.15, 0),
      box(0.12, 0.03, 220, 2.6, ROOF + 0.02, 0),
      box(0.12, 0.03, 220, -2.6, ROOF + 0.02, 0),
      box(0.03, 0.1, 220, HALF + 0.05, 3.7, 0),
      box(0.03, 0.1, 220, -HALF - 0.05, 3.7, 0)
    ]),
    new ShaderMaterial({
      uniforms: rig.uniforms,
      vertexShader: WORLD_VERTEX,
      fragmentShader: `
        varying vec3 vWorld;
        uniform vec3 uAccentLight;
        uniform vec3 uPortalColor;
        uniform float uTunnel;
        uniform float uTravel;
        uniform float uStreak;
        uniform float uMerged;
        uniform float uExit;
        void main() {
          if (vWorld.z > uExit) discard;
          float distance = length(vWorld - cameraPosition);
          bool low = vWorld.y < 2.0;
          float dash = mix(step(0.12, fract((vWorld.z + uTravel) / 4.0)), 0.88, clamp(uStreak * 3.0, 0.0, 1.0));
          vec3 color = low ? uAccentLight * 0.55 : uPortalColor * (vWorld.y > 4.5 ? mix(0.16, 0.8, uMerged) : 0.7 * uMerged);
          gl_FragColor = vec4(color * uTunnel * dash * exp(-distance * 0.016) + vec3(0.003), 1.0);
        }`
    })
  )
  group.add(lines)

  const backdrop = new Mesh(
    new PlaneGeometry(HALF * 2 + 1.2, ROOF + 1.4).translate(0, (ROOF + 1.4) / 2, 0),
    new ShaderMaterial({
      uniforms: { ...rig.uniforms, uTitle: { value: titles.wide }, uTitleLevel: { value: 0 } },
      vertexShader: `
        varying vec3 vWorld;
        varying vec2 vUv;
        void main() {
          vUv = uv;
          vec4 world = modelMatrix * vec4(position, 1.0);
          vWorld = world.xyz;
          gl_Position = projectionMatrix * viewMatrix * world;
        }`,
      fragmentShader: `
        varying vec3 vWorld;
        varying vec2 vUv;
        uniform sampler2D uTitle;
        uniform float uTitleLevel;
        ${LIGHT_GLSL}
        ${AIR}
        void main() {
          stopAtExit();
          vec3 light = stageIrradiance(vWorld, vec3(0.0, 0.0, 1.0));
          float wave = sin(vWorld.x * 25.13);
          vec3 color = mix(vec3(0.045) * (1.0 + 0.25 * wave), vec3(0.74, 0.735, 0.715) * (1.0 + 0.05 * wave), workLight(vWorld.z)) * light * 0.318;
          float edge = (vUv.x - 0.5) + (vUv.y - 0.5) * 0.32;
          float open = smoothstep(0.0, 0.03, uTitleLevel * 1.3 - 0.15 - (edge + 0.5));
          float letter = texture2D(uTitle, vUv).r;
          float burn = exp(-sq((uTitleLevel * 1.3 - 0.15 - (edge + 0.5)) / 0.02)) * step(uTitleLevel, 0.995);
          color += vec3(1.0, 0.94, 0.86) * letter * open * 1.6 + vec3(1.0, 0.3, 0.02) * letter * burn * 9.0;
          gl_FragColor = vec4(throughAir(color), 1.0);
        }`
    })
  )
  group.add(backdrop)

  const rim = 1.1
  const facade = new Mesh(
    mergeGeometries([
      slab(rim, ROOF + rim, HALF + rim / 2, (ROOF + rim) / 2),
      slab(rim, ROOF + rim, -HALF - rim / 2, (ROOF + rim) / 2),
      slab(HALF * 2, rim, 0, ROOF + rim / 2)
    ]),
    new ShaderMaterial({
      uniforms: rig.uniforms,
      vertexShader: WORLD_VERTEX,
      fragmentShader: `
        varying vec3 vWorld;
        varying vec3 vNormalWorld;
        ${LIGHT_GLSL}
        void main() {
          vec3 light = stageIrradiance(vWorld + vec3(0.0, 0.0, 5.0), vNormalWorld);
          vec3 albedo = vec3(0.1, 0.096, 0.092) * mix(0.7, 1.1, fbm(vWorld.xy * 0.8));
          vec2 reach = abs(vWorld.xy - vec2(0.0, 2.0)) - vec2(HALL, 3.0);
          float line = softBox(max(reach.x, reach.y) - 0.16, 0.05, 0.03);
          vec3 color = albedo * light * 0.318 + uAccentLight * line * 0.7;
          vec3 ray = vWorld - cameraPosition;
          float air = 1.0 - exp(-sq(length(ray) * 0.0135));
          gl_FragColor = vec4(mix(color, horizonLight(normalize(ray.xz)), air), 1.0);
        }`
    })
  )
  group.add(facade)

  const matrix = new Matrix4()
  const scaled = new Matrix4()

  function update(state: StageState, cameraZ: number) {
    group.visible = state.exit > OUTDOORS + 1
    if (!group.visible) return
    const travel = rig.travel()
    const first = Math.round((cameraZ + travel - PORTAL_OFFSET) / PORTAL_SPACING) - FRAMES / 2
    const streak = Math.max(0.075, state.speed * 0.022 * 0.5)
    const { uPortalColor, uAccentLight, uFaded } = rig.uniforms
    for (let i = 0; i < FRAMES; i++) {
      const index = first + i
      const z = index * PORTAL_SPACING + PORTAL_OFFSET - travel
      const kept = ringLevel(index, uFaded.value)
      const sunk = Math.max(1 - kept, uFaded.value.y) * state.tunnel
      matrix.makeTranslation(0, 0, z)
      frames.setMatrixAt(
        i,
        scaled.makeScale(1 + 0.12 * sunk, 1 + 0.35 * sunk, 1).premultiply(matrix)
      )
      scaled.makeScale(1, 1, Math.min(streak / 0.075, 24)).premultiply(matrix)
      tubes.setMatrixAt(i, scaled)
      const level =
        Math.max(state.portals[index - PORTAL_FIRST] ?? 0, state.tunnel) * kept * (1 - state.night)
      const orange = (((index % 4) + 4) % 4 === 0 ? 1 : 0) * state.tunnel
      const gain = (0.075 / streak) * (0.62 + 0.5 * orange) * level
      tint.setXYZ(
        i,
        (uPortalColor.value.r * (1 - orange) + uAccentLight.value.r * orange) * gain,
        (uPortalColor.value.g * (1 - orange) + uAccentLight.value.g * orange) * gain,
        (uPortalColor.value.b * (1 - orange) + uAccentLight.value.b * orange) * gain
      )
    }
    frames.instanceMatrix.needsUpdate = true
    tubes.instanceMatrix.needsUpdate = true
    tint.needsUpdate = true
    lines.visible = state.tunnel > 0.002
    facade.position.z = state.exit
    facade.visible = state.exit < 200
    backdrop.position.z = -12 - state.tunnel * state.tunnel * 90
    backdrop.visible = state.tunnel < 0.98
    const { uTitleLevel } = backdrop.material.uniforms
    if (uTitleLevel) uTitleLevel.value = state.title
  }

  function setTall(isTall: boolean) {
    const { uTitle } = backdrop.material.uniforms
    if (uTitle) uTitle.value = isTall ? titles.tall : titles.wide
  }

  return { group, update, setTall }
}
