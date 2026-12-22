interface RateLimitBucket {
  timestamps: number[];
}

const MAX_BUCKETS = 2000;
const store = new Map<string, RateLimitBucket>();

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

/**
 * Sliding-window rate limiter cho các endpoint nhạy cảm (đăng nhập, đăng ký, tải tệp, cron).
 * Phù hợp với Vercel Fluid Compute (tái sử dụng instance cho nhiều request đồng thời).
 */
export function checkRateLimit(
  key: string,
  limit: number,
  windowMs: number,
  nowMs: number = Date.now()
): RateLimitResult {
  const cutoff = nowMs - windowMs;
  const existing = store.get(key);
  const validTimestamps = existing
    ? existing.timestamps.filter((t) => t > cutoff)
    : [];

  if (validTimestamps.length >= limit) {
    const oldest = validTimestamps[0] ?? nowMs;
    const retryAfterSeconds = Math.max(1, Math.ceil((oldest + windowMs - nowMs) / 1000));
    store.set(key, { timestamps: validTimestamps });
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds,
    };
  }

  validTimestamps.push(nowMs);
  if (!store.has(key) && store.size >= MAX_BUCKETS) {
    const oldestKey = store.keys().next().value;
    if (oldestKey) store.delete(oldestKey);
  }
  store.set(key, { timestamps: validTimestamps });

  return {
    allowed: true,
    remaining: Math.max(0, limit - validTimestamps.length),
    retryAfterSeconds: 0,
  };
}

export function resetRateLimitStore(): void {
  store.clear();
}
