import { ConfigService } from '@nestjs/config';
import { RedisService } from './redis.service';

describe('RedisService', () => {
  it('uses in-memory fallback without connecting when REDIS_URL is empty in production', async () => {
    const configService = {
      get: (key: string) => {
        if (key === 'REDIS_URL') return '';
        if (key === 'NODE_ENV') return 'production';
        return undefined;
      },
    } as unknown as ConfigService;

    const service = new RedisService(configService);
    await service.onModuleInit();

    await service.set('session:1', 'ok');
    expect(await service.get('session:1')).toBe('ok');

    await service.zadd('leaderboard', 150, 'user-1');
    await service.zadd('leaderboard', 300, 'user-2');
    expect(await service.zrevrangeWithScores('leaderboard', 0, 1)).toEqual([
      { member: 'user-2', score: 300 },
      { member: 'user-1', score: 150 },
    ]);

    await service.del('session:1');
    expect(await service.get('session:1')).toBeNull();
    await service.onModuleDestroy();
  });
});
