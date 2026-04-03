import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import TestStart from '@/components/test/TestStart';
import type { EnglishLevel, TestSession } from '@/types';

export const dynamic = 'force-dynamic';

export default async function TestPage() {
  const supabase = await createClient();

  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login');

  // Fetch profile for default level
  const { data: profile } = await supabase
    .from('profiles')
    .select('english_level')
    .eq('id', user.id)
    .single();

  if (!profile) redirect('/login');

  // Auto-abandon stale sessions (pending/in_progress older than 30 minutes)
  const thirtyMinutesAgo = new Date(Date.now() - 30 * 60 * 1000).toISOString();
  await supabase
    .from('test_sessions')
    .update({ status: 'abandoned' })
    .eq('user_id', user.id)
    .in('status', ['pending', 'in_progress'])
    .lt('started_at', thirtyMinutesAgo);

  // Check for an active (in_progress or pending) session
  const { data: activeRow } = await supabase
    .from('test_sessions')
    .select('id, level, started_at')
    .eq('user_id', user.id)
    .in('status', ['pending', 'in_progress'])
    .order('started_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  const activeSession: Pick<TestSession, 'id' | 'level'> | null = activeRow
    ? { id: activeRow.id, level: activeRow.level as EnglishLevel }
    : null;

  return (
    <main className="mx-auto max-w-lg px-4 py-10 flex flex-col gap-8">
      <div>
        <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100">Start a Test</h1>
        <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
          Choose your proficiency level and get 20 AI-generated TOEIC questions.
        </p>
      </div>

      <TestStart
        defaultLevel={profile.english_level as EnglishLevel}
        activeSession={activeSession}
      />
    </main>
  );
}
