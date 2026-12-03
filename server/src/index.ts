import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import Anthropic from '@anthropic-ai/sdk';
import { LookupError, lookupShoe, type ShoeSpec } from './lookup';

/**
 * POST /lookup  { "query": "Saucony Endorphin Speed 6" }  →  ShoeSpec
 *
 * 환경 변수
 *  - ANTHROPIC_API_KEY : Claude API 키 (필수, 서버에만 보관)
 *  - APP_SHARED_KEY    : 설정 시 x-app-key 헤더 일치 요청만 허용 (앱 번들에 들어가므로 완전한 보안은 아님)
 *  - PORT              : 기본 8787
 */
const PORT = Number(process.env.PORT ?? 8787);
const APP_KEY = process.env.APP_SHARED_KEY;
const CACHE_TTL_MS = 30 * 86_400_000;
const RATE_LIMIT = { windowMs: 3_600_000, max: 20 };

const cache = new Map<string, { at: number; value: ShoeSpec }>();
const inflight = new Map<string, Promise<ShoeSpec>>();
const hits = new Map<string, number[]>();

const cacheKey = (q: string) => q.toLowerCase().replace(/[\s\-_.]/g, '');

function rateLimited(ip: string): boolean {
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < RATE_LIMIT.windowMs);
  recent.push(now);
  hits.set(ip, recent);
  return recent.length > RATE_LIMIT.max;
}

function send(res: ServerResponse, status: number, body: unknown) {
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'access-control-allow-origin': '*',
    'access-control-allow-headers': 'content-type, x-app-key',
  });
  res.end(JSON.stringify(body));
}

async function readJson(req: IncomingMessage): Promise<unknown> {
  let raw = '';
  for await (const chunk of req) {
    raw += chunk;
    if (raw.length > 4096) throw new LookupError('요청이 너무 큽니다.');
  }
  return JSON.parse(raw || '{}');
}

const server = createServer(async (req, res) => {
  if (req.method === 'OPTIONS') return send(res, 204, null);
  if (req.method !== 'POST' || req.url !== '/lookup') return send(res, 404, { error: 'not found' });
  if (APP_KEY && req.headers['x-app-key'] !== APP_KEY) return send(res, 401, { error: 'unauthorized' });
  if (rateLimited(req.socket.remoteAddress ?? 'unknown')) {
    return send(res, 429, { error: '조회 요청이 많습니다. 잠시 후 다시 시도해 주세요.' });
  }

  try {
    const body = (await readJson(req)) as { query?: unknown };
    const query = typeof body.query === 'string' ? body.query.trim() : '';
    if (query.length < 2 || query.length > 100) return send(res, 400, { error: '모델명을 2~100자로 입력해 주세요.' });

    const key = cacheKey(query);
    const cached = cache.get(key);
    if (cached && Date.now() - cached.at < CACHE_TTL_MS) return send(res, 200, cached.value);

    // 같은 모델 동시 요청은 한 번만 조회
    let pending = inflight.get(key);
    if (!pending) {
      pending = lookupShoe(query).finally(() => inflight.delete(key));
      inflight.set(key, pending);
    }
    const value = await pending;
    if (value.found) cache.set(key, { at: Date.now(), value });
    send(res, 200, value);
  } catch (err) {
    if (err instanceof LookupError) return send(res, 422, { error: err.message });
    if (err instanceof SyntaxError) return send(res, 400, { error: '잘못된 JSON 입니다.' });
    if (err instanceof Anthropic.RateLimitError) return send(res, 503, { error: 'AI 사용량 한도에 도달했습니다.' });
    if (err instanceof Anthropic.AuthenticationError) {
      console.error('Anthropic 인증 실패 — ANTHROPIC_API_KEY 를 확인하세요.');
      return send(res, 500, { error: '서버 설정 오류' });
    }
    if (err instanceof Anthropic.APIError) {
      console.error(`Anthropic API ${err.status}:`, err.message);
      return send(res, 502, { error: 'AI 조회에 실패했습니다.' });
    }
    console.error(err);
    send(res, 500, { error: '알 수 없는 오류' });
  }
});

server.listen(PORT, () => console.log(`shoe lookup server on :${PORT}`));
