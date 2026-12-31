import assert from 'node:assert/strict';
import test from 'node:test';
import { Cloth, weave } from '../src/client/cloth.ts';

const NX = 21,
  NY = 15;
const make = () =>
  new Cloth(
    NX,
    NY,
    1.5,
    1,
    (u, v) => [-u * 1.45, v * 0.96, 0.03 * Math.sin(u * 9)],
    Array.from({ length: NY }, (_, j) => ({ i: j * NX, x: 0, y: j / (NY - 1), z: 0 })),
    (x, y, t) => [-2.5, -0.4, 3 * Math.sin(t * 3.9 + x * 9 + y * 2)],
    0.6,
  );

test('the flag stays tied, whole and never still for ten minutes of wind', () => {
  const c = make();
  let least = Infinity,
    worst = 0;
  for (let s = 0; s < 60 * 600; s++) {
    const before = s % 600 === 0 ? c.p.slice() : null;
    c.step(1 / 60);
    if (s % 2) c.normals();
    if (!before) continue;
    let far = 0;
    for (let i = 0; i < c.p.length; i++) far += Math.abs(c.p[i] - before[i]);
    if (s) least = Math.min(least, far);
    for (let j = 0; j < NY; j++) assert.ok(Math.abs(c.p[j * NX * 3]) < 1e-6, 'a pin moved');
    for (let j = 0; j < NY; j++)
      for (let i = 1; i < NX; i++) {
        const a = (j * NX + i) * 3,
          l = Math.hypot(c.p[a] - c.p[a - 3], c.p[a + 1] - c.p[a - 2], c.p[a + 2] - c.p[a - 1]);
        worst = Math.max(worst, l / (1.5 / (NX - 1)));
      }
  }
  assert.ok(c.p.every(Number.isFinite));
  assert.ok(least > 0.05, `almost still: ${least}`);
  assert.ok(worst < 1.25, `stretched ${worst} times`);
});

test('the same second of wind gives the same shape at 30, 60 and 120 pictures a second', () => {
  const shape = (fps) => {
    const c = make();
    for (let i = 0; i < fps; i++) c.run(1 / fps + 1e-9);
    return c.t;
  };
  for (const fps of [30, 60, 120]) assert.ok(Math.abs(shape(fps) - 1) < 0.04, String(fps));
});

test('the triangles use every point and no other', () => {
  const t = weave(NX, NY);
  assert.equal(t.length, (NX - 1) * (NY - 1) * 6);
  assert.equal(new Set(t).size, NX * NY);
});
