import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import type { UserProfile, TestSession, EnglishLevel } from '@/types';

export function getPDFFilename(date: string, level: EnglishLevel): string {
  const datePart = date.slice(0, 10);
  return `tetai-result-${datePart}-${level}.pdf`;
}

export async function generateResultPDF(
  profile: UserProfile,
  session: TestSession
): Promise<Buffer> {
  const pdfDoc = await PDFDocument.create();
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontOblique = await pdfDoc.embedFont(StandardFonts.HelveticaOblique);

  const pageWidth = 595;
  const pageHeight = 842;
  const margin = 50;
  const contentWidth = pageWidth - margin * 2;

  let page = pdfDoc.addPage([pageWidth, pageHeight]);
  let y = pageHeight - margin;

  function newPageIfNeeded(needed = 60) {
    if (y < margin + needed) {
      page = pdfDoc.addPage([pageWidth, pageHeight]);
      y = pageHeight - margin;
    }
  }

  // Sanitize text: replace newlines/tabs with spaces, strip non-WinAnsi chars
  function sanitize(text: string): string {
    return text
      .replace(/[\r\n\t]+/g, ' ')
      .replace(/[^\x20-\x7E\xA0-\xFF]/g, '')
      .trim();
  }

  function drawText(
    text: string,
    opts: { size?: number; font?: typeof fontRegular; indent?: number; color?: ReturnType<typeof rgb> }
  ) {
    const { size = 10, font = fontRegular, indent = 0, color = rgb(0, 0, 0) } = opts;
    const maxWidth = contentWidth - indent;
    // Word-wrap
    const words = sanitize(text).split(' ');
    let line = '';
    for (const word of words) {
      const test = line ? `${line} ${word}` : word;
      const w = font.widthOfTextAtSize(test, size);
      if (w > maxWidth && line) {
        newPageIfNeeded(size + 4);
        page.drawText(line, { x: margin + indent, y, size, font, color });
        y -= size + 4;
        line = word;
      } else {
        line = test;
      }
    }
    if (line) {
      newPageIfNeeded(size + 4);
      page.drawText(line, { x: margin + indent, y, size, font, color });
      y -= size + 4;
    }
  }

  function gap(amount = 8) { y -= amount; }

  const date = session.completedAt ?? session.startedAt;
  const result = session.result;

  // ── Header ──────────────────────────────────────────────────────────────
  drawText('TETAI — Test English format TOEIC with AI', { size: 16, font: fontBold });
  gap(4);
  drawText(`Name: ${profile.displayName}`, { size: 11 });
  drawText(`Email: ${profile.email}`, { size: 11 });
  drawText(`Date: ${date.slice(0, 10)}`, { size: 11 });
  drawText(`Level: ${session.level}`, { size: 11 });
  gap(12);

  // ── Score summary ────────────────────────────────────────────────────────
  if (result) {
    drawText('Score Summary', { size: 13, font: fontBold });
    gap(4);
    drawText(`Total Score: ${result.score}%`, { size: 11 });
    drawText(`Correct: ${result.correct} / ${result.totalQuestions}`, { size: 11 });
    drawText(`Incorrect: ${result.incorrect} / ${result.totalQuestions}`, { size: 11 });

    const { reason, previousLevel, newLevel } = result.levelChange;
    const levelLine =
      reason === 'promoted' ? `Level Change: ${previousLevel} -> ${newLevel} (Promoted)` :
      reason === 'demoted'  ? `Level Change: ${previousLevel} -> ${newLevel} (Demoted)` :
      reason === 'already_max' ? `Level: ${newLevel} (Already at maximum)` :
      reason === 'already_min' ? `Level: ${newLevel} (Already at minimum)` :
      `Level: ${newLevel} (Unchanged)`;
    drawText(levelLine, { size: 11 });
    gap(12);
  }

  // ── Per-question breakdown ───────────────────────────────────────────────
  drawText('Question Breakdown', { size: 13, font: fontBold });
  gap(6);

  for (const question of session.questions) {
    newPageIfNeeded(80);
    const userAnswer = session.answers[question.index];
    const isCorrect = userAnswer === question.correctAnswer;
    const statusLabel = isCorrect ? '[Correct]' : '[Incorrect]';
    const statusColor = isCorrect ? rgb(0.1, 0.5, 0.1) : rgb(0.7, 0.1, 0.1);

    drawText(
      `Q${question.index + 1} ${question.part.toUpperCase()} — ${statusLabel}`,
      { size: 11, font: fontBold, color: statusColor }
    );
    drawText(question.stem, { size: 10, indent: 10 });
    gap(2);

    for (const choice of ['a', 'b', 'c', 'd'] as const) {
      const isCorrectChoice = choice === question.correctAnswer;
      const isUserWrong = choice === userAnswer && !isCorrect;
      const marker = isCorrectChoice ? '* ' : isUserWrong ? 'x ' : '  ';
      const choiceColor = isCorrectChoice ? rgb(0.1, 0.5, 0.1) : isUserWrong ? rgb(0.7, 0.1, 0.1) : rgb(0, 0, 0);
      drawText(`${marker}(${choice}) ${question.choices[choice]}`, { size: 10, indent: 10, color: choiceColor });
    }

    drawText(`Correct answer: (${question.correctAnswer})`, { size: 9, font: fontOblique, indent: 10 });

    const explanation = session.explanations[question.index];
    if (!isCorrect && explanation) {
      gap(2);
      drawText(`Explanation: ${explanation}`, { size: 9, indent: 10 });
    }

    gap(10);
  }

  const pdfBytes = await pdfDoc.save();
  return Buffer.from(pdfBytes);
}
