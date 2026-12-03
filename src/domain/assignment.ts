import type { Run, Shoe } from './types';

/** runId -> shoeId 수동 배정. null 은 '신발 없음(배정 제외)' */
export type Overrides = Record<string, string | null>;

function activeAt(shoe: Shoe, iso: string): boolean {
  if (iso < shoe.startDate) return false;
  if (shoe.retiredAt && iso > shoe.retiredAt) return false;
  return true;
}

/**
 * 러닝을 신발에 배정한다.
 * 1) 사용자의 수동 배정이 최우선
 * 2) 해당 시점에 사용 중인 기본 신발
 * 3) 해당 시점에 사용 중인 신발 중 가장 최근에 개시한 것
 */
export function assignRuns(runs: Run[], shoes: Shoe[], overrides: Overrides): Map<string, Run[]> {
  const result = new Map<string, Run[]>(shoes.map((s) => [s.id, []]));
  for (const run of runs) {
    let shoeId: string | null | undefined = overrides[run.id];
    if (shoeId === undefined) {
      const candidates = shoes.filter((s) => activeAt(s, run.start));
      const pick =
        candidates.find((s) => s.isDefault) ??
        [...candidates].sort((a, b) => b.startDate.localeCompare(a.startDate))[0];
      shoeId = pick?.id ?? null;
    }
    if (shoeId && result.has(shoeId)) result.get(shoeId)!.push(run);
  }
  return result;
}

export function shoeIdForRun(
  runId: string,
  assignment: Map<string, Run[]>,
): string | undefined {
  for (const [shoeId, runs] of assignment) {
    if (runs.some((r) => r.id === runId)) return shoeId;
  }
  return undefined;
}
