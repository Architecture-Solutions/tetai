'use client';

import type { AnswerChoice } from '@/types';

interface AnswerNavProps {
  total: number;
  currentIndex: number; // 0-based
  answers: Partial<Record<number, AnswerChoice>>;
  onBack: () => void;
  onNext: () => void;
  onSubmit: () => void;
  isSubmitting: boolean;
}

export default function AnswerNav({
  total,
  currentIndex,
  answers,
  onBack,
  onNext,
  onSubmit,
  isSubmitting,
}: AnswerNavProps) {
  const isFirst = currentIndex === 0;
  const isLast = currentIndex === total - 1;
  const hasCurrentAnswer = answers[currentIndex] !== undefined;
  const allAnswered = Object.keys(answers).length === total;

  return (
    <div className="flex flex-col gap-4">
      {/* Answer-state dots */}
      <div className="flex flex-wrap gap-1.5 justify-center" aria-label="Answer progress dots">
        {Array.from({ length: total }, (_, i) => (
          <span
            key={i}
            title={`Question ${i + 1}${answers[i] ? ` — ${answers[i]}` : ' — unanswered'}`}
            className={[
              'h-2.5 w-2.5 rounded-full transition-colors',
              i === currentIndex
                ? 'ring-2 ring-blue-500 ring-offset-1 dark:ring-offset-gray-900'
                : '',
              answers[i] !== undefined
                ? 'bg-blue-500'
                : 'bg-gray-300 dark:bg-gray-600',
            ].join(' ')}
          />
        ))}
      </div>

      {/* Navigation buttons */}
      <div className="flex items-center gap-3">
        <button
          onClick={onBack}
          disabled={isFirst}
          className="flex-1 rounded-lg border border-gray-300 dark:border-gray-600 px-4 py-2.5 text-sm font-medium text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
        >
          ← Back
        </button>

        {isLast ? (
          <button
            onClick={onSubmit}
            disabled={!allAnswered || isSubmitting}
            className="flex-1 rounded-lg bg-green-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-green-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          >
            {isSubmitting ? 'Submitting…' : 'Submit Test'}
          </button>
        ) : (
          <button
            onClick={onNext}
            disabled={!hasCurrentAnswer}
            className="flex-1 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          >
            Next →
          </button>
        )}
      </div>

      {isLast && !allAnswered && (
        <p className="text-center text-xs text-gray-500 dark:text-gray-400">
          Answer all {total} questions to submit
        </p>
      )}
    </div>
  );
}
