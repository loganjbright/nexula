// Checks that the model behaves as Hodgkin & Huxley (1952) describe. Run with `npm test`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { simulate, spiked, spikeCount, phases, restState, currents, rates, REST_MV } from './hh.ts';

test('at rest the total ionic current is ~zero (Table 3 footnote: Vl chosen for this)', () => {
  const c = currents(restState());
  assert.ok(Math.abs(c.INa + c.IK + c.Il) < 0.01);
});

test('rate functions are finite at their removable singularities (V = −10, V = −25)', () => {
  for (const V of [-10, -25]) for (const v of Object.values(rates(V))) assert.ok(Number.isFinite(v));
  assert.ok(Math.abs(rates(-10).an - 0.1) < 1e-9);
  assert.ok(Math.abs(rates(-25).am - 1) < 1e-9);
});

test('with no stimulus the membrane stays at rest', () => {
  const tr = simulate([], 30);
  for (const v of tr.mv) assert.ok(Math.abs(v - REST_MV) < 0.1);
});

test('a strong pulse gives one spike that overshoots to about +40 mV and undershoots below rest', () => {
  const tr = simulate([{ t: 2, dur: 1, amp: 20 }], 30);
  assert.equal(spikeCount(tr), 1);
  const p = phases(tr)!;
  assert.ok(p.peakMV > 30 && p.peakMV < 50, `peak ${p.peakMV}`);
  assert.ok(p.troughMV < REST_MV - 5, `trough ${p.troughMV}`);
});

test('all or none: below threshold no spike; above it, the same-size spike', () => {
  assert.equal(spiked(simulate([{ t: 2, dur: 1, amp: 5 }], 30)), false);
  const a = phases(simulate([{ t: 2, dur: 1, amp: 10 }], 30))!.peakMV;
  const b = phases(simulate([{ t: 2, dur: 1, amp: 40 }], 30))!.peakMV;
  assert.ok(Math.abs(a - b) < 6, `peaks ${a} vs ${b}`);
});

test('refractory: a second pulse 3 ms later fails, even when strong; 20 ms later it works', () => {
  const two = (gap: number, amp: number) => spikeCount(simulate([{ t: 2, dur: 1, amp: 20 }, { t: 2 + gap, dur: 1, amp }], 2 + gap + 15));
  assert.equal(two(3, 20), 1);
  assert.equal(two(3, 60), 1);
  assert.equal(two(20, 20), 2);
});

test('relative refractory: around 11 ms a normal pulse fails but a stronger one works', () => {
  const two = (amp: number) => spikeCount(simulate([{ t: 2, dur: 1, amp: 20 }, { t: 13, dur: 1, amp }], 30));
  assert.equal(two(10), 1);
  assert.equal(two(40), 2);
});

test('the lesson’s refractory sequence behaves as the text says', () => {
  const p1 = { t: 3, dur: 1, amp: 10 };
  const ph = phases(simulate([p1], 40))!;
  const tAbs = ph.trough + .2 + .1;
  // absolute: a push 20× normal still fails
  assert.equal(spikeCount(simulate([p1, { t: tAbs, dur: 1, amp: 200 }], 40)), 1);
  // relative, at 13 ms: a normal push fails, a 4× push works
  const base = [p1, { t: tAbs, dur: 1, amp: 10 }];
  assert.equal(spikeCount(simulate([...base, { t: 13, dur: 1, amp: 10 }], 40)), 1);
  assert.equal(spikeCount(simulate([...base, { t: 13, dur: 1, amp: 10 }, { t: 16.1, dur: 1, amp: 40 }], 45)), 2);
});
