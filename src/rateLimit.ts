// Checkout rate limiting + idempotent replays.
// Fixed window: 20 req/min per IP. Redis when REDIS_URL is set and
// reachable, otherwise an in-memory Map. Backend choice is logged once.
import { createHash } from 'node:crypto';
import type { Context, Next } from 'hono';
import Redis from 'ioredis';

const WINDOW_MS = 60_000;
const LIMIT = 20;
const IDEMPOTENCY_TTL_S = 600;

let redis: Redis | null = null;
if (process.env.REDIS_URL) {
  try {
    const client: Redis = new Redis(process.env.REDIS_URL, {
      lazyConnect: true,
      enableOfflineQueue: false,
      maxRetriesPerRequest: 1,
      retryStrategy: () => null,
    });
    client.on('error', () => {
      /* stay on memory fallback; retried per window */
    });
    void client
      .connect()
      .then(() => {
        redis = client;
        console.log('rate limiter: using redis backend');
      })
      .catch(() => {
        console.log('rate limiter: redis unreachable, using in-memory store');
      });
  } catch {
    console.log('rate limiter: redis init failed, using in-memory store');
  }
} else {
  console.log('rate limiter: no REDIS_URL, using in-memory store');
}

interface WindowEntry {
  count: number;
  resetAt: number;
}
const windows = new Map<string, WindowEntry>();

interface CachedResponse {
  status: number;
  body: string;
  contentType: string;
  expiresAt: number;
}
const idemMemory = new Map<string, CachedResponse>();

function clientIp(c: Context): string {
  const fwd = c.req.header('x-forwarded-for');
  if (fwd) {
    const first = fwd.split(',')[0].trim();
    if (first) return first;
  }
  return c.req.header('x-real-ip')?.trim() || 'unknown';
}

async function redisIncr(key: string): Promise<number | null> {
  if (!redis) return null;
  try {
    const count = await redis.incr(key);
    if (count === 1) await redis.expire(key, 70);
    return count;
  } catch {
    return null;
  }
}

function memoryIncr(key: string): number {
  const nowMs = Date.now();
  const entry = windows.get(key);
  if (!entry || entry.resetAt <= nowMs) {
    windows.set(key, { count: 1, resetAt: nowMs + WINDOW_MS });
    if (windows.size > 10000) {
      for (const [k, v] of windows) {
        if (v.resetAt <= nowMs) windows.delete(k);
        if (windows.size <= 9000) break;
      }
    }
    return 1;
  }
  entry.count += 1;
  return entry.count;
}

function idemKey(c: Context, rawBody: string): string | null {
  const key = c.req.header('idempotency-key');
  if (!key) return null;
  return (
    'idem:checkout:' +
    createHash('sha256').update(key + ':' + c.req.method + ':' + c.req.path + ':' + rawBody).digest('hex')
  );
}

async function idemGet(key: string): Promise<CachedResponse | null> {
  if (redis) {
    try {
      const raw = await redis.get(key);
      if (raw) return JSON.parse(raw) as CachedResponse;
    } catch {
      /* fall through to memory */
    }
  }
  const hit = idemMemory.get(key);
  if (!hit) return null;
  if (hit.expiresAt <= Date.now()) {
    idemMemory.delete(key);
    return null;
  }
  return hit;
}

async function idemSet(key: string, value: Omit<CachedResponse, 'expiresAt'>): Promise<void> {
  const record: CachedResponse = { ...value, expiresAt: Date.now() + IDEMPOTENCY_TTL_S * 1000 };
  if (redis) {
    try {
      await redis.set(key, JSON.stringify(record), 'EX', IDEMPOTENCY_TTL_S);
      return;
    } catch {
      /* fall through to memory */
    }
  }
  idemMemory.set(key, record);
}

// Safe diagnostic: exposes only which backend is active, never credentials.
export function rateLimitBackend(): 'redis' | 'memory' {
  return redis ? 'redis' : 'memory';
}

export async function rateLimitCheckout(c: Context, next: Next): Promise<Response | void> {
  const windowId = Math.floor(Date.now() / WINDOW_MS);
  const rlKey = `rl:checkout:${clientIp(c)}:${windowId}`;
  const counted = (await redisIncr(rlKey)) ?? memoryIncr(rlKey);
  if (counted > LIMIT) {
    return c.json({ error: 'Too many requests' }, 429);
  }

  let rawBody = '';
  try {
    rawBody = await c.req.raw.clone().text();
  } catch {
    rawBody = '';
  }
  const key = idemKey(c, rawBody);
  if (key && c.req.method === 'POST') {
    const hit = await idemGet(key);
    if (hit) {
      return new Response(hit.body, {
        status: hit.status,
        headers: {
          'Content-Type': hit.contentType,
          'X-Idempotency-Replayed': 'true',
        },
      });
    }
  }

  await next();

  if (key && c.req.method === 'POST') {
    try {
      const res = c.res.clone();
      const body = await res.text();
      await idemSet(key, {
        status: res.status,
        body,
        contentType: res.headers.get('content-type') || 'application/json',
      });
    } catch {
      /* caching must never break checkout */
    }
  }
}
