import { notFound, redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import TestSession from './TestSession';
import type { Question, AnswerChoice } from '@/types';

interface PageProps {
  params: Promise<{ sessionId: string }>;
}

export default async function TestSessionPage({ params }: PageProps) {
  const { sessionId } = await params;
  const supabase = await createClient();

  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login');

  const { data: session, error } = await supabase
    .from('test_sessions')
    .select('id, status, questions, answers, user_id')
    .eq('id', sessionId)
    .single();

  if (error || !session) notFound();
  if (session.user_id !== user.id) notFound();

  // Completed sessions go straight to results
  if (session.status === 'completed') {
    redirect(`/test/${sessionId}/results`);
  }

  // Abandoned sessions are no longer accessible
  if (session.status === 'abandoned') {
    redirect('/test');
  }

  const questions = session.questions as Question[];
  const answers = (session.answers ?? {}) as Partial<Record<number, AnswerChoice>>;

  return (
    <main className="min-h-screen bg-gray-50 dark:bg-gray-950 py-8 px-4">
      <div className="mx-auto w-full max-w-2xl">
        <TestSession
          sessionId={sessionId}
          questions={questions}
          initialAnswers={answers}
        />
      </div>
    </main>
  );
}
