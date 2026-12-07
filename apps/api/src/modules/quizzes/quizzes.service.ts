import { Injectable, NotFoundException, Optional } from '@nestjs/common';
import { QuestionType, QuizMode, QuizStatus, UserRole } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { RedisService } from '../../redis/redis.service';
import { GamificationService } from '../gamification/gamification.service';
import { RealtimeGateway } from '../realtime/realtime.gateway';
import { CheckQuestionAnswerDto, CreateQuizDto, SubmitQuizDto } from './dto/quizzes.dto';

export interface GradeResultItem {
  questionId: string;
  type: QuestionType;
  prompt: string;
  userAnswer: string;
  correctAnswer: string | null;
  isCorrect: boolean;
  pointsEarned: number;
  maxPoints: number;
  explanation?: string | null;
}

function parseDelimitedList(value: string): string[] {
  const trimmed = value.trim();
  if (!trimmed) return [];
  if (trimmed.startsWith('[')) {
    try {
      const parsed = JSON.parse(trimmed);
      if (Array.isArray(parsed)) {
        return parsed.map((v) => String(v).trim().toLowerCase()).filter(Boolean);
      }
    } catch {
      // fall through to || split
    }
  }
  return trimmed
    .split('||')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
}

@Injectable()
export class QuizzesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly gamification: GamificationService,
    private readonly realtime: RealtimeGateway,
    @Optional() private readonly redis?: RedisService,
  ) {}

  async listQuizzes(courseId?: string) {
    return this.prisma.quiz.findMany({
      where: courseId ? { courseId } : undefined,
      include: {
        course: { select: { id: true, code: true, title: true, colorHex: true } },
        _count: { select: { questions: true, attempts: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  sanitizeQuizForRole<T extends { questions?: Array<any> }>(quiz: T, role?: string): T {
    if (role === UserRole.LECTURER || role === UserRole.ADMIN || !quiz.questions) {
      return quiz;
    }
    return {
      ...quiz,
      questions: quiz.questions.map((q) => ({
        ...q,
        correctAnswer: null,
        explanation: null,
      })),
    };
  }

  async getQuiz(quizId: string, role?: string) {
    const quiz = await this.prisma.quiz.findUnique({
      where: { id: quizId },
      include: {
        course: { select: { id: true, code: true, title: true, colorHex: true } },
        questions: { orderBy: { orderIndex: 'asc' } },
      },
    });
    if (!quiz) {
      throw new NotFoundException('Kuis tidak ditemukan');
    }
    return this.sanitizeQuizForRole(quiz, role);
  }

  async findByJoinPin(pin: string, role?: string) {
    const cleanPin = pin.trim();
    const quiz = await this.prisma.quiz.findUnique({
      where: { joinCode: cleanPin },
      include: {
        course: { select: { id: true, code: true, title: true, colorHex: true } },
        questions: { orderBy: { orderIndex: 'asc' } },
        _count: { select: { questions: true, attempts: true } },
      },
    });
    if (!quiz || quiz.status === QuizStatus.FINISHED) {
      throw new NotFoundException(`Kuis dengan PIN ${cleanPin} tidak ditemukan atau sudah selesai`);
    }
    return this.sanitizeQuizForRole(quiz, role);
  }

  async checkSingleAnswer(quizId: string, dto: CheckQuestionAnswerDto) {
    const quiz = await this.prisma.quiz.findUnique({
      where: { id: quizId },
      include: { questions: { orderBy: { orderIndex: 'asc' } } },
    });
    if (!quiz) {
      throw new NotFoundException('Kuis tidak ditemukan');
    }
    const question = quiz.questions.find((q) => q.id === dto.questionId);
    if (!question) {
      throw new NotFoundException('Soal tidak ditemukan pada kuis ini');
    }

    const single = this.evaluateAnswers([question], { [question.id]: dto.answer });
    const item = single.breakdown[0];

    if (!item.isCorrect && dto.immunityArmed && question.type !== QuestionType.POLL) {
      return {
        questionId: question.id,
        isCorrect: false,
        immunityTriggered: true,
        correctAnswer: null,
        explanation: null,
        points: 0,
      };
    }

    return {
      questionId: question.id,
      isCorrect: item.isCorrect,
      immunityTriggered: false,
      correctAnswer: question.correctAnswer,
      explanation: question.explanation ?? null,
      points: item.pointsEarned,
    };
  }

  async getFiftyFiftyOptions(quizId: string, questionId: string) {
    const quiz = await this.prisma.quiz.findUnique({
      where: { id: quizId },
      include: { questions: { orderBy: { orderIndex: 'asc' } } },
    });
    if (!quiz) {
      throw new NotFoundException('Kuis tidak ditemukan');
    }
    const question = quiz.questions.find((q) => q.id === questionId);
    if (!question) {
      throw new NotFoundException('Soal tidak ditemukan pada kuis ini');
    }

    const opts = Array.isArray(question.options) ? (question.options as string[]) : [];
    const expected = (question.correctAnswer ?? '').trim().toLowerCase();
    const wrongOpts = opts.filter((o) => String(o).trim().toLowerCase() !== expected);
    return {
      questionId,
      eliminatedOptions: wrongOpts.slice(0, Math.max(1, Math.floor(wrongOpts.length / 2))),
    };
  }

  private generateSixDigitPin(): string {
    return String(Math.floor(100000 + Math.random() * 900000));
  }

  async createQuiz(dto: CreateQuizDto) {
    const joinCode = this.generateSixDigitPin();
    return this.prisma.quiz.create({
      data: {
        courseId: dto.courseId,
        title: dto.title,
        description: dto.description,
        joinCode,
        mode: dto.mode ?? QuizMode.LIVE,
        pacingMode: dto.pacingMode ?? 'STUDENT_PACED',
        enablePowerUps: dto.enablePowerUps ?? true,
        enableRedemption: dto.enableRedemption ?? true,
        status: QuizStatus.ACTIVE,
        durationPerQ: dto.durationPerQ ?? 20,
        xpReward: dto.xpReward ?? 100,
        questions: {
          create: dto.questions.map((q, idx) => ({
            orderIndex: idx + 1,
            type: q.type,
            prompt: q.prompt,
            options: q.options ?? [],
            correctAnswer: q.correctAnswer ?? null,
            points: q.points ?? 100,
            explanation: q.explanation,
          })),
        },
      },
      include: { questions: { orderBy: { orderIndex: 'asc' } } },
    });
  }

  evaluateAnswers(
    questions: Array<{
      id: string;
      type: QuestionType;
      prompt: string;
      correctAnswer: string | null;
      points: number;
      explanation?: string | null;
    }>,
    answers: Record<string, string>,
    bonusScore = 0,
  ) {
    let baseScore = 0;
    let maxScore = 0;
    let correctCount = 0;
    let gradableCount = 0;

    const breakdown: GradeResultItem[] = questions.map((q) => {
      const userAnswer = (answers[q.id] ?? '').trim();
      maxScore += q.points;

      let isCorrect = false;
      if (q.type === QuestionType.POLL) {
        isCorrect = userAnswer.length > 0;
      } else {
        gradableCount += 1;
        const expectedRaw = (q.correctAnswer ?? '').trim();

        if (q.type === QuestionType.MULTI_SELECT) {
          const userSet = Array.from(new Set(parseDelimitedList(userAnswer))).sort();
          const expectedSet = Array.from(new Set(parseDelimitedList(expectedRaw))).sort();
          isCorrect =
            expectedSet.length > 0 &&
            userSet.length === expectedSet.length &&
            userSet.every((val, idx) => val === expectedSet[idx]);
        } else if (q.type === QuestionType.REORDER) {
          const userSeq = parseDelimitedList(userAnswer);
          const expectedSeq = parseDelimitedList(expectedRaw);
          isCorrect =
            expectedSeq.length > 0 &&
            userSeq.length === expectedSeq.length &&
            userSeq.every((val, idx) => val === expectedSeq[idx]);
        } else if (q.type === QuestionType.FILL_BLANK || q.type === QuestionType.SHORT_ANSWER) {
          const accepted = expectedRaw
            .split('|')
            .map((s) => s.trim().toLowerCase())
            .filter(Boolean);
          isCorrect = accepted.length > 0 && accepted.includes(userAnswer.toLowerCase());
        } else {
          isCorrect =
            expectedRaw.length > 0 && userAnswer.toLowerCase() === expectedRaw.toLowerCase();
        }

        if (isCorrect) {
          correctCount += 1;
        }
      }

      const pointsEarned = isCorrect ? q.points : 0;
      baseScore += pointsEarned;

      return {
        questionId: q.id,
        type: q.type,
        prompt: q.prompt,
        userAnswer,
        correctAnswer: q.correctAnswer,
        isCorrect,
        pointsEarned,
        maxPoints: q.points,
        explanation: q.explanation,
      };
    });

    const maxAllowedBonus = maxScore * 2 + questions.length * 200;
    const safeBonus = Math.min(Math.max(0, Math.round(bonusScore)), maxAllowedBonus);
    const score = baseScore + safeBonus;
    // Wayground rule: power-ups & speed bonuses increase score/leaderboard rank, not accuracy %
    const accuracyPercent =
      gradableCount > 0 ? Math.round((correctCount / gradableCount) * 100) : 100;

    return {
      score,
      baseScore,
      bonusScore: safeBonus,
      maxScore,
      correctCount,
      totalCount: gradableCount || questions.length,
      accuracyPercent,
      breakdown,
    };
  }

  async submitQuiz(quizId: string, userId: string, dto: SubmitQuizDto) {
    const quiz = await this.prisma.quiz.findUnique({
      where: { id: quizId },
      include: { questions: { orderBy: { orderIndex: 'asc' } } },
    });

    if (!quiz) {
      throw new NotFoundException('Kuis tidak ditemukan');
    }

    const evaluation = this.evaluateAnswers(quiz.questions, dto.answers, dto.bonusScore ?? 0);
    const ratio = evaluation.maxScore > 0 ? evaluation.baseScore / evaluation.maxScore : 0;
    const xpEarned = Math.max(25, Math.round(quiz.xpReward * ratio) + Math.min(50, Math.round((dto.bonusScore ?? 0) / 20)));

    const attempt = await this.prisma.quizAttempt.create({
      data: {
        quizId,
        userId,
        answers: dto.answers,
        score: evaluation.score,
        bonusScore: evaluation.bonusScore,
        maxScore: evaluation.maxScore,
        correctCount: evaluation.correctCount,
        totalCount: evaluation.totalCount,
        maxStreak: dto.maxStreak ?? 0,
        redeemedCount: dto.redeemedCount ?? 0,
        powerUpsUsed: dto.powerUpsUsed ?? [],
        xpEarned,
        timeSpentSec: dto.timeSpentSec ?? 0,
      },
      include: {
        user: { select: { id: true, fullName: true, nimOrNip: true } },
      },
    });

    const reward = await this.gamification.awardXp(
      userId,
      xpEarned,
      `Menyelesaikan ${quiz.title}`,
      quiz.courseId,
    );

    this.realtime.emitQuizLeaderboardUpdate(quizId, {
      quizId,
      userId,
      fullName: attempt.user.fullName,
      score: evaluation.score,
      maxScore: evaluation.maxScore,
      accuracyPercent: evaluation.accuracyPercent,
    });

    return {
      attempt,
      ...evaluation,
      xpEarned,
      reward,
    };
  }

  async startOrUpdateHost(
    quizId: string,
    pacingMode?: 'STUDENT_PACED' | 'INSTRUCTOR_PACED',
  ) {
    const existing = await this.getQuiz(quizId, UserRole.LECTURER);
    const joinCode = existing.joinCode || this.generateSixDigitPin();

    const updated = await this.prisma.quiz.update({
      where: { id: quizId },
      data: {
        joinCode,
        status: QuizStatus.ACTIVE,
        ...(pacingMode ? { pacingMode } : {}),
      },
      include: {
        course: { select: { id: true, code: true, title: true, colorHex: true } },
        questions: { orderBy: { orderIndex: 'asc' } },
      },
    });

    if (this.redis) {
      await this.redis.set(
        `quiz:host:${quizId}`,
        JSON.stringify({
          quizId,
          joinCode,
          pacingMode: updated.pacingMode,
          currentQuestionIndex: 0,
          updatedAt: new Date().toISOString(),
        }),
        7200,
      );
    }

    const matrix = await this.getLiveMatrix(quizId);
    return { quiz: updated, matrix };
  }

  async getLiveMatrix(quizId: string) {
    const quiz = await this.prisma.quiz.findUnique({
      where: { id: quizId },
      include: {
        questions: { orderBy: { orderIndex: 'asc' } },
        attempts: {
          include: { user: { select: { id: true, fullName: true, nimOrNip: true } } },
          orderBy: { score: 'desc' },
        },
      },
    });
    if (!quiz) {
      throw new NotFoundException('Kuis tidak ditemukan');
    }

    const rows = quiz.attempts.map((a) => {
      const evalRes = this.evaluateAnswers(
        quiz.questions,
        (a.answers ?? {}) as Record<string, string>,
        a.bonusScore ?? 0,
      );
      return {
        userId: a.userId,
        fullName: a.user.fullName,
        nimOrNip: a.user.nimOrNip,
        score: a.score,
        accuracyPercent: evalRes.accuracyPercent,
        maxStreak: a.maxStreak ?? 0,
        cells: evalRes.breakdown.map((b) => ({
          questionId: b.questionId,
          status: b.type === QuestionType.POLL ? 'POLL' : b.isCorrect ? 'CORRECT' : 'WRONG',
        })),
      };
    });

    return {
      quizId: quiz.id,
      joinCode: quiz.joinCode,
      pacingMode: quiz.pacingMode,
      questions: quiz.questions.map((q) => ({ id: q.id, orderIndex: q.orderIndex })),
      participants: rows,
    };
  }

  async getAnalytics(quizId: string) {
    const quiz = await this.prisma.quiz.findUnique({
      where: { id: quizId },
      include: {
        questions: { orderBy: { orderIndex: 'asc' } },
        attempts: {
          include: { user: { select: { id: true, fullName: true, nimOrNip: true } } },
          orderBy: { score: 'desc' },
        },
      },
    });

    if (!quiz) {
      throw new NotFoundException('Kuis tidak ditemukan');
    }

    const totalAttempts = quiz.attempts.length;
    const averageScore =
      totalAttempts > 0
        ? Math.round(quiz.attempts.reduce((sum, a) => sum + a.score, 0) / totalAttempts)
        : 0;

    const questionStats = quiz.questions.map((q) => {
      let correctCount = 0;
      const optionDistribution: Record<string, number> = {};

      for (const attempt of quiz.attempts) {
        const answers = (attempt.answers ?? {}) as Record<string, string>;
        const ans = (answers[q.id] ?? '').trim();
        if (ans) {
          optionDistribution[ans] = (optionDistribution[ans] ?? 0) + 1;
        }
        if (q.type !== QuestionType.POLL) {
          const singleEval = this.evaluateAnswers([q], { [q.id]: ans });
          if (singleEval.correctCount === 1) {
            correctCount += 1;
          }
        }
      }

      const correctRate =
        totalAttempts > 0 && q.type !== QuestionType.POLL
          ? Math.round((correctCount / totalAttempts) * 100)
          : null;

      return {
        questionId: q.id,
        orderIndex: q.orderIndex,
        type: q.type,
        prompt: q.prompt,
        correctRate,
        missRate: correctRate !== null ? 100 - correctRate : null,
        optionDistribution,
      };
    });

    const mostMissedQuestions = questionStats
      .filter((s) => s.missRate !== null)
      .sort((a, b) => (b.missRate ?? 0) - (a.missRate ?? 0));

    return {
      quizId: quiz.id,
      title: quiz.title,
      totalAttempts,
      averageScore,
      questionStats,
      mostMissedQuestions,
      topAttempts: quiz.attempts.slice(0, 10),
    };
  }
}
