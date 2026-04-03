'use client';

import { useState, useEffect, useCallback } from 'react';
import ExplanationCard from '@/components/test/ExplanationCard';
import type { TestSession, AnswerChoice } from '@/types';

interface ResultSummaryProps {
  session: TestSession;
}

const CHOICE_LABELS: AnswerChoice[] = ['a', 'b', 'c', 'd'];

import type { LevelChange } from '@/types';

function LevelChangeBadge({ reason, previousLevel, newLevel }: LevelChange) {
  const messages: Record<string, { label: string; color: string }> = {
    promoted: {
      label: `Promoted: ${previousLevel} → ${newLevel}`,
      color: 'bg-green-100 dark:bg-green-900 text-green-800 dark:text-green-200 border-green-200 dark:border-green-700',
    },
    demoted: {
      label: `Demoted: ${previousLevel} → ${newLevel}`,
      color: 'bg-red-100 dark:bg-red-900 text-red-800 dark:text-red-200 border-red-200 dark:border-red-700',
    },
    unchanged: {
      label: `Level unchanged: ${newLevel}`,
      color: 'bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 border-gray-200 dark:border-gray-700',
    },
    already_max: {
      label: `Already at max level: ${newLevel} — outstanding!`,
      color: 'bg-purple-100 dark:bg-purple-900 text-purple-800 dark:text-purple-200 border-purple-200 dark:border-purple-700',
    },
    already_min: {
      label: `Already at minimum level: ${newLevel}`,
      color: 'bg-orange-100 dark:bg-orange-900 text-orange-800 dark:text-orange-200 border-orange-200 dark:border-orange-700',
    },
  };

  const { label, color } = messages[reason] ?? messages.unchanged;

  return (
    <div className={`rounded-lg border px-4 py-3 text-sm font-medium ${color}`}>
      {label}
    </div>
  );
}

export default function ResultSummary({ session }: ResultSummaryProps) {
  const result = session.result;
  const questions = session.questions;
  const answers = session.answers;

  // explanations state: null = not loaded, string = loaded, 'loading' = in progress, 'failed' = error
  const [explanations, setExplanations] = useState<Record<number, string | 'loading' | 'failed'>>(
    () => {
      const init: Record<number, string | 'loading' | 'failed'> = {};
      for (const [k, v] of Object.entries(session.explanations ?? {})) {
        if (v) init[Number(k)] = v;
      }
      return init;
    }
  );

  const wrongIndices = questions
    .filter((q) => answers[q.index] !== undefined && answers[q.index] !== q.correctAnswer)
    .map((q) => q.index);

  const fetchExplanations = useCallback(
    async (indices: number[]) => {
      if (indices.length === 0) return;

      // Mark all as loading
      setExplanations((prev) => {
        const next = { ...prev };
        for (const idx of indices) next[idx] = 'loading';
        return next;
      });

      for (const idx of indices) {
        try {
          const res = await fetch('/api/test/explain', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ sessionId: session.id, questionIndex: idx }),
          });

          if (!res.ok || !res.body) {
            setExplanations((prev) => ({ ...prev, [idx]: 'failed' }));
            continue;
          }

          const reader = res.body.getReader();
          const decoder = new TextDecoder();
          let accumulated = '';

          while (true) {
            const { done, value } = await reader.read();
            if (done) break;

            const chunk = decoder.decode(value, { stream: true });
            const lines = chunk.split('\n');

            for (const line of lines) {
              if (!line.startsWith('data: ')) continue;
              const payload = line.slice(6).trim();
              if (payload === '[DONE]') break;
              try {
                const parsed = JSON.parse(payload) as { index?: number; text?: string; error?: string };
                if (parsed.error) {
                  setExplanations((prev) => ({ ...prev, [idx]: 'failed' }));
                  break;
                }
                if (parsed.text !== undefined) {
                  accumulated = parsed.text;
                  setExplanations((prev) => ({ ...prev, [idx]: accumulated }));
                }
              } catch {
                // ignore malformed SSE lines
              }
            }
          }

          if (!accumulated) {
            setExplanations((prev) => ({ ...prev, [idx]: 'failed' }));
          }
        } catch {
          setExplanations((prev) => ({ ...prev, [idx]: 'failed' }));
        }
      }
    },
    [session.id]
  );

  // Auto-fetch explanations for wrong answers that don't have one yet
  useEffect(() => {
    const missing = wrongIndices.filter((idx) => explanations[idx] === undefined);
    if (missing.length > 0) {
      fetchExplanations(missing);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!result) return null;

  const allCorrect = result.incorrect === 0;

  return (
    <div className="flex flex-col gap-6">
      {/* Score card */}
      <div className="rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 p-6 flex flex-col gap-4">
        <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100">Your Results</h2>

        <div className="grid grid-cols-3 gap-4 text-center">
          <div className="flex flex-col gap-1">
            <span className="text-2xl font-bold text-green-600 dark:text-green-400">{result.correct}</span>
            <span className="text-xs text-gray-500 dark:text-gray-400 uppercase tracking-wide">Correct</span>
          </div>
          <div className="flex flex-col gap-1">
            <span className="text-2xl font-bold text-red-500 dark:text-red-400">{result.incorrect}</span>
            <span className="text-xs text-gray-500 dark:text-gray-400 uppercase tracking-wide">Incorrect</span>
          </div>
          <div className="flex flex-col gap-1">
            <span className="text-2xl font-bold text-blue-600 dark:text-blue-400">{result.score}%</span>
            <span className="text-xs text-gray-500 dark:text-gray-400 uppercase tracking-wide">Score</span>
          </div>
        </div>

        <LevelChangeBadge {...result.levelChange} />

        {allCorrect && (
          <p className="text-center text-sm font-medium text-green-700 dark:text-green-300 bg-green-50 dark:bg-green-950/30 rounded-lg px-4 py-3 border border-green-200 dark:border-green-800">
            Perfect score! You answered every question correctly.
          </p>
        )}
      </div>

      {/* Per-question breakdown */}
      <div className="flex flex-col gap-4">
        <h3 className="text-base font-semibold text-gray-900 dark:text-gray-100">Question Breakdown</h3>

        {questions.map((q) => {
          const userAnswer = answers[q.index] as AnswerChoice | undefined;
          const isCorrect = userAnswer === q.correctAnswer;
          const isWrong = userAnswer !== undefined && !isCorrect;
          const expState = explanations[q.index];

          return (
            <div
              key={q.index}
              className={[
                'rounded-xl border p-5 flex flex-col gap-3',
                isCorrect
                  ? 'border-green-200 dark:border-green-800 bg-green-50/50 dark:bg-green-950/20'
                  : 'border-red-200 dark:border-red-800 bg-red-50/50 dark:bg-red-950/20',
              ].join(' ')}
            >
              {/* Question header */}
              <div className="flex items-start justify-between gap-3">
                <span className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide">
                  Q{q.index + 1} · {q.part === 'part5' ? 'Part 5' : 'Part 6'}
                </span>
                <span
                  className={[
                    'text-xs font-semibold px-2 py-0.5 rounded-full',
                    isCorrect
                      ? 'bg-green-100 dark:bg-green-900 text-green-700 dark:text-green-300'
                      : 'bg-red-100 dark:bg-red-900 text-red-700 dark:text-red-300',
                  ].join(' ')}
                >
                  {isCorrect ? 'Correct' : 'Incorrect'}
                </span>
              </div>

              {/* Stem */}
              <p className="text-sm text-gray-800 dark:text-gray-200 leading-relaxed">{q.stem}</p>

              {/* Choices */}
              <div className="flex flex-col gap-1.5">
                {CHOICE_LABELS.map((choice) => {
                  const isUserChoice = userAnswer === choice;
                  const isCorrectChoice = q.correctAnswer === choice;

                  let choiceStyle = 'border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-400';
                  if (isCorrectChoice) {
                    choiceStyle = 'border-green-400 dark:border-green-600 bg-green-50 dark:bg-green-950/30 text-gray-800 dark:text-gray-200 font-medium';
                  } else if (isUserChoice && isWrong) {
                    choiceStyle = 'border-red-400 dark:border-red-600 bg-red-50 dark:bg-red-950/30 text-gray-800 dark:text-gray-200';
                  }

                  return (
                    <div
                      key={choice}
                      className={`flex items-start gap-2 rounded-lg border px-3 py-2 text-sm ${choiceStyle}`}
                    >
                      <span className="shrink-0 font-semibold uppercase">{choice}.</span>
                      <span>{q.choices[choice]}</span>
                      {isCorrectChoice && (
                        <span className="ml-auto shrink-0 text-xs text-green-600 dark:text-green-400 font-semibold">✓ Correct</span>
                      )}
                      {isUserChoice && isWrong && (
                        <span className="ml-auto shrink-0 text-xs text-red-500 dark:text-red-400 font-semibold">Your answer</span>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Explanation for wrong answers */}
              {isWrong && (
                <ExplanationCard
                  text={typeof expState === 'string' && expState !== 'loading' && expState !== 'failed' ? expState : null}
                  loading={expState === 'loading'}
                  failed={expState === 'failed'}
                  onRetry={() => fetchExplanations([q.index])}
                />
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
