import { createClient } from '@/lib/supabase/server';
import { NextResponse } from 'next/server';
import type { UserProfile } from '@/types';

export async function GET() {
  const supabase = await createClient();

  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { data: profile, error } = await supabase
    .from('profiles')
    .select('id, display_name, english_level, created_at')
    .eq('id', user.id)
    .single();

  if (error || !profile) {
    return NextResponse.json({ error: 'internal_error' }, { status: 500 });
  }

  const result: UserProfile = {
    id: profile.id,
    displayName: profile.display_name,
    email: user.email ?? '',
    englishLevel: profile.english_level,
    createdAt: profile.created_at,
  };

  return NextResponse.json(result);
}

export async function PATCH(request: Request) {
  const supabase = await createClient();

  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const body = await request.json();
  const displayName: string | undefined = body.display_name;

  if (!displayName || displayName.trim().length === 0) {
    return NextResponse.json({ error: 'display_name is required' }, { status: 400 });
  }

  const { data: profile, error } = await supabase
    .from('profiles')
    .update({ display_name: displayName.trim(), updated_at: new Date().toISOString() })
    .eq('id', user.id)
    .select('id, display_name, english_level, created_at')
    .single();

  if (error || !profile) {
    return NextResponse.json({ error: 'internal_error' }, { status: 500 });
  }

  const result: UserProfile = {
    id: profile.id,
    displayName: profile.display_name,
    email: user.email ?? '',
    englishLevel: profile.english_level,
    createdAt: profile.created_at,
  };

  return NextResponse.json(result);
}
