import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js'
import {
  HalfFloatType,
  LinearFilter,
  RGBFormat,
  ShaderMaterial,
  UnsignedInt101111Type,
  Vector2,
  Vector4,
  WebGLRenderTarget,
  type PerspectiveCamera,
  type RenderTargetOptions,
  type Scene,
  type Texture,
  type WebGLRenderer
} from 'three'

const LEVELS = 5
const GLOW_ROWS = 600

const VERTEX = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }`

const pass = (fragmentShader: string, uniforms: ShaderMaterial['uniforms']) =>
  new FullScreenQuad(
    new ShaderMaterial({
      vertexShader: VERTEX,
      fragmentShader,
      uniforms,
      depthTest: false,
      depthWrite: false
    })
  )

const target = (options: RenderTargetOptions = {}) =>
  new WebGLRenderTarget(4, 4, {
    type: HalfFloatType,
    minFilter: LinearFilter,
    magFilter: LinearFilter,
    depthBuffer: false,
    ...options
  })

export function createPost(renderer: WebGLRenderer, samples: number) {
  const scene = target({
    samples,
    depthBuffer: true,
    resolveDepthBuffer: false,
    ...(renderer.extensions.has('EXT_color_buffer_float') && {
      type: UnsignedInt101111Type,
      format: RGBFormat
    })
  })
  const down = Array.from({ length: LEVELS }, () => target())
  const up = Array.from({ length: LEVELS - 1 }, () => target())
  const streaks = [target(), target()]

  const used = { share: { value: new Vector2(1, 1) }, last: { value: new Vector2(1, 1) } }

  const downUniforms: {
    uSource: { value: Texture | null }
    uTexel: { value: Vector2 }
    uFirst: { value: number }
    uShare: { value: Vector2 }
    uLast: { value: Vector2 }
  } = {
    uSource: { value: null },
    uTexel: { value: new Vector2() },
    uFirst: { value: 0 },
    uShare: used.share,
    uLast: used.last
  }
  const downPass = pass(
    `
    varying vec2 vUv;
    uniform sampler2D uSource;
    uniform vec2 uTexel;
    uniform vec2 uShare;
    uniform vec2 uLast;
    uniform float uFirst;
    vec3 tap(vec2 offset) {
      vec2 at = vUv + offset * uTexel;
      if (uFirst < 0.5) return texture2D(uSource, at).rgb;
      vec3 c = min(texture2D(uSource, min(at * uShare, uLast)).rgb, vec3(60.0));
      float peak = max(c.r, max(c.g, c.b));
      return c * smoothstep(0.75, 1.9, peak) / (1.0 + peak * 0.06);
    }
    void main() {
      vec3 sum = tap(vec2(0.0)) * 0.5;
      sum += (tap(vec2(1.0)) + tap(vec2(-1.0)) + tap(vec2(1.0, -1.0)) + tap(vec2(-1.0, 1.0))) * 0.125;
      gl_FragColor = vec4(sum, 1.0);
    }`,
    downUniforms
  )

  const upUniforms: {
    uSource: { value: Texture | null }
    uBase: { value: Texture | null }
    uTexel: { value: Vector2 }
    uSpread: { value: number }
  } = {
    uSource: { value: null },
    uBase: { value: null },
    uTexel: { value: new Vector2() },
    uSpread: { value: 0.72 }
  }
  const upPass = pass(
    `
    varying vec2 vUv;
    uniform sampler2D uSource;
    uniform sampler2D uBase;
    uniform vec2 uTexel;
    uniform float uSpread;
    vec3 tap(vec2 offset) { return texture2D(uSource, vUv + offset * uTexel).rgb; }
    void main() {
      vec3 sum = (tap(vec2(-2.0, 0.0)) + tap(vec2(2.0, 0.0)) + tap(vec2(0.0, 2.0)) + tap(vec2(0.0, -2.0))) / 12.0;
      sum += (tap(vec2(-1.0, 1.0)) + tap(vec2(1.0)) + tap(vec2(1.0, -1.0)) + tap(vec2(-1.0))) / 6.0;
      gl_FragColor = vec4(mix(texture2D(uBase, vUv).rgb, sum, uSpread), 1.0);
    }`,
    upUniforms
  )

  const streakUniforms: { uSource: { value: Texture | null }; uStep: { value: number } } = {
    uSource: { value: null },
    uStep: { value: 0 }
  }
  const streakPass = pass(
    `
    varying vec2 vUv;
    uniform sampler2D uSource;
    uniform float uStep;
    void main() {
      vec3 sum = vec3(0.0);
      float total = 0.0;
      for (int i = -7; i <= 7; i++) {
        float w = exp(-abs(float(i)) * 0.34);
        sum += texture2D(uSource, vUv + vec2(float(i) * uStep, 0.0)).rgb * w;
        total += w;
      }
      gl_FragColor = vec4(sum / total, 1.0);
    }`,
    streakUniforms
  )

  const finalUniforms = {
    uScene: { value: scene.texture },
    uShare: used.share,
    uLast: used.last,
    uBloom: { value: up[0]?.texture ?? null },
    uStreaks: { value: streaks[1]?.texture ?? null },
    uRush: { value: 0 },
    uTime: { value: 0 },
    uAspect: { value: 1 },
    uFade: { value: 1 },
    uScrim: { value: new Vector4() },
    uMatte: { value: new Vector2(0, 1) },
    uWords: { value: 0 },
    uBench: { value: new Vector2(0, 0.1) },
    uAside: { value: 0 },
    uLogo: { value: new Vector2(0.1, 0.1) },
    uDaylight: { value: 0 }
  }
  const finalPass = pass(
    `
    varying vec2 vUv;
    uniform sampler2D uScene;
    uniform vec2 uShare;
    uniform vec2 uLast;
    uniform sampler2D uBloom;
    uniform sampler2D uStreaks;
    uniform float uRush;
    uniform float uTime;
    uniform float uAspect;
    uniform float uFade;
    uniform vec4 uScrim;
    uniform vec2 uMatte;
    uniform float uWords;
    uniform vec2 uBench;
    uniform float uAside;
    uniform vec2 uLogo;
    uniform float uDaylight;

    vec3 sceneAt(vec2 uv) { return texture2D(uScene, min(uv * uShare, uLast)).rgb; }
    vec4 weighed(vec3 c) { return vec4(c, 1.0) / (1.0 + max(c.r, max(c.g, c.b))); }
    float grain(vec2 p) {
      vec3 q = fract(vec3(p.xyx) * 0.1031);
      q += dot(q, q.yzx + 33.33);
      return fract((q.x + q.y) * q.z);
    }
    vec3 develop(vec3 c) {
      float least = min(c.r, min(c.g, c.b));
      c = max(c + (c - dot(c, vec3(0.2126, 0.7152, 0.0722))) * 0.18, least * 0.6);
      c.g += max(c.r - 0.5, 0.0) * 0.05 * (1.0 - least / max(c.r, 1e-4));
      float floorLight = min(c.r, min(c.g, c.b));
      c -= floorLight < 0.08 ? floorLight - 6.25 * floorLight * floorLight : 0.04;
      float peak = max(c.r, max(c.g, c.b));
      if (peak < 0.62) return max(c, 0.0);
      float held = 1.0 - 0.1444 / (peak + 0.38 - 0.62);
      float pure = 1.0 - floorLight / peak;
      c *= held / peak;
      return mix(c, vec3(held), (1.0 - 1.0 / (0.11 * (peak - held) + 1.0)) * (1.0 - 0.9 * pure * pure));
    }
    void main() {
      vec2 centred = vUv - 0.5;
      float radius = dot(centred * vec2(uAspect, 1.0), centred * vec2(uAspect, 1.0));
      vec2 split = centred * min(radius, 1.0) * min(1.0, 1.8 / uAspect) * (0.0016 + uRush * 0.007);
      vec3 color = vec3(sceneAt(vUv - split).r, sceneAt(vUv).g, sceneAt(vUv + split).b);
      if (uRush > 0.01) {
        vec4 sum = weighed(color);
        float jitter = grain(gl_FragCoord.xy);
        for (int i = 1; i <= 7; i++) {
          float k = (float(i) + jitter) / 7.0;
          sum += weighed(sceneAt(vUv - centred * k * uRush * 0.075 * smoothstep(0.05, 0.5, radius)));
        }
        color = mix(color, sum.rgb / sum.a, smoothstep(0.04, 0.24, radius));
      }
      color += texture2D(uBloom, vUv).rgb * 0.34 + texture2D(uStreaks, vUv).rgb * vec3(0.16, 0.17, 0.2);
      color *= 1.0 - smoothstep(0.12, 0.95, radius) * 0.55 * (1.0 - 0.7 * uDaylight);
      float wide = smoothstep(0.8, 1.4, uAspect);
      float left = 1.0 - smoothstep(mix(1.0, 0.16, wide), mix(2.0, 0.62, wide), vUv.x);
      float level = 1.0 - (1.0 - vUv.y - uMatte.x) / uMatte.y;
      float low = 1.0 - smoothstep(mix(uWords - 0.083, 0.16, wide), mix(uWords + 0.077, 0.56, wide), level);
      float bench = 1.0 - smoothstep(uBench.x, uBench.y, level);
      float aside = 1.0 - smoothstep(uAside - 0.04, uAside + 0.14, vUv.x);
      float reading = max(left * uScrim.x * low, aside * uScrim.y);
      float header = 0.45 * smoothstep(0.84, 1.0, level);
      float shadow = (1.0 - 0.9 * (1.0 - smoothstep(0.08, 0.21, level))) * (1.0 - header);
      shadow *= (1.0 - 0.9 * smoothstep(0.0, 0.85, reading)) * (1.0 - 0.86 * uScrim.z * bench);
      color = develop(color) * mix(shadow, 1.0, uDaylight);
      vec2 logo = 1.0 - smoothstep(uLogo, 3.0 * uLogo, vec2(vUv.x, 1.0 - vUv.y));
      float glare = max(0.0, 1.0 - 0.18 / max(dot(color, vec3(0.2126, 0.7152, 0.0722)), 1e-4));
      color *= 1.0 - logo.x * logo.y * uScrim.w * (1.0 - uDaylight) * glare;
      color = pow(color, vec3(1.0 / 2.2));
      color = mix(color, color * color * (3.0 - 2.0 * color), 0.18);
      float dust = grain(gl_FragCoord.xy + fract(uTime) * 311.7) - 0.5;
      color += dust * 0.032 * (1.0 - color);
      gl_FragColor = vec4(color * uFade, 1.0);
    }`,
    finalUniforms
  )

  function resize(width: number, height: number) {
    scene.setSize(width, height)
    const unit = GLOW_ROWS / Math.min(width, height)
    const [w, h] = [width * unit, height * unit]
    down.forEach((t, i) => t.setSize(Math.max(2, w >> (i + 1)), Math.max(2, h >> (i + 1))))
    up.forEach((t, i) => t.setSize(Math.max(2, w >> (i + 1)), Math.max(2, h >> (i + 1))))
    for (const t of streaks) t.setSize(Math.max(2, w >> 3), Math.max(2, h >> 2))
    finalUniforms.uAspect.value = width / height
  }

  function fill(share: number) {
    const [w, h] = [Math.ceil(scene.width * share), Math.ceil(scene.height * share)]
    scene.viewport.set(0, 0, w, h)
    used.share.value.set(w / scene.width, h / scene.height)
    used.last.value.set((w - 0.5) / scene.width, (h - 0.5) / scene.height)
    return h
  }

  function render(world: Scene, camera: PerspectiveCamera) {
    renderer.setRenderTarget(scene)
    renderer.setClearColor(0x000000, 1)
    renderer.clear()
    renderer.render(world, camera)

    let source = scene
    down.forEach((t, i) => {
      downUniforms.uSource.value = source.texture
      downUniforms.uTexel.value.set(0.5 / t.width, 0.5 / t.height)
      downUniforms.uFirst.value = i === 0 ? 1 : 0
      renderer.setRenderTarget(t)
      downPass.render(renderer)
      source = t
    })
    for (let i = LEVELS - 2; i >= 0; i--) {
      const base = down[i]
      const output = up[i]
      if (!base || !output) continue
      upUniforms.uSource.value = source.texture
      upUniforms.uBase.value = base.texture
      upUniforms.uTexel.value.set(1 / source.width, 1 / source.height)
      renderer.setRenderTarget(output)
      upPass.render(renderer)
      source = output
    }
    let streakSource = down[1]
    streaks.forEach((t, i) => {
      if (!streakSource) return
      streakUniforms.uSource.value = streakSource.texture
      streakUniforms.uStep.value = i === 0 ? 0.0035 : 0.021
      renderer.setRenderTarget(t)
      streakPass.render(renderer)
      streakSource = t
    })
    renderer.setRenderTarget(null)
    finalPass.render(renderer)
  }

  return {
    target: scene,
    render,
    resize,
    fill,
    uniforms: finalUniforms,
    dispose: () => {
      for (const t of [scene, ...down, ...up, ...streaks]) t.dispose()
    }
  }
}
