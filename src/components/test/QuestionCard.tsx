'use client';

import type { Question, AnswerChoice } from '@/types';

interface QuestionCardProps {
  question: Question;
  selectedAnswer: AnswerChoice | undefined;
  onSelect: (choice: AnswerChoice) => void;
}

const CHOICE_LABELS: AnswerChoice[] = ['a', 'b', 'c', 'd'];

export default function QuestionCard({ question, selectedAnswer, onSelect }: QuestionCardProps) {
  return (
    <div className="flex flex-col gap-5">
      <p className="text-base font-medium text-gray-900 dark:text-gray-100 leading-relaxed">
        {question.stem}
      </p>

      <div className="flex flex-col gap-3" role="radiogroup" aria-label="Answer choices">
        {CHOICE_LABELS.map((choice) => {
          const isSelected = selectedAnswer === choice;
          return (
            <button
              key={choice}
              role="radio"
              aria-checked={isSelected}
              onClick={() => onSelect(choice)}
              className={[
                'flex items-start gap-3 rounded-lg border px-4 py-3 text-left transition-colors',
                isSelected
                  ? 'border-blue-500 bg-blue-50 dark:bg-blue-950/30 text-gray-900 dark:text-gray-100'
                  : 'border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-300 hover:border-blue-300 dark:hover:border-blue-600 hover:bg-gray-50 dark:hover:bg-gray-800/50',
              ].join(' ')}
            >
              <span
                className={[
                  'flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-xs font-semibold uppercase',
                  isSelected
                    ? 'border-blue-500 bg-blue-500 text-white'
                    : 'border-gray-300 dark:border-gray-600 text-gray-500 dark:text-gray-400',
                ].join(' ')}
              >
                {choice}
              </span>
              <span className="text-sm leading-relaxed">{question.choices[choice]}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
