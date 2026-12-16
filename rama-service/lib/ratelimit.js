// Global rate limits backed by Upstash Redis (Vercel Marketplace; env KV_REST_API_URL/TOKEN or UPSTASH_REDIS_REST_URL/TOKEN).
// The site proxy calls this service from shared Vercel IPs, so limits key on the owner (demo id) and bowl, plus a
// service-wide ceiling. Fails open (logs) if Redis is unreachable so Rama stays up; disabled if env vars are absent.
import { Ratelimit } from '@upstash/ratelimit';
import { Redis } from '@upstash/redis';

const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
const n = (k, d) => Number(process.env[k]) || d;
export const RATE_LIMITS = {
  perBowl: n('RAMA_RL_PER_BOWL', 12),     // writes (handoff/messages) per owner+bowl per minute
  perOwner: n('RAMA_RL_PER_OWNER', 40),   // all non-stream calls per owner per minute
  perIp: n('RAMA_RL_PER_IP', 120),        // all non-stream calls per source IP per minute
  global: n('RAMA_RL_GLOBAL', 600),       // whole service per minute
};

let limiters = null;
if (url && token) {
  const redis = new Redis({ url, token });
  const mk = (p, max) => new Ratelimit({ redis, limiter: Ratelimit.slidingWindow(max, '60 s'), prefix: `rama:rl:${p}`, analytics: false, timeout: 1500 });
  limiters = { bowl: mk('bowl', RATE_LIMITS.perBowl), owner: mk('owner', RATE_LIMITS.perOwner), ip: mk('ip', RATE_LIMITS.perIp), global: mk('global', RATE_LIMITS.global) };
}
export const rateLimitEnabled = !!limiters;

// Returns null if allowed, or { scope, retryAfter } if limited.
export async function checkLimits({ ip, owner, bowl, write }) {
  if (!limiters) return null;
  try {
    const checks = [['global', 'all'], ['ip', ip || 'unknown'], ['owner', owner.toLowerCase()]];
    if (write) checks.push(['bowl', `${owner.toLowerCase()}:${bowl}`]);
    const res = await Promise.all(checks.map(([s, k]) => limiters[s].limit(k).then((r) => [s, r])));
    const hit = res.find(([, r]) => !r.success);
    if (!hit) return null;
    return { scope: hit[0], retryAfter: Math.max(1, Math.ceil((hit[1].reset - Date.now()) / 1000)) };
  } catch (e) { console.error('ratelimit error (failing open)', e && e.message); return null; }
}
