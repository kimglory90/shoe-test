/// <reference types="node" />
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { computeDurability, paceFactor, recoveryFactor, statusOf } from './wearModel';
import { assignRuns } from './assignment';
import { dedupeRuns } from './dedupe';
import type { Run, Shoe } from './types';

const shoe = (o: Partial<Shoe> = {}): Shoe => ({
  id: 's1', brand: 'B', model: 'M', category: 'daily',
  startDate: '2026-01-01T00:00:00.000Z', initialKm: 0, isDefault: false, ...o,
});
const run = (o: Partial<Run> = {}): Run => ({
  id: 'r1', platform: 'mock', sourceId: 'x', sourceName: 'x',
  start: '2026-02-01T07:00:00.000Z', end: '2026-02-01T08:00:00.000Z',
  distanceM: 10_000, durationS: 3600, indoor: false, ...o,
});

test('6:00/km 페이스는 계수 1.0, 빠를수록 증가, 범위 제한', () => {
  assert.equal(paceFactor(run()), 1);
  assert.ok(paceFactor(run({ durationS: 2400 })) > 1.1); // 4:00/km
  assert.equal(paceFactor(run({ durationS: 600 })), 1.25);
  assert.equal(paceFactor(run({ durationS: 9000 })), 0.9);
});

test('회복 시간 계수', () => {
  assert.equal(recoveryFactor(undefined), 1);
  assert.equal(recoveryFactor(12), 1.1);
  assert.equal(recoveryFactor(30), 1.03);
  assert.equal(recoveryFactor(72), 1);
});

test('기준 조건에서 유효 거리 = 실제 거리, 노화만큼 추가 감소', () => {
  const now = new Date('2026-07-02T12:00:00.000Z'); // 개시 후 ~0.5년
  const d = computeDurability(shoe(), [run()], { weightKg: 70 }, now);
  assert.equal(d.actualKm, 10);
  assert.equal(d.effectiveKm, 10);
  assert.ok(Math.abs(d.agingKm - 650 * 0.08 * 0.5) < 1);
  assert.ok(d.remaining < 1 - 10 / 650 && d.remaining > 0.9);
  assert.equal(d.status, 'good');
});

test('노면(트레드밀)은 미드솔 마모에 영향 없음, 무거운 러너는 많다', () => {
  const now = new Date('2026-02-02T00:00:00.000Z');
  const indoor = computeDurability(shoe(), [run({ indoor: true })], { weightKg: 70 }, now);
  const heavy = computeDurability(shoe(), [run()], { weightKg: 91 }, now);
  assert.ok(Math.abs(indoor.effectiveKm - 10) < 1e-9);
  assert.ok(Math.abs(heavy.effectiveKm - 13) < 1e-9);
});

test('수명 초과 시 0%, replace 상태', () => {
  const d = computeDurability(shoe({ initialKm: 700 }), [], { weightKg: 70 });
  assert.equal(d.remaining, 0);
  assert.equal(d.status, 'replace');
  assert.equal(statusOf(0.1), 'replaceSoon');
  assert.equal(statusOf(0.3), 'worn');
});

test('교체 예상일은 최근 러닝이 있을 때만 계산', () => {
  const now = new Date('2026-02-10T00:00:00.000Z');
  const runs = Array.from({ length: 5 }, (_, i) =>
    run({ id: `r${i}`, start: `2026-02-0${i + 1}T07:00:00.000Z`, end: `2026-02-0${i + 1}T08:00:00.000Z` }));
  const d = computeDurability(shoe(), runs, { weightKg: 70 }, now);
  assert.ok(d.projectedReplaceDate && d.projectedReplaceDate > now.toISOString());
  assert.equal(computeDurability(shoe(), [], { weightKg: 70 }, now).projectedReplaceDate, undefined);
});

test('배정: 수동 > 기본 신발 > 최근 개시, 기간 밖 제외', () => {
  const a = shoe({ id: 'a', startDate: '2026-01-01T00:00:00.000Z' });
  const b = shoe({ id: 'b', startDate: '2026-01-15T00:00:00.000Z' });
  const c = shoe({ id: 'c', startDate: '2026-01-10T00:00:00.000Z', isDefault: true, retiredAt: '2026-03-01T00:00:00.000Z' });
  const runs = [
    run({ id: 'early', start: '2026-01-05T07:00:00.000Z' }), // a만 활성
    run({ id: 'mid', start: '2026-02-01T07:00:00.000Z' }), // c 기본
    run({ id: 'late', start: '2026-04-01T07:00:00.000Z' }), // c 은퇴 → b
    run({ id: 'manual', start: '2026-02-02T07:00:00.000Z' }),
    run({ id: 'excluded', start: '2026-02-03T07:00:00.000Z' }),
  ];
  const m = assignRuns(runs, [a, b, c], { manual: 'a', excluded: null });
  assert.deepEqual(m.get('a')!.map((r) => r.id), ['early', 'manual']);
  assert.deepEqual(m.get('b')!.map((r) => r.id), ['late']);
  assert.deepEqual(m.get('c')!.map((r) => r.id), ['mid']);
});

test('중복 제거: 겹치는 기록은 Nike Run Club 우선', () => {
  const watch = run({ id: 'w', sourceId: 'com.apple.health.ABC', distanceM: 10_100 });
  const nrc = run({ id: 'n', sourceId: 'com.nike.nikeplus-gps', start: '2026-02-01T07:01:00.000Z' });
  const other = run({ id: 'o', start: '2026-02-02T07:00:00.000Z', end: '2026-02-02T08:00:00.000Z' });
  assert.deepEqual(dedupeRuns([watch, nrc, other]).map((r) => r.id), ['n', 'o']);
});
