import { QuestionType, UserRole } from '@prisma/client';
import { QuizzesService } from './quizzes.service';

describe('QuizzesService auto-grading, Wayground question types & analytics', () => {
  const service = new QuizzesService({} as any, {} as any, {} as any, {} as any);

  it('grades multiple choice, true/false, case-insensitive short answer, and polls', () => {
    const questions = [
      {
        id: 'q1',
        type: QuestionType.MULTIPLE_CHOICE,
        prompt: 'MC Question',
        correctAnswer: 'Option B',
        points: 100,
      },
      {
        id: 'q2',
        type: QuestionType.TRUE_FALSE,
        prompt: 'TF Question',
        correctAnswer: 'Benar',
        points: 100,
      },
      {
        id: 'q3',
        type: QuestionType.SHORT_ANSWER,
        prompt: 'Short Answer',
        correctAnswer: 'Haversine',
        points: 120,
      },
      {
        id: 'q4',
        type: QuestionType.POLL,
        prompt: 'Live Poll',
        correctAnswer: null,
        points: 50,
      },
    ];

    const result = service.evaluateAnswers(questions, {
      q1: 'Option B',
      q2: 'Salah',
      q3: ' haversine ',
      q4: 'WebRTC',
    });

    expect(result.correctCount).toBe(2);
    expect(result.totalCount).toBe(3);
    expect(result.score).toBe(270); // 100 + 0 + 120 + 50
    expect(result.maxScore).toBe(370);
    expect(result.accuracyPercent).toBe(67);
  });

  it('grades Wayground MULTI_SELECT, REORDER, FILL_BLANK synonyms and separates bonusScore from accuracy', () => {
    const questions = [
      {
        id: 'w1',
        type: QuestionType.MULTI_SELECT,
        prompt: 'Pilih fitur anti-titip',
        correctAnswer: 'QR Dinamis||GPS Geofencing',
        points: 150,
      },
      {
        id: 'w2',
        type: QuestionType.REORDER,
        prompt: 'Urutkan langkah',
        correctAnswer: 'Buka Sesi||Cek GPS||Scan QR',
        points: 150,
      },
      {
        id: 'w3',
        type: QuestionType.FILL_BLANK,
        prompt: 'Protokol real-time adalah [____]',
        correctAnswer: 'WebSocket|Socket.io',
        points: 100,
      },
    ];

    const result = service.evaluateAnswers(
      questions,
      {
        // Order shouldn't matter for MULTI_SELECT
        w1: 'GPS Geofencing||QR Dinamis',
        // Wrong order for REORDER
        w2: 'Cek GPS||Buka Sesi||Scan QR',
        // Synonym match for FILL_BLANK
        w3: 'socket.io',
      },
      200, // Speed + 2X Power-Up bonus
    );

    expect(result.correctCount).toBe(2);
    expect(result.totalCount).toBe(3);
    expect(result.baseScore).toBe(250);
    expect(result.bonusScore).toBe(200);
    expect(result.score).toBe(450);
    expect(result.accuracyPercent).toBe(67);
  });

  it('caps spoofed bonusScore and strips correctAnswer for STUDENT while preserving it for LECTURER', async () => {
    const capped = service.evaluateAnswers(
      [
        {
          id: 'q1',
          type: QuestionType.MULTIPLE_CHOICE,
          prompt: 'Q1',
          correctAnswer: 'A',
          points: 100,
        },
      ],
      { q1: 'A' },
      999999,
    );
    expect(capped.bonusScore).toBe(400); // 100 * 2 + 1 * 200
    expect(capped.score).toBe(500);

    const sampleQuiz = {
      id: 'quiz-1',
      questions: [
        {
          id: 'q1',
          type: QuestionType.MULTIPLE_CHOICE,
          prompt: 'Apa ibukota RI?',
          options: ['Jakarta', 'Bandung'],
          correctAnswer: 'Jakarta',
          explanation: 'Jakarta saat ini.',
          points: 100,
        },
      ],
    };

    const studentView = service.sanitizeQuizForRole(sampleQuiz, UserRole.STUDENT);
    expect(studentView.questions[0].correctAnswer).toBeNull();
    expect(studentView.questions[0].explanation).toBeNull();

    const lecturerView = service.sanitizeQuizForRole(sampleQuiz, UserRole.LECTURER);
    expect(lecturerView.questions[0].correctAnswer).toBe('Jakarta');

    const mockPrisma = {
      quiz: {
        findUnique: jest.fn().mockResolvedValue(sampleQuiz),
      },
    } as any;
    const svcWithPrisma = new QuizzesService(mockPrisma, {} as any, {} as any, {} as any);

    const immunityHit = await svcWithPrisma.checkSingleAnswer('quiz-1', {
      questionId: 'q1',
      answer: 'Bandung',
      immunityArmed: true,
    });
    expect(immunityHit.immunityTriggered).toBe(true);
    expect(immunityHit.isCorrect).toBe(false);
    expect(immunityHit.correctAnswer).toBeNull();

    const finalMiss = await svcWithPrisma.checkSingleAnswer('quiz-1', {
      questionId: 'q1',
      answer: 'Bandung',
      immunityArmed: false,
    });
    expect(finalMiss.immunityTriggered).toBe(false);
    expect(finalMiss.correctAnswer).toBe('Jakarta');
  });
});
