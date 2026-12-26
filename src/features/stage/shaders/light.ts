import { LAMPS } from '../../../shared/lib/anatomy'
import { NOISE_GLSL } from './noise'
import { SKY_GLSL } from './sky'

export const RECT_COUNT = 6

const vec3 = (point: number[]): string => `vec3(${point.map((v) => v.toFixed(3)).join(', ')})`

export const LIGHT_GLSL = `

#define RECTS ${RECT_COUNT}
#define PORTALS 12
#define SPACING 4.0
#define HALL 7.0
#define ROOF 5.0

uniform vec3 uRectAt[RECTS];
uniform vec3 uRectU[RECTS];
uniform vec3 uRectV[RECTS];
uniform vec3 uRectN[RECTS];
uniform vec2 uRectHalf[RECTS];
uniform vec3 uRectColor[RECTS];
uniform float uPortal[PORTALS];
uniform vec3 uPortalColor;
uniform vec3 uAccentLight;
uniform float uTravel;
uniform vec3 uFaded;
uniform float uMerged;
uniform float uStreak;
uniform float uTunnel;
uniform float uDaylight;
uniform float uExit;
uniform vec3 uHaze;
uniform sampler2D uGround;
uniform mat4 uCarInverse;
uniform float uLampGlow;
uniform float uTailGlow;
uniform float uIsolate;

${NOISE_GLSL}
${SKY_GLSL}

float ringLevel(float index) {
  float place = mod(index + 48.0, 8.0);
  if (place < 0.5) return 1.0;
  if (mod(place, 2.0) > 0.5) return 1.0 - uFaded.x;
  return 1.0 - (place > 3.5 && place < 4.5 ? uFaded.z : uFaded.y);
}

vec3 portalTint(float index) {
  float slot = index + 6.0;
  float level = uTunnel;
  if (slot >= 0.0 && slot < 12.0) level = max(level, uPortal[int(slot)]);
  level *= ringLevel(index);
  float orange = step(mod(index + 48.0, 4.0), 0.5) * uTunnel;
  return mix(uPortalColor, uAccentLight, orange) * level;
}

float broad = 0.0;

vec3 portalLight(float z, float soft) {
  float q = (z + uTravel - 2.0) / SPACING;
  float nearest = floor(q + 0.5);
  float halfWidth = mix(0.075, 0.4, broad);
  float streak = max(halfWidth, uStreak * 0.5);
  float gain = halfWidth / streak * mix(1.0, 0.26, broad);
  soft += 0.09 * broad;
  vec3 sum = vec3(0.0);
  for (int k = -1; k <= 1; k++) {
    float index = nearest + float(k);
    sum += portalTint(index) * softBox((q - index) * SPACING, streak, soft + streak * 0.25);
  }
  return sum * gain + uPortalColor * uMerged * 0.0375 * smoothstep(0.1, 0.6, soft);
}

float slim = 1.0;

float hallExit(vec3 p, vec3 d, out vec3 hit, out float wall) {
  float side = d.x < 0.0 ? -1.0 : 1.0;
  float tx = (side * HALL - p.x) / (abs(d.x) < 1e-3 ? side * 1e-3 : d.x);
  float ty = d.y > 1e-3 ? (ROOF - p.y) / d.y : 1e4;
  float t = clamp(min(tx, ty), 0.0, 60.0);
  wall = tx < ty ? 1.0 : 0.0;
  hit = p + d * t;
  return t;
}

float workLight(float z) { return smoothstep(0.0, 1.0, uDaylight * 2.0 - abs(z + 1.38) / 24.0); }

vec3 hallLight(vec3 h, float t, float wall, float cone) {
  float soft = cone * t + 0.02;
  float cover = wall < 0.5 ? max(softBox(h.x, HALL - 0.35, soft + 0.05), smoothstep(0.1, 0.6, soft)) : 1.0;
  vec3 sum = portalLight(h.z, soft * slim + 0.004) * cover;
  sum += uAccentLight * uTunnel * wall * softBox(h.y - 1.15, 0.05, soft + 0.02) * 0.9;
  sum += uPortalColor * uTunnel * (1.0 - wall) * softBox(abs(h.x) - 2.6, 0.06, soft + 0.02) * mix(0.6, 1.6, uMerged);
  sum += uPortalColor * uMerged * wall * softBox(h.y - 3.7, 0.05, soft + 0.02) * 1.2;
  sum *= exp(-t * 0.018);
  if (uDaylight < 0.001) return sum;
  float bay = (fract((h.z + uTravel) / SPACING) - 0.5) * SPACING;
  float frame = softBox(bay, 0.32, soft + 0.02);
  float white = wall > 0.5 ? mix(0.3, 1.05, smoothstep(0.2, 4.2, h.y)) : 1.7 * softBox(abs(h.x) - 2.4, 1.3, soft + 0.1) + 0.5;
  return mix(sum, vec3(1.0, 0.99, 0.965) * white * (1.0 - 0.86 * frame), workLight(h.z));
}

vec3 rectLight(vec3 p, vec3 d, float cone) {
  vec3 sum = vec3(0.0);
  for (int i = 0; i < RECTS; i++) {
    if (uRectColor[i].r + uRectColor[i].b < 1e-4) continue;
    float facing = -dot(d, uRectN[i]);
    vec3 to = uRectAt[i] - p;
    float reach = -dot(to, uRectN[i]) / max(facing, 0.05);
    float lean = max(facing, 0.2);
    if (cone > 0.15) {
      float head = smoothstep(0.05, 0.45, facing);
      reach = mix(max(dot(to, d), 0.6), reach, head);
      lean = mix(0.7, lean, head);
    } else if (facing <= 0.0 || reach <= 0.0) continue;
    vec3 h = p + d * reach - uRectAt[i];
    float soft = cone * reach / lean + 0.012;
    vec2 size = max(uRectHalf[i], vec2(0.6 * broad));
    float share = mix(1.0, 0.45, broad * step(min(uRectHalf[i].x, uRectHalf[i].y), 0.3));
    soft += 0.1 * broad;
    float mu = softBox(dot(h, uRectU[i]), size.x, soft + size.x * 0.05);
    float mv = softBox(dot(h, uRectV[i]), size.y, soft + size.y * 0.16);
    float edge = max(cone, 0.05);
    sum += uRectColor[i] * mu * mv * share * smoothstep(-edge, edge, facing) * exp(-sq(dot(h, uRectN[i]) / soft));
  }
  return sum;
}

float groundShade(vec3 world) {
  vec3 q = (uCarInverse * vec4(world, 1.0)).xyz;
  vec2 uv = vec2(q.x / 3.6 + 0.5, q.z / 7.2 + 0.5);
  vec2 edge = smoothstep(vec2(0.0), vec2(0.06), uv) * (vec2(1.0) - smoothstep(vec2(0.94), vec2(1.0), uv));
  return mix(1.0, textureLod(uGround, vec2(uv.x, 1.0 - uv.y), 0.0).r, edge.x * edge.y * (1.0 - uIsolate));
}

vec3 airLight(vec3 p, vec3 d, float cone) {
  float open = uExit > 200.0 ? 0.0 : smoothstep(-1.2, 1.2, p.z - uExit);
  vec3 studio = rectLight(p, d, cone);
  if (open > 0.999) return skyLight(d, cone) + studio;
  vec3 h;
  float wall;
  float t = hallExit(p, d, h, wall);
  vec3 inside = hallLight(h, t, wall, cone) + uHaze * (0.6 + 0.8 * exp(-abs(d.y) * 5.0));
  if (uExit > 200.0) return inside + studio;
  float soft = cone * t + 0.25;
  open = max(open, smoothstep(-soft, soft, h.z - uExit));
  return studio + (open < 0.001 ? inside : mix(inside, skyLight(d, cone), open));
}

vec3 lampSpill(vec3 world, vec3 n) {
  if (uLampGlow + uTailGlow < 0.001) return vec3(0.0);
  vec3 p = (uCarInverse * vec4(world, 1.0)).xyz;
  vec3 m = mat3(uCarInverse) * n;
  float side = p.x < 0.0 ? -1.0 : 1.0;
  p.x = abs(p.x);
  m.x *= side;
  vec3 sum = vec3(0.0);
  if (p.z > 1.2) {
    float t = clamp((p.x - 0.235) / 0.637, 0.0, 1.0);
    vec3 bend = vec3(t, t, t * mix(0.4, 1.0, t));
    vec3 a = mix(${vec3(LAMPS.upper.inner)}, ${vec3(LAMPS.upper.outer)}, bend) - p;
    vec3 b = mix(${vec3(LAMPS.lower.inner)}, ${vec3(LAMPS.lower.outer)}, bend) - p;
    float ea = max(dot(m, normalize(a)) * 0.8 + 0.2, 0.0) / (dot(a, a) + 0.004);
    float eb = max(dot(m, normalize(b)) * 0.8 + 0.2, 0.0) / (dot(b, b) + 0.004);
    sum += vec3(0.92, 0.96, 1.0) * (ea + eb) * 0.022 * uLampGlow;
  }
  if (p.z < -1.6) {
    float t = clamp((p.x - 0.11) / 0.76, 0.0, 1.0);
    vec3 a = vec3(mix(0.11, 0.868, t), mix(0.625, 0.785, t), -2.27) - p;
    vec3 b = vec3(mix(0.11, 0.888, t), mix(0.59, 0.445, t), -2.23) - p;
    float ea = max(dot(m, normalize(a)) * 0.8 + 0.2, 0.0) / (dot(a, a) + 0.004);
    float eb = max(dot(m, normalize(b)) * 0.8 + 0.2, 0.0) / (dot(b, b) + 0.004);
    sum += vec3(1.0, 0.16, 0.02) * (ea + eb) * 0.012 * uTailGlow;
  }
  return sum;
}

vec3 lampPool(vec3 world) {
  if (uLampGlow < 0.001) return vec3(0.0);
  vec3 p = (uCarInverse * vec4(world, 1.0)).xyz;
  float ahead = p.z - 2.2;
  if (ahead < 0.0) return vec3(0.0);
  float spread = 0.32 + ahead * 0.34;
  float left = exp(-sq((p.x - 0.62) / spread));
  float right = exp(-sq((p.x + 0.62) / spread));
  float reach = smoothstep(0.0, 1.3, ahead) * exp(-ahead * 0.24);
  return vec3(0.92, 0.96, 1.0) * (left + right) * reach * uLampGlow;
}

vec3 stageIrradiance(vec3 p, vec3 n) {
  vec3 studio = vec3(0.0);
  for (int i = 0; i < RECTS; i++) {
    if (uRectColor[i].r + uRectColor[i].b < 1e-4) continue;
    vec2 size = uRectHalf[i];
    float area = 4.0 * size.x * size.y;
    vec3 axis = (size.x > size.y ? uRectU[i] * size.x : uRectV[i] * size.y) * 0.66;
    float e = 0.0;
    for (int k = -1; k <= 1; k++) {
      vec3 l = uRectAt[i] + axis * float(k) - p;
      float d2 = dot(l, l);
      vec3 ld = l / sqrt(d2);
      e += max(dot(n, ld) * 0.88 + 0.12, 0.0) * max(dot(uRectN[i], -ld), 0.0) / (d2 + area * 0.25);
    }
    studio += uRectColor[i] * e * area / 3.0;
  }
  float open = uExit > 200.0 ? 0.0 : smoothstep(-7.0, 4.0, p.z - uExit);
  vec3 inside = vec3(0.0);
  if (open < 0.999) {
    vec3 h;
    float wall;
    float t = hallExit(p, normalize(n + vec3(0.0, 0.35, 0.0)), h, wall);
    inside = hallLight(h, t, wall, 0.75) * 2.2 + uHaze * 3.0 * (0.55 + 0.45 * n.y);
  }
  if (open < 0.001) return studio + inside;
  vec3 sky = skyLight(normalize(n + vec3(0.0, 0.3, 0.0)), 0.9) * 3.4 + SUN_LIGHT * max(dot(n, SUN), 0.0);
  return studio + mix(inside, sky, open);
}

vec3 stageGlow(vec3 p, vec3 d, float cone, vec3 floorLight) {
  float side = d.x < 0.0 ? -1.0 : 1.0;
  float wall = (side * HALL - p.x) / (abs(d.x) < 1e-3 ? side * 1e-3 : d.x);
  float foot = p.y / max(wall, 0.1);
  if (uExit < 200.0) foot *= 1.0 - smoothstep(-0.5, 0.5, p.z + d.z * wall - uExit);
  float height = d.y + foot;
  bool isBelow = height < -cone;
  float t = min(p.y / max(-d.y, foot + 0.004), 40.0);
  vec3 h = vec3(p.x + d.x * t, 0.0, p.z + d.z * t);
  vec3 air = airLight(isBelow ? h : p, vec3(d.x, isBelow ? -d.y : abs(height) - foot, d.z), isBelow ? max(cone, 0.09) : cone);
  if (height > cone) return air;
  float outside = uExit > 200.0 ? 0.0 : smoothstep(-0.5, 0.5, h.z - uExit);
  float fresnel = 0.05 + 0.75 * pow(1.0 - clamp(-d.y, 0.0, 1.0), 5.0);
  vec3 base = mix(mix(vec3(0.03), vec3(0.62), uDaylight), vec3(0.6, 0.585, 0.57), outside);
  vec3 ground = (air * mix(fresnel, 0.3 + 0.5 * fresnel, outside) + base * floorLight * 0.318) * groundShade(h) + lampPool(h) * base * 1.6;
  return isBelow ? ground : mix(ground, air, smoothstep(-cone, cone, height));
}
`

export const VISIBILITY_VERTEX = `
attribute vec4 _visibility;
varying vec4 vVisibility;
varying vec3 vWorld;
varying vec3 vCar;
`

export const VISIBILITY_FRAGMENT = `
varying vec4 vVisibility;
varying vec3 vWorld;
varying vec3 vCar;
uniform mat4 modelMatrix;

vec3 toLocal(vec3 d) { return normalize(d * mat3(modelMatrix)); }
float openToward(vec3 d) { return clamp((vVisibility.x + dot(vVisibility.yzw, toLocal(d))) * 2.0, 0.0, 1.0); }
float openAround(vec3 n) { return clamp((vVisibility.x + 0.667 * dot(vVisibility.yzw, toLocal(n))) * 2.0, 0.0, 1.0); }
`
