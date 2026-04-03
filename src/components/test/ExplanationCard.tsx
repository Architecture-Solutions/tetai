'use client';

interface ExplanationCardProps {
  text: string | null;
  loading?: boolean;
  failed?: boolean;
  onRetry?: () => void;
}

export default function ExplanationCard({ text, loading, failed, onRetry }: ExplanationCardProps) {
  if (loading) {
    return (
      <div className="mt-3 rounded-lg border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/30 px-4 py-3">
        <div className="flex items-center gap-2 text-sm text-blue-600 dark:text-blue-400">
          <span className="inline-block h-3 w-3 animate-spin rounded-full border-2 border-current border-t-transparent" />
          Generating explanation…
        </div>
      </div>
    );
  }

  if (failed) {
    return (
      <div className="mt-3 rounded-lg border border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-950/30 px-4 py-3 flex items-center justify-between gap-3">
        <p className="text-sm text-red-600 dark:text-red-400">
          Failed to load explanation.
        </p>
        {onRetry && (
          <button
            onClick={onRetry}
            className="shrink-0 rounded-lg border border-red-300 dark:border-red-700 px-3 py-1 text-xs font-semibold text-red-600 dark:text-red-400 hover:bg-red-100 dark:hover:bg-red-900/40 transition-colors"
          >
            Retry explanation
          </button>
        )}
      </div>
    );
  }

  if (!text) return null;

  return (
    <div className="mt-3 rounded-lg border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 px-4 py-3">
      <p className="text-xs font-semibold uppercase tracking-wide text-amber-700 dark:text-amber-400 mb-1">
        Explanation
      </p>
      <p className="text-sm text-gray-700 dark:text-gray-300 leading-relaxed whitespace-pre-wrap">
        {text}
      </p>
    </div>
  );
}
