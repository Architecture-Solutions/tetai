import { z } from 'zod';
import type { EnglishLevel, Question } from '@/types';

// Zod schema matching the Question type
const QuestionSchema = z.object({
  index: z.number().int().min(0).max(19),
  stem: z.string().min(1),
  choices: z.object({
    a: z.string().min(1),
    b: z.string().min(1),
    c: z.string().min(1),
    d: z.string().min(1),
  }),
  correctAnswer: z.enum(['a', 'b', 'c', 'd']),
  part: z.enum(['part5', 'part6']),
});

export const QuestionsResponseSchema = z.array(QuestionSchema).length(20);

const LEVEL_DESCRIPTIONS: Record<EnglishLevel, string> = {
  Beginner: 'A1-A2 level, simple vocabulary and basic grammar',
  Elementary: 'A2-B1 level, everyday vocabulary and elementary grammar',
  Intermediate: 'B1-B2 level, moderate vocabulary and intermediate grammar',
  'Upper-Intermediate': 'B2-C1 level, advanced vocabulary and complex grammar',
  Advanced: 'C1-C2 level, sophisticated vocabulary and advanced grammar structures',
};

/**
 * Constructs the Claude prompt for generating 20 TOEIC questions at the given level.
 */
export function buildQuestionPrompt(level: EnglishLevel): string {
  const levelDesc = LEVEL_DESCRIPTIONS[level];
  return `You are a TOEIC test creator. Generate exactly 20 TOEIC-style questions for a ${level} English learner (${levelDesc}).

Mix the questions: include TOEIC Part 5 (incomplete sentences) and Part 6 (text completion) formats. You MUST include at least one question of each part type.

Return ONLY a valid JSON array of 20 question objects. No explanation, no markdown, no extra text — just the raw JSON array.

Each object must follow this exact structure:
{
  "index": <0-based integer 0–19>,
  "stem": "<question text with blank represented as ___ if needed>",
  "choices": {
    "a": "<choice A text>",
    "b": "<choice B text>",
    "c": "<choice C text>",
    "d": "<choice D text>"
  },
  "correctAnswer": "<a|b|c|d>",
  "part": "<part5|part6>"
}

Rules:
- Each question must have exactly one correct answer.
- All four choices must be non-empty and plausible.
- Questions must be appropriate for ${level} level (${levelDesc}).
- Vary the grammar and vocabulary topics covered.
- Do not repeat question stems.`;
}

/**
 * Parses and validates the raw Claude response string as a Question[].
 * Throws a ZodError if the response does not match the expected schema.
 */
export function parseQuestionsResponse(raw: string): Question[] {
  // Strip any accidental markdown code fences
  const cleaned = raw.trim().replace(/^```(?:json)?\n?/, '').replace(/\n?```$/, '');
  const parsed = JSON.parse(cleaned);
  return QuestionsResponseSchema.parse(parsed) as Question[];
}
