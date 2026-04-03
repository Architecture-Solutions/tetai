-- ============================================================
-- 001_initial_schema.sql
-- Creates profiles and test_sessions tables with RLS policies
-- ============================================================

-- Profiles: extends auth.users with app-specific data
CREATE TABLE public.profiles (
  id            UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name  TEXT NOT NULL,
  english_level TEXT NOT NULL DEFAULT 'Beginner'
                CHECK (english_level IN ('Beginner', 'Elementary', 'Intermediate', 'Upper-Intermediate', 'Advanced')),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Test sessions
CREATE TABLE public.test_sessions (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id      UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  level        TEXT NOT NULL
               CHECK (level IN ('Beginner', 'Elementary', 'Intermediate', 'Upper-Intermediate', 'Advanced')),
  status       TEXT NOT NULL DEFAULT 'pending'
               CHECK (status IN ('pending', 'in_progress', 'completed', 'abandoned')),
  questions    JSONB NOT NULL DEFAULT '[]',
  answers      JSONB NOT NULL DEFAULT '{}',
  result       JSONB,
  explanations JSONB NOT NULL DEFAULT '{}',
  started_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  completed_at TIMESTAMPTZ
);

CREATE INDEX ON public.test_sessions(user_id, started_at DESC);

-- ============================================================
-- Row Level Security
-- ============================================================

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.test_sessions ENABLE ROW LEVEL SECURITY;

-- profiles: users can only read/write their own row
CREATE POLICY "profiles: owner select"
  ON public.profiles FOR SELECT
  USING (auth.uid() = id);

CREATE POLICY "profiles: owner insert"
  ON public.profiles FOR INSERT
  WITH CHECK (auth.uid() = id);

CREATE POLICY "profiles: owner update"
  ON public.profiles FOR UPDATE
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

CREATE POLICY "profiles: owner delete"
  ON public.profiles FOR DELETE
  USING (auth.uid() = id);

-- test_sessions: users can only read/write their own sessions
CREATE POLICY "test_sessions: owner select"
  ON public.test_sessions FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "test_sessions: owner insert"
  ON public.test_sessions FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "test_sessions: owner update"
  ON public.test_sessions FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "test_sessions: owner delete"
  ON public.test_sessions FOR DELETE
  USING (auth.uid() = user_id);
