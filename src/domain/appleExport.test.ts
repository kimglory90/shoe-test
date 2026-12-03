/// <reference types="node" />
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createExportParser, exportDateToIso } from '../health/appleExport';

const XML = `<?xml version="1.0" encoding="UTF-8"?>
<HealthData locale="ko_KR">
 <Record type="HKQuantityTypeIdentifierBodyMass" sourceName="건강" unit="kg" creationDate="2025-01-01 08:00:00 +0900" startDate="2025-01-01 08:00:00 +0900" endDate="2025-01-01 08:00:00 +0900" value="72.5"/>
 <Record type="HKQuantityTypeIdentifierStepCount" sourceName="iPhone" unit="count" startDate="2025-01-02 08:00:00 +0900" endDate="2025-01-02 08:10:00 +0900" value="300"/>
 <Record type="HKQuantityTypeIdentifierBodyMass" sourceName="건강" unit="lb" creationDate="2025-03-01 08:00:00 +0900" startDate="2025-03-01 08:00:00 +0900" endDate="2025-03-01 08:00:00 +0900" value="154"/>
 <Workout workoutActivityType="HKWorkoutActivityTypeRunning" duration="30" durationUnit="min" sourceName="Nike Run Club" sourceVersion="1" startDate="2025-02-01 07:00:00 +0900" endDate="2025-02-01 07:31:00 +0900">
  <MetadataEntry key="HKIndoorWorkout" value="0"/>
  <MetadataEntry key="HKElevationAscended" value="4500 cm"/>
  <WorkoutEvent type="HKWorkoutEventTypeSegment" date="2025-02-01 07:05:00 +0900" duration="5" durationUnit="min"/>
  <WorkoutStatistics type="HKQuantityTypeIdentifierActiveEnergyBurned" startDate="x" endDate="y" sum="300" unit="Cal"/>
  <WorkoutStatistics type="HKQuantityTypeIdentifierDistanceWalkingRunning" startDate="x" endDate="y" sum="5.5" unit="km"/>
 </Workout>
 <Workout workoutActivityType="HKWorkoutActivityTypeCycling" duration="60" durationUnit="min" sourceName="Strava" startDate="2025-02-02 07:00:00 +0900" endDate="2025-02-02 08:00:00 +0900">
  <WorkoutStatistics type="HKQuantityTypeIdentifierDistanceCycling" sum="25" unit="km"/>
 </Workout>
 <Workout workoutActivityType="HKWorkoutActivityTypeRunning" duration="40" durationUnit="min" totalDistance="5" totalDistanceUnit="mi" sourceName="김&amp;Watch" startDate="2025-02-03 18:00:00 +0900" endDate="2025-02-03 18:40:00 +0900">
  <MetadataEntry key="HKIndoorWorkout" value="1"/>
 </Workout>
 <Workout workoutActivityType="HKWorkoutActivityTypeRunning" duration="10" durationUnit="min" sourceName="iPhone" startDate="2025-02-04 18:00:00 +0900" endDate="2025-02-04 18:10:00 +0900"/>
</HealthData>`;

function parseInChunks(xml: string, sizes: () => number) {
  const p = createExportParser();
  for (let i = 0; i < xml.length; ) {
    const n = sizes();
    p.push(xml.slice(i, i + n));
    i += n;
  }
  return p.finish();
}

test('날짜 변환', () => {
  assert.equal(exportDateToIso('2025-02-01 07:00:00 +0900'), '2025-01-31T22:00:00.000Z');
});

test('러닝만 추출, 거리/고도/실내/출처 파싱, 최신 체중', () => {
  const { runs, weightKg } = parseInChunks(XML, () => XML.length);
  assert.equal(runs.length, 2); // 사이클링, 거리 없는 러닝 제외
  const [nrc, watch] = runs;
  assert.equal(nrc.distanceM, 5500);
  assert.equal(nrc.durationS, 1800);
  assert.equal(nrc.elevationGainM, 45);
  assert.equal(nrc.indoor, false);
  assert.equal(nrc.sourceId, 'com.nike.nikeplus-gps');
  assert.ok(Math.abs(watch.distanceM - 8046.72) < 0.01);
  assert.equal(watch.indoor, true);
  assert.equal(watch.sourceName, '김&Watch');
  assert.equal(weightKg, 69.9); // 154 lb, 3월 기록이 최신
});

test('어떤 크기로 잘라 넣어도 같은 결과', () => {
  const whole = parseInChunks(XML, () => XML.length);
  for (const size of [1, 7, 33, 64, 100]) {
    assert.deepEqual(parseInChunks(XML, () => size), whole, `chunk ${size}`);
  }
  let seed = 42;
  const rand = () => ((seed = (seed * 1103515245 + 12345) % 2 ** 31), 1 + (seed % 200));
  assert.deepEqual(parseInChunks(XML, rand), whole);
});
