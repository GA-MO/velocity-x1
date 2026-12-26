export const NOISE_SIZE = 256

export const NOISE_GLSL = `
uniform sampler2D uNoise;

float sq(float x) { return x * x; }
float ramp(float x) { return smoothstep(-1.0, 1.0, x); }
float softBox(float x, float w, float s) { return ramp((x + w) / s) - ramp((x - w) / s); }

float hash12(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}

float noise2(vec2 p) {
  vec2 i = floor(p);
  vec2 f = p - i;
  return textureLod(uNoise, (i + f * f * (3.0 - 2.0 * f) + 0.5) / ${NOISE_SIZE.toFixed(1)}, 0.0).r;
}

float fbm(vec2 p) {
  return noise2(p) * 0.5 + noise2(p * 2.03 + 7.1) * 0.27 + noise2(p * 4.1 + 3.7) * 0.15 + noise2(p * 8.3) * 0.08;
}
`
