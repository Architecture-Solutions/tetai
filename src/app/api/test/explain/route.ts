import { NextRequest } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { streamExplanations } from '@/lib/ai/explainer';
import type { AnswerChoice, Question } from '@/types';

export async function POST(request: NextRequest) {
  try {
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return new Response(JSON.stringify({ error: 'invalid_body' }), { status: 400 });
    }

    if (typeof body !== 'object' || body === null) {
      return new Response(JSON.stringify({ error: 'invalid_body' }), { status: 400 });
    }

    const { sessionId, questionIndex } = body as Record<string, unknown>;

    if (typeof sessionId !== 'string' || !sessionId) {
      return new Response(JSON.stringify({ error: 'invalid_body' }), { status: 400 });
    }

    // questionIndex is optional — if provided, explain only that question
    const targetIndex =
      questionIndex !== undefined
        ? typeof questionIndex === 'number' && Number.isInteger(questionIndex)
          ? questionIndex
          : null
        : undefined;

    if (targetIndex === null) {
      return new Response(JSON.stringify({ error: 'invalid_body' }), { status: 400 });
    }

    const supabase = await createClient();

    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return new Response(JSON.stringify({ error: 'unauthorized' }), { status: 401 });
    }

    const { data: session, error: sessionError } = await supabase
      .from('test_sessions')
      .select('id, user_id, status, questions, answers, explanations')
      .eq('id', sessionId)
      .single();

    if (sessionError || !session) {
      return new Response(JSON.stringify({ error: 'not_found' }), { status: 404 });
    }

    if (session.user_id !== user.id) {
      return new Response(JSON.stringify({ error: 'forbidden' }), { status: 403 });
    }

    if (session.status !== 'completed') {
      return new Response(JSON.stringify({ error: 'session_not_completed' }), { status: 409 });
    }

    const questions = session.questions as Question[];
    const answers = session.answers as Partial<Record<number, AnswerChoice>>;
    const existingExplanations = (session.explanations ?? {}) as Partial<Record<number, string>>;

    // Build list of wrong questions to explain
    const wrongQuestions = questions
      .filter((q) => {
        if (targetIndex !== undefined && q.index !== targetIndex) return false;
        const userAnswer = answers[q.index];
        return userAnswer !== undefined && userAnswer !== q.correctAnswer;
      })
      .map((q) => ({ question: q, userAnswer: answers[q.index] as AnswerChoice }));

    if (wrongQuestions.length === 0) {
      return new Response(JSON.stringify({ error: 'no_wrong_answers' }), { status: 400 });
    }

    // Stream SSE response
    const encoder = new TextEncoder();
    const updatedExplanations = { ...existingExplanations };

    const stream = new ReadableStream({
      async start(controller) {
        try {
          for await (const chunk of streamExplanations(wrongQuestions)) {
            updatedExplanations[chunk.index] = chunk.text;

            const event = `data: ${JSON.stringify({ index: chunk.index, text: chunk.text })}\n\n`;
            controller.enqueue(encoder.encode(event));
          }

          // Persist all explanations to DB after streaming completes
          await supabase
            .from('test_sessions')
            .update({ explanations: updatedExplanations })
            .eq('id', sessionId);

          controller.enqueue(encoder.encode('data: [DONE]\n\n'));
          controller.close();
        } catch (err) {
          console.error('Explanation stream error:', err);
          const errorEvent = `data: ${JSON.stringify({ error: 'stream_failed' })}\n\n`;
          controller.enqueue(encoder.encode(errorEvent));
          controller.close();
        }
      },
    });

    return new Response(stream, {
      headers: {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        Connection: 'keep-alive',
      },
    });
  } catch (err) {
    console.error('Unexpected error in /api/test/explain:', err);
    return new Response(JSON.stringify({ error: 'internal_error' }), { status: 500 });
  }
}
