/// <reference types="node" />
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { findInDb, suggestLines } from './shoeSearch';
import { SHOE_DB } from '../data/shoeDb';
import { FOAMS } from './foams';
import { cushionRetention, lifespanOf } from './wearModel';
import type { Shoe } from './types';

const one = (q: string) => {
  const r = findInDb(q);
  assert.equal(r.length, 1, `"${q}" → ${JSON.stringify(r.map((x) => x.model))}`);
  return r[0];
};

test('영문/한글/붙여쓰기 입력 모두 매칭', () => {
  assert.equal(one('Nike Pegasus 41').midsole[0].foamName, 'ReactX');
  assert.equal(one('나이키 페가수스 40').midsole[0].foamName, 'React');
  assert.equal(one('pegasus41').model, 'Pegasus 41');
  assert.equal(one('젤님버스 27').brand, 'ASICS');
  assert.equal(one('Gel-Nimbus 27').model, 'Gel-Nimbus 27');
  assert.equal(one('nimbus 27').model, 'Gel-Nimbus 27');
  assert.equal(one('1080v14').brand, 'New Balance');
  assert.equal(one('뉴발란스 레벨 v5').midsole[0].family, 'PEBA_BLEND');
  assert.equal(one('GT-2000 13').model, 'GT-2000 13');
  assert.equal(one('보스턴 13').midsole.length, 2);
  assert.equal(one('Hyperion Elite 4 PB').midsole[0].foamName, 'DNA Gold');
});

test('가장 긴 라인명 우선: Pegasus Trail / Pegasus Plus / Ultraboost 5X', () => {
  assert.equal(one('Pegasus Trail 5').category, 'trail');
  assert.equal(one('Pegasus Plus').midsole[0].foamName, 'ZoomX');
  assert.equal(one('ultraboost 5x').model, 'Ultraboost 5X');
  assert.equal(one('ultraboost 5').model, 'Ultraboost 5');
});

test('버전별로 폼이 다름: Bondi 8 → CMEVA, Bondi 9 → 초임계 EVA', () => {
  assert.equal(one('Hoka Bondi 8').midsole[0].family, 'EVA');
  assert.equal(one('Hoka Bondi 9').midsole[0].family, 'SC_EVA');
});

test('DB 범위 밖 버전이나 없는 모델은 빈 결과 (→ AI 조회)', () => {
  assert.deepEqual(findInDb('Pegasus 43'), []);
  assert.deepEqual(findInDb('Novablast 6'), []);
  assert.deepEqual(findInDb('Pegasus'), []); // 버전 필수 라인
  assert.deepEqual(findInDb('Unknown Brand Zoom 3000'), []);
});

test('신뢰도는 매핑/소재 중 낮은 쪽', () => {
  assert.equal(one('Saucony Endorphin Speed 4').spec.confidence, 'official');
  assert.equal(one('Nike Pegasus 41').spec.confidence, 'estimated'); // ReactX 소재 추정
});

test('자동완성', () => {
  const s = suggestLines('노바');
  assert.equal(s[0].line, 'Novablast');
  assert.equal(s[0].versions, '3–5');
});

test('DB 무결성: 폼 id 존재, 비중 합 1, 버전 범위 유효', () => {
  for (const e of SHOE_DB) {
    const sum = e.midsole.reduce((a, [, s]) => a + s, 0);
    assert.ok(Math.abs(sum - 1) < 1e-9, `${e.line} 비중 합 ${sum}`);
    for (const [id] of e.midsole) assert.ok(FOAMS[id], `${e.line}: ${id}`);
    if (e.from !== undefined) assert.ok(e.to! >= e.from, e.line);
  }
});

test('폼 계열에 따라 수명과 쿠션 곡선이 달라짐', () => {
  const base: Shoe = { id: 'x', brand: 'b', model: 'm', category: 'daily', startDate: '2026-01-01', initialKm: 0, isDefault: false };
  const eva = { ...base, midsole: one('Clifton 10').midsole };
  const tpu = { ...base, midsole: one('Saucony Ride 17').midsole };
  const racer = { ...base, category: 'racing' as const, midsole: one('Vaporfly 3').midsole };
  assert.equal(lifespanOf(eva), 600);
  assert.equal(lifespanOf(tpu), 850);
  assert.equal(lifespanOf(racer), 410);
  // EVA: Cook 외 — 80km 에서 ~75%, 400km 에서 ~58~60% 수렴
  const r80 = cushionRetention(80, eva.midsole);
  assert.ok(r80 > 0.72 && r80 < 0.78, String(r80));
  assert.ok(Math.abs(cushionRetention(400, eva.midsole) - 0.585) < 0.01);
  assert.ok(cushionRetention(400, tpu.midsole) > cushionRetention(400, eva.midsole));
});
