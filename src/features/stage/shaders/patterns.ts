export const PATTERN_GLSL = `
vec2 dominantPlane(vec3 p, vec3 n) {
  vec3 a = abs(n);
  if (a.y > a.x && a.y > a.z) return p.xz;
  return a.x > a.z ? p.zy : p.xy;
}

vec3 weave(vec2 uv, float tow, out float shade) {
  vec2 q = uv / tow;
  vec2 cell = floor(q);
  vec2 f = fract(q) - 0.5;
  float over = step(mod(cell.x + cell.y, 4.0), 1.5);
  float across = mix(f.y, f.x, over);
  float footprint = max(fwidth(q.x), fwidth(q.y));
  float keep = (1.0 - smoothstep(0.35, 1.1, footprint));
  shade = mix(0.82, mix(0.62, 1.0, over) * (1.0 - across * across * 1.3), keep);
  vec2 tilt = over > 0.5 ? vec2(across, 0.34) : vec2(0.34, across);
  return vec3(tilt * keep, keep);
}

float hash13(vec3 p) {
  p = fract(p * 0.1031);
  p += dot(p, p.zyx + 31.32);
  return fract((p.x + p.y) * p.z);
}

vec3 flake(vec3 p, float size) {
  vec3 q = p / size;
  float footprint = length(fwidth(q));
  vec3 cell = floor(q);
  float keep = (1.0 - smoothstep(0.6, 2.2, footprint));
  return (vec3(hash13(cell), hash13(cell + 19.7), hash13(cell + 47.3)) - 0.5) * keep;
}

float cellular(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  float near = 1.0;
  for (int y = -1; y <= 1; y++)
    for (int x = -1; x <= 1; x++) {
      vec2 g = vec2(float(x), float(y));
      vec2 o = vec2(hash12(i + g), hash12(i + g + 31.7));
      vec2 r = g + o - f;
      near = min(near, dot(r, r));
    }
  return sqrt(near);
}

float textileHeight(vec2 uv, float kind) {
  if (kind < 0.5) return fbm(uv * 420.0) * 0.5 + fbm(uv * 26.0) * 0.5;
  if (kind < 1.5) return smoothstep(0.0, 0.55, cellular(uv * 300.0));
  vec2 q = uv * vec2(210.0, 170.0);
  float leg = abs(fract(q.x) - 0.5);
  return 0.5 + 0.5 * cos((q.y + leg * 1.7) * 6.283) * (1.0 - leg * 0.6);
}
`
