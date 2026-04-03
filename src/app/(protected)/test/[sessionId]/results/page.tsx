import { redirect, notFound } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import ResultSummary from '@/components/test/ResultSummary';
import ExportPDFButton from '@/components/test/ExportPDFButton';
import type { TestSession, AnswerChoice, Question } from '@/types';

interface ResultsPageProps {
  params: Promise<{ sessionId: string }>;
}

export default async function ResultsPage({ params }: ResultsPageProps) {
  const { sessionId } = await params;

  const supabase = await createClient();

  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect(`/login?redirectTo=/test/${sessionId}/results`);

  const { data: row } = await supabase
    .from('test_sessions')
    .select('id, user_id, level, status, questions, answers, result, explanations, started_at, completed_at')
    .eq('id', sessionId)
    .single();

  if (!row) notFound();
  if (row.user_id !== user.id) notFound();
  if (row.status !== 'completed') redirect(`/test/${sessionId}`);

  const session: TestSession = {
    id: row.id,
    userId: row.user_id,
    level: row.level,
    status: row.status,
    questions: (row.questions ?? []) as Question[],
    answers: (row.answers ?? {}) as Partial<Record<number, AnswerChoice>>,
    result: row.result ?? null,
    explanations: (row.explanations ?? {}) as Partial<Record<number, string>>,
    startedAt: row.started_at,
    completedAt: row.completed_at ?? null,
  };

  return (
    <main className="mx-auto max-w-2xl px-4 py-10 flex flex-col gap-8">
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100">Test Results</h1>

        {/* Export PDF */}
        <ExportPDFButton sessionId={sessionId} />
      </div>

      <ResultSummary session={session} />

      <div className="flex gap-3">
        <a
          href="/test"
          className="rounded-lg bg-blue-600 hover:bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white transition-colors"
        >
          Take another test
        </a>
        <a
          href="/profile"
          className="rounded-lg border border-gray-200 dark:border-gray-700 px-5 py-2.5 text-sm font-medium text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors"
        >
          View profile
        </a>
      </div>
    </main>
  );
}
