import test from 'node:test';
import assert from 'node:assert/strict';
import { plan, PRINT } from '../src/wall/layout.js';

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
test('strings of the same wall never cross', () => {
  for (const [, w, h] of screens) { const r = plan(40, w, h).ropes; for (let i = 1; i < r.length; i++) assert.ok(Math.max(r[i].a[1], r[i].b[1]) < Math.min(r[i - 1].a[1], r[i - 1].b[1])); }
});
