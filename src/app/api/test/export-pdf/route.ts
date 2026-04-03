import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { generateResultPDF, getPDFFilename } from '@/lib/pdf/exporter';
import type { AnswerChoice, EnglishLevel, Question, UserProfile } from '@/types';

// Force Node.js runtime — pdfkit requires Node, not Edge
export const runtime = 'nodejs';

export async function POST(request: NextRequest) {
  try {
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: 'invalid_body' }, { status: 400 });
    }

    const { sessionId } = (body ?? {}) as Record<string, unknown>;
    if (typeof sessionId !== 'string' || !sessionId) {
      return NextResponse.json({ error: 'invalid_body' }, { status: 400 });
    }

    const supabase = await createClient();

    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
    }

    // Fetch session
    const { data: row, error: sessionError } = await supabase
      .from('test_sessions')
      .select('id, user_id, level, status, questions, answers, result, explanations, started_at, completed_at')
      .eq('id', sessionId)
      .single();

    if (sessionError || !row) {
      return NextResponse.json({ error: 'not_found' }, { status: 404 });
    }
    if (row.user_id !== user.id) {
      return NextResponse.json({ error: 'forbidden' }, { status: 403 });
    }
    if (row.status !== 'completed') {
      return NextResponse.json({ error: 'session_not_completed' }, { status: 409 });
    }

    // Fetch profile
    const { data: profileRow, error: profileError } = await supabase
      .from('profiles')
      .select('id, display_name, english_level, created_at')
      .eq('id', user.id)
      .single();

    if (profileError || !profileRow) {
      return NextResponse.json({ error: 'internal_error' }, { status: 500 });
    }

    const profile: UserProfile = {
      id: profileRow.id,
      displayName: profileRow.display_name,
      email: user.email ?? '',
      englishLevel: profileRow.english_level as EnglishLevel,
      createdAt: profileRow.created_at,
    };

    const session = {
      id: row.id,
      userId: row.user_id,
      level: row.level as EnglishLevel,
      status: row.status,
      questions: (row.questions ?? []) as Question[],
      answers: (row.answers ?? {}) as Partial<Record<number, AnswerChoice>>,
      result: row.result ?? null,
      explanations: (row.explanations ?? {}) as Partial<Record<number, string>>,
      startedAt: row.started_at,
      completedAt: row.completed_at ?? null,
    };

    const pdfBuffer = await generateResultPDF(profile, session);
    const filename = getPDFFilename(
      session.completedAt ?? session.startedAt,
      session.level
    );

    return new NextResponse(new Uint8Array(pdfBuffer), {
      status: 200,
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="${filename}"`,
        'Content-Length': String(pdfBuffer.length),
      },
    });
  } catch (err) {
    console.error('Unexpected error in /api/test/export-pdf:', err);
    return NextResponse.json({ error: 'internal_error' }, { status: 500 });
  }
}
