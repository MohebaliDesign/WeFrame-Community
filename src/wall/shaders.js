/* All wall shaders work in display colours: the textures are already lit, so nothing needs tone mapping. */

/* How a print bends. p.x runs -1..1 across, p.y runs 0..1 from the top edge down. */
const BEND = /* glsl */ `
uniform float uSwing, uTwist, uPegs, uRoll, uFlat;
uniform vec3 uCurl;
float bend(vec2 p) {
  float x = p.x, v = p.y, v2 = v * v;
  float one = exp(-x * x * 26.0), two = exp(-pow(abs(x) - 0.62, 2.0) * 46.0);
  float grip = uPegs > 1.5 ? two : one;
  float z = 0.062 * grip * exp(-v * 7.0);
  z -= uPegs > 1.5 ? 0.05 * (1.0 - x * x) * exp(-v * 5.0) : 0.036 * exp(-pow(abs(x) - 0.34, 2.0) * 30.0) * exp(-v * 6.0);
  float r = max(0.0, x) * v, l = max(0.0, -x) * v;
  z += uCurl.x * r * r * r * v + uCurl.y * l * l * l * v;
  z += uRoll * x * x * (0.25 + 0.75 * v);
  z += 0.045 * (1.0 - x * x) * sin(v * 3.1);
  z *= 1.0 - uFlat;
  return z + uSwing * 0.42 * v2 * (1.0 + uCurl.z * x) + uTwist * x * v2;
}`;

export const printVert = /* glsl */ `
${BEND}
varying vec2 vUv;
varying vec3 vN, vP;
void main() {
  vec2 p = vec2(position.x, -position.y / 2.5);
  float e = 0.03, z = bend(p);
  float dx = (bend(p + vec2(e, 0.0)) - bend(p - vec2(e, 0.0))) / (2.0 * e);
  float dy = -(bend(p + vec2(0.0, e)) - bend(p - vec2(0.0, e))) / (2.0 * e * 2.5);
  vUv = uv;
  vN = normalize(mat3(modelMatrix) * vec3(-dx, -dy, 1.0));
  vec4 w = modelMatrix * vec4(position.xy, z, 1.0);
  vP = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

export const printFrag = /* glsl */ `
uniform sampler2D uMap, uBack, uCrumple;
uniform float uWear, uPegs, uFlat, uGloss, uBright;
uniform vec4 uSeed;
uniform vec3 uEye;
varying vec2 vUv;
varying vec3 vN, vP;
const vec3 L = vec3(-0.486, 0.567, 0.665);
void main() {
  vec4 front = texture2D(uMap, vUv);
  if (front.a < 0.02) discard;
  bool face = gl_FrontFacing;
  vec2 q = mat2(uSeed.z, -uSeed.w, uSeed.w, uSeed.z) * (vUv - 0.5) * vec2(0.62, 0.775) + uSeed.xy;
  vec3 c = texture2D(uCrumple, q).rgb;
  float worn = uWear * (1.0 - 0.55 * uFlat);
  vec2 tilt = (c.rg - 0.5) * (0.26 + 1.15 * worn);
  // one or two real folds, straight across the sheet, that sharpen each time it is taken down
  float fold = 0.0;
  for (int i = 0; i < 2; i++) {
    float k = float(i), a = (i == 0 ? 0.25 + uSeed.x * 0.9 : 1.75 + uSeed.y * 0.8);
    vec2 dir = vec2(cos(a), sin(a)), at = i == 0 ? vec2(0.80, 0.24) : vec2(0.30 + 0.4 * uSeed.y, 0.52);
    float d = dot((vUv - at) * vec2(1.0, 1.25), dir) + (c.r - 0.5) * 0.012;
    float amt = smoothstep(0.24 + 0.22 * k, 0.72 + 0.22 * k, worn);
    tilt += dir * sign(d) * exp(-abs(d) * 15.0) * 0.30 * amt * (1.0 - 0.6 * uFlat);
    fold = max(fold, smoothstep(0.0042, 0.0012, abs(d)) * amt * smoothstep(0.30, 0.62, c.g + 0.25 * sin(d * 90.0 + vUv.y * 38.0)));
  }
  // little fans of creases where the wood bites
  float grip = 0.0;
  for (int i = 0; i < 2; i++) {
    if (float(i) >= uPegs) break;
    vec2 d = vec2(vUv.x - (uPegs > 1.5 ? (i == 0 ? 0.19 : 0.81) : 0.5), (1.0 - vUv.y) * 1.25 + 0.02);
    float r = length(d), a = atan(d.x, d.y);
    float fan = sin(a * 9.0 + uSeed.x * 40.0) + 0.6 * sin(a * 17.0 + uSeed.y * 60.0);
    float near = exp(-r * 9.0) * smoothstep(0.0, 0.05, r) * (1.0 - uFlat);
    tilt += vec2(cos(a), sin(a)) * fan * near * (0.22 + 0.35 * uWear);
    grip += exp(-pow(d.x / 0.085, 2.0)) * exp(-d.y * 7.5) * (1.0 - uFlat);
  }
  vec3 n = normalize(vN) * (face ? 1.0 : -1.0);
  n = normalize(n + vec3(tilt, 0.0));
  float lit = max(dot(n, L), 0.0) / L.z;
  float shade = 0.56 + 0.44 * min(lit, 1.45);
  vec3 col = face ? front.rgb : texture2D(uBack, vec2(1.0 - vUv.x, vUv.y)).rgb;
  // ink flakes off along the hardest folds and shows bare paper
  float crack = smoothstep(1.02 - 0.80 * worn, 1.20 - 0.72 * worn, c.b);
  crack = max(crack, fold * 0.8);
  float dark = 1.0 - dot(col, vec3(0.3, 0.5, 0.2));
  col = mix(col, vec3(0.93, 0.89, 0.81), crack * (0.30 + 0.62 * smoothstep(0.1, 0.5, dark)) * (face ? 1.0 : 0.25));
  col *= 1.0 - 0.16 * crack * (1.0 - smoothstep(0.1, 0.4, dark));
  col *= shade * (1.0 - 0.30 * grip);
  // sheen of a glossy print, broken by its own dents
  vec3 V = normalize(uEye - vP), Hv = normalize(L * vec3(1.0, 1.0, 0.9) + V);
  float s = max(dot(n, Hv), 0.0);
  float gloss = face ? uGloss * (0.30 * pow(s, 90.0) + 0.10 * pow(s, 14.0)) : 0.02 * pow(s, 12.0);
  col += vec3(1.0, 0.975, 0.93) * gloss * (1.0 - uFlat * 0.8);
  gl_FragColor = vec4(col * uBright, front.a);
}`;

/* The shadow is the same bent sheet pushed along the light onto the wall, blurred more where the paper stands off more. */
export const shadowVert = /* glsl */ `
${BEND}
uniform float uGrow;
uniform float uOff;
varying vec2 vQ;
varying float vZ;
const vec2 SLIDE = vec2(0.72, -0.84);
void main() {
  vec2 q = vec2(position.x, -position.y / 1.25 - 1.0) * (1.0 + uGrow);
  vec2 p = vec2(clamp(q.x, -1.0, 1.0), clamp(q.y, -1.0, 1.0) * 0.5 + 0.5);
  vec4 w = modelMatrix * vec4(q.x, -(q.y * 0.5 + 0.5) * 2.5, bend(p), 1.0);
  float z = max(w.z - uOff, 0.0);
  vQ = q; vZ = z;
  gl_Position = projectionMatrix * viewMatrix * vec4(w.xy + SLIDE * z, uOff + 0.004, 1.0);
}`;
export const shadowFrag = /* glsl */ `
uniform float uOpacity;
varying vec2 vQ;
varying float vZ;
float side(float d, float s) { return smoothstep(-s, s, d); }
void main() {
  float s = 0.05 + 0.36 * vZ;
  vec2 h = vec2(0.99, 1.24), p = vec2(vQ.x, vQ.y * 1.25);
  float a = side(h.x - p.x, s) * side(p.x + h.x, s) * side(h.y - p.y, s) * side(p.y + h.y, s);
  float wide = s * 2.6;
  float b = side(h.x - p.x, wide) * side(p.x + h.x, wide) * side(h.y - p.y, wide) * side(p.y + h.y, wide);
  gl_FragColor = vec4(0.235, 0.150, 0.082, (a * 0.66 + b * 0.26) * uOpacity);
}`;

export const flatVert = /* glsl */ `
varying vec2 vUv;
void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
export const flatFrag = /* glsl */ `
uniform sampler2D uMap;
uniform float uAlpha, uBright;
varying vec2 vUv;
void main() { vec4 c = texture2D(uMap, vUv); gl_FragColor = vec4(c.rgb * uBright, c.a * uAlpha); }`;
/* The shadow of a cut-out: its own outline read from a small mip level, which is a free blur. */
export const blobFrag = /* glsl */ `
uniform sampler2D uMap;
uniform float uAlpha, uLod;
varying vec2 vUv;
void main() {
  float a = 0.0;
  for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++) a += textureLod(uMap, vUv + vec2(float(i) * 0.05, float(j) * 0.02), uLod).a;
  gl_FragColor = vec4(0.235, 0.150, 0.082, a / 9.0 * uAlpha);
}`;

/* Plaster with late-afternoon light: brightest near the upper left, cooler and quieter away from it,
   with the soft shapes of something outside the window. */
export const wallVert = /* glsl */ `
varying vec2 vW;
void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xy; gl_Position = projectionMatrix * viewMatrix * w; }`;
export const wallFrag = /* glsl */ `
uniform sampler2D uMap;
uniform vec2 uCentre, uHalf;
uniform float uTile, uTime;
varying vec2 vW;
float blob(vec2 p, vec2 c, vec2 r, float a) {
  float s = sin(a), k = cos(a); p -= c; p = vec2(p.x * k + p.y * s, -p.x * s + p.y * k) / r;
  return exp(-dot(p, p));
}
void main() {
  vec3 c = texture2D(uMap, vW / uTile).rgb;
  c = mix(vec3(dot(c, vec3(0.3, 0.59, 0.11))), c, 0.62) * 1.04;
  vec2 s = (vW - uCentre) / uHalf;
  float key = 1.0 - smoothstep(0.1, 2.35, length((s - vec2(-0.55, 0.62)) * vec2(0.92, 0.80)));
  float sway = 0.03 * sin(uTime * 0.35);
  float leaves = blob(s, vec2(0.60 + sway, 0.32), vec2(0.52, 0.12), 0.62) + blob(s, vec2(0.95 + sway * 1.4, -0.25), vec2(0.62, 0.10), 0.50)
    + blob(s, vec2(-0.35 + sway, -0.62), vec2(0.60, 0.12), 0.56) + 0.7 * blob(s, vec2(0.12 + sway * 0.6, 0.86), vec2(0.42, 0.10), 0.66);
  float light = 0.70 + 0.34 * key - 0.10 * leaves;
  vec3 warm = mix(vec3(0.965, 0.955, 0.965), vec3(1.035, 1.0, 0.925), key);
  gl_FragColor = vec4(c * light * warm, 1.0);
}`;

export const ropeVert = /* glsl */ `
attribute float side;
varying vec2 vUv;
varying float vS;
void main() { vUv = uv; vS = side; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }`;
export const ropeShadowFrag = /* glsl */ `
varying float vS;
void main() { float a = 1.0 - smoothstep(0.0, 1.0, abs(vS)); gl_FragColor = vec4(0.235, 0.150, 0.082, a * 0.52); }`;
