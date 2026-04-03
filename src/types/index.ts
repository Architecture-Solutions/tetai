export type EnglishLevel =
  | 'Beginner'
  | 'Elementary'
  | 'Intermediate'
  | 'Upper-Intermediate'
  | 'Advanced';

export const LEVEL_ORDER: EnglishLevel[] = [
  'Beginner',
  'Elementary',
  'Intermediate',
  'Upper-Intermediate',
  'Advanced',
];

export interface UserProfile {
  id: string;
  displayName: string;
  email: string;
  englishLevel: EnglishLevel;
  createdAt: string;
}

export type AnswerChoice = 'a' | 'b' | 'c' | 'd';

export interface Question {
  index: number;
  stem: string;
  choices: {
    a: string;
    b: string;
    c: string;
    d: string;
  };
  correctAnswer: AnswerChoice;
  part: 'part5' | 'part6';
}

export interface TestSession {
  id: string;
  userId: string;
  level: EnglishLevel;
  status: 'pending' | 'in_progress' | 'completed' | 'abandoned';
  questions: Question[];
  answers: Partial<Record<number, AnswerChoice>>;
  result: TestResult | null;
  explanations: Partial<Record<number, string>>;
  startedAt: string;
  completedAt: string | null;
}

export interface TestResult {
  totalQuestions: number;
  correct: number;
  incorrect: number;
  score: number;
  levelChange: LevelChange;
}

export interface LevelChange {
  previousLevel: EnglishLevel;
  newLevel: EnglishLevel;
  reason: 'promoted' | 'demoted' | 'unchanged' | 'already_max' | 'already_min';
}

export interface TestHistoryEntry {
  sessionId: string;
  date: string;
  level: EnglishLevel;
  score: number;
  correct: number;
  totalQuestions: number;
}
