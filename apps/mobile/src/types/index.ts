export type UserRole = 'ADMIN' | 'LECTURER' | 'STUDENT';
export type EnrollmentRole = 'STUDENT' | 'ASSISTANT' | 'GUEST_LECTURER';
export type QuestionType =
  | 'MULTIPLE_CHOICE'
  | 'TRUE_FALSE'
  | 'SHORT_ANSWER'
  | 'POLL'
  | 'MULTI_SELECT'
  | 'REORDER'
  | 'FILL_BLANK';
export type QuizMode = 'LIVE' | 'SELF_PACED' | 'BATTLE';
export type PowerUpCode =
  | 'DOUBLE_SCORE'
  | 'FIFTY_FIFTY'
  | 'TIME_FREEZE'
  | 'STREAK_SAVER'
  | 'IMMUNITY';
export type ChatRoomType = 'COURSE_GROUP' | 'DIRECT' | 'STUDY_GROUP';
export type MessageType = 'TEXT' | 'VOICE_NOTE' | 'FILE' | 'CALL_LOG';

export interface User {
  id: string;
  email: string;
  fullName: string;
  role: UserRole;
  nimOrNip?: string | null;
  department?: string | null;
  avatarUrl?: string | null;
  xp: number;
  level: number;
  streakDays: number;
}

export interface CourseMaterial {
  id: string;
  courseId: string;
  title: string;
  description?: string | null;
  type: 'PDF' | 'SLIDE' | 'VIDEO' | 'LINK';
  url: string;
  weekNumber: number;
}

export interface InvitationCode {
  id: string;
  code: string;
  courseId: string;
  role: EnrollmentRole;
  expiresAt?: string | null;
  maxUses?: number | null;
  usedCount: number;
  isActive: boolean;
}

export interface Course {
  id: string;
  code: string;
  title: string;
  description?: string | null;
  roomName?: string | null;
  scheduleDay?: string | null;
  scheduleTime?: string | null;
  credits: number;
  colorHex: string;
  lecturerId: string;
  lecturer?: { id: string; fullName: string; nimOrNip?: string | null };
  myRole?: string | null;
  _count?: { enrollments: number; materials: number; quizzes: number };
  materials?: CourseMaterial[];
  invitationCodes?: InvitationCode[];
  enrollments?: Array<{
    id: string;
    role: EnrollmentRole;
    user: { id: string; fullName: string; nimOrNip?: string | null; role: UserRole };
  }>;
}

export interface AttendanceSession {
  id: string;
  courseId: string;
  title: string;
  roomName?: string | null;
  latitude: number;
  longitude: number;
  radiusMeters: number;
  rotationSeconds: number;
  requireFaceVerify: boolean;
  status: 'ACTIVE' | 'CLOSED';
  startedAt: string;
  alreadyCheckedIn?: boolean;
  course?: { id: string; code: string; title: string; colorHex: string; roomName?: string | null };
  lecturer?: { id: string; fullName: string };
  _count?: { records: number };
}

export interface AttendanceRecord {
  id: string;
  sessionId: string;
  userId: string;
  status: 'PRESENT' | 'LATE' | 'EXCUSED' | 'ABSENT';
  distanceMeters: number;
  faceVerified: boolean;
  xpAwarded: number;
  checkedInAt: string;
  user?: { id: string; fullName: string; nimOrNip?: string | null };
  session?: { title: string; course: { code: string; title: string; colorHex: string } };
}

export interface QuizQuestion {
  id: string;
  orderIndex: number;
  type: QuestionType;
  prompt: string;
  options?: string[];
  correctAnswer?: string | null;
  points: number;
  explanation?: string | null;
}

export interface Quiz {
  id: string;
  courseId: string;
  title: string;
  description?: string | null;
  joinCode?: string | null;
  mode: QuizMode;
  pacingMode?: 'STUDENT_PACED' | 'INSTRUCTOR_PACED';
  enablePowerUps?: boolean;
  enableRedemption?: boolean;
  status: 'DRAFT' | 'ACTIVE' | 'FINISHED';
  durationPerQ: number;
  xpReward: number;
  course?: { id: string; code: string; title: string; colorHex: string };
  questions?: QuizQuestion[];
  _count?: { questions: number; attempts: number };
}

export interface LeaderboardEntry {
  rank: number;
  id: string;
  fullName: string;
  nimOrNip?: string | null;
  department?: string | null;
  xp: number;
  level: number;
  streakDays: number;
}

export interface BadgeItem {
  id: string;
  code: string;
  name: string;
  description: string;
  iconName: string;
  colorHex: string;
  xpThreshold: number;
  earned: boolean;
}

export interface ChatRoom {
  id: string;
  name: string;
  type: ChatRoomType;
  courseId?: string | null;
  course?: { id: string; code: string; title: string; colorHex: string } | null;
  lastMessage?: ChatMessage | null;
  _count?: { messages: number; participants: number };
}

export interface ChatMessage {
  id: string;
  roomId: string;
  senderId: string;
  type: MessageType;
  content: string;
  mediaUrl?: string | null;
  durationSeconds?: number | null;
  parentMessageId?: string | null;
  createdAt: string;
  sender: { id: string; fullName: string; role?: UserRole; nimOrNip?: string | null };
  _count?: { replies: number };
}
