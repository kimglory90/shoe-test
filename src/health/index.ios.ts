import {
  getMostRecentQuantitySample,
  isHealthDataAvailableAsync,
  queryWorkoutSamples,
  requestAuthorization,
  WorkoutActivityType,
} from '@kingstinct/react-native-healthkit';
import { sourceNameFor } from '../domain/dedupe';
import type { Run } from '../domain/types';
import type { HealthSource } from './types';

const METERS_PER: Record<string, number> = { m: 1, km: 1000, mi: 1609.344, ft: 0.3048, yd: 0.9144 };
const toMeters = (q?: { unit: string; quantity: number }) =>
  q ? q.quantity * (METERS_PER[q.unit] ?? 1) : 0;
const SECONDS_PER: Record<string, number> = { s: 1, min: 60, hr: 3600 };

/**
 * Apple 건강(HealthKit).
 * Nike Run Club, Apple Watch 운동 앱, Strava, Garmin 등 대부분의 러닝 앱이
 * 러닝을 HealthKit 에 기록하므로 여기서 한 번에 읽어온다.
 */
export const healthSource: HealthSource = {
  platform: 'healthkit',
  label: 'Apple 건강',
  description: 'Nike Run Club, Apple Watch, Strava 등 건강 앱에 기록된 러닝을 불러옵니다.',

  isAvailable: () => isHealthDataAvailableAsync(),

  requestAccess: () =>
    requestAuthorization({
      toRead: ['HKWorkoutTypeIdentifier', 'HKQuantityTypeIdentifierBodyMass'],
    }),

  async fetchRuns(since) {
    const workouts = await queryWorkoutSamples({
      limit: 0,
      ascending: true,
      filter: {
        workoutActivityType: WorkoutActivityType.running,
        date: { startDate: since },
      },
    });
    return workouts
      .map((w): Run => {
        const meta = w.metadata as Record<string, unknown>;
        const elevation = meta.HKElevationAscended as { unit: string; quantity: number } | undefined;
        const bundleId = w.sourceRevision.source.bundleIdentifier;
        return {
          id: w.uuid,
          platform: 'healthkit',
          sourceId: bundleId,
          sourceName: sourceNameFor(bundleId, w.sourceRevision.source.name),
          start: w.startDate.toISOString(),
          end: w.endDate.toISOString(),
          distanceM: toMeters(w.totalDistance),
          durationS: w.duration.quantity * (SECONDS_PER[w.duration.unit] ?? 1),
          indoor: meta.HKIndoorWorkout === true || meta.HKIndoorWorkout === 1,
          elevationGainM: elevation ? toMeters(elevation) : undefined,
        };
      })
      .filter((r) => r.distanceM > 0);
  },

  async fetchWeightKg() {
    const sample = await getMostRecentQuantitySample('HKQuantityTypeIdentifierBodyMass', 'kg');
    return sample?.quantity;
  },
};
