import * as THREE from 'three';

/* The jute twine that keeps the album shut: once around it both ways, with a bow on top.
   Units are those of the album; the middle of the cover is 0, 0. Every strand is a ribbon that faces the reader. */
const N = 56, R = 0.15;
const mix = (a, b, t) => a + (b - a) * t;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const soft = t => { t = clamp(t); return t * t * (3 - 2 * t); };

// the same bow as in the render on the wall
const K = 1.6;
const LOOPS = [
  [[0.1, -0.05, 0.25], [-0.5, 0.45, 0.35], [-1.35, 0.7, 0.3], [-1.75, 0.25, 0.22], [-1.2, -0.12, 0.25], [-0.1, 0.02, 0.3]],
  [[-0.1, -0.05, 0.25], [0.5, 0.5, 0.35], [1.3, 0.78, 0.3], [1.7, 0.35, 0.22], [1.15, -0.08, 0.25], [0.1, 0.02, 0.3]],
];
const TAILS = [
  [[0, 0, 0.2], [-0.3, -0.5, 0.22], [-0.42, -1.2, 0.14], [-0.75, -1.9, 0.08]],
  [[0, 0, 0.2], [0.32, -0.45, 0.22], [0.5, -1.0, 0.14], [0.62, -1.55, 0.08]],
];
const KNOT = [[-0.17, -0.12, 0.2], [-0.12, 0.16, 0.42], [0.14, 0.14, 0.45], [0.17, -0.14, 0.2]];

export class Twine {
  constructor(map, w, h) {
    this.w = w; this.h = h;
    this.group = new THREE.Group();
    this.mat = new THREE.MeshStandardMaterial({ map, transparent: true, alphaTest: 0.25, roughness: 1, side: THREE.DoubleSide, color: '#c9bda6' });
    const make = () => {
      const g = new THREE.BufferGeometry(), ix = [], n = N + 1, up = new Float32Array(n * 6);
      for (let i = 0; i < n * 2; i++) up[i * 3 + 2] = 1;
      for (let i = 0; i < N; i++) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 6), 3));
      g.setAttribute('normal', new THREE.BufferAttribute(up, 3));
      g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 4), 2));
      g.setIndex(ix);
      const m = new THREE.Mesh(g, this.mat);
      m.frustumCulled = false; m.castShadow = true;
      this.group.add(m);
      return m;
    };
    this.bands = [0, 1, 2, 3].map(make); this.tails = [0, 1].map(make); this.loops = [0, 1].map(make); this.knot = make();
    this.set(0, 0);
  }

  lay(m, pts, wave = 0) {
    const c = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p)), false, 'centripetal'), P = m.geometry.attributes.position, U = m.geometry.attributes.uv, a = new THREE.Vector3(), b = new THREE.Vector3();
    let run = 0, px, py;
    for (let i = 0; i <= N; i++) {
      const t = i / N;
      c.getPoint(t, a); c.getTangent(t, b);
      const l = Math.hypot(b.x, b.y) || 1, nx = -b.y / l, ny = b.x / l, w = wave ? wave * Math.sin(t * 9 + i * 0.05) * t : 0;
      const x = a.x + nx * w, y = a.y + ny * w;
      if (i) run += Math.hypot(x - px, y - py);
      px = x; py = y;
      P.setXYZ(i * 2, x + nx * R, y + ny * R, a.z); P.setXYZ(i * 2 + 1, x - nx * R, y - ny * R, a.z);
      U.setXY(i * 2, run / (20 * R / 1.5), 1); U.setXY(i * 2 + 1, run / (20 * R / 1.5), 0);
    }
    P.needsUpdate = U.needsUpdate = true;
  }

  /** pull 0..1: both ends are drawn apart until the loops are gone. off 0..1: what is left slips off the album. */
  set(pull, off) {
    const { w, h } = this, p = soft(pull), z = 0.12, s = off * off;
    const tight = 1 + 0.03 * Math.sin(p * 9) * (1 - p);
    // four bands from the middle to the edges and just around them
    [[0, 1], [0, -1], [-1, 0], [1, 0]].forEach(([dx, dy], i) => {
      const L = dx ? w / 2 : h / 2, go = s * (L * 2.6 + i * 0.6), sag = off * 0.9, turn = off * (i % 2 ? -1 : 1) * 0.9;
      const at = d => [dx * (d + go) + dy * turn * (d / L), dy * (d + go) - dx * turn * (d / L) - sag * s * 3, 0];
      const q = [0.02, 0.3, 0.6, 0.94].map(k => { const o = at(L * k); o[2] = z + off * 0.5 * (1 - k); return o; }), e = at(L + 0.10);
      this.lay(this.bands[i], [...q, [e[0], e[1], z - 0.12], [e[0], e[1], -0.35]], off * 0.7);
    });
    LOOPS.forEach((c, i) => {
      // a loop runs back into the knot while its end is being pulled out
      const k = Math.max(0.001, 1 - p) * K * tight, m = this.loops[i];
      m.visible = p < 0.96;
      if (m.visible) this.lay(m, c.map(([x, y, q]) => [x * k, y * k * (1 + 0.2 * p), z + q * (0.45 + 0.55 * (1 - p))]));
    });
    TAILS.forEach((c, i) => {
      const d = i ? 1 : -1, reach = 1.4 + p * 6.4, go = s * 13;
      const pts = c.map(([x, y, q], k) => {
        const t = k / (c.length - 1), lx = d * t * reach, ly = -t * reach * mix(0.8, 0.16, p) + Math.sin(t * Math.PI) * 0.34 * (1 - p);
        return [mix(x * K, lx, soft(p * 1.8)) + d * go, mix(y * K, ly, soft(p * 1.8)) - s * 2, z + q * (1 - p * 0.4) + 0.05 + p * 0.5 * t];
      });
      this.lay(this.tails[i], pts, off * 0.5);
    });
    const u = 1 - soft((pull - 0.72) / 0.28);
    this.knot.visible = u > 0.02;
    if (this.knot.visible) this.lay(this.knot, KNOT.map(([x, y, q]) => [x * K * (1 + (1 - u) * 1.6), y * K * (0.3 + 0.7 * u), z + q]));
    this.mat.opacity = 1 - soft((off - 0.55) / 0.45);
    this.group.visible = off < 1;
  }
  dispose() { this.group.traverse(o => o.geometry?.dispose()); this.mat.dispose(); }
}
