'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import LevelSelector from './LevelSelector';
import type { EnglishLevel, TestSession } from '@/types';

interface TestStartProps {
  defaultLevel: EnglishLevel;
  activeSession: Pick<TestSession, 'id' | 'level'> | null;
}

export default function TestStart({ defaultLevel, activeSession }: TestStartProps) {
  const router = useRouter();
  const [selectedLevel, setSelectedLevel] = useState<EnglishLevel>(defaultLevel);
  const [showConflictModal, setShowConflictModal] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  function handleStartClick() {
    if (activeSession) {
      setShowConflictModal(true);
    } else {
      startTest(false);
    }
  }

  async function startTest(abandonActive: boolean) {
    setError(null);
    setIsLoading(true);
    try {
      // Abandon active session if needed
      if (abandonActive && activeSession) {
        await fetch(`/api/test/${activeSession.id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ status: 'abandoned' }),
        });
      }

      // Generate new session
      const res = await fetch('/api/test/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ level: selectedLevel }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        if (data?.error === 'generation_failed') {
          setError('Failed to generate questions. Please try again.');
        } else {
          setError('Something went wrong. Please try again.');
        }
        return;
      }

      const { sessionId } = await res.json();
      router.push(`/test/${sessionId}`);
    } catch {
      setError('Something went wrong. Please try again.');
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <>
      <div className="flex flex-col gap-6">
        <LevelSelector defaultLevel={defaultLevel} onChange={setSelectedLevel} />

        {error && (
          <p className="text-sm text-red-600 dark:text-red-400">{error}</p>
        )}

        <button
          onClick={handleStartClick}
          disabled={isLoading}
          className="w-full rounded-lg bg-blue-600 px-6 py-3 font-semibold text-white hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
        >
          {isLoading ? 'Generating questions…' : 'Start Test'}
        </button>
      </div>

      {/* Active session conflict modal */}
      {showConflictModal && activeSession && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-sm rounded-xl bg-white dark:bg-gray-900 p-6 shadow-xl flex flex-col gap-4">
            <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100">
              Active test in progress
            </h2>
            <p className="text-sm text-gray-600 dark:text-gray-400">
              You have an unfinished{' '}
              <span className="font-medium">{activeSession.level}</span> test. Do you want to
              continue it or start a new one?
            </p>
            <div className="flex flex-col gap-2">
              <button
                onClick={() => {
                  setShowConflictModal(false);
                  router.push(`/test/${activeSession.id}`);
                }}
                className="w-full rounded-lg bg-blue-600 px-4 py-2.5 font-medium text-white hover:bg-blue-700 transition-colors"
              >
                Continue
              </button>
              <button
                onClick={() => {
                  setShowConflictModal(false);
                  startTest(true);
                }}
                disabled={isLoading}
                className="w-full rounded-lg border border-gray-300 dark:border-gray-600 px-4 py-2.5 font-medium text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800 disabled:opacity-50 transition-colors"
              >
                Start Over
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
