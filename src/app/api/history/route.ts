import { createClient } from '@/lib/supabase/server';
import { NextResponse } from 'next/server';
import type { TestHistoryEntry } from '@/types';

const PAGE_SIZE = 10;

export async function GET(request: Request) {
  const supabase = await createClient();

  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const page = Math.max(1, parseInt(searchParams.get('page') ?? '1', 10));
  const from = (page - 1) * PAGE_SIZE;
  const to = from + PAGE_SIZE - 1;

  const { data: sessions, error, count } = await supabase
    .from('test_sessions')
    .select('id, started_at, level, result', { count: 'exact' })
    .eq('user_id', user.id)
    .eq('status', 'completed')
    .order('started_at', { ascending: false })
    .range(from, to);

  if (error) {
    return NextResponse.json({ error: 'internal_error' }, { status: 500 });
  }

  const entries: TestHistoryEntry[] = (sessions ?? []).map((s) => ({
    sessionId: s.id,
    date: s.started_at,
    level: s.level,
    score: s.result?.score ?? 0,
    correct: s.result?.correct ?? 0,
    totalQuestions: s.result?.totalQuestions ?? 20,
  }));

  return NextResponse.json({
    entries,
    total: count ?? 0,
    page,
    pageSize: PAGE_SIZE,
  });
}
