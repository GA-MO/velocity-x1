import {
  AdditiveBlending,
  Color,
  CustomBlending,
  DoubleSide,
  MeshPhysicalMaterial,
  OneFactor,
  OneMinusSrcAlphaFactor,
  ShaderMaterial,
  Vector4,
  type IUniform,
  type Mesh,
  type MeshPhysicalMaterialParameters,
  type Texture
} from 'three'
import { OPENED_MOTOR } from '../../shared/lib/anatomy'
import type { Rig } from './rig'
import { LIGHT_GLSL, VISIBILITY_FRAGMENT, VISIBILITY_VERTEX } from './shaders/light'
import { PATTERN_GLSL } from './shaders/patterns'

export interface Finish {
  color: string
  roughness: number
  metalness: number
  flake: number
  weave: number
}

type Layer = 'exterior' | 'interior' | 'seat' | 'chassis' | 'motor' | 'wheels' | 'solo'

const CUT_AWAY = `
    float cutEdge = uIsolate > 0.0005 ? length(vCar - vec3(${OPENED_MOTOR.join(', ')})) - mix(5.4, -0.1, uIsolate) : -9.0;`

const BURN = `
    if (cutEdge > 0.0) discard;
    totalEmissiveRadiance += vec3(1.0, 0.3, 0.03) * 5.0 * exp(cutEdge * 70.0);`

const LIFT_OFF = `
    if (uPack > 0.001) cutEdge = max(cutEdge, vCar.y - mix(1.3, 0.05, smoothstep(0.02, 0.36, uPack)));`

const FOOTWELL = `
    float foot = exp(-sq((vCar.z - 1.12) / 0.34)) * exp(-sq((vCar.y - 0.18) / 0.16));
    totalEmissiveRadiance += diffuseColor.rgb * uCabinGlow * vVisibility.x * (vec3(1.0, 0.33, 0.05) * (0.5 * exp(-sq((vCar.y - 0.66) / 0.16)) + 1.6 * foot) + vec3(0.5, 0.48, 0.45) * smoothstep(-0.5, 1.0, normalize((vec4(normal, 0.0) * viewMatrix).xyz).y));`

const LAYER_CODE: Record<Layer, string> = {
  exterior: `
    float ghostEdge = ghostSweep(vCar) - uGhost * 1.12 + 0.06;
    if (ghostEdge < 0.0) discard;
    totalEmissiveRadiance += vec3(1.0, 0.3, 0.03) * 6.0 * exp(-ghostEdge * 90.0) * step(0.001, uGhost);`,
  interior: `${FOOTWELL}${CUT_AWAY}${LIFT_OFF}${BURN}`,
  seat: `${FOOTWELL}${CUT_AWAY}${BURN}`,
  chassis: `
    diffuseColor.rgb *= 1.0 - 0.72 * clamp(uRoll, 0.0, 1.0);
    ${CUT_AWAY}${BURN}`,
  motor: `${CUT_AWAY}${BURN}`,
  wheels: `${CUT_AWAY}${LIFT_OFF}${BURN}`,
  solo: ''
}

interface Soft {
  roughness: string
  tone?: string
  when?: string
}

interface Patch {
  key: string
  soft?: Soft
  lacquer?: string
  layer?: Layer
  uniforms?: Record<string, IUniform>
  declarations?: string
  surface?: string
  output?: string
  openness?: number
  vertexDeclarations?: string
  vertex?: string
}

const VERTEX_LIGHT = `
varying vec3 vIrradiance;
varying vec3 vSpill;
varying vec3 vFloorLight;
varying vec3 vSoft;`

const lightVertex = (soft?: Soft) => `
        vec3 stageNormal = transformDirectionByInverseViewMatrix(transformedNormal, viewMatrix);
        vIrradiance = stageIrradiance(vWorld, stageNormal);
        vSpill = lampSpill(vWorld, stageNormal);
        vFloorLight = stageIrradiance(vec3(vWorld.x, 0.0, vWorld.z), vec3(0.0, 1.0, 0.0));
        vSoft = vec3(0.0);
        ${
          soft
            ? `float softRoughness = ${soft.roughness};
        vSoft = stageGlow(vWorld, reflect(normalize(vWorld - cameraPosition), stageNormal), softRoughness * softRoughness * 1.35 + 0.01, vFloorLight);`
            : ''
        }`

const lightFragment = ({ soft, lacquer = 'material.clearcoatRoughness' }: Patch) => {
  const sharp = 'stageGlow(vWorld, bounce, bounceCone, vFloorLight)'
  const smooth = `vSoft * (${soft?.tone ?? '1.0'})`
  const glow = !soft ? sharp : soft.when ? `${soft.when} ? ${smooth} : ${sharp}` : smooth
  return `
{
  vec3 worldNormal = transformDirectionByInverseViewMatrix(geometryNormal, viewMatrix);
  vec3 worldView = transformDirectionByInverseViewMatrix(geometryViewDir, viewMatrix);
  float relief = 1.0 + 1.4 * (worldNormal.y - transformDirectionByInverseViewMatrix(nonPerturbedNormal, viewMatrix).y);
  iblIrradiance += vIrradiance * relief * max(openAround(worldNormal), MIN_OPEN) + vSpill;
  vec3 bounce = reflect(-worldView, worldNormal);
  float bounceCone = coneOf(bounce, material.roughness);
  vec3 glow = ${glow};
  radiance += glow * mix(0.06, 1.0, max(openToward(bounce), MIN_OPEN)) + vSpill * 0.25;
  #ifdef USE_CLEARCOAT
  vec3 coatNormal = transformDirectionByInverseViewMatrix(geometryClearcoatNormal, viewMatrix);
  vec3 coatBounce = reflect(-worldView, coatNormal);
  clearcoatRadiance += stageGlow(vWorld, coatBounce, coneOf(coatBounce, ${lacquer}), vFloorLight) * mix(0.03, 1.0, max(openToward(coatBounce), MIN_OPEN));
  #endif
}
`
}

export function lightByStage(
  material: MeshPhysicalMaterial,
  rig: Rig,
  patch: Patch
): MeshPhysicalMaterial {
  material.customProgramCacheKey = () => `${patch.key}:${patch.layer ?? 'exterior'}`
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, rig.uniforms, patch.uniforms)
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        ${VISIBILITY_VERTEX}
        ${VERTEX_LIGHT}
        ${LIGHT_GLSL}
        ${patch.vertexDeclarations ?? ''}`
      )
      .replace('#include <normal_pars_vertex>', 'centroid varying vec3 vNormal;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${patch.vertex ?? ''}`)
      .replace(
        '#include <project_vertex>',
        `#include <project_vertex>
        vec4 stageLocal = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
        stageLocal = instanceMatrix * stageLocal;
        #endif
        vec4 stageWorld = modelMatrix * stageLocal;
        vWorld = stageWorld.xyz;
        vCar = (uCarInverse * stageWorld).xyz;
        vVisibility = _visibility;
        ${lightVertex(patch.soft)}`
      )
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        #define MIN_OPEN ${(patch.openness ?? 0).toFixed(2)}
        ${VISIBILITY_FRAGMENT}
        ${VERTEX_LIGHT}
        ${LIGHT_GLSL}
        float coneOf(vec3 d, float roughness) { return roughness * roughness * 1.35 + length(fwidth(d)) * 1.6; }
        ${PATTERN_GLSL}
        uniform float uGhost;
        uniform float uPack;
        uniform float uCabinGlow;
        uniform float uRoll;
        uniform float uTime;
        float ghostSweep(vec3 p) { return (2.5 - p.z + p.y * 0.8) / 5.9; }
        ${patch.declarations ?? ''}`
      )
      .replace('#include <normal_pars_fragment>', 'centroid varying vec3 vNormal;')
      .replace(
        '#include <clearcoat_normal_fragment_begin>',
        `#include <clearcoat_normal_fragment_begin>
        ${patch.surface ?? ''}
        ${LAYER_CODE[patch.layer ?? 'exterior']}`
      )
      .replace('#include <lights_fragment_maps>', lightFragment(patch))
      .replace('#include <opaque_fragment>', patch.output ?? '#include <opaque_fragment>')
  }
  return material
}

const WEAVE_SURFACE = `
{
  float shade;
  vec3 tilt = weave(dominantPlane(vCar, toLocal(transformDirectionByInverseViewMatrix(normal, viewMatrix))), TOW, shade);
  vec3 axis = abs(normal.y) > 0.9 ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 1.0, 0.0);
  vec3 side = normalize(cross(normal, axis));
  vec3 along = cross(side, normal);
  normal = normalize(normal + (side * tilt.x + along * tilt.y) * WEAVE_DEPTH);
  diffuseColor.rgb *= shade;
}
`

export function createPaint(rig: Rig, finish: Finish) {
  const pack = (f: Finish) => new Vector4(f.roughness, f.metalness, f.flake, f.weave)
  const uniforms = {
    uPaintNew: { value: new Color(finish.color) },
    uPaintOld: { value: new Color(finish.color) },
    uFinishNew: { value: pack(finish) },
    uFinishOld: { value: pack(finish) },
    uWipe: { value: 1 },
    uClay: { value: 0 }
  }
  const material = lightByStage(
    new MeshPhysicalMaterial({
      roughness: 0.4,
      metalness: 0.4,
      clearcoat: 1,
      clearcoatRoughness: 0.035
    }),
    rig,
    {
      key: 'paint',
      uniforms,
      vertexDeclarations: 'uniform vec4 uFinishNew;',
      soft: {
        roughness: 'uFinishNew.x',
        tone: '1.0 + sparkle.x * 5.0',
        when: 'finish.w < 0.01'
      },
      lacquer: 'mix(mix(0.035, 0.3, finish.w), 0.16, clay)',
      declarations: `
        uniform vec3 uPaintNew;
        uniform vec3 uPaintOld;
        uniform vec4 uFinishNew;
        uniform vec4 uFinishOld;
        uniform float uWipe;
        uniform float uClay;
        #define WEAVE_DEPTH 0.42
        #define TOW 0.0062`,
      surface: `
        broad = 1.0;
        float sweep = (vCar.z + vCar.y * 0.9 + 2.5) / 5.9;
        float fresh = (1.0 - smoothstep(uWipe - 0.004, uWipe + 0.004, sweep));
        vec4 finish = mix(uFinishOld, uFinishNew, fresh);
        diffuseColor.rgb = mix(uPaintOld, uPaintNew, fresh);
        roughnessFactor = finish.x;
        metalnessFactor = finish.y;
        float clayEdge = uClay * 1.12 - 0.06 - ghostSweep(vCar);
        float clay = step(0.0005, uClay) * smoothstep(-0.002, 0.002, clayEdge);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.075, 0.077, 0.081), clay);
        roughnessFactor = mix(roughnessFactor, 0.46, clay);
        metalnessFactor = mix(metalnessFactor, 0.35, clay);
        finish.w *= 1.0 - clay;
        totalEmissiveRadiance += vec3(1.0, 0.3, 0.03) * 6.0 * exp(-abs(clayEdge) * 90.0) * step(0.001, uClay) * step(uClay, 0.999);
        vec3 sparkle = flake(vCar, 0.0007) * finish.z * 0.7 * (1.0 - clay);
        if (finish.w > 0.01) ${WEAVE_SURFACE}
        float running = smoothstep(0.0, 0.02, uWipe) * (1.0 - smoothstep(0.98, 1.0, uWipe));
        totalEmissiveRadiance += vec3(1.0, 0.3, 0.04) * 5.0 * running * exp(-sq((sweep - uWipe) / 0.006));`
    }
  )
  function change(next: Finish) {
    uniforms.uPaintOld.value.copy(uniforms.uPaintNew.value)
    uniforms.uFinishOld.value.copy(uniforms.uFinishNew.value)
    uniforms.uPaintNew.value.set(next.color)
    uniforms.uFinishNew.value.copy(pack(next))
  }
  return { material, uniforms, change }
}

export type Paint = ReturnType<typeof createPaint>

export const createCarbon = (rig: Rig, layer: Layer = 'exterior') =>
  lightByStage(
    new MeshPhysicalMaterial({
      color: '#1a1a1b',
      roughness: 0.42,
      metalness: 0.25,
      clearcoat: 0.85,
      clearcoatRoughness: 0.09,
      side: DoubleSide
    }),
    rig,
    {
      key: 'carbon',
      layer,
      declarations: `#define WEAVE_DEPTH 0.42\n#define TOW ${layer === 'interior' ? '0.0028' : '0.0062'}`,
      surface: WEAVE_SURFACE
    }
  )

type Unit = Pick<Mesh, 'scale' | 'position'>

const metres = ({ scale, position }: Unit) => ({
  uUnit: { value: new Vector4(...position.toArray(), scale.x) }
})

export const createRubber = (rig: Rig, unit: Unit, lettering: Texture) =>
  lightByStage(new MeshPhysicalMaterial({ color: '#0e0e0e', roughness: 0.7 }), rig, {
    key: 'rubber',
    layer: 'wheels',
    soft: { roughness: '0.7' },
    uniforms: { uLettering: { value: lettering }, ...metres(unit) },
    vertexDeclarations: 'uniform vec4 uUnit;\nvarying vec3 vPart;\nvarying float vHand;',
    vertex:
      'vPart = position * uUnit.w + uUnit.xyz;\nvHand = sign(determinant(mat3(modelMatrix)));',
    declarations: 'varying vec3 vPart;\nvarying float vHand;\nuniform sampler2D uLettering;',
    surface: `
      float reach = length(vPart.yz);
      float turned = atan(vPart.y, vPart.z * vHand) / 3.14159265;
      float still = 1.0 - smoothstep(0.08, 0.4, uStreak);
      vec2 band = vec2(fract(turned), (reach - 0.29) / 0.044);
      float onWall = step(0.1, abs(vPart.x)) * step(0.0, band.y) * step(band.y, 1.0);
      vec2 around = vec2(vPart.z, -vPart.y) * vHand / (reach * reach * 3.14159265);
      vec2 across = vec2(dot(dFdx(vPart.yz), around), dFdx(band.y));
      vec2 down = vec2(dot(dFdy(vPart.yz), around), dFdy(band.y));
      vec2 ink = textureGrad(uLettering, band, across, down).rg * onWall;
      ink = mix(vec2(0.2, 0.3) * onWall * softBox(band.y - 0.5, 0.36, 0.1), ink, still);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.66, 0.65, 0.62), ink.r * 0.85);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0, 0.1, 0.0), ink.g * 0.9);
      float cut = turned * 38.0 + abs(vPart.x) * 7.0;
      float width = fwidth(cut);
      float sipe = (1.0 - smoothstep(0.05, 0.08 + width, abs(fract(cut) - 0.5))) * step(0.3465, reach) * (1.0 - smoothstep(0.3, 0.8, width)) * still;
      diffuseColor.rgb *= 1.0 - 0.75 * sipe;`
  })

export const createVeil = (rig: Rig, unit: Unit) =>
  new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: CustomBlending,
    blendSrc: OneFactor,
    blendDst: OneMinusSrcAlphaFactor,
    side: DoubleSide,
    uniforms: { ...rig.uniforms, ...metres(unit), uVeil: { value: 0 } },
    vertexShader: `
      uniform vec4 uUnit;
      varying float vReach;
      varying vec3 vLight;
      varying vec3 vShine;
      ${LIGHT_GLSL}
      void main() {
        vec3 part = position * uUnit.w + uUnit.xyz;
        vec4 world = modelMatrix * vec4(position, 1.0);
        mat3 turn = mat3(modelMatrix);
        vec3 out_ = normalize(turn * vec3(1.0, 0.0, 0.0));
        vec3 radial = normalize(turn * vec3(0.0, part.yz));
        vec3 eye = normalize(world.xyz - cameraPosition);
        vReach = length(part.yz);
        vLight = stageIrradiance(world.xyz, out_);
        vShine = vec3(0.0);
        for (int k = -2; k <= 2; k++) {
          vec3 n = normalize(out_ + cross(out_, radial) * float(k) * 0.42);
          vShine += airLight(world.xyz, normalize(reflect(eye, n) + vec3(0.0, 0.05, 0.0)), 0.3) * 0.2;
        }
        gl_Position = projectionMatrix * viewMatrix * world;
      }`,
    fragmentShader: `
      varying float vReach;
      varying vec3 vLight;
      varying vec3 vShine;
      uniform float uVeil;
      void main() {
        float lip = smoothstep(0.236, 0.262, vReach);
        float spokes = mix(0.9, 0.46, smoothstep(0.05, 0.18, vReach)) + 0.3 * lip;
        vec3 metal = vec3(0.075, 0.0755, 0.078) * vLight * 0.318 + vShine * vec3(0.085, 0.0855, 0.088);
        gl_FragColor = vec4(metal * (0.7 + 0.9 * lip), 1.0) * spokes * uVeil;
      }`
  })

export const createGlass = (rig: Rig) => {
  const uniforms = { uOpen: { value: 0 }, uInside: { value: 0 } }
  const material = lightByStage(
    new MeshPhysicalMaterial({
      color: '#000000',
      roughness: 0.03,
      metalness: 0,
      ior: 1.62,
      transparent: true,
      side: DoubleSide
    }),
    rig,
    {
      key: 'glass',
      openness: 0.35,
      uniforms,
      declarations: 'uniform float uOpen;\nuniform float uInside;',
      output: `
        float facing = saturate(dot(normal, normalize(vViewPosition)));
        float tint = gl_FrontFacing ? mix(0.95, 0.74, smoothstep(0.25, 0.8, facing)) : mix(0.36, 0.05, facing);
        tint = mix(tint, 0.3 + 0.5 * pow(1.0 - facing, 3.0), uOpen);
        gl_FragColor = vec4(outgoingLight, tint) * mix(1.0, 0.12, uInside);`
    }
  )
  material.blending = CustomBlending
  material.blendSrc = OneFactor
  material.blendDst = OneMinusSrcAlphaFactor
  material.depthWrite = false
  return { material, uniforms }
}

export const createPlain = (
  rig: Rig,
  parameters: MeshPhysicalMaterialParameters,
  layer: Layer = 'exterior'
) => {
  const { roughness = 1 } = parameters
  const isSoft = roughness >= 0.4
  return lightByStage(new MeshPhysicalMaterial(parameters), rig, {
    key: isSoft ? `soft ${roughness}` : 'plain',
    layer,
    ...(isSoft ? { soft: { roughness: roughness.toFixed(3) } } : {})
  })
}

export const createSpotlit = (
  rig: Rig,
  parameters: MeshPhysicalMaterialParameters,
  layer: Layer,
  uLit: IUniform<number>
) =>
  lightByStage(new MeshPhysicalMaterial(parameters), rig, {
    key: 'spotlit',
    layer,
    uniforms: { uLit },
    declarations: 'uniform float uLit;',
    surface: `
      vec3 facingUp = normalize((vec4(normal, 0.0) * viewMatrix).xyz);
      float spot = max(dot(facingUp, vec3(0.55, 0.62, 0.56)), 0.0);
      float hue = diffuseColor.r - diffuseColor.b;
      totalEmissiveRadiance += diffuseColor.rgb * uLit * mix(0.12 + 1.5 * spot * spot, 2.6, smoothstep(0.4, 0.7, hue));`
  })

export interface Textile {
  color: string
  roughness: number
  kind: 'suede' | 'leather' | 'knit'
}

const TEXTILE_KIND: Record<Textile['kind'], number> = { suede: 0, leather: 1, knit: 2 }

export function createTextile(rig: Rig, textile: Textile) {
  const uniforms = {
    uTextile: { value: new Color(textile.color) },
    uTextileRough: { value: textile.roughness },
    uTextileKind: { value: TEXTILE_KIND[textile.kind] }
  }
  const sew = (layer: Layer) =>
    lightByStage(
      new MeshPhysicalMaterial({ roughness: 0.9, sheen: 0.35, sheenRoughness: 0.5 }),
      rig,
      {
        key: 'textile',
        layer,
        soft: { roughness: 'uTextileRough' },
        vertexDeclarations: 'uniform float uTextileRough;',
        uniforms,
        declarations: `
      uniform vec3 uTextile;
      uniform float uTextileRough;
      uniform float uTextileKind;`,
        surface: `
      vec2 cloth = dominantPlane(vCar, toLocal(transformDirectionByInverseViewMatrix(normal, viewMatrix)));
      float fine = (1.0 - smoothstep(0.0007, 0.004, max(fwidth(cloth.x), fwidth(cloth.y))));
      float h0 = textileHeight(cloth, uTextileKind);
      float hx = textileHeight(cloth + vec2(0.0005, 0.0), uTextileKind) - h0;
      float hy = textileHeight(cloth + vec2(0.0, 0.0005), uTextileKind) - h0;
      vec3 crossed = normalize(cross(normal, abs(normal.y) > 0.9 ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 1.0, 0.0)));
      vec3 upward = cross(crossed, normal);
      float bump = uTextileKind < 0.5 ? 0.35 : uTextileKind < 1.5 ? 0.42 : 0.7;
      normal = normalize(normal - (crossed * hx + upward * hy) * bump * fine);
      diffuseColor.rgb = uTextile * mix(1.0, 0.72 + 0.5 * h0, 0.35 + 0.5 * fine);
      roughnessFactor = uTextileRough;`
      }
    )
  function change(next: Textile) {
    uniforms.uTextile.value.set(next.color)
    uniforms.uTextileRough.value = next.roughness
    uniforms.uTextileKind.value = TEXTILE_KIND[next.kind]
  }
  return { material: sew('interior'), seat: sew('seat'), change }
}

export function createGhost(rig: Rig) {
  return new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    side: DoubleSide,
    uniforms: rig.uniforms,
    vertexShader: `
      uniform mat4 uCarInverse;
      varying vec3 vCar;
      varying vec3 vView;
      varying vec3 vNormalView;
      void main() {
        vec4 world = modelMatrix * vec4(position, 1.0);
        vCar = (uCarInverse * world).xyz;
        vec4 view = viewMatrix * world;
        vView = view.xyz;
        vNormalView = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * view;
      }`,
    fragmentShader: `
      varying vec3 vCar;
      varying vec3 vView;
      varying vec3 vNormalView;
      uniform float uGhost;
      uniform float uIsolate;
      float ring(float value, float pitch) {
        float q = value / pitch;
        float width = fwidth(q);
        return (1.0 - smoothstep(0.0, width * 1.4, abs(fract(q - 0.5) - 0.5))) * (1.0 - smoothstep(0.15, 0.5, width));
      }
      void main() {
        float sweep = (2.5 - vCar.z + vCar.y * 0.8) / 5.9;
        float reveal = smoothstep(0.0, 0.04, uGhost * 1.12 - 0.06 - sweep);
        float facing = abs(dot(normalize(vNormalView), normalize(vView)));
        float rim = pow(max(1.0 - facing, 0.0), 3.5);
        float sections = ring(vCar.z, 0.2) * 0.075 + ring(vCar.y, 0.1) * 0.03;
        vec3 color = vec3(0.95, 0.94, 0.92) * (rim * 0.26 + sections * (0.5 + rim * 1.5));
        float kept = 1.0 - smoothstep(-0.12, 0.0, length(vCar - vec3(${OPENED_MOTOR.join(', ')})) - mix(5.4, -0.1, uIsolate));
        gl_FragColor = vec4(color * reveal * mix(1.0, kept, step(0.0005, uIsolate)), 1.0);
      }`
  })
}

export function createLampGlow(color: Color, segments: number, from: number, span: number) {
  return new ShaderMaterial({
    side: DoubleSide,
    uniforms: {
      uColor: { value: color },
      uLevel: { value: 1 },
      uShade: { value: 0 },
      uBoot: { value: 1 },
      uSegments: { value: segments },
      uFrom: { value: from },
      uSpan: { value: span },
      uCarInverse: { value: null }
    },
    vertexShader: `
      uniform mat4 uCarInverse;
      varying float vAlong;
      uniform float uFrom;
      uniform float uSpan;
      void main() {
        vec4 world = modelMatrix * vec4(position, 1.0);
        vAlong = (abs((uCarInverse * world).x) - uFrom) / uSpan;
        gl_Position = projectionMatrix * viewMatrix * world;
      }`,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uLevel;
      uniform float uShade;
      uniform float uBoot;
      uniform float uSegments;
      varying float vAlong;
      void main() {
        float q = vAlong * uSegments;
        float cell = fract(q);
        float width = fwidth(q);
        float gap = smoothstep(0.0, 0.1 + width, cell) * (1.0 - smoothstep(0.9 - width, 1.0, cell));
        gap = mix(gap, 0.86, smoothstep(0.15, 0.6, width));
        float index = (floor(q) + 0.5) / uSegments;
        float lit = smoothstep(index - 0.02, index + 0.02, uBoot * 1.05);
        float edge = 1.0 + 2.2 * exp(-9.0 * 9.0 * (index - uBoot * 1.05) * (index - uBoot * 1.05)) * step(uBoot, 0.995);
        gl_FragColor = vec4(uColor * (uLevel * lit * edge * mix(0.12, 1.0, gap)) + uColor / uColor.r * uShade * mix(0.3, 1.0, gap), 1.0);
      }`
  })
}
