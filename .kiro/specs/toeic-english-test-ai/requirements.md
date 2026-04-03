# Requirements Document

## Introduction

TETAI (Test English format TOEIC with AI) is a web application built on Next.js 16 that enables users to take TOEIC-style English proficiency tests powered by Claude AI. The system authenticates users, manages their proficiency profiles, generates adaptive TOEIC-format questions via AI, guides users through a timed test session, evaluates answers, provides AI-generated explanations for wrong answers, exports results as PDF, and automatically updates the user's English level in their profile.

## Glossary

- **TETAI**: The full application — Test English format TOEIC with AI.
- **User**: An authenticated person using TETAI.
- **Auth_Service**: The module responsible for user authentication and session management.
- **Profile_Service**: The module that stores and updates user profile data including English level.
- **Test_Engine**: The orchestrator that manages a test session from start to finish.
- **AI_Generator**: The Claude AI integration that generates TOEIC-format questions and explanations.
- **Question**: A single TOEIC-style item with a stem and four answer choices (a, b, c, d).
- **Test_Session**: A single attempt at a test, consisting of a set of Questions for a chosen level.
- **English_Level**: A proficiency tier — Beginner, Elementary, Intermediate, Upper-Intermediate, Advanced.
- **Result**: The scored summary of a completed Test_Session including correct/incorrect breakdown.
- **Explanation**: AI-generated feedback for each incorrectly answered Question.
- **PDF_Exporter**: The module that renders a Result into a downloadable PDF file.
- **Level_Updater**: The module that writes the new English_Level back to the User profile after a test.

## Requirements

### Requirement 1: User Authentication

**User Story:** As a visitor, I want to log in to TETAI, so that my test history and profile are saved securely.

#### Acceptance Criteria

1. THE Auth_Service SHALL provide email and password login.
2. WHEN a User submits valid credentials, THE Auth_Service SHALL create an authenticated session and redirect the User to the User profile page.
3. IF a User submits invalid credentials, THEN THE Auth_Service SHALL display a descriptive error message without revealing which field is incorrect.
4. WHILE a User session is active, THE Auth_Service SHALL maintain the session across page refreshes for up to 7 days.
5. WHEN a User logs out, THE Auth_Service SHALL invalidate the session and redirect the User to the login page.
6. IF an unauthenticated User attempts to access a protected route, THEN THE Auth_Service SHALL redirect the User to the login page.

### Requirement 2: User Profile Management

**User Story:** As a User, I want to view and manage my profile, so that I can track my current English level and personal information.

#### Acceptance Criteria

1. THE Profile_Service SHALL display the User's name, email, and current English_Level on the profile page.
2. WHEN a User updates their display name, THE Profile_Service SHALL persist the change and reflect it immediately in the UI.
3. THE Profile_Service SHALL show the User's test history including date, level attempted, and score for each past Test_Session.
4. WHEN no test history exists, THE Profile_Service SHALL display a prompt encouraging the User to start their first test.

### Requirement 3: Start a Test and Choose English Level

**User Story:** As a User, I want to start a new TOEIC-style test and choose my proficiency level, so that I receive questions appropriate to my ability.

#### Acceptance Criteria

1. THE Test_Engine SHALL present the five English_Level options (Beginner, Elementary, Intermediate, Upper-Intermediate, Advanced) before a Test_Session begins.
2. WHEN a User selects an English_Level and confirms, THE Test_Engine SHALL initiate a new Test_Session for that level.
3. THE Test_Engine SHALL default the level selector to the User's current English_Level stored in their profile.
4. WHEN a Test_Session is already in progress, THE Test_Engine SHALL prompt the User to confirm before discarding the active session and starting a new one.

### Requirement 4: AI-Generated TOEIC Questions

**User Story:** As a User, I want the AI to generate fresh TOEIC-format questions each time, so that I get varied practice without memorising fixed question sets.

#### Acceptance Criteria

1. WHEN a Test_Session starts, THE AI_Generator SHALL produce a set of 20 Questions in TOEIC format appropriate for the selected English_Level.
2. THE AI_Generator SHALL generate Questions that cover TOEIC Part 5 (incomplete sentences) and Part 6 (text completion) formats.
3. THE AI_Generator SHALL ensure each Question has exactly one correct answer among the four choices (a, b, c, d).
4. WHEN the AI_Generator fails to respond within 15 seconds, THE Test_Engine SHALL display an error message and offer the User a retry option.
5. THE AI_Generator SHALL produce a different set of Questions for each Test_Session, avoiding exact repetition of previously generated Questions within the same User account.

### Requirement 5: Question Display and Navigation

**User Story:** As a User, I want to see one question at a time with four answer choices, so that I can focus and navigate through the test at my own pace.

#### Acceptance Criteria

1. THE Test_Engine SHALL display one Question at a time with its stem and four labelled answer choices (a, b, c, d).
2. THE Test_Engine SHALL show a progress indicator displaying the current question number and total question count (e.g. "Question 3 of 20").
3. WHEN a User selects an answer choice, THE Test_Engine SHALL highlight the selected choice and enable the "Next" button.
4. WHEN a User clicks "Next", THE Test_Engine SHALL advance to the following Question and preserve the previously selected answer.
5. THE Test_Engine SHALL allow the User to navigate back to a previous Question and change their answer before the test is submitted.
6. WHILE a Test_Session is in progress, THE Test_Engine SHALL prevent the User from submitting the test until all 20 Questions have a selected answer.

### Requirement 6: Finish Test and Show Results

**User Story:** As a User, I want to see my score and a breakdown after finishing the test, so that I understand how I performed.

#### Acceptance Criteria

1. WHEN a User submits the completed Test_Session, THE Test_Engine SHALL calculate the Result including total score, number correct, number incorrect, and percentage.
2. THE Test_Engine SHALL display the Result on a dedicated results page immediately after submission.
3. THE Test_Engine SHALL show a per-question summary indicating which Questions were answered correctly and which were answered incorrectly.
4. THE Test_Engine SHALL display the correct answer for every Question in the per-question summary.

### Requirement 7: AI-Powered Explanations for Wrong Answers

**User Story:** As a User, I want AI-generated explanations for my wrong answers, so that I can understand my mistakes and learn from them.

#### Acceptance Criteria

1. WHEN a Test_Session is submitted, THE AI_Generator SHALL produce an Explanation for each incorrectly answered Question.
2. THE AI_Generator SHALL include in each Explanation: why the correct answer is right, why the User's chosen answer is wrong, and the relevant grammar or vocabulary rule.
3. THE Test_Engine SHALL display each Explanation inline beneath its corresponding Question in the results summary.
4. IF the AI_Generator fails to return an Explanation within 15 seconds, THEN THE Test_Engine SHALL display a fallback message and offer a "Retry explanation" button for that Question.
5. WHERE all Questions are answered correctly, THE Test_Engine SHALL display a congratulatory message instead of explanations.

### Requirement 8: Export Results as PDF

**User Story:** As a User, I want to export my test results as a PDF, so that I can save or share my performance report.

#### Acceptance Criteria

1. THE PDF_Exporter SHALL generate a PDF document containing the User's name, test date, selected English_Level, total score, percentage, and per-question summary with correct answers and Explanations.
2. WHEN a User clicks "Export PDF" on the results page, THE PDF_Exporter SHALL produce and download the PDF file to the User's device within 10 seconds.
3. THE PDF_Exporter SHALL name the downloaded file using the pattern `tetai-result-{YYYY-MM-DD}-{level}.pdf`.
4. IF the PDF_Exporter fails to generate the file, THEN THE Test_Engine SHALL display an error message and allow the User to retry the export.

### Requirement 9: Update English Level in User Profile

**User Story:** As a User, I want my profile's English level to be updated based on my test result, so that future tests are calibrated to my current ability.

#### Acceptance Criteria

1. WHEN a Test_Session is submitted and the Result is calculated, THE Level_Updater SHALL evaluate whether the User's English_Level should change.
2. THE Level_Updater SHALL promote the User's English_Level by one tier when the User scores 80% or above on the current level.
3. THE Level_Updater SHALL demote the User's English_Level by one tier when the User scores below 40% on the current level.
4. WHILE the User's English_Level is already at the highest tier (Advanced), THE Level_Updater SHALL not promote further and SHALL display a message acknowledging the achievement.
5. WHILE the User's English_Level is already at the lowest tier (Beginner), THE Level_Updater SHALL not demote further.
6. THE Level_Updater SHALL display the new English_Level and the reason for the change on the results page after updating the profile.
7. WHEN the Level_Updater updates the English_Level, THE Profile_Service SHALL persist the new value and reflect it on the User profile page.
