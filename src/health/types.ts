import type { HealthPlatform, Run } from '../domain/types';

export interface HealthSource {
  platform: HealthPlatform;
  /** 사용자에게 보여줄 이름 */
  label: string;
  /** 이 플랫폼에서 어떤 앱 데이터가 들어오는지 안내 */
  description: string;
  isAvailable(): Promise<boolean>;
  requestAccess(): Promise<boolean>;
  fetchRuns(since: Date): Promise<Run[]>;
  fetchWeightKg(): Promise<number | undefined>;
}
