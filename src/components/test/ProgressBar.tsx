interface ProgressBarProps {
  current: number; // 1-based
  total: number;
}

export default function ProgressBar({ current, total }: ProgressBarProps) {
  const percent = Math.round((current / total) * 100);

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between text-sm text-gray-600 dark:text-gray-400">
        <span>
          Question <span className="font-semibold text-gray-900 dark:text-gray-100">{current}</span>{' '}
          of <span className="font-semibold text-gray-900 dark:text-gray-100">{total}</span>
        </span>
        <span>{percent}%</span>
      </div>
      <div
        className="h-1.5 w-full rounded-full bg-gray-200 dark:bg-gray-700"
        role="progressbar"
        aria-valuenow={current}
        aria-valuemin={1}
        aria-valuemax={total}
        aria-label={`Question ${current} of ${total}`}
      >
        <div
          className="h-full rounded-full bg-blue-500 transition-all duration-300"
          style={{ width: `${percent}%` }}
        />
      </div>
    </div>
  );
}
