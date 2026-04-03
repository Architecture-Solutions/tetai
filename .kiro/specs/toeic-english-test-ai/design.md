# Design Document: TETAI — Test English format TOEIC with AI

## Overview

TETAI is a Next.js 16 web application that lets authenticated users take AI-generated TOEIC-style English proficiency tests. Each test session produces 20 fresh questions via Claude AI, scores the user's answers, delivers AI-powered explanations for wrong answers, exports a PDF report, and automatically adjusts the user's stored English level.

The application is a server-rendered Next.js App Router project backed by Supabase (PostgreSQL + Auth). All AI calls are made server-side through Route Handlers to keep the Anthropic API key private. PDF generation also runs server-side. The client receives structured JSON and renders it with React 19 components styled with Tailwind CSS v4.

### Key Design Decisions

- **Server-side AI calls only** — Claude API key never reaches the browser; all AI interactions go through Next.js Route Handlers.
- **Supabase Auth with SSR** — `@supabase/ssr` handles cookie-based sessions compatible with the App Router.
- **Streaming not used for questions** — The full 20-question set is generated in one structured JSON response to simplify validation and error handling.
- **Streaming used for explanations** — Explanations are streamed per-question so the user sees feedback progressively rather than waiting for all explanations at once.
- **PDF generated server-side** — Avoids large client-side PDF libraries; the server returns a binary response the browser downloads directly.

---

## Architecture

```mermaid
graph TD
    Browser["Browser (React 19)"]
    MW["Next.js Middleware\n(auth guard)"]
    AppRouter["App Router\n(Server Components + Client Components)"]
    RouteHandlers["Route Handlers\n/api/*"]
    SupabaseAuth["Supabase Auth"]
    SupabaseDB["Supabase PostgreSQL"]
    Claude["Anthropic Claude API"]
    PDFGen["PDF Generator\n(server-side)"]

    Browser -->|HTTP| MW
    MW -->|validates session cookie| SupabaseAuth
    MW -->|passes request| AppRouter
    AppRouter -->|fetch| RouteHandlers
    RouteHandlers -->|supabase-js| SupabaseDB
    RouteHandlers -->|@anthropic-ai/sdk| Claude
    RouteHandlers -->|generates| PDFGen
    AppRouter -->|supabase server client| SupabaseDB
```

### Request Flow for a Test Session

```mermaid
sequenceDiagram
    participant U as User
    participant C as Client
    participant API as Route Handler
    participant AI as Claude
    participant DB as Supabase

    U->>C: Select level, start test
    C->>API: POST /api/test/generate {level}
    API->>AI: Generate 20 questions (structured JSON)
    AI-->>API: Questions JSON
    API->>DB: INSERT test_session (pending)
    API-->>C: {sessionId, questions}
    U->>C: Answer all 20 questions, submit
    C->>API: POST /api/test/submit {sessionId, answers}
    API->>DB: Score answers, UPDATE test_session
    API->>AI: Stream explanations for wrong answers
    AI-->>API: Explanation stream
    API-->>C: {result, explanations (streamed)}
    API->>DB: UPDATE user profile (new level)
```

---

## Components and Interfaces

### Route Structure

```
src/app/
  (auth)/
    login/page.tsx              # Login form
  (protected)/
    layout.tsx                  # Auth guard layout
    profile/page.tsx            # User profile + test history
    test/
      page.tsx                  # Level selector + start test
      [sessionId]/
        page.tsx                # Question display + navigation
        results/page.tsx        # Results + explanations + PDF export
```

### API Route Handlers

```
src/app/api/
  auth/
    login/route.ts              # POST — email/password sign-in
    logout/route.ts             # POST — sign-out
  profile/
    route.ts                    # GET profile, PATCH display name
  test/
    generate/route.ts           # POST — generate questions via Claude
    submit/route.ts             # POST — score answers, trigger explanations
    explain/route.ts            # POST — stream explanations for wrong answers
    export-pdf/route.ts         # POST — generate and return PDF binary
  history/
    route.ts                    # GET — paginated test history
```

### Key Client Components

| Component | Location | Responsibility |
|---|---|---|
| `LoginForm` | `components/auth/LoginForm.tsx` | Email/password form with error display |
| `LevelSelector` | `components/test/LevelSelector.tsx` | Radio group for 5 proficiency levels |
| `QuestionCard` | `components/test/QuestionCard.tsx` | Renders question stem + 4 answer choices |
| `ProgressBar` | `components/test/ProgressBar.tsx` | "Question N of 20" indicator |
| `AnswerNav` | `components/test/AnswerNav.tsx` | Back/Next navigation + answer state dots |
| `ResultSummary` | `components/test/ResultSummary.tsx` | Score card + per-question breakdown |
| `ExplanationCard` | `components/test/ExplanationCard.tsx` | Inline AI explanation for a wrong answer |
| `ProfileCard` | `components/profile/ProfileCard.tsx` | Name, email, current level display |
| `TestHistoryList` | `components/profile/TestHistoryList.tsx` | Paginated list of past sessions |

### Service Layer (`src/lib/`)

```
src/lib/
  supabase/
    client.ts       # Browser Supabase client
    server.ts       # Server Supabase client (cookies)
  ai/
    generator.ts    # buildQuestionPrompt(), parseQuestionsResponse()
    explainer.ts    # buildExplanationPrompt(), streamExplanations()
  pdf/
    exporter.ts     # generateResultPDF() → Buffer
  scoring/
    scorer.ts       # scoreAnswers(), evaluateLevel()
```

---

## Data Models

### Supabase Database Schema

```sql
-- Users are managed by Supabase Auth (auth.users)
-- This table extends the auth user with app-specific data
CREATE TABLE public.profiles (
  id          UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name TEXT NOT NULL,
  english_level TEXT NOT NULL DEFAULT 'Beginner'
                CHECK (english_level IN ('Beginner','Elementary','Intermediate','Upper-Intermediate','Advanced')),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.test_sessions (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id       UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  level         TEXT NOT NULL
                CHECK (level IN ('Beginner','Elementary','Intermediate','Upper-Intermediate','Advanced')),
  status        TEXT NOT NULL DEFAULT 'pending'
                CHECK (status IN ('pending','in_progress','completed','abandoned')),
  questions     JSONB NOT NULL DEFAULT '[]',   -- Question[]
  answers       JSONB NOT NULL DEFAULT '{}',   -- { [questionIndex]: 'a'|'b'|'c'|'d' }
  result        JSONB,                          -- TestResult | null
  explanations  JSONB NOT NULL DEFAULT '{}',   -- { [questionIndex]: string }
  started_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  completed_at  TIMESTAMPTZ
);

CREATE INDEX ON public.test_sessions(user_id, started_at DESC);
```

### TypeScript Types

```typescript
// src/types/index.ts

export type EnglishLevel =
  | 'Beginner'
  | 'Elementary'
  | 'Intermediate'
  | 'Upper-Intermediate'
  | 'Advanced';

export const LEVEL_ORDER: EnglishLevel[] = [
  'Beginner', 'Elementary', 'Intermediate', 'Upper-Intermediate', 'Advanced'
];

export interface UserProfile {
  id: string;
  displayName: string;
  email: string;
  englishLevel: EnglishLevel;
  createdAt: string;
}

export type AnswerChoice = 'a' | 'b' | 'c' | 'd';

export interface Question {
  index: number;           // 0-based
  stem: string;            // The question text / incomplete sentence
  choices: {
    a: string;
    b: string;
    c: string;
    d: string;
  };
  correctAnswer: AnswerChoice;
  part: 'part5' | 'part6'; // TOEIC Part 5 or Part 6
}

export interface TestSession {
  id: string;
  userId: string;
  level: EnglishLevel;
  status: 'pending' | 'in_progress' | 'completed' | 'abandoned';
  questions: Question[];
  answers: Partial<Record<number, AnswerChoice>>;
  result: TestResult | null;
  explanations: Partial<Record<number, string>>;
  startedAt: string;
  completedAt: string | null;
}

export interface TestResult {
  totalQuestions: number;   // always 20
  correct: number;
  incorrect: number;
  score: number;            // correct / totalQuestions * 100, rounded to 1 dp
  levelChange: LevelChange;
}

export interface LevelChange {
  previousLevel: EnglishLevel;
  newLevel: EnglishLevel;
  reason: 'promoted' | 'demoted' | 'unchanged' | 'already_max' | 'already_min';
}

export interface TestHistoryEntry {
  sessionId: string;
  date: string;
  level: EnglishLevel;
  score: number;
  correct: number;
  totalQuestions: number;
}
```

### AI Prompt Contract

The question generation prompt instructs Claude to return a JSON array matching the `Question[]` type. The response is validated with a Zod schema before being stored or returned to the client.

```typescript
// Expected Claude response shape for question generation
const QuestionSchema = z.object({
  index: z.number().int().min(0).max(19),
  stem: z.string().min(1),
  choices: z.object({ a: z.string(), b: z.string(), c: z.string(), d: z.string() }),
  correctAnswer: z.enum(['a', 'b', 'c', 'd']),
  part: z.enum(['part5', 'part6']),
});
const QuestionsResponseSchema = z.array(QuestionSchema).length(20);
```

---

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: Valid login creates a session (round-trip)

*For any* registered user with valid credentials, submitting those credentials to the login endpoint should result in an authenticated session being created, and the session should be retrievable immediately after.

**Validates: Requirements 1.2**

---

### Property 2: Invalid credentials produce a non-field-specific error

*For any* email/password pair that does not match a registered account, the login endpoint should return an error response that does not indicate which specific field (email or password) is incorrect.

**Validates: Requirements 1.3**

---

### Property 3: Logout invalidates the session (round-trip)

*For any* authenticated user, logging out and then attempting to access a protected resource with the same session token should result in an authentication failure.

**Validates: Requirements 1.5**

---

### Property 4: Unauthenticated access to protected routes is rejected

*For any* protected route path in the application, a request made without a valid session cookie should receive a redirect response pointing to the login page.

**Validates: Requirements 1.6**

---

### Property 5: Profile rendering includes all required fields

*For any* user profile object containing a display name, email, and English level, the rendered profile component output should contain all three values.

**Validates: Requirements 2.1**

---

### Property 6: Display name update persists (round-trip)

*For any* valid non-empty display name string, updating the profile with that name and then fetching the profile should return the same name.

**Validates: Requirements 2.2**

---

### Property 7: Test history rendering includes required fields per entry

*For any* list of test history entries, the rendered history component should contain the date, level, and score for every entry in the list.

**Validates: Requirements 2.3**

---

### Property 8: Level selector defaults to profile level

*For any* English level value stored in a user profile, the level selector component should render with that level pre-selected.

**Validates: Requirements 3.3**

---

### Property 9: Session level matches selected level

*For any* English level chosen by the user, the created test session should have its level field equal to the chosen level.

**Validates: Requirements 3.2**

---

### Property 10: Generated question set is structurally valid

*For any* English level, the question generation function should return exactly 20 questions where each question has a non-empty stem, exactly four non-empty choices (a, b, c, d), a correctAnswer that is one of those four choices, and a part value of either 'part5' or 'part6'. The set must contain at least one question of each part type.

**Validates: Requirements 4.1, 4.2, 4.3**

---

### Property 11: Question deduplication rejects previously seen stems

*For any* set of previously generated question stems for a user, the deduplication check should flag any new question whose stem exactly matches one already in the history.

**Validates: Requirements 4.5**

---

### Property 12: QuestionCard renders stem and all four choices

*For any* Question object, the rendered QuestionCard component should contain the question stem text and all four answer choice labels (a, b, c, d) with their corresponding text.

**Validates: Requirements 5.1**

---

### Property 13: Progress indicator reflects current position

*For any* current question index (1–20) and total question count (20), the rendered progress indicator should contain both the current number and the total.

**Validates: Requirements 5.2**

---

### Property 14: Answer selection enables Next and is preserved on navigation

*For any* question index and answer choice, selecting that answer should mark it as selected in the session state, and navigating forward then backward should return to the same question with the same answer still selected.

**Validates: Requirements 5.3, 5.4, 5.5**

---

### Property 15: Submit is blocked until all 20 answers are provided

*For any* partial answer map with fewer than 20 entries, the submit action should be disabled. Only when all 20 questions have an answer should submit become available.

**Validates: Requirements 5.6**

---

### Property 16: Score calculation invariant

*For any* set of 20 questions and a complete answer map, the calculated result must satisfy: `correct + incorrect = 20` and `score = round(correct / 20 * 100, 1)`.

**Validates: Requirements 6.1**

---

### Property 17: Result summary completeness

*For any* completed test session, the rendered result summary should mark every question as either correct or incorrect, and display the correct answer for every question regardless of whether the user answered it correctly.

**Validates: Requirements 6.3, 6.4**

---

### Property 18: Explanations are generated for every wrong answer

*For any* completed test session with N incorrectly answered questions (N > 0), the explanation generation process should produce exactly N explanations, one for each wrong answer index.

**Validates: Requirements 7.1**

---

### Property 19: Explanations are rendered inline with their questions

*For any* result with a non-empty explanations map, the rendered results page should display each explanation adjacent to (beneath) its corresponding question in the summary.

**Validates: Requirements 7.3**

---

### Property 20: PDF generation produces a non-empty buffer

*For any* valid TestResult and UserProfile, calling the PDF generation function should return a non-empty Buffer without throwing an error.

**Validates: Requirements 8.1**

---

### Property 21: PDF filename matches the required pattern

*For any* ISO date string and English level, the generated filename should match the pattern `tetai-result-{YYYY-MM-DD}-{level}.pdf`.

**Validates: Requirements 8.3**

---

### Property 22: Level promotion at 80% or above

*For any* English level that is not 'Advanced' and any score >= 80, the `evaluateLevel` function should return the next level up with reason 'promoted'. Edge case: when the level is 'Advanced' and score >= 80, the level should remain 'Advanced' with reason 'already_max'.

**Validates: Requirements 9.2, 9.4**

---

### Property 23: Level demotion below 40%

*For any* English level that is not 'Beginner' and any score < 40, the `evaluateLevel` function should return the next level down with reason 'demoted'. Edge case: when the level is 'Beginner' and score < 40, the level should remain 'Beginner' with reason 'already_min'.

**Validates: Requirements 9.3, 9.5**

---

### Property 24: Level change is displayed on results page

*For any* LevelChange object, the rendered results page should display the new English level and the reason for the change.

**Validates: Requirements 9.6**

---

### Property 25: Level update persists to profile (round-trip)

*For any* valid level transition, after the Level_Updater writes the new level, fetching the user profile should return the updated level value.

**Validates: Requirements 9.7**

---

## Error Handling

### AI Generation Failures

- The `generate` route handler wraps the Claude API call in a try/catch with a 15-second `AbortSignal` timeout.
- On timeout or API error, the route returns `{ error: 'generation_failed', retryable: true }` with HTTP 503.
- The client renders an error state with a "Try again" button that re-triggers the generation request.
- Zod validation failure (malformed JSON from Claude) is treated the same as a generation failure and triggers a retry.

### Explanation Failures

- Each explanation is streamed independently. If a single explanation stream fails or times out (15 s), that question's explanation slot shows a fallback message and a "Retry explanation" button.
- The retry button calls `POST /api/test/explain` with the specific question index, replacing only that explanation.

### PDF Export Failures

- The `export-pdf` route returns HTTP 500 on failure.
- The client catches the non-OK response and shows an inline error with a "Retry export" button.

### Session Conflicts

- If a user navigates to `/test` while a session with status `in_progress` exists, the client fetches the active session and shows a confirmation modal: "You have an active test. Continue or start over?"
- Choosing "Start over" calls `PATCH /api/test/{sessionId}` with `{ status: 'abandoned' }` before creating a new session.

### Authentication Errors

- Next.js middleware (`src/middleware.ts`) checks the Supabase session cookie on every request to protected routes.
- Missing or expired session → 302 redirect to `/login`.
- The login page reads a `redirectTo` query param and sends the user back after successful login.

### Network / Supabase Errors

- Database errors in route handlers return HTTP 500 with a generic `{ error: 'internal_error' }` body.
- Client components display a generic "Something went wrong" message with a page-level retry option.

---

## Testing Strategy

### Dual Testing Approach

Both unit tests and property-based tests are required. They are complementary:

- **Unit tests** cover specific examples, integration points, and error conditions.
- **Property-based tests** verify universal correctness across many generated inputs.

### Testing Libraries

| Purpose | Library |
|---|---|
| Test runner | **Vitest** |
| Property-based testing | **fast-check** |
| React component testing | **@testing-library/react** |
| HTTP mocking | **msw** (Mock Service Worker) |

Install:
```bash
npm install -D vitest @vitest/coverage-v8 fast-check @testing-library/react @testing-library/user-event msw
```

### Property-Based Test Configuration

- Each property test runs a minimum of **100 iterations** (fast-check default is 100; set `numRuns: 100` explicitly).
- Each test is tagged with a comment referencing the design property it validates.
- Tag format: `// Feature: toeic-english-test-ai, Property {N}: {property_text}`

Example:

```typescript
// Feature: toeic-english-test-ai, Property 16: Score calculation invariant
it('correct + incorrect = 20 and score = correct/20*100', () => {
  fc.assert(
    fc.property(
      fc.array(fc.constantFrom('a','b','c','d') as fc.Arbitrary<AnswerChoice>, { minLength: 20, maxLength: 20 }),
      fc.array(fc.constantFrom('a','b','c','d') as fc.Arbitrary<AnswerChoice>, { minLength: 20, maxLength: 20 }),
      (correctAnswers, userAnswers) => {
        const questions = correctAnswers.map((ca, i) => makeQuestion(i, ca));
        const answers = Object.fromEntries(userAnswers.map((a, i) => [i, a]));
        const result = scoreAnswers(questions, answers);
        expect(result.correct + result.incorrect).toBe(20);
        expect(result.score).toBeCloseTo(result.correct / 20 * 100, 1);
      }
    ),
    { numRuns: 100 }
  );
});
```

### Unit Test Focus Areas

- `src/lib/scoring/scorer.ts` — `scoreAnswers()` and `evaluateLevel()` with specific score boundary examples (39%, 40%, 79%, 80%).
- `src/lib/pdf/exporter.ts` — PDF generation with a known result fixture; verify buffer is non-empty and filename pattern.
- `src/lib/ai/generator.ts` — `parseQuestionsResponse()` with valid and invalid JSON fixtures.
- Auth middleware — redirect behaviour for unauthenticated requests to each protected route.
- `LevelSelector` component — renders all 5 levels, correct default selection.
- `QuestionCard` component — renders stem and all four choices for a fixture question.
- `ResultSummary` component — correct/incorrect marking and correct answer display.

### Property Test Coverage Map

| Property | Test file |
|---|---|
| 1 — Valid login round-trip | `tests/auth/login.property.test.ts` |
| 2 — Invalid credentials error | `tests/auth/login.property.test.ts` |
| 3 — Logout invalidates session | `tests/auth/logout.property.test.ts` |
| 4 — Unauthenticated redirect | `tests/auth/middleware.property.test.ts` |
| 5 — Profile rendering fields | `tests/profile/ProfileCard.property.test.ts` |
| 6 — Display name round-trip | `tests/profile/updateName.property.test.ts` |
| 7 — History rendering fields | `tests/profile/TestHistoryList.property.test.ts` |
| 8 — Level selector default | `tests/test/LevelSelector.property.test.ts` |
| 9 — Session level matches selection | `tests/test/generate.property.test.ts` |
| 10 — Generated question set validity | `tests/ai/generator.property.test.ts` |
| 11 — Question deduplication | `tests/ai/generator.property.test.ts` |
| 12 — QuestionCard renders all fields | `tests/test/QuestionCard.property.test.ts` |
| 13 — Progress indicator | `tests/test/ProgressBar.property.test.ts` |
| 14 — Answer navigation round-trip | `tests/test/navigation.property.test.ts` |
| 15 — Submit blocked until complete | `tests/test/navigation.property.test.ts` |
| 16 — Score calculation invariant | `tests/scoring/scorer.property.test.ts` |
| 17 — Result summary completeness | `tests/test/ResultSummary.property.test.ts` |
| 18 — Explanations per wrong answer | `tests/ai/explainer.property.test.ts` |
| 19 — Explanations inline with questions | `tests/test/ResultSummary.property.test.ts` |
| 20 — PDF buffer non-empty | `tests/pdf/exporter.property.test.ts` |
| 21 — PDF filename pattern | `tests/pdf/exporter.property.test.ts` |
| 22 — Level promotion at ≥80% | `tests/scoring/scorer.property.test.ts` |
| 23 — Level demotion below 40% | `tests/scoring/scorer.property.test.ts` |
| 24 — Level change displayed | `tests/test/ResultSummary.property.test.ts` |
| 25 — Level update persists | `tests/profile/updateLevel.property.test.ts` |
