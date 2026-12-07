import { Course, CourseMaterial, Quiz } from '../types';
import { DEMO_COURSES, DEMO_JOINABLE_COURSE, DEMO_QUIZZES } from './demoData';

let coursesStore: Course[] = DEMO_COURSES.map((c) => ({
  ...c,
  materials: [...(c.materials || [])],
  invitationCodes: [...(c.invitationCodes || [])],
}));

let quizzesStore: Quiz[] = DEMO_QUIZZES.map((q) => ({
  ...q,
  questions: [...(q.questions || [])],
}));

export function getDemoCourses(): Course[] {
  return coursesStore;
}

export function getDemoCourseById(courseId: string): Course | undefined {
  return coursesStore.find((c) => c.id === courseId);
}

export function addDemoCourse(course: Course): Course[] {
  if (!coursesStore.some((c) => c.id === course.id || c.code === course.code)) {
    coursesStore = [course, ...coursesStore];
  }
  return coursesStore;
}

export function joinDemoCourseByCode(code: string): Course | null {
  const clean = code.trim().toUpperCase();
  if (clean === 'SEC2026') {
    addDemoCourse({
      ...DEMO_JOINABLE_COURSE,
      materials: [...(DEMO_JOINABLE_COURSE.materials || [])],
    });
    return DEMO_JOINABLE_COURSE;
  }
  return null;
}

export function addDemoMaterial(courseId: string, material: CourseMaterial): Course | undefined {
  coursesStore = coursesStore.map((c) => {
    if (c.id !== courseId) return c;
    const nextMaterials = [...(c.materials || []), material];
    return {
      ...c,
      materials: nextMaterials,
      _count: {
        enrollments: c._count?.enrollments ?? 40,
        quizzes: c._count?.quizzes ?? 1,
        materials: nextMaterials.length,
      },
    };
  });
  return getDemoCourseById(courseId);
}

export function getDemoQuizzes(): Quiz[] {
  return quizzesStore;
}

export function findDemoQuizByPin(pin: string): Quiz | undefined {
  const clean = pin.trim();
  return quizzesStore.find((q) => q.joinCode === clean);
}

export function addDemoQuiz(quiz: Quiz): Quiz[] {
  quizzesStore = [quiz, ...quizzesStore];
  return quizzesStore;
}
