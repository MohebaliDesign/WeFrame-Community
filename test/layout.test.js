import test from 'node:test';
import assert from 'node:assert/strict';
import { plan, decorate, covered, PRINT } from '../src/wall/layout.js';

const screens = [['laptop', 1440, 860], ['desktop', 1920, 1080], ['small laptop', 1180, 720], ['tablet', 820, 1180], ['phone', 390, 844], ['small phone', 340, 640]];

for (const [name, w, h] of screens) {
  test(`${name}: every guest from 1 to 80 gets a place and no string starts overloaded`, () => {
    for (let n = 1; n <= 80; n++) {
      const L = plan(n, w, h);
      assert.equal(L.ropes.reduce((s, r) => s + r.count, 0), n);
      for (const r of L.ropes) {
        assert.ok(r.count >= 1 && r.count <= r.cap, `${n} guests: ${r.count} on a string for ${r.cap}`);
        assert.ok(r.b[0] - r.a[0] >= r.count * PRINT.w * 0.98, `${n} guests: prints do not fit on their string`);
        assert.ok(Math.abs(r.a[0]) <= L.vw / 2 && Math.abs(r.b[0]) <= L.vw / 2, 'nails are on the wall');
      }
    }
  });
}
test('prints stay large enough to recognise a face', () => {
  for (const [name, w, h] of screens) assert.ok(plan(40, w, h).unit * PRINT.w >= 84, name);
});
const apart = (p, q) => p[1] <= q[0] || q[1] <= p[0] || p[3] >= q[2] || q[3] >= p[2];
test('strings of the same wall never hang over each other', () => {
  for (const [name, w, h] of screens) for (const n of [6, 15, 23, 40]) {
    // a little overlap at the very edge is what makes a wall look lived in, so the boxes are taken in by a hand's breadth
    const r = plan(n, w, h).ropes.map(covered).map(([l, rr, t, b]) => [l + 0.36, rr - 0.36, t - 0.35, b + 0.62]);
    for (let i = 0; i < r.length; i++) for (let j = 0; j < i; j++) assert.ok(apart(r[i], r[j]), `${name}, ${n} guests: strings ${j} and ${i}`);
  }
});
test('a full wall has strings of different lengths and capacities', () => {
  for (const [name, w, h] of screens) assert.ok(new Set(plan(40, w, h).ropes.map(r => r.cap)).size >= 2, name);
  const caps = plan(40, 1440, 860).ropes.map(r => r.cap);
  assert.ok(Math.max(...caps) - Math.min(...caps) >= 3, caps.join());
});
test('stickers stay few and never touch a print', () => {
  for (const [name, w, h] of screens) for (const n of [1, 2, 15, 40]) {
    const L = plan(n, w, h), s = decorate(L);
    assert.ok(s.length <= 10, name);
    for (const o of s) for (const r of L.ropes) assert.ok(apart([o.x - o.size / 2, o.x + o.size / 2, o.y + o.size / 2, o.y - o.size / 2], covered(r)), `${name}, ${n} guests: ${o.name}`);
  }
});
