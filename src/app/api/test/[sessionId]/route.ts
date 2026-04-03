import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

const VALID_STATUSES = new Set(['in_progress', 'abandoned']);

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ sessionId: string }> }
) {
  try {
    const { sessionId } = await params;

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: 'invalid_body' }, { status: 400 });
    }

    const { status } = (body ?? {}) as Record<string, unknown>;

    if (typeof status !== 'string' || !VALID_STATUSES.has(status)) {
      return NextResponse.json({ error: 'invalid_status' }, { status: 400 });
    }

    const supabase = await createClient();

    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
    }

    const { data: session, error: fetchError } = await supabase
      .from('test_sessions')
      .select('id, user_id, status')
      .eq('id', sessionId)
      .single();

    if (fetchError || !session) {
      return NextResponse.json({ error: 'not_found' }, { status: 404 });
    }

    if (session.user_id !== user.id) {
      return NextResponse.json({ error: 'forbidden' }, { status: 403 });
    }

    if (session.status === 'completed' || session.status === 'abandoned') {
      return NextResponse.json({ error: 'session_already_finished' }, { status: 409 });
    }

    const { error: updateError } = await supabase
      .from('test_sessions')
      .update({ status })
      .eq('id', sessionId);

    if (updateError) {
      console.error('Failed to update session status:', updateError);
      return NextResponse.json({ error: 'internal_error' }, { status: 500 });
    }

    return NextResponse.json({ sessionId, status });
  } catch (err) {
    console.error('Unexpected error in PATCH /api/test/[sessionId]:', err);
    return NextResponse.json({ error: 'internal_error' }, { status: 500 });
  }
}
