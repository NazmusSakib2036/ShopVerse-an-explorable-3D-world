import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Redis from 'ioredis';
import type { AppEnv } from '../config/env';

interface MemoryEntry {
  value: string;
  expiresAt: number | null;
}

/**
 * Provides Redis-backed key-value storage with TTL counters.
 * When REDIS_ENABLED=false in local development, uses an in-process TTL map
 * so rate-limits, OTP cooldowns, and caching operate identically without a daemon.
 */
@Injectable()
export class RedisService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(RedisService.name);
  private client: Redis | null = null;
  private readonly memory = new Map<string, MemoryEntry>();
  private cleanupTimer: NodeJS.Timeout | null = null;

  constructor(private readonly config: ConfigService<AppEnv, true>) {}

  get mode(): 'redis' | 'memory' {
    return this.client ? 'redis' : 'memory';
  }

  async onModuleInit() {
    const enabled = this.config.get('REDIS_ENABLED', { infer: true });
    if (!enabled) {
      this.logger.log('REDIS_ENABLED=false — using in-memory TTL store for local dev.');
      this.cleanupTimer = setInterval(() => this.pruneExpired(), 60_000);
      this.cleanupTimer.unref();
      return;
    }

    const url = this.config.get('REDIS_URL', { infer: true });
    const client = new Redis(url, { maxRetriesPerRequest: 2, lazyConnect: true });
    try {
      await client.connect();
      this.client = client;
      this.logger.log('Connected to Redis.');
    } catch (err) {
      await client.quit().catch(() => undefined);
      this.logger.warn(`Redis unavailable (${(err as Error).message}); falling back to in-memory TTL store.`);
      this.cleanupTimer = setInterval(() => this.pruneExpired(), 60_000);
      this.cleanupTimer.unref();
    }
  }

  async onModuleDestroy() {
    if (this.cleanupTimer) clearInterval(this.cleanupTimer);
    if (this.client) await this.client.quit();
  }

  private pruneExpired() {
    const now = Date.now();
    for (const [k, entry] of this.memory.entries()) {
      if (entry.expiresAt !== null && entry.expiresAt <= now) {
        this.memory.delete(k);
      }
    }
  }

  async get(key: string): Promise<string | null> {
    if (this.client) return this.client.get(key);
    const entry = this.memory.get(key);
    if (!entry) return null;
    if (entry.expiresAt !== null && entry.expiresAt <= Date.now()) {
      this.memory.delete(key);
      return null;
    }
    return entry.value;
  }

  async set(key: string, value: string, ttlSeconds?: number): Promise<void> {
    if (this.client) {
      if (ttlSeconds && ttlSeconds > 0) {
        await this.client.set(key, value, 'EX', ttlSeconds);
      } else {
        await this.client.set(key, value);
      }
      return;
    }
    this.memory.set(key, {
      value,
      expiresAt: ttlSeconds && ttlSeconds > 0 ? Date.now() + ttlSeconds * 1000 : null,
    });
  }

  async incr(key: string, ttlSeconds?: number): Promise<number> {
    if (this.client) {
      const next = await this.client.incr(key);
      if (next === 1 && ttlSeconds && ttlSeconds > 0) {
        await this.client.expire(key, ttlSeconds);
      }
      return next;
    }
    const existing = await this.get(key);
    const next = existing ? Number.parseInt(existing, 10) + 1 : 1;
    const prevExpiry = this.memory.get(key)?.expiresAt ?? null;
    this.memory.set(key, {
      value: String(next),
      expiresAt: next === 1 && ttlSeconds ? Date.now() + ttlSeconds * 1000 : prevExpiry,
    });
    return next;
  }

  async del(key: string): Promise<void> {
    if (this.client) {
      await this.client.del(key);
      return;
    }
    this.memory.delete(key);
  }
}
