import type { ShoeSpecResult } from '../domain/shoeSearch';
import type { MidsoleLayer, PlateType, ShoeCategory } from '../domain/types';
import type { Confidence, FoamFamily } from '../domain/foams';

/** 조회 서버 주소 (server/ 를 배포한 URL). 예: https://shoe-lookup.example.com */
const LOOKUP_URL = process.env.EXPO_PUBLIC_SHOE_LOOKUP_URL;
const APP_KEY = process.env.EXPO_PUBLIC_SHOE_LOOKUP_KEY;

export const aiLookupAvailable = () => Boolean(LOOKUP_URL);

interface ServerSpec {
  found: boolean;
  brand: string;
  model: string;
  category: ShoeCategory;
  midsole: { foamName: string; family: FoamFamily; share: number; confidence: Confidence }[];
  plate: PlateType;
  confidence: Confidence;
  sources: string[];
  note: string;
}

export class AiLookupError extends Error {}

export async function aiLookup(query: string): Promise<ShoeSpecResult> {
  if (!LOOKUP_URL) throw new AiLookupError('AI 조회 서버가 설정되지 않았습니다.');
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 180_000); // 웹 검색 포함 최대 3분
  try {
    const res = await fetch(`${LOOKUP_URL.replace(/\/$/, '')}/lookup`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...(APP_KEY ? { 'x-app-key': APP_KEY } : {}) },
      body: JSON.stringify({ query }),
      signal: controller.signal,
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) throw new AiLookupError(body.error ?? `조회 실패 (${res.status})`);
    const spec = body as ServerSpec;
    if (!spec.found) throw new AiLookupError(spec.note || '해당 모델 정보를 찾지 못했습니다.');
    const midsole: MidsoleLayer[] = spec.midsole.map((l) => ({ ...l }));
    return {
      brand: spec.brand,
      model: spec.model,
      category: spec.category,
      midsole,
      plate: spec.plate,
      spec: { source: 'ai', confidence: spec.confidence, sources: spec.sources, note: spec.note },
    };
  } catch (e) {
    if (e instanceof AiLookupError) throw e;
    if (e instanceof Error && e.name === 'AbortError') throw new AiLookupError('조회 시간이 초과되었습니다.');
    throw new AiLookupError('네트워크 오류로 조회하지 못했습니다.');
  } finally {
    clearTimeout(timer);
  }
}
