import { Injectable, Logger, OnModuleDestroy, OnModuleInit, Optional } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Redis from 'ioredis';

@Injectable()
export class RedisService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(RedisService.name);
  private client: Redis | null = null;
  private isConnected = false;

  // In-memory fallback for environments where Redis isn't booted yet
  private readonly memStore = new Map<string, string>();
  private readonly memZSets = new Map<string, Map<string, number>>();

  constructor(@Optional() private readonly configService?: ConfigService) {}

  async onModuleInit() {
    const rawRedisUrl = this.configService?.get<string>('REDIS_URL') ?? process.env.REDIS_URL;
    const nodeEnv = this.configService?.get<string>('NODE_ENV') ?? process.env.NODE_ENV;
    const trimmedUrl = typeof rawRedisUrl === 'string' ? rawRedisUrl.trim() : undefined;

    if (trimmedUrl === '' || (!trimmedUrl && nodeEnv === 'production')) {
      this.logger.log('REDIS_URL not set. Using in-memory fallback for cache & leaderboard.');
      return;
    }

    const redisUrl = trimmedUrl || 'redis://localhost:6379';
    try {
      this.client = new Redis(redisUrl, {
        lazyConnect: true,
        maxRetriesPerRequest: 2,
        ...(redisUrl.startsWith('rediss://') ? { tls: {} } : {}),
        retryStrategy: (times) => (times > 3 ? null : Math.min(times * 200, 1000)),
      });

      this.client.on('error', (err) => {
        if (this.isConnected) {
          this.logger.warn(`Redis connection warning: ${err.message}`);
        }
        this.isConnected = false;
      });

      this.client.on('ready', () => {
        this.isConnected = true;
        this.logger.log('Connected to Redis');
      });

      await this.client.connect();
      this.isConnected = true;
    } catch (error) {
      this.isConnected = false;
      this.logger.warn(
        `Redis unavailable (${(error as Error).message}). Using in-memory fallback for cache & leaderboard.`,
      );
    }
  }

  async onModuleDestroy() {
    if (this.client) {
      await this.client.quit().catch(() => undefined);
    }
  }

  async set(key: string, value: string, ttlSeconds?: number): Promise<void> {
    if (this.client && this.isConnected) {
      if (ttlSeconds) {
        await this.client.set(key, value, 'EX', ttlSeconds);
      } else {
        await this.client.set(key, value);
      }
      return;
    }
    this.memStore.set(key, value);
  }

  async get(key: string): Promise<string | null> {
    if (this.client && this.isConnected) {
      return this.client.get(key);
    }
    return this.memStore.get(key) ?? null;
  }

  async del(key: string): Promise<void> {
    if (this.client && this.isConnected) {
      await this.client.del(key);
      return;
    }
    this.memStore.delete(key);
  }

  async zadd(key: string, score: number, member: string): Promise<void> {
    if (this.client && this.isConnected) {
      await this.client.zadd(key, score, member);
      return;
    }
    if (!this.memZSets.has(key)) {
      this.memZSets.set(key, new Map());
    }
    this.memZSets.get(key)!.set(member, score);
  }

  async zrevrangeWithScores(
    key: string,
    start: number,
    stop: number,
  ): Promise<Array<{ member: string; score: number }>> {
    if (this.client && this.isConnected) {
      const raw = await this.client.zrevrange(key, start, stop, 'WITHSCORES');
      const result: Array<{ member: string; score: number }> = [];
      for (let i = 0; i < raw.length; i += 2) {
        result.push({ member: raw[i], score: Number(raw[i + 1]) });
      }
      return result;
    }
    const zset = this.memZSets.get(key);
    if (!zset) return [];
    const sorted = Array.from(zset.entries())
      .map(([member, score]) => ({ member, score }))
      .sort((a, b) => b.score - a.score);
    return sorted.slice(start, stop + 1);
  }
}
