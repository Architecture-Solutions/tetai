'use client';

import { useState } from 'react';
import type { TestHistoryEntry } from '@/types';

interface TestHistoryListProps {
  initialEntries: TestHistoryEntry[];
  initialTotal: number;
}

const PAGE_SIZE = 10;

function ExportButton({ sessionId }: { sessionId: string }) {
  const [state, setState] = useState<'idle' | 'loading' | 'error'>('idle');

  async function handleExport() {
    setState('loading');
    try {
      const res = await fetch('/api/test/export-pdf', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sessionId }),
      });
      if (!res.ok) throw new Error('export failed');
      const blob = await res.blob();
      const disposition = res.headers.get('Content-Disposition') ?? '';
      const match = disposition.match(/filename="?([^"]+)"?/);
      const filename = match?.[1] ?? 'tetai-result.pdf';
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      a.click();
      URL.revokeObjectURL(url);
      setState('idle');
    } catch {
      setState('error');
    }
  }

  if (state === 'error') {
    return (
      <button
        onClick={handleExport}
        className="text-xs text-red-500 dark:text-red-400 hover:underline"
      >
        Retry PDF
      </button>
    );
  }

  return (
    <button
      onClick={handleExport}
      disabled={state === 'loading'}
      className="text-xs text-blue-600 dark:text-blue-400 hover:underline disabled:opacity-50"
    >
      {state === 'loading' ? 'Exporting…' : 'Export PDF'}
    </button>
  );
}

export default function TestHistoryList({ initialEntries, initialTotal }: TestHistoryListProps) {
  const [entries, setEntries] = useState<TestHistoryEntry[]>(initialEntries);
  const [total, setTotal] = useState(initialTotal);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);

  async function loadPage(nextPage: number) {
    setLoading(true);
    try {
      const res = await fetch(`/api/history?page=${nextPage}`);
      const data = await res.json();
      if (res.ok) {
        setEntries(data.entries);
        setTotal(data.total);
        setPage(nextPage);
      }
    } finally {
      setLoading(false);
    }
  }

  if (total === 0) {
    return (
      <div className="rounded-xl border border-dashed border-gray-300 dark:border-gray-700 p-8 text-center">
        <p className="text-gray-500 dark:text-gray-400 text-sm">No tests yet.</p>
        <a
          href="/test"
          className="mt-3 inline-block rounded-lg bg-blue-600 hover:bg-blue-700 px-4 py-2 text-sm font-semibold text-white transition-colors"
        >
          Start your first test
        </a>
      </div>
    );
  }

  const totalPages = Math.ceil(total / PAGE_SIZE);

  return (
    <div className="flex flex-col gap-4">
      <div className="overflow-x-auto rounded-xl border border-gray-200 dark:border-gray-700">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800">
              <th className="px-4 py-3 text-left font-medium text-gray-500 dark:text-gray-400">Date</th>
              <th className="px-4 py-3 text-left font-medium text-gray-500 dark:text-gray-400">Level</th>
              <th className="px-4 py-3 text-left font-medium text-gray-500 dark:text-gray-400">Score</th>
              <th className="px-4 py-3 text-left font-medium text-gray-500 dark:text-gray-400">Correct</th>
              <th className="px-4 py-3 text-left font-medium text-gray-500 dark:text-gray-400"></th>
            </tr>
          </thead>
          <tbody>
            {entries.map((entry) => (
              <tr
                key={entry.sessionId}
                className="border-b border-gray-100 dark:border-gray-800 last:border-0 hover:bg-gray-50 dark:hover:bg-gray-800/50 transition-colors"
              >
                <td className="px-4 py-3 text-gray-700 dark:text-gray-300">
                  {new Date(entry.date).toLocaleDateString(undefined, {
                    year: 'numeric', month: 'short', day: 'numeric',
                  })}
                </td>
                <td className="px-4 py-3 text-gray-700 dark:text-gray-300">{entry.level}</td>
                <td className="px-4 py-3 font-semibold text-gray-900 dark:text-gray-100">
                  {entry.score}%
                </td>
                <td className="px-4 py-3 text-gray-700 dark:text-gray-300">
                  {entry.correct}/{entry.totalQuestions}
                </td>
                <td className="px-4 py-3">
                  <ExportButton sessionId={entry.sessionId} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {totalPages > 1 && (
        <div className="flex items-center justify-between text-sm text-gray-500 dark:text-gray-400">
          <span>Page {page} of {totalPages}</span>
          <div className="flex gap-2">
            <button
              onClick={() => loadPage(page - 1)}
              disabled={page === 1 || loading}
              className="rounded-lg border border-gray-300 dark:border-gray-600 px-3 py-1.5 text-xs font-medium disabled:opacity-40 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors"
            >
              Previous
            </button>
            <button
              onClick={() => loadPage(page + 1)}
              disabled={page === totalPages || loading}
              className="rounded-lg border border-gray-300 dark:border-gray-600 px-3 py-1.5 text-xs font-medium disabled:opacity-40 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors"
            >
              Next
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
