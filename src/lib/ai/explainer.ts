import Anthropic from '@anthropic-ai/sdk';
import type { AnswerChoice, Question } from '@/types';

const client = new Anthropic();

export interface WrongQuestion {
  question: Question;
  userAnswer: AnswerChoice;
}

export interface ExplanationChunk {
  index: number;
  text: string;
}

/**
 * Constructs the Claude prompt for explaining a single wrong answer.
 */
export function buildExplanationPrompt(question: Question, userAnswer: AnswerChoice): string {
  const choiceLabels = ['a', 'b', 'c', 'd'] as const;
  const choiceLines = choiceLabels
    .map((c) => `  ${c}) ${question.choices[c]}${c === question.correctAnswer ? ' ✓' : ''}${c === userAnswer ? ' ← your answer' : ''}`)
    .join('\n');

  return `You are an English language teacher explaining a TOEIC test question to a student.

Question:
${question.stem}

Choices:
${choiceLines}

The student chose "${userAnswer}" but the correct answer is "${question.correctAnswer}".

Provide a concise explanation (3–5 sentences) that covers:
1. Why "${question.correctAnswer}" is correct (grammar rule or vocabulary reason)
2. Why "${userAnswer}" is wrong
3. The key grammar or vocabulary concept the student should remember

Be encouraging and educational. Do not use markdown formatting.`;
}

/**
 * Streams explanations for a list of wrong questions via Claude.
 * Yields { index, text } for each question as the stream completes.
 */
export async function* streamExplanations(
  wrongQuestions: WrongQuestion[]
): AsyncGenerator<ExplanationChunk> {
  for (const { question, userAnswer } of wrongQuestions) {
    const prompt = buildExplanationPrompt(question, userAnswer);
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15_000);

    try {
      let text = '';
      const stream = await client.messages.stream(
        {
          model: 'claude-haiku-4-5',
          max_tokens: 300,
          messages: [{ role: 'user', content: prompt }],
        },
        { signal: controller.signal }
      );

      for await (const event of stream) {
        if (
          event.type === 'content_block_delta' &&
          event.delta.type === 'text_delta'
        ) {
          text += event.delta.text;
        }
      }

      yield { index: question.index, text: text.trim() };
    } finally {
      clearTimeout(timeout);
    }
  }
}
