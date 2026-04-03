import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { scoreAnswers, evaluateLevel } from '@/lib/scoring/scorer';
import type { AnswerChoice, EnglishLevel, TestResult } from '@/types';

const VALID_ANSWERS = new Set<string>(['a', 'b', 'c', 'd']);

function isValidAnswers(value: unknown): value is Partial<Record<number, AnswerChoice>> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false;
  for (const [key, val] of Object.entries(value)) {
    const idx = Number(key);
    if (!Number.isInteger(idx) || idx < 0 || idx > 19) return false;
    if (!VALID_ANSWERS.has(val as string)) return false;
  }
  return true;
}

export async function POST(request: NextRequest) {
  try {
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: 'invalid_body' }, { status: 400 });
    }

    if (typeof body !== 'object' || body === null) {
      return NextResponse.json({ error: 'invalid_body' }, { status: 400 });
    }

    const { sessionId, answers } = body as Record<string, unknown>;

    if (typeof sessionId !== 'string' || !sessionId) {
      return NextResponse.json({ error: 'invalid_body' }, { status: 400 });
    }

    if (!isValidAnswers(answers)) {
      return NextResponse.json({ error: 'invalid_body' }, { status: 400 });
    }

    const supabase = await createClient();

    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
    }

    // Fetch the session
    const { data: session, error: sessionError } = await supabase
      .from('test_sessions')
      .select('id, user_id, status, questions')
      .eq('id', sessionId)
      .single();

    if (sessionError || !session) {
      return NextResponse.json({ error: 'not_found' }, { status: 404 });
    }

    if (session.user_id !== user.id) {
      return NextResponse.json({ error: 'forbidden' }, { status: 403 });
    }

    if (session.status === 'completed' || session.status === 'abandoned') {
      return NextResponse.json({ error: 'session_already_finished' }, { status: 409 });
    }

    if (session.status !== 'in_progress' && session.status !== 'pending') {
      return NextResponse.json({ error: 'invalid_session_status' }, { status: 409 });
    }

    // Score the answers
    const scoreResult = scoreAnswers(session.questions, answers);

    // Fetch user's current english level
    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('english_level')
      .eq('id', user.id)
      .single();

    if (profileError || !profile) {
      console.error('Failed to fetch profile:', profileError);
      return NextResponse.json({ error: 'internal_error' }, { status: 500 });
    }

    const currentLevel = profile.english_level as EnglishLevel;
    const levelChange = evaluateLevel(currentLevel, scoreResult.score);

    const result: TestResult = {
      totalQuestions: 20,
      correct: scoreResult.correct,
      incorrect: scoreResult.incorrect,
      score: scoreResult.score,
      levelChange,
    };

    // Update test session
    const { error: updateSessionError } = await supabase
      .from('test_sessions')
      .update({
        result,
        answers,
        status: 'completed',
        completed_at: new Date().toISOString(),
      })
      .eq('id', sessionId);

    if (updateSessionError) {
      console.error('Failed to update test session:', updateSessionError);
      return NextResponse.json({ error: 'internal_error' }, { status: 500 });
    }

    // Update profile english level
    const { error: updateProfileError } = await supabase
      .from('profiles')
      .update({
        english_level: levelChange.newLevel,
        updated_at: new Date().toISOString(),
      })
      .eq('id', user.id);

    if (updateProfileError) {
      console.error('Failed to update profile:', updateProfileError);
      return NextResponse.json({ error: 'internal_error' }, { status: 500 });
    }

    return NextResponse.json({ result, levelChange });
  } catch (err) {
    console.error('Unexpected error in /api/test/submit:', err);
    return NextResponse.json({ error: 'internal_error' }, { status: 500 });
  }
}
