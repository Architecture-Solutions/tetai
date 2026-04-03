import { NextRequest, NextResponse } from 'next/server';
import Anthropic from '@anthropic-ai/sdk';
import { createClient } from '@/lib/supabase/server';
import { buildQuestionPrompt, parseQuestionsResponse } from '@/lib/ai/generator';
import type { EnglishLevel } from '@/types';

const VALID_LEVELS: EnglishLevel[] = [
  'Beginner',
  'Elementary',
  'Intermediate',
  'Upper-Intermediate',
  'Advanced',
];

const GENERATION_TIMEOUT_MS = 15_000;

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const level = body.level as EnglishLevel;

    if (!VALID_LEVELS.includes(level)) {
      return NextResponse.json({ error: 'invalid_level' }, { status: 400 });
    }

    const supabase = await createClient();

    // Verify authenticated user
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
    }

    // Generate questions via Claude with a 15s timeout
    const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), GENERATION_TIMEOUT_MS);

    let questions;
    try {
      const message = await client.messages.create(
        {
          model: 'claude-haiku-4-5',
          max_tokens: 4096,
          messages: [{ role: 'user', content: buildQuestionPrompt(level) }],
        },
        { signal: controller.signal }
      );

      const rawContent = message.content[0];
      if (rawContent.type !== 'text') {
        throw new Error('Unexpected response type from Claude');
      }

      questions = parseQuestionsResponse(rawContent.text);
    } catch (err) {
      const isTimeout = err instanceof Error && err.name === 'AbortError';
      console.error('Question generation failed:', isTimeout ? 'timeout' : err);
      console.error('Error details:', JSON.stringify(err, Object.getOwnPropertyNames(err)));
      return NextResponse.json(
        { error: 'generation_failed', retryable: true },
        { status: 503 }
      );
    } finally {
      clearTimeout(timeoutId);
    }

    // Insert a pending test session with the generated questions
    const { data: session, error: dbError } = await supabase
      .from('test_sessions')
      .insert({
        user_id: user.id,
        level,
        status: 'pending',
        questions,
      })
      .select('id')
      .single();

    if (dbError || !session) {
      console.error('Failed to insert test session:', dbError);
      return NextResponse.json({ error: 'internal_error' }, { status: 500 });
    }

    return NextResponse.json({ sessionId: session.id, questions });
  } catch (err) {
    console.error('Unexpected error in /api/test/generate:', err);
    return NextResponse.json({ error: 'internal_error' }, { status: 500 });
  }
}
