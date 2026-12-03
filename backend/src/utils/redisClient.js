import { createClient } from 'redis';
import env from '../config/environment.js';

/**
 * Encodes an array of command parts into a Redis RESP2 bulk-string array buffer.
 */
export const encodeRespCommand = (args = []) => {
  const parts = [`*${args.length}\r\n`];
  for (const arg of args) {
    const str = String(arg);
    const len = Buffer.byteLength(str, 'utf8');
    parts.push(`$${len}\r\n${str}\r\n`);
  }
  return Buffer.from(parts.join(''), 'utf8');
};

/**
 * Parses a single RESP2 reply frame from a Buffer, returning { value, consumed } or null if incomplete.
 */
export const parseRespReply = (buf, offset = 0) => {
  if (!buf || offset >= buf.length) return null;
  const prefix = String.fromCharCode(buf[offset]);
  const lineEnd = buf.indexOf('\r\n', offset);
  if (lineEnd === -1) return null;

  const line = buf.slice(offset + 1, lineEnd).toString('utf8');

  if (prefix === '+' || prefix === '-') {
    return {
      value: prefix === '-' ? new Error(line) : line,
      consumed: lineEnd + 2 - offset,
    };
  }

  if (prefix === ':') {
    return {
      value: Number.parseInt(line, 10),
      consumed: lineEnd + 2 - offset,
    };
  }

  if (prefix === '$') {
    const byteLen = Number.parseInt(line, 10);
    if (byteLen === -1) {
      return { value: null, consumed: lineEnd + 2 - offset };
    }
    const payloadStart = lineEnd + 2;
    const payloadEnd = payloadStart + byteLen;
    if (buf.length < payloadEnd + 2) return null;
    return {
      value: buf.slice(payloadStart, payloadEnd).toString('utf8'),
      consumed: payloadEnd + 2 - offset,
    };
  }

  if (prefix === '*') {
    const count = Number.parseInt(line, 10);
    if (count === -1) {
      return { value: null, consumed: lineEnd + 2 - offset };
    }
    const items = [];
    let cursor = lineEnd + 2;
    for (let i = 0; i < count; i += 1) {
      const parsed = parseRespReply(buf, cursor);
      if (!parsed) return null;
      items.push(parsed.value);
      cursor += parsed.consumed;
    }
    return { value: items, consumed: cursor - offset };
  }

  return null;
};

class RedisManager {
  constructor() {
    this.cmdClient = null;
    this.subClient = null;
    this.initialized = false;
    this._everConnected = false;
    this.localCache = new Map();
    this.stats = { hits: 0, misses: 0 };
  }

  async init() {
    if (!env.redis.url || this.initialized) return false;
    this.initialized = true;
    try {
      this.cmdClient = createClient({
        url: env.redis.url,
        RESP: 2,
        disableOfflineQueue: true,
        socket: {
          connectTimeout: 3000,
          reconnectStrategy: (retries) => (this._everConnected ? Math.min(retries * 500, 5000) : false),
        },
      });
      this.subClient = this.cmdClient.duplicate();

      this.cmdClient.on('error', () => {});
      this.subClient.on('error', () => {});

      await Promise.all([this.cmdClient.connect(), this.subClient.connect()]);
      this._everConnected = true;
      console.log('[Redis] Connected command and pub/sub sockets.');
      return true;
    } catch (err) {
      console.warn(`[Redis] Unavailable (${err.message}); using in-memory cache/pub-sub fallback.`);
      await this.shutdown();
      return false;
    }
  }

  isReady() {
    return Boolean(this.cmdClient?.isReady);
  }

  getMetrics() {
    return {
      configured: Boolean(env.redis.url),
      connected: this.isReady(),
      mode: this.isReady() ? 'redis' : 'memory_fallback',
      cacheHits: this.stats.hits,
      cacheMisses: this.stats.misses,
      localCacheEntries: this.localCache.size,
    };
  }

  _pruneLocalCache() {
    if (this.localCache.size <= 1000) return;
    const now = Date.now();
    for (const [k, v] of this.localCache.entries()) {
      if (v.expiresAt <= now) this.localCache.delete(k);
    }
  }

  async cacheGetJson(key) {
    const fullKey = `${env.redis.keyPrefix}cache:${key}`;
    if (this.isReady()) {
      try {
        const raw = await this.cmdClient.get(fullKey);
        if (raw === null) {
          this.stats.misses += 1;
          return null;
        }
        this.stats.hits += 1;
        return JSON.parse(raw);
      } catch {
        // fall through to local cache
      }
    }

    const entry = this.localCache.get(fullKey);
    if (!entry || entry.expiresAt <= Date.now()) {
      this.localCache.delete(fullKey);
      this.stats.misses += 1;
      return null;
    }
    this.stats.hits += 1;
    return entry.value;
  }

  async cacheSetJson(key, value, ttlSeconds = 30) {
    const fullKey = `${env.redis.keyPrefix}cache:${key}`;
    const safeTtl = Math.max(1, Math.round(ttlSeconds));
    if (this.isReady()) {
      try {
        await this.cmdClient.set(fullKey, JSON.stringify(value), { EX: safeTtl });
        return true;
      } catch {
        // fall back cleanly
      }
    }

    this._pruneLocalCache();
    this.localCache.set(fullKey, {
      value,
      expiresAt: Date.now() + safeTtl * 1000,
    });
    return true;
  }

  async cacheRemember(key, ttlSeconds, fetcher) {
    const cached = await this.cacheGetJson(key);
    if (cached !== null) return cached;
    const fresh = await fetcher();
    await this.cacheSetJson(key, fresh, ttlSeconds);
    return fresh;
  }

  async cacheInvalidatePrefix(prefix) {
    const fullPrefix = `${env.redis.keyPrefix}cache:${prefix}`;
    for (const k of this.localCache.keys()) {
      if (k.startsWith(fullPrefix)) {
        this.localCache.delete(k);
      }
    }

    if (this.isReady()) {
      try {
        let cursor = '0';
        do {
          const reply = await this.cmdClient.scan(cursor, {
            MATCH: `${fullPrefix}*`,
            COUNT: 200,
          });
          cursor = String(reply?.cursor ?? '0');
          const keys = Array.isArray(reply?.keys) ? reply.keys : [];
          if (keys.length > 0) {
            await this.cmdClient.del(keys);
          }
        } while (cursor !== '0');
      } catch {
        // ignore Redis scan/del fallback errors
      }
    }
  }

  async setRevokedTokenFlag(jti, ttlSeconds = 86400) {
    if (!jti) return false;
    const fullKey = `${env.redis.keyPrefix}revoked:${jti}`;
    const safeTtl = Math.max(60, Math.round(ttlSeconds));
    if (this.isReady()) {
      try {
        await this.cmdClient.set(fullKey, '1', { EX: safeTtl });
        return true;
      } catch {
        // fall back
      }
    }
    this._pruneLocalCache();
    this.localCache.set(fullKey, {
      value: true,
      expiresAt: Date.now() + safeTtl * 1000,
    });
    return true;
  }

  async isTokenRevokedFast(jti) {
    if (!jti) return false;
    const fullKey = `${env.redis.keyPrefix}revoked:${jti}`;
    if (this.isReady()) {
      try {
        const val = await this.cmdClient.get(fullKey);
        if (val !== null) return true;
      } catch {
        // fall through
      }
    }
    const local = this.localCache.get(fullKey);
    if (local && local.expiresAt > Date.now()) {
      return true;
    }
    return false;
  }

  async publish(channel, payload) {
    if (!this.isReady()) return false;
    try {
      await this.cmdClient.publish(channel, JSON.stringify(payload));
      return true;
    } catch {
      return false;
    }
  }

  async subscribe(channel, onMessage) {
    if (!this.subClient?.isReady) return false;
    try {
      await this.subClient.subscribe(channel, (raw) => {
        try {
          onMessage(JSON.parse(raw));
        } catch {
          // ignore invalid JSON pubsub payload
        }
      });
      return true;
    } catch {
      return false;
    }
  }

  createRateLimitStore({ windowMs, prefix = 'rl:' }) {
    const localFallback = new Map();

    return {
      async increment(key) {
        const redisKey = `${env.redis.keyPrefix}${prefix}${key}`;
        if (redisManager.isReady()) {
          try {
            const count = await redisManager.cmdClient.incr(redisKey);
            let ttlMs = await redisManager.cmdClient.pTTL(redisKey);
            if (count === 1 || ttlMs < 0) {
              await redisManager.cmdClient.pExpire(redisKey, windowMs);
              ttlMs = windowMs;
            }
            return {
              totalHits: Number(count),
              resetTime: new Date(Date.now() + Math.max(0, Number(ttlMs))),
            };
          } catch {
            // Fall back cleanly if Redis temporarily drops
          }
        }

        const now = Date.now();
        if (localFallback.size > 2000) {
          for (const [k, v] of localFallback.entries()) {
            if (v.resetAt <= now) localFallback.delete(k);
          }
        }
        const existing = localFallback.get(redisKey);
        if (!existing || existing.resetAt <= now) {
          const resetAt = now + windowMs;
          localFallback.set(redisKey, { count: 1, resetAt });
          return { totalHits: 1, resetTime: new Date(resetAt) };
        }
        existing.count += 1;
        return { totalHits: existing.count, resetTime: new Date(existing.resetAt) };
      },

      async decrement(key) {
        const redisKey = `${env.redis.keyPrefix}${prefix}${key}`;
        if (redisManager.isReady()) {
          try {
            await redisManager.cmdClient.decr(redisKey);
            return;
          } catch {
            // fallback
          }
        }
        const existing = localFallback.get(redisKey);
        if (existing && existing.count > 0) existing.count -= 1;
      },

      async resetKey(key) {
        const redisKey = `${env.redis.keyPrefix}${prefix}${key}`;
        localFallback.delete(redisKey);
        if (redisManager.isReady()) {
          try {
            await redisManager.cmdClient.del(redisKey);
          } catch {
            // ignore
          }
        }
      },
    };
  }

  async shutdown() {
    const clients = [this.cmdClient, this.subClient];
    this.cmdClient = null;
    this.subClient = null;
    this.initialized = false;
    this._everConnected = false;
    await Promise.allSettled(
      clients.map((client) => {
        if (!client) return Promise.resolve();
        if (client.isReady) {
          return client.quit().catch(() => client.destroy?.());
        }
        client.destroy?.();
        return Promise.resolve();
      })
    );
  }
}

export const redisManager = new RedisManager();
export default redisManager;
