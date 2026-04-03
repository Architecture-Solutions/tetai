'use client';

import { useState, useTransition, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import QuestionCard from '@/components/test/QuestionCard';
import ProgressBar from '@/components/test/ProgressBar';
import AnswerNav from '@/components/test/AnswerNav';
import type { Question, AnswerChoice } from '@/types';

interface TestSessionProps {
  sessionId: string;
  questions: Question[];
  initialAnswers?: Partial<Record<number, AnswerChoice>>;
}

export default function TestSession({ sessionId, questions, initialAnswers = {} }: TestSessionProps) {
  const router = useRouter();
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<Partial<Record<number, AnswerChoice>>>(initialAnswers);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, startSubmit] = useTransition();

  // Mark session as in_progress so the conflict modal triggers on /test
  useEffect(() => {
    fetch(`/api/test/${sessionId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'in_progress' }),
    }).catch(() => {
      // Non-fatal — session may already be in_progress
    });
  }, [sessionId]);

  const currentQuestion = questions[currentIndex];

  function handleSelect(choice: AnswerChoice) {
    setAnswers((prev) => ({ ...prev, [currentIndex]: choice }));
  }

  function handleBack() {
    setCurrentIndex((i) => Math.max(0, i - 1));
  }

  function handleNext() {
    setCurrentIndex((i) => Math.min(questions.length - 1, i + 1));
  }

  function handleSubmit() {
    setError(null);
    startSubmit(async () => {
      try {
        const res = await fetch('/api/test/submit', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ sessionId, answers }),
        });

        if (!res.ok) {
          setError('Submission failed. Please try again.');
          return;
        }

        router.push(`/test/${sessionId}/results`);
      } catch {
        setError('Something went wrong. Please try again.');
      }
    });
  }

  return (
    <div className="flex flex-col gap-6">
      <ProgressBar current={currentIndex + 1} total={questions.length} />

      <div className="rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 p-6 shadow-sm">
        <QuestionCard
          question={currentQuestion}
          selectedAnswer={answers[currentIndex]}
          onSelect={handleSelect}
        />
      </div>

      {error && (
        <p className="text-sm text-red-600 dark:text-red-400 text-center">{error}</p>
      )}

      <AnswerNav
        total={questions.length}
        currentIndex={currentIndex}
        answers={answers}
        onBack={handleBack}
        onNext={handleNext}
        onSubmit={handleSubmit}
        isSubmitting={isSubmitting}
      />
    </div>
  );
}
