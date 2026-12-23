import * as THREE from 'three';
import gsap from 'gsap';
import { tapeVert, tapeFrag, flatVert, blobFrag } from './shaders.js';
import { jitter } from './layout.js';

/* The things that hold a print up, and what happens to them when it is taken away. */

const strip = new THREE.PlaneGeometry(1.08, 0.27, 28, 1);
export const PEEL = { stuck: 0, loose: 0.62 };

/** A piece of masking tape that can peel: uPeel 0 lies flat, 1 is rolled up from its right end. */
export function tape(wall, seed) {
  const t = wall.mats.tapes[Math.floor(jitter(seed, 3.9) * 2)], g = new THREE.Group();
  const mat = new THREE.ShaderMaterial({ vertexShader: tapeVert, fragmentShader: tapeFrag, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, uniforms: { uMap: { value: t }, uPeel: { value: 0 }, uW: { value: 1.08 } } });
  const m = new THREE.Mesh(strip, mat), s = new THREE.Mesh(strip, new THREE.ShaderMaterial({ vertexShader: flatVert, fragmentShader: blobFrag, transparent: true, depthTest: false, depthWrite: false, uniforms: { uMap: { value: t }, uAlpha: { value: 0.34 }, uLod: { value: 3.4 } } }));
  s.position.set(0.02, -0.03, -0.01);
  g.add(s, m);
  g.userData = { mat, m, s, drop() { mat.dispose(); s.material.dispose(); } };
  return g;
}

/** Pegs and tape that were let go: gravity, a little spin, and gone below the edge of the screen. */
export class Falling {
  constructor(wall) { this.wall = wall; this.all = []; }
  /** `o` is any object in the scene; it keeps its place and starts to fall from there. */
  add(o, { vx = 0, vy = 1.5, spin = 0, wait = 0 } = {}) {
    const { scene } = this.wall;
    scene.attach(o);
    if (this.wall.reduced) { this.gone(o); return; }
    this.all.push({ o, vx, vy, spin, wait });
    this.wall.wake(2);
  }
  gone(o) { this.wall.scene.remove(o); o.userData.drop?.(); }
  step(dt) {
    if (!this.all.length) return 0;
    const low = this.wall.eyeY - this.wall.vh / 2 - 1.5;
    this.all = this.all.filter(f => {
      if ((f.wait -= dt) > 0) return true;
      f.vy -= 24 * dt;
      f.o.position.x += f.vx * dt; f.o.position.y += f.vy * dt;
      f.o.position.z = Math.min(1.6, f.o.position.z + dt * 0.8);
      f.o.rotation.z += f.spin * dt;
      if (f.o.position.y > low) return true;
      this.gone(f.o);
      return false;
    });
    return 1;
  }
}

/** Opens in the air, comes down over string and paper, and bites. */
export function clipOn(wall, pin, delay, bite) {
  const { g, peg } = pin, T = wall.reduced ? 0.001 : 1, side = pin.side || 1;
  gsap.killTweensOf([g.position, g.rotation, peg.scale]);
  g.visible = false;
  const tl = gsap.timeline({ delay: delay * T, onUpdate: () => wall.wake(0.4) });
  tl.set(g, { visible: true })
    .fromTo(g.position, { y: 1.15, z: 0.95 }, { y: 0.1, z: 0.12, duration: 0.26 * T, ease: 'power2.out' }, 0)
    .fromTo(g.rotation, { z: pin.lean + side * 0.42 }, { z: pin.lean, duration: 0.26 * T, ease: 'power2.out' }, 0)
    .fromTo(peg.scale, { x: 1.32, y: 0.96 }, { x: 1.38, y: 0.95, duration: 0.26 * T }, 0)
    .to(g.position, { y: 0, z: 0, duration: 0.07 * T, ease: 'power3.in' }, 0.3 * T)
    .to(peg.scale, { x: 1, y: 1, duration: 0.09 * T, ease: 'power4.in', onComplete: bite }, 0.3 * T)
    .to(peg.scale, { keyframes: [{ x: 0.93, duration: 0.05 * T }, { x: 1.03, duration: 0.07 * T }, { x: 1, duration: 0.08 * T }] });
  return tl;
}
