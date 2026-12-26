import {
  HalfFloatType,
  LinearFilter,
  LinearMipmapLinearFilter,
  Matrix4,
  Mesh,
  PerspectiveCamera,
  ShaderMaterial,
  Vector3,
  WebGLRenderTarget,
  type Scene,
  type Texture,
  type WebGLRenderer
} from 'three'
import { OPENED_MOTOR } from '../../shared/lib/anatomy'
import { CAR_LAYER } from './car'
import { createGroundPlane, CRUST_REACH, CRUST_TILE } from './ground'
import type { Rig } from './rig'
import { LIGHT_GLSL } from './shaders/light'
import { SHADOW_GLSL, type SunShadow } from './shadow'
import { OUTDOORS } from './state'

const BIAS = new Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1)

export function createFloor(
  rig: Rig,
  markings: Texture,
  crust: WebGLRenderTarget,
  shadow: SunShadow
) {
  const target = new WebGLRenderTarget(4, 4, {
    type: HalfFloatType,
    minFilter: LinearMipmapLinearFilter,
    magFilter: LinearFilter,
    generateMipmaps: true
  })
  const mirror = new PerspectiveCamera()
  mirror.layers.set(CAR_LAYER)
  const mirrorMatrix = new Matrix4()

  const material = new ShaderMaterial({
    uniforms: {
      ...rig.uniforms,
      uMirror: { value: target.texture },
      uMirrorMatrix: { value: mirrorMatrix },
      uMarkings: { value: markings },
      uCrust: { value: crust.texture },
      uShadow: { value: shadow.target.texture },
      uShadowMatrix: { value: shadow.matrix },
      uMarkingLevel: { value: 1 }
    },
    vertexShader: `
      varying vec3 vWorld;
      varying vec3 vLight;
      ${LIGHT_GLSL}
      void main() {
        vec4 world = modelMatrix * vec4(position, 1.0);
        vWorld = world.xyz;
        vLight = stageIrradiance(vWorld, vec3(0.0, 1.0, 0.0));
        gl_Position = projectionMatrix * viewMatrix * world;
      }`,
    fragmentShader: `
      varying vec3 vWorld;
      varying vec3 vLight;
      uniform sampler2D uMirror;
      uniform sampler2D uCrust;
      uniform mat4 uMirrorMatrix;
      uniform sampler2D uMarkings;
      uniform float uMarkingLevel;
      uniform float uRoad;
      ${LIGHT_GLSL}
      ${SHADOW_GLSL}

      vec4 mirrored(vec3 world, float rough) {
        vec4 clip = uMirrorMatrix * vec4(world, 1.0);
        vec2 uv = clip.xy / clip.w;
        vec2 frame = smoothstep(vec2(0.0), vec2(0.03), uv) * (1.0 - smoothstep(vec2(0.97), vec2(1.0), uv));
        float away = length(world.xz - vec2(clamp(world.x, -0.9, 0.9), clamp(world.z, -2.2, 2.3)));
        float lod = min(rough * 7.0 + away * 0.6, 5.6);
        vec4 sum = vec4(0.0);
        float total = 0.0;
        float turn = hash12(gl_FragCoord.xy) * 6.283;
        for (int i = 0; i < 8; i++) {
          float a = turn + float(i) * 2.4;
          vec2 offset = vec2(cos(a), sin(a) * 1.8) * sqrt((float(i) + 0.5) / 8.0) * exp2(lod) * 0.0038;
          vec4 seen = textureLod(uMirror, uv + offset, lod);
          float weight = 1.0 / (1.0 + max(seen.r, max(seen.g, seen.b)));
          sum += seen * weight;
          total += weight;
        }
        return sum / total * frame.x * frame.y * (1.0 - smoothstep(2.0, 5.0, away));
      }

      vec3 hallFloor(vec3 eye, float shade) {
        vec2 ground = vWorld.xz + vec2(0.0, uTravel);
        float smear = clamp(uStreak * 1.5, 0.0, 1.0);
        float stain = mix(fbm(ground * vec2(0.55, 0.4)), fbm(vec2(ground.x * 2.4, 3.0)), smear);
        float rough = mix(0.29, 0.35, stain);
        float fresnel = 0.045 + 0.955 * pow(1.0 - clamp(-eye.y, 0.0, 1.0), 5.0);
        float swell = noise2(ground * vec2(1.6, 0.9)) - 0.5;
        vec3 up = normalize(vec3(swell * 0.0035, 1.0, (stain - 0.5) * 0.003) * vec3(1.0 - smear, 1.0, 1.0 - smear));
        slim = 0.3;
        vec3 above = airLight(vWorld, reflect(eye, up), rough * rough * 1.2) * mix(0.35, 1.0, shade);
        slim = 1.0;
        vec4 car = mirrored(vWorld, rough);
        above = above * (1.0 - car.a) + car.rgb;

        vec3 albedo = mix(vec3(mix(0.026, 0.046, stain)), vec3(mix(0.018, 0.034, stain)), uTunnel);
        vec2 sheet = vec2(vWorld.x / 9.0 + 0.5, 0.5 - vWorld.z / 9.0);
        float inside = step(0.0, sheet.x) * step(sheet.x, 1.0) * step(0.0, sheet.y) * step(sheet.y, 1.0);
        vec2 marks = texture2D(uMarkings, sheet).rg * inside * uMarkingLevel;
        albedo = mix(albedo, vec3(0.62, 0.6, 0.57), marks.r * 0.8);
        albedo = mix(albedo, vec3(0.9, 0.08, 0.0), marks.g * 0.9);
        albedo = mix(albedo, vec3(0.7), softBox(abs(vWorld.x) - 3.4, 0.07, 0.02) * uTunnel);

        float work = workLight(vWorld.z);
        albedo = mix(albedo, vec3(0.68, 0.675, 0.655), work);
        vec2 below = (vWorld.xz - vec2(${OPENED_MOTOR[0]}, ${OPENED_MOTOR[2]})) / vec2(0.62, 0.2);
        shade *= 1.0 - 0.5 * uIsolate * exp(-dot(below, below));

        vec3 light = vLight * shade * 0.318 + lampPool(vWorld) * 1.5;
        return albedo * light + above * fresnel * (1.0 - 0.6 * work);
      }

      vec4 crustAt(vec2 ground) {
        vec3 plate = texture2D(uCrust, ground / ${CRUST_TILE.toFixed(1)}).rgb;
        return vec4(plate.gb * 2.0 - 1.0, plate.r * ${CRUST_REACH.toFixed(1)}, 0.0);
      }

      vec3 saltFlat(vec3 eye, float distance, float shade) {
        vec2 ground = vWorld.xz + vec2(0.0, uRoad);
        vec2 toSun = normalize(SUN.xz);
        float footprint = max(fwidth(ground.x), fwidth(ground.y));
        float near = 1.0 - smoothstep(0.05, 0.4, footprint);
        float fine = 1.0 - smoothstep(0.004, 0.05, footprint);
        float wheel = abs(vWorld.x) - 0.84;
        float track = softBox(wheel, 0.13, 0.03) * (1.0 - smoothstep(0.6, 1.4, vWorld.z)) * smoothstep(-90.0, -2.0, vWorld.z);

        vec4 here = crustAt(ground);
        float wide = 0.045 + 0.05 * noise2(ground * 1.7);
        float rise = exp(-sq(here.z / wide)) * near * (1.0 - 0.85 * track);
        float hidden = 0.0;
        for (int i = 1; i <= 3; i++) {
          float reach = float(i) * 0.085;
          hidden = max(hidden, exp(-sq(crustAt(ground + toSun * reach).z / wide)) * (1.0 - float(i) * 0.24));
        }
        hidden *= near * (1.0 - rise) * (1.0 - 0.85 * track);

        vec2 grit = (vec2(noise2(ground * 61.0), noise2(ground.yx * 47.0 + 5.0)) - 0.5) * fine;
        vec2 dune = vec2(noise2(ground * 2.3) - 0.5, noise2(ground.yx * 2.1 + 9.0) - 0.5) * 0.09;
        vec3 n = normalize(vec3(-here.xy * rise * 0.55 + grit * 0.32 + dune, 1.0).xzy);

        float open = sunShade(vWorld) * (1.0 - 0.8 * hidden);
        vec3 light = vLight - SUN_LIGHT * SUN.y + SUN_LIGHT * max(dot(n, SUN), 0.0) * open * 1.25;
        light *= mix(0.25, 1.0, shade);
        vec3 albedo = vec3(0.8, 0.79, 0.785) * mix(0.84, 1.06, fbm(ground * 0.43)) * (1.0 + 0.24 * grit.x);
        albedo *= 1.0 - 0.2 * track * (0.7 + 0.6 * noise2(vec2(ground.x * 30.0, ground.y * 2.0)));

        float facing = clamp(-eye.y, 0.0, 1.0);
        float sheen = 0.5 * pow(1.0 - facing, 7.0);
        vec3 bounce = reflect(eye, normalize(mix(vec3(0.0, 1.0, 0.0), n, 0.4)));
        bounce.y = abs(bounce.y);
        return albedo * (light * 0.318 + lampPool(vWorld) * 0.35) + skyLight(bounce, 0.22) * sheen * mix(0.3, 1.0, shade);
      }

      void main() {
        vec3 eye = normalize(vWorld - cameraPosition);
        float distance = length(vWorld - cameraPosition);
        float shade = groundShade(vWorld);
        float outside = uExit > 200.0 ? 0.0 : uExit < ${(OUTDOORS + 1).toFixed(1)} ? 1.0 : max(smoothstep(-0.05, 0.05, vWorld.z - uExit), step(8.1, abs(vWorld.x)));
        vec3 color;
        if (outside < 0.5) {
          color = hallFloor(eye, shade);
          vec3 far = uExit > 200.0 || eye.z < 0.0 ? uHaze * 1.4 : mix(skyLight(vec3(eye.x, 0.01, eye.z), 0.1), uHaze * 1.4, smoothstep(0.0, 60.0, uExit - vWorld.z));
          color = mix(color, far, 1.0 - exp(-sq(distance * 0.026)));
        } else {
          color = saltFlat(eye, distance, shade);
          vec3 edge = horizonLight(normalize(eye.xz));
          color = mix(color, edge, 1.0 - exp(-sq(distance * 0.0058)));
        }
        gl_FragColor = vec4(color, 1.0);
      }`
  })
  const mesh = new Mesh(createGroundPlane(), material)
  mesh.frustumCulled = false
  mesh.renderOrder = 1

  const forward = new Vector3()
  const up = new Vector3()
  const look = new Vector3()

  function renderMirror(renderer: WebGLRenderer, scene: Scene, camera: PerspectiveCamera) {
    camera.getWorldDirection(forward)
    up.set(0, 1, 0).applyQuaternion(camera.quaternion)
    mirror.position.set(camera.position.x, -camera.position.y, camera.position.z)
    mirror.up.set(up.x, -up.y, up.z)
    look.set(
      camera.position.x + forward.x,
      -(camera.position.y + forward.y),
      camera.position.z + forward.z
    )
    mirror.lookAt(look)
    mirror.projectionMatrix.copy(camera.projectionMatrix)
    mirror.updateMatrixWorld()
    mirrorMatrix.copy(BIAS).multiply(mirror.projectionMatrix).multiply(mirror.matrixWorldInverse)
    renderer.setRenderTarget(target)
    renderer.setClearColor(0x000000, 0)
    renderer.clear()
    renderer.render(scene, mirror)
    renderer.setRenderTarget(null)
  }

  return {
    mesh,
    material,
    renderMirror,
    resize: (width: number, height: number) =>
      target.setSize(Math.max(4, width >> 2), Math.max(4, height >> 2)),
    dispose: () => {
      target.dispose()
      material.dispose()
      mesh.geometry.dispose()
    }
  }
}
