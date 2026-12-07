import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { RedisService } from '../../redis/redis.service';

const GLOBAL_LEADERBOARD_KEY = 'leaderboard:global';

@Injectable()
export class GamificationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
  ) {}

  async awardXp(userId: string, xpAmount: number, reason: string, courseId?: string) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) return null;

    const newXp = user.xp + Math.max(0, xpAmount);
    const newLevel = Math.max(1, Math.floor(newXp / 500) + 1);

    // Update streak if user wasn't active today
    const now = new Date();
    let streakDays = user.streakDays;
    if (!user.lastActiveAt) {
      streakDays = Math.max(1, streakDays);
    } else {
      const diffHours = (now.getTime() - user.lastActiveAt.getTime()) / (1000 * 60 * 60);
      if (diffHours >= 20 && diffHours <= 48) {
        streakDays += 1;
      } else if (diffHours > 48) {
        streakDays = 1;
      }
    }

    const updatedUser = await this.prisma.user.update({
      where: { id: userId },
      data: {
        xp: newXp,
        level: newLevel,
        streakDays,
        lastActiveAt: now,
      },
      select: {
        id: true,
        fullName: true,
        xp: true,
        level: true,
        streakDays: true,
      },
    });

    // Update Redis sorted sets
    await this.redis.zadd(GLOBAL_LEADERBOARD_KEY, newXp, userId);
    if (courseId) {
      await this.redis.zadd(`leaderboard:course:${courseId}`, newXp, userId);
    }

    // Unlock threshold badges automatically
    const eligibleBadges = await this.prisma.badge.findMany({
      where: { xpThreshold: { lte: newXp } },
    });

    const newlyUnlocked: string[] = [];
    for (const badge of eligibleBadges) {
      const existing = await this.prisma.userBadge.findUnique({
        where: { userId_badgeId: { userId, badgeId: badge.id } },
      });
      if (!existing) {
        await this.prisma.userBadge.create({
          data: { userId, badgeId: badge.id },
        });
        newlyUnlocked.push(badge.name);
      }
    }

    return {
      user: updatedUser,
      xpAwarded: xpAmount,
      reason,
      newlyUnlockedBadges: newlyUnlocked,
    };
  }

  async getSummary(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        fullName: true,
        xp: true,
        level: true,
        streakDays: true,
        userBadges: {
          include: { badge: true },
          orderBy: { earnedAt: 'desc' },
        },
      },
    });

    const allBadges = await this.prisma.badge.findMany({
      orderBy: { xpThreshold: 'asc' },
    });

    const earnedIds = new Set(user?.userBadges.map((ub) => ub.badgeId) ?? []);
    const badges = allBadges.map((b) => ({
      ...b,
      earned: earnedIds.has(b.id),
      earnedAt: user?.userBadges.find((ub) => ub.badgeId === b.id)?.earnedAt ?? null,
    }));

    const xpInCurrentLevel = (user?.xp ?? 0) % 500;
    const xpForNextLevel = 500;

    return {
      xp: user?.xp ?? 0,
      level: user?.level ?? 1,
      streakDays: user?.streakDays ?? 0,
      xpInCurrentLevel,
      xpForNextLevel,
      badges,
    };
  }

  async getLeaderboard(scope: 'global' | 'course' = 'global', courseId?: string) {
    if (scope === 'course' && courseId) {
      const enrollments = await this.prisma.enrollment.findMany({
        where: { courseId },
        include: {
          user: {
            select: {
              id: true,
              fullName: true,
              nimOrNip: true,
              department: true,
              xp: true,
              level: true,
              streakDays: true,
            },
          },
        },
      });
      return enrollments
        .map((e) => e.user)
        .sort((a, b) => b.xp - a.xp)
        .map((u, idx) => ({ rank: idx + 1, ...u }));
    }

    // Try Redis first, sync from DB if empty
    const cached = await this.redis.zrevrangeWithScores(GLOBAL_LEADERBOARD_KEY, 0, 19);
    if (cached.length > 0) {
      const users = await this.prisma.user.findMany({
        where: { id: { in: cached.map((c) => c.member) }, role: 'STUDENT' },
        select: {
          id: true,
          fullName: true,
          nimOrNip: true,
          department: true,
          xp: true,
          level: true,
          streakDays: true,
        },
      });
      if (users.length > 0) {
        const userMap = new Map(users.map((u) => [u.id, u]));
        const ranked = cached
          .map((c) => userMap.get(c.member))
          .filter((u): u is NonNullable<typeof u> => Boolean(u))
          .map((u, idx) => ({ rank: idx + 1, ...u }));
        if (ranked.length > 0) return ranked;
      }
    }

    const students = await this.prisma.user.findMany({
      where: { role: 'STUDENT' },
      orderBy: { xp: 'desc' },
      take: 20,
      select: {
        id: true,
        fullName: true,
        nimOrNip: true,
        department: true,
        xp: true,
        level: true,
        streakDays: true,
      },
    });

    for (const s of students) {
      await this.redis.zadd(GLOBAL_LEADERBOARD_KEY, s.xp, s.id);
    }

    return students.map((s, idx) => ({ rank: idx + 1, ...s }));
  }

  async finishBattle(userId: string, won: boolean, score: number, courseId?: string) {
    const xpReward = won ? 120 : 40;
    const reward = await this.awardXp(
      userId,
      xpReward,
      won ? `Menang Battle Quiz (Skor ${score})` : `Berpartisipasi di Battle Quiz (Skor ${score})`,
      courseId,
    );
    return { won, score, ...reward };
  }
}
