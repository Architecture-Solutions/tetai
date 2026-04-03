import { createClient } from '@/lib/supabase/server';
import { NextResponse } from 'next/server';

export async function POST(request: Request) {
  const { email, password } = await request.json();

  if (!email || !password) {
    return NextResponse.json(
      { error: 'Email and password are required.' },
      { status: 400 }
    );
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });

  if (error || !data.session) {
    // Generic error — do not reveal which field is wrong (Requirement 1.3)
    return NextResponse.json(
      { error: 'Invalid credentials. Please check your email and password.' },
      { status: 401 }
    );
  }

  // Ensure a profile row exists (upsert so existing rows are untouched)
  const displayName =
    data.user.user_metadata?.full_name ||
    data.user.email?.split('@')[0] ||
    'User';

  await supabase.from('profiles').upsert(
    { id: data.user.id, display_name: displayName, english_level: 'Beginner' },
    { onConflict: 'id', ignoreDuplicates: true }
  );

  return NextResponse.json({ user: data.user }, { status: 200 });
}
