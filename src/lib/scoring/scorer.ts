import type { AnswerChoice, EnglishLevel, LevelChange, Question } from '@/types';
import { LEVEL_ORDER } from '@/types';

export interface ScoreResult {
  correct: number;
  incorrect: number;
  score: number;
}

/**
 * Scores a completed test session.
 * Invariant: correct + incorrect = 20, score = round(correct/20*100, 1)
 */
export function scoreAnswers(
  questions: Question[],
  answers: Partial<Record<number, AnswerChoice>>,
): ScoreResult {
  let correct = 0;

  for (const question of questions) {
    if (answers[question.index] === question.correctAnswer) {
      correct++;
    }
  }

  const incorrect = questions.length - correct;
  const score = Math.round((correct / questions.length) * 100 * 10) / 10;

  return { correct, incorrect, score };
}

/**
 * Evaluates whether the user's English level should change based on their score.
 * - Promote (≥80%): move up one tier, unless already at Advanced
 * - Demote (<40%): move down one tier, unless already at Beginner
 * - Otherwise: unchanged
 */
export function evaluateLevel(currentLevel: EnglishLevel, score: number): LevelChange {
  const currentIndex = LEVEL_ORDER.indexOf(currentLevel);

  if (score >= 80) {
    if (currentIndex === LEVEL_ORDER.length - 1) {
      return { previousLevel: currentLevel, newLevel: currentLevel, reason: 'already_max' };
    }
    return {
      previousLevel: currentLevel,
      newLevel: LEVEL_ORDER[currentIndex + 1],
      reason: 'promoted',
    };
  }

  if (score < 40) {
    if (currentIndex === 0) {
      return { previousLevel: currentLevel, newLevel: currentLevel, reason: 'already_min' };
    }
    return {
      previousLevel: currentLevel,
      newLevel: LEVEL_ORDER[currentIndex - 1],
      reason: 'demoted',
    };
  }

  return { previousLevel: currentLevel, newLevel: currentLevel, reason: 'unchanged' };
}
