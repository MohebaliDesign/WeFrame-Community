/* All wall shaders work in display colours: the textures are already lit, so nothing needs tone mapping. */

/* Crumpled paper: flat facets between sharp folds. It lives where the print is gripped and fades out below, so the
   picture itself stays whole. x runs -1..1, v is the distance from the top edge in world units. */
const CRUM = /* glsl */ `
uniform float uTop;
uniform vec3 uCrum;
float facet(vec2 p, vec2 d, float o) { float t = abs(fract(dot(p, d) + o) - 0.5), k = min(t, 0.5 - t); return 0.54 - sqrt(k * k + 0.0016); }
float crum(float x, float v) {
  float m = uTop * exp(-pow(v / 0.50, 1.6)) * (0.72 + 0.28 * sin(x * 5.0 + uCrum.z * 6.0));
  vec2 p = vec2(x, v);
  p += 0.10 * sin(p.yx * vec2(5.3, 4.1) + uCrum.xy * 6.0);
  float h = facet(p, vec2(0.95, 1.55), uCrum.x) + 0.75 * facet(p, vec2(-1.75, 1.05), uCrum.y) + 0.55 * facet(p, vec2(2.7, 0.55), uCrum.z) + 0.34 * facet(p, vec2(1.3, -3.9), uCrum.x * 3.0);
  return (h - 0.60) * 0.27 * m;
}`;

/* How a print bends. p.x runs -1..1 across, p.y runs 0..1 from the top edge down. */
const BEND = /* glsl */ `
${CRUM}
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
  // thumbed corners lean forward once the top has been handled a lot
  z += 0.16 * uTop * smoothstep(0.55, 1.0, abs(x)) * exp(-v * 9.0) * (0.5 + uCrum.x);
  z *= 1.0 - uFlat;
  return z + uSwing * 0.42 * v2 * (1.0 + uCurl.z * x) + uTwist * x * v2;
}`;

export const printVert = /* glsl */ `
${BEND}
varying vec2 vUv;
varying vec3 vN, vP;
void main() {
  vec2 p = vec2(position.x, -position.y / 2.5);
  float e = 0.03, z = bend(p), c = crum(p.x, p.y * 2.5) * (1.0 - uFlat);
  float dx = (bend(p + vec2(e, 0.0)) - bend(p - vec2(e, 0.0))) / (2.0 * e);
  float dy = -(bend(p + vec2(0.0, e)) - bend(p - vec2(0.0, e))) / (2.0 * e * 2.5);
  vUv = uv;
  vN = normalize(mat3(modelMatrix) * vec3(-dx, -dy, 1.0));
  // folding takes up paper, so a crumpled top edge is no longer quite straight
  vec2 q = position.xy + vec2(c * 0.30, -abs(c) * 0.55);
  vec4 w = modelMatrix * vec4(q, z + c, 1.0);
  vP = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

export const printFrag = /* glsl */ `
${CRUM}
uniform sampler2D uMap, uBack, uCrumple;
uniform float uPegs, uFlat, uGloss, uBright, uDev;
uniform vec4 uSeed;
uniform vec3 uEye;
varying vec2 vUv;
varying vec3 vN, vP;
const vec3 L = vec3(-0.486, 0.567, 0.665);
void main() {
  vec4 front = texture2D(uMap, vUv);
  if (front.a < 0.02) discard;
  bool face = gl_FrontFacing;
  // the tooth of the paper itself
  vec2 q = mat2(uSeed.z, -uSeed.w, uSeed.w, uSeed.z) * (vUv - 0.5) * vec2(0.62, 0.775) + uSeed.xy;
  vec3 c = texture2D(uCrumple, q).rgb;
  vec2 tilt = (c.rg - 0.5) * 0.30;
  // the crumpled part near the grips
  float x = vUv.x * 2.0 - 1.0, v = (1.0 - vUv.y) * 2.5, e = 0.006, flat1 = 1.0 - 0.7 * uFlat;
  float h0 = crum(x, v), hx = crum(x + e, v), hy = crum(x, v + e);
  vec2 g = vec2(h0 - hx, hy - h0) / e;
  tilt += g * 1.35 * flat1;
  float sharp = abs(crum(x + e, v) + crum(x - e, v) - 2.0 * h0) + abs(hy + crum(x, max(v - e, 0.0)) - 2.0 * h0);
  float near = uTop * exp(-v * 1.35);
  float line = smoothstep(0.0002, 0.0012, sharp) * near;
  tilt += (texture2D(uCrumple, q * 2.3 + 0.37).rg - 0.5) * 1.5 * near;
  // little fans of creases where the clip bites
  float grip = 0.0;
  for (int i = 0; i < 2; i++) {
    if (float(i) >= uPegs) break;
    vec2 d = vec2(vUv.x - (uPegs > 1.5 ? (i == 0 ? 0.19 : 0.81) : 0.5), (1.0 - vUv.y) * 1.25 + 0.02);
    float r = length(d), a = atan(d.x, d.y);
    float fan = sin(a * 9.0 + uSeed.x * 40.0) + 0.6 * sin(a * 17.0 + uSeed.y * 60.0);
    tilt += vec2(cos(a), sin(a)) * fan * exp(-r * (9.0 - 3.5 * uTop)) * smoothstep(0.0, 0.05, r) * (1.0 - uFlat) * (0.24 + 0.34 * uTop);
    grip += exp(-pow(d.x / 0.085, 2.0)) * exp(-d.y * 7.5) * (1.0 - uFlat);
  }
  vec3 n = normalize(vN) * (face ? 1.0 : -1.0);
  float even = max(dot(normalize(n + vec3((c.rg - 0.5) * 0.30, 0.0)), L), 0.0) / L.z;
  n = normalize(n + vec3(tilt, 0.0));
  float lit = max(dot(n, L), 0.0) / L.z, fold = lit - even;
  // folds are drawn with light: their dark side stays pale, so handled paper looks soft and never dirty
  lit = even + (fold < 0.0 ? -0.34 * (1.0 - exp(fold * 2.2)) : 0.62 * fold);
  float shade = 0.60 + 0.42 * min(lit, 1.5);
  vec3 col = face ? front.rgb : texture2D(uBack, vec2(1.0 - vUv.x, vUv.y)).rgb;
  if (uDev < 1.0 && face) {
    // an instant photo coming up: brown first, then its light and dark, the colours last, and never everywhere at once
    vec2 r = vec2(vUv.x * 512.0, (1.0 - vUv.y) * 640.0);
    float inside = step(38.0, r.x) * step(r.x, 474.0) * step(42.0, r.y) * step(r.y, 478.0);
    float slow = texture2D(uCrumple, vUv * 0.7 + 0.2).r * 0.9 + length(vUv - vec2(0.5, 0.6)) * 0.5;
    float d = clamp(uDev * 1.7 - slow * 0.7, 0.0, 1.0), g = dot(col, vec3(0.299, 0.587, 0.114));
    vec3 up = mix(vec3(0.25, 0.215, 0.17), mix(vec3(g) * vec3(1.02, 0.94, 0.80), col, smoothstep(0.42, 1.0, d)), smoothstep(0.0, 0.75, d));
    col = mix(col, up, inside);
  }
  // a fold catches light on its ridge; the ink stays where it is
  col = mix(col, vec3(0.99, 0.97, 0.93), line * 0.10 * flat1);
  col *= shade * (1.0 - 0.05 * grip);
  // sheen of a glossy print, broken by its own dents
  vec3 V = normalize(uEye - vP), Hv = normalize(L * vec3(1.0, 1.0, 0.9) + V);
  float s = max(dot(n, Hv), 0.0);
  float gloss = face ? uGloss * (0.30 * pow(s, 90.0) + 0.10 * pow(s, 14.0)) * (1.0 - 0.75 * min(near * 1.6, 1.0)) : 0.02 * pow(s, 12.0);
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
  float s = 0.07 + 0.46 * vZ;
  vec2 h = vec2(0.99, 1.24), p = vec2(vQ.x, vQ.y * 1.25);
  float a = side(h.x - p.x, s) * side(p.x + h.x, s) * side(h.y - p.y, s) * side(p.y + h.y, s);
  float wide = s * 2.4;
  float b = side(h.x - p.x, wide) * side(p.x + h.x, wide) * side(h.y - p.y, wide) * side(p.y + h.y, wide);
  gl_FragColor = vec4(0.235, 0.150, 0.082, (a * 0.34 + b * 0.20) * uOpacity);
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
  c = mix(vec3(dot(c, vec3(0.3, 0.59, 0.11))), c, 0.80) * 1.05;
  vec2 s = (vW - uCentre) / uHalf;
  float key = 1.0 - smoothstep(0.1, 2.35, length((s - vec2(-0.55, 0.62)) * vec2(0.92, 0.80)));
  float sway = 0.03 * sin(uTime * 0.35);
  float leaves = blob(s, vec2(0.60 + sway, 0.32), vec2(0.52, 0.12), 0.62) + blob(s, vec2(0.95 + sway * 1.4, -0.25), vec2(0.62, 0.10), 0.50)
    + blob(s, vec2(-0.35 + sway, -0.62), vec2(0.60, 0.12), 0.56) + 0.7 * blob(s, vec2(0.12 + sway * 0.6, 0.86), vec2(0.42, 0.10), 0.66);
  float light = 0.785 + 0.265 * key - 0.085 * leaves;
  vec3 warm = mix(vec3(0.985, 0.955, 0.925), vec3(1.045, 1.0, 0.915), key);
  gl_FragColor = vec4(c * light * warm, 1.0);
}`;

export const ropeVert = /* glsl */ `
attribute float side;
varying vec2 vUv;
varying float vS;
void main() { vUv = uv; vS = side; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }`;
export const ropeShadowFrag = /* glsl */ `
varying float vS;
void main() { float a = 1.0 - smoothstep(0.0, 1.0, abs(vS)); gl_FragColor = vec4(0.235, 0.150, 0.082, a * 0.40); }`;


/* Masking tape. Everything to the right of the peeling line is rolled round a small cylinder. */
export const tapeVert = /* glsl */ `
uniform float uPeel, uW;
varying vec2 vUv;
varying float vTurn;
void main() {
  vUv = uv;
  vec3 p = position;
  float at = uW * (0.5 - uPeel), d = p.x - at, r = 0.09 + 0.05 * uPeel;
  vTurn = 0.0;
  if (d > 0.0 && uPeel > 0.001) {
    float th = min(d / r, 3.6), rest = d - th * r;
    p.x = at + r * sin(th) + rest * cos(th);
    p.z += r * (1.0 - cos(th)) + rest * sin(th);
    vTurn = th;
  }
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
}`;
export const tapeFrag = /* glsl */ `
uniform sampler2D uMap;
varying vec2 vUv;
varying float vTurn;
void main() {
  vec4 c = texture2D(uMap, vUv);
  if (c.a < 0.02) discard;
  float light = 0.74 + 0.30 * cos(vTurn + 0.5);
  if (!gl_FrontFacing) { c.rgb = mix(c.rgb, vec3(0.95, 0.90, 0.78), 0.55); light = 0.80 - 0.18 * cos(vTurn); }
  gl_FragColor = vec4(c.rgb * light, c.a);
}`;

/* The room going quiet around the one print somebody is filling in. */
export const dimFrag = /* glsl */ `
uniform float uAlpha;
varying vec2 vUv;
void main() { gl_FragColor = vec4(0.086, 0.048, 0.024, uAlpha * mix(0.58, 0.84, smoothstep(0.08, 0.62, length(vUv - 0.5)))); }`;
