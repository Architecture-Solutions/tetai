# Implementation Plan: TETAI — Test English format TOEIC with AI

## Overview

Split into two phases for incremental release:
- **Phase 1** — Core test flow: foundation, auth, profile, AI question generation, test taking, scoring, results, and explanations.
- **Phase 2** — Polish & export: PDF export, layout/navigation wiring, test infrastructure, and final integration.

---

## Phase 1 — Core Test Flow

- [x] 1. Project foundation — types, DB schema, and Supabase clients
  - [x] 1.1 Create `src/types/index.ts` with all shared TypeScript types
    - Define `EnglishLevel`, `LEVEL_ORDER`, `UserProfile`, `AnswerChoice`, `Question`, `TestSession`, `TestResult`, `LevelChange`, `TestHistoryEntry`
    - _Requirements: 3.1, 4.1, 6.1, 9.1_
  - [x] 1.2 Create Supabase browser client `src/lib/supabase/client.ts`
    - Use `createBrowserClient` from `@supabase/ssr`
    - _Requirements: 1.1_
  - [x] 1.3 Create Supabase server client `src/lib/supabase/server.ts`
    - Use `createServerClient` from `@supabase/ssr` with Next.js cookie helpers
    - _Requirements: 1.1_
  - [x] 1.4 Write SQL migration file `supabase/migrations/001_initial_schema.sql`
    - Create `public.profiles` and `public.test_sessions` tables with all constraints and indexes from the design
    - _Requirements: 2.1, 3.2, 6.1_

- [x] 2. Authentication — middleware, login, logout
  - [x] 2.1 Create Next.js middleware `src/middleware.ts`
    - Validate Supabase session cookie on every request to `(protected)` routes
    - Redirect unauthenticated requests to `/login?redirectTo=<path>`
    - _Requirements: 1.6_
  - [x] 2.2 Create `src/app/api/auth/login/route.ts`
    - `POST` — sign in with email/password via Supabase Auth; return session or generic error
    - _Requirements: 1.1, 1.2, 1.3_
  - [x] 2.3 Create `src/app/api/auth/logout/route.ts`
    - `POST` — sign out and invalidate session
    - _Requirements: 1.5_
  - [x] 2.4 Create `src/app/(auth)/login/page.tsx` and `LoginForm` component `src/components/auth/LoginForm.tsx`
    - Email/password form; call `/api/auth/login`; display error without revealing which field is wrong; redirect on success using `redirectTo` param
    - _Requirements: 1.1, 1.2, 1.3_

- [x] 3. User profile — page, API, and components
  - [x] 3.1 Create `src/app/api/profile/route.ts`
    - `GET` — fetch profile row for authenticated user
    - `PATCH` — update `display_name`; return updated profile
    - _Requirements: 2.1, 2.2_
  - [x] 3.2 Create `ProfileCard` component `src/components/profile/ProfileCard.tsx`
    - Display name, email, current English level; inline edit for display name
    - _Requirements: 2.1, 2.2_
  - [x] 3.3 Create `src/app/api/history/route.ts`
    - `GET` — paginated list of `test_sessions` for the authenticated user (date, level, score)
    - _Requirements: 2.3, 2.4_
  - [x] 3.4 Create `TestHistoryList` component `src/components/profile/TestHistoryList.tsx`
    - Paginated list of past sessions; empty-state prompt when no history
    - _Requirements: 2.3, 2.4_
  - [x] 3.5 Create `src/app/(protected)/profile/page.tsx`
    - Server component; fetch profile + history; render `ProfileCard` and `TestHistoryList`
    - _Requirements: 2.1, 2.2, 2.3, 2.4_

- [x] 4. Test session start — level selector and session creation
  - [x] 4.1 Create `LevelSelector` component `src/components/test/LevelSelector.tsx`
    - Radio group for 5 levels; defaults to user's current `englishLevel`
    - _Requirements: 3.1, 3.3_
  - [x] 4.2 Create `src/app/(protected)/test/page.tsx`
    - Server component; fetch profile level; render `LevelSelector` + "Start Test" button
    - Handle active-session conflict: show confirmation modal ("Continue or Start Over")
    - _Requirements: 3.1, 3.2, 3.3, 3.4_

- [x] 5. AI question generation
  - [x] 5.1 Create `src/lib/ai/generator.ts`
    - `buildQuestionPrompt(level)` — constructs the Claude prompt for 20 TOEIC questions
    - `parseQuestionsResponse(raw)` — validates response with Zod `QuestionsResponseSchema`; throws on invalid
    - _Requirements: 4.1, 4.2, 4.3, 4.5_
  - [x] 5.2 Create `src/app/api/test/generate/route.ts`
    - `POST {level}` — call Claude with 15 s `AbortSignal`; validate with Zod; `INSERT` pending `test_session`; return `{sessionId, questions}`
    - On timeout/validation failure return `{ error: 'generation_failed', retryable: true }` with HTTP 503
    - _Requirements: 4.1, 4.4_

- [x] 6. Question display and navigation
  - [x] 6.1 Create `QuestionCard` component `src/components/test/QuestionCard.tsx`
    - Render question stem + four labelled choices; highlight selected answer
    - _Requirements: 5.1, 5.3_
  - [x] 6.2 Create `ProgressBar` component `src/components/test/ProgressBar.tsx`
    - Display "Question N of 20"
    - _Requirements: 5.2_
  - [x] 6.3 Create `AnswerNav` component `src/components/test/AnswerNav.tsx`
    - Back/Next navigation buttons; answer-state dots; disable Next until answer selected; disable Submit until all 20 answered
    - _Requirements: 5.3, 5.4, 5.5, 5.6_
  - [x] 6.4 Create `src/app/(protected)/test/[sessionId]/page.tsx`
    - Client component; manage local answer state; render `ProgressBar`, `QuestionCard`, `AnswerNav`; call `/api/test/submit` on final submit
    - _Requirements: 5.1, 5.2, 5.3, 5.4, 5.5, 5.6_

- [x] 7. Scoring and level evaluation
  - [x] 7.1 Create `src/lib/scoring/scorer.ts`
    - `scoreAnswers(questions, answers)` — returns `{ correct, incorrect, score }` where `correct + incorrect = 20` and `score = round(correct/20*100, 1)`
    - `evaluateLevel(currentLevel, score)` — returns `LevelChange` applying promotion (≥80%), demotion (<40%), and boundary rules
    - _Requirements: 6.1, 9.1, 9.2, 9.3, 9.4, 9.5_

- [x] 8. Test submission route
  - [x] 8.1 Create `src/app/api/test/submit/route.ts`
    - `POST {sessionId, answers}` — score answers using `scorer.ts`; evaluate level; `UPDATE test_session` with result; `UPDATE profiles.english_level`; return `{result, levelChange}`
    - _Requirements: 6.1, 9.1, 9.2, 9.3, 9.6, 9.7_

- [x] 9. AI explanations
  - [x] 9.1 Create `src/lib/ai/explainer.ts`
    - `buildExplanationPrompt(question, userAnswer)` — constructs per-question explanation prompt
    - `streamExplanations(wrongQuestions)` — streams explanations via Claude; yields `{index, text}` per question
    - _Requirements: 7.1, 7.2_
  - [x] 9.2 Create `src/app/api/test/explain/route.ts`
    - `POST {sessionId, questionIndex?}` — stream explanation(s) for wrong answers; 15 s timeout per explanation; `UPDATE test_sessions.explanations`
    - Return streaming `text/event-stream` response
    - _Requirements: 7.1, 7.2, 7.4_

- [x] 10. Results page and explanation display
  - [x] 10.1 Create `ExplanationCard` component `src/components/test/ExplanationCard.tsx`
    - Render streamed explanation text beneath its question; show fallback + "Retry explanation" button on failure
    - _Requirements: 7.3, 7.4_
  - [x] 10.2 Create `ResultSummary` component `src/components/test/ResultSummary.tsx`
    - Score card (correct/incorrect/percentage); per-question breakdown with correct/incorrect marking, correct answer, and inline `ExplanationCard`; level change display; congratulatory message when all correct
    - _Requirements: 6.2, 6.3, 6.4, 7.3, 7.5, 9.6_
  - [x] 10.3 Create `src/app/(protected)/test/[sessionId]/results/page.tsx`
    - Server component; fetch completed session; render `ResultSummary`; trigger explanation streaming via `/api/test/explain`; "Export PDF" button (disabled in Phase 1)
    - _Requirements: 6.2, 7.3_

- [x] 11. Phase 1 checkpoint — protected layout and core wiring
  - [x] 11.1 Create `src/app/(protected)/layout.tsx`
    - Server component auth guard; redirect to `/login` if no session; render shared nav (profile link, logout button)
    - _Requirements: 1.6_
  - [x] 11.2 Wire root `src/app/page.tsx` to redirect authenticated users to `/profile` and unauthenticated users to `/login`
    - _Requirements: 1.2, 1.6_

---

## Phase 2 — Polish & Export

- [x] 12. PDF export
  - [x] 12.1 Install and configure a server-side PDF library (e.g. `@react-pdf/renderer` or `pdfkit`)
    - Add to `package.json`; confirm it runs in Node.js (not Edge) runtime
    - _Requirements: 8.1_
  - [x] 12.2 Create `src/lib/pdf/exporter.ts`
    - `generateResultPDF(profile, session)` — returns a `Buffer` containing the PDF with name, date, level, score, per-question summary, correct answers, and explanations
    - `getPDFFilename(date, level)` — returns `tetai-result-{YYYY-MM-DD}-{level}.pdf`
    - _Requirements: 8.1, 8.3_
  - [x] 12.3 Create `src/app/api/test/export-pdf/route.ts`
    - `POST {sessionId}` — fetch session + profile; call `generateResultPDF`; return binary response with `Content-Disposition: attachment; filename=...`
    - Return HTTP 500 on failure so client can show retry
    - _Requirements: 8.1, 8.2, 8.3, 8.4_
  - [x] 12.4 Enable "Export PDF" button on results page
    - Wire `src/app/(protected)/test/[sessionId]/results/page.tsx` to call `/api/test/export-pdf`; show inline error + retry on failure
    - _Requirements: 8.2, 8.4_

- [x] 13. Test infrastructure and property-based tests
  - [x] 13.1 Set up Vitest config `vitest.config.ts` and install test dependencies
    - `npm install -D vitest @vitest/coverage-v8 fast-check @testing-library/react @testing-library/user-event msw`
    - Configure jsdom environment and path aliases
  - [ ]* 13.2 Write property tests for auth (Properties 1, 2, 3, 4)
    - Files: `tests/auth/login.property.test.ts`, `tests/auth/logout.property.test.ts`, `tests/auth/middleware.property.test.ts`
  - [ ]* 13.3 Write property tests for profile (Properties 5, 6, 7, 25)
    - Files: `tests/profile/ProfileCard.property.test.ts`, `tests/profile/updateName.property.test.ts`, `tests/profile/TestHistoryList.property.test.ts`, `tests/profile/updateLevel.property.test.ts`
  - [ ]* 13.4 Write property tests for test flow (Properties 8, 9, 12, 13, 14, 15)
    - Files: `tests/test/LevelSelector.property.test.ts`, `tests/test/generate.property.test.ts`, `tests/test/QuestionCard.property.test.ts`, `tests/test/ProgressBar.property.test.ts`, `tests/test/navigation.property.test.ts`
  - [ ]* 13.5 Write property tests for AI and scoring (Properties 10, 11, 16, 17, 18, 19, 22, 23)
    - Files: `tests/ai/generator.property.test.ts`, `tests/ai/explainer.property.test.ts`, `tests/scoring/scorer.property.test.ts`, `tests/test/ResultSummary.property.test.ts`
  - [ ]* 13.6 Write property tests for PDF (Properties 20, 21)
    - File: `tests/pdf/exporter.property.test.ts`

- [x] 14. Final integration checkpoint
  - Verify complete flow end-to-end: login → profile → start test → answer 20 questions → submit → results + explanations → export PDF → level updated in profile.

## Notes

- Tasks marked with `*` are optional property-based tests (fast-check, `numRuns: 100`)
- All AI calls are server-side only — never expose `ANTHROPIC_API_KEY` to the client
- Supabase RLS policies should be added to the migration to restrict row access to the owning user
- Property tests are tagged: `// Feature: toeic-english-test-ai, Property N: ...`
