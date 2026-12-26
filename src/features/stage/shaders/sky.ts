export const SUN: [number, number, number] = [0.9811, 0.0872, -0.173]

export const SKY_GLSL = `
uniform float uNight;
const vec3 SUN = vec3(${SUN.join(', ')});
#define SUN_LIGHT (vec3(5.4, 2.7, 1.12) * (1.0 - uNight))

float sunward(vec2 heading) { return max(dot(heading, normalize(SUN.xz)) * 0.5 + 0.5, 0.0); }

vec3 horizonLight(vec2 heading) {
  float toward = sunward(heading);
  vec3 away = vec3(0.3, 0.33, 0.43);
  return mix(away, vec3(1.9, 0.98, 0.42), toward * toward * toward) * (1.0 - uNight);
}

float crest(vec2 p) {
  float a = 1.0 - abs(noise2(p) * 2.0 - 1.0);
  float b = 1.0 - abs(noise2(p * 2.3 + 11.0) * 2.0 - 1.0);
  return a * a * 0.62 + b * b * 0.26 + noise2(p * 6.1 + 4.0) * 0.12;
}

vec3 skyLight(vec3 d, float cone) {
  float up = max(d.y, 0.0);
  float blur = clamp(cone * 2.2, 0.0, 1.0);
  vec2 heading = normalize(d.xz + 1e-4);
  float toward = sunward(heading);
  float near = toward * toward;

  float day = 1.0 - uNight;
  if (day < 0.004) return vec3(0.0);
  vec3 low = horizonLight(heading) / day;
  vec3 belt = mix(vec3(0.6, 0.41, 0.43), vec3(1.25, 0.74, 0.42), near * toward);
  vec3 middle = mix(vec3(0.2, 0.27, 0.43), vec3(0.42, 0.42, 0.47), near);
  vec3 sky = mix(low, belt, smoothstep(0.0, 0.1 + cone * 0.6, up));
  sky = mix(sky, middle, smoothstep(0.05, 0.32 + cone * 0.6, up));
  sky = mix(sky, vec3(0.05, 0.088, 0.19), smoothstep(0.22, 0.86, up));

  vec2 sheet = d.xz / (up + 0.13);
  vec2 wind = vec2(sheet.x * 0.35 + sheet.y * 0.94, sheet.x * 0.94 - sheet.y * 0.35);
  wind.y += (noise2(wind * 0.45 + 2.0) - 0.5) * 0.7 + (noise2(wind * vec2(1.3, 2.6)) - 0.5) * 0.12;
  float fibre = noise2(vec2(wind.x * 0.9, wind.y * 11.0)) * 0.6 + noise2(vec2(wind.x * 1.9, wind.y * 27.0)) * 0.4;
  float wisps = fbm(vec2(wind.x * 0.3, wind.y * 1.5) + 3.1) + (fibre - 0.5) * 0.34 * (1.0 - blur);
  float veil = smoothstep(0.44 - blur * 0.14, 0.92, wisps) * smoothstep(0.03, 0.14, up) * (1.0 - smoothstep(0.45, 0.9, up));
  vec3 cloud = mix(vec3(0.82, 0.5, 0.45), vec3(1.9, 1.02, 0.5), near);
  sky = mix(sky, cloud, veil * 0.8);

  float disc = dot(d, SUN);
  vec3 sun = vec3(1.0, 0.56, 0.24);
  sky += sun * exp((disc - 1.0) * mix(4200.0, 22.0, blur)) * mix(60.0, 3.2, blur);
  sky += sun * exp((disc - 1.0) * 30.0) * 0.9;

  float soften = 0.0009 + cone * 0.5;
  float behind = 0.012 + 0.05 * crest(heading * 3.1 + 9.0);
  float before = 0.003 + 0.03 * crest(heading * 4.7 + 31.0) * smoothstep(0.3, 0.62, noise2(heading * 1.3 + 5.0));
  vec3 distant = mix(vec3(0.2, 0.235, 0.34), vec3(0.95, 0.5, 0.26), near * toward);
  vec3 closer = mix(vec3(0.125, 0.15, 0.225), vec3(0.42, 0.21, 0.13), near * toward);
  sky = mix(sky, mix(low, distant, 0.55 + 0.45 * smoothstep(0.0, 0.03, up)), 1.0 - smoothstep(behind - soften, behind + soften, d.y));
  return day * mix(sky, mix(low, closer, 0.5 + 0.5 * smoothstep(-0.002, 0.014 + cone, up)), 1.0 - smoothstep(before - soften, before + soften, d.y));
}
`
