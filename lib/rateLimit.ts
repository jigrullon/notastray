import { Ratelimit } from '@upstash/ratelimit';
import { Redis } from '@upstash/redis';

// Single rate-limit backend (Upstash Redis). Routes create limiters with
// createRateLimiter() and pass a per-subject identifier to .limit(), so each
// route's keys stay separate by the identifier they use.

const redis = new Redis({
  url: process.env.KV_REST_API_URL!,
  token: process.env.KV_REST_API_TOKEN!,
});

type Window = Parameters<typeof Ratelimit.slidingWindow>[1];

/** Sliding-window limiter: at most `limit` requests per `window` for each identifier. */
export function createRateLimiter(limit: number, window: Window): Ratelimit {
  return new Ratelimit({
    redis,
    limiter: Ratelimit.slidingWindow(limit, window),
    analytics: false,
  });
}
