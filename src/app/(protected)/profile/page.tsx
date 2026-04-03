import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import Link from 'next/link';
import ProfileCard from '@/components/profile/ProfileCard';
import TestHistoryList from '@/components/profile/TestHistoryList';
import type { UserProfile, TestHistoryEntry } from '@/types';

export default async function ProfilePage() {
  const supabase = await createClient();

  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login');

  // Fetch profile
  const { data: profile } = await supabase
    .from('profiles')
    .select('id, display_name, english_level, created_at')
    .eq('id', user.id)
    .single();

  // Profile row missing — create a default one so the user isn't stuck
  if (!profile) {
    const supabaseAdmin = await createClient();
    await supabaseAdmin.from('profiles').upsert(
      {
        id: user.id,
        display_name: user.user_metadata?.full_name || user.email?.split('@')[0] || 'User',
        english_level: 'Beginner',
      },
      { onConflict: 'id', ignoreDuplicates: true }
    );
    redirect('/profile');
  }

  const userProfile: UserProfile = {
    id: profile.id,
    displayName: profile.display_name,
    email: user.email ?? '',
    englishLevel: profile.english_level,
    createdAt: profile.created_at,
  };

  // Fetch first page of history
  const { data: sessions, count } = await supabase
    .from('test_sessions')
    .select('id, started_at, level, result', { count: 'exact' })
    .eq('user_id', user.id)
    .eq('status', 'completed')
    .order('started_at', { ascending: false })
    .range(0, 9);

  const historyEntries: TestHistoryEntry[] = (sessions ?? []).map((s) => ({
    sessionId: s.id,
    date: s.started_at,
    level: s.level,
    score: s.result?.score ?? 0,
    correct: s.result?.correct ?? 0,
    totalQuestions: s.result?.totalQuestions ?? 20,
  }));

  return (
    <main className="mx-auto max-w-2xl px-4 py-10 flex flex-col gap-8">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100">My Profile</h1>
        <Link
          href="/test"
          className="rounded-lg bg-blue-600 hover:bg-blue-700 px-4 py-2 text-sm font-semibold text-white transition-colors"
        >
          Start Test
        </Link>
      </div>

      <ProfileCard profile={userProfile} />

      <section className="flex flex-col gap-4">
        <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100">Test History</h2>
        <TestHistoryList initialEntries={historyEntries} initialTotal={count ?? 0} />
      </section>
    </main>
  );
}
