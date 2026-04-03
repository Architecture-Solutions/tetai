'use client';

import { LEVEL_ORDER, type EnglishLevel } from '@/types';

interface LevelSelectorProps {
  defaultLevel: EnglishLevel;
  onChange: (level: EnglishLevel) => void;
}

const LEVEL_DESCRIPTIONS: Record<EnglishLevel, string> = {
  Beginner: 'Basic vocabulary and simple sentences',
  Elementary: 'Common phrases and everyday topics',
  Intermediate: 'Varied grammar and broader vocabulary',
  'Upper-Intermediate': 'Complex structures and nuanced meaning',
  Advanced: 'Near-native fluency and idiomatic usage',
};

export default function LevelSelector({ defaultLevel, onChange }: LevelSelectorProps) {
  return (
    <fieldset className="flex flex-col gap-3">
      <legend className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
        Select your level
      </legend>
      {LEVEL_ORDER.map((level) => (
        <label
          key={level}
          className="flex items-start gap-3 rounded-lg border border-gray-200 dark:border-gray-700 p-4 cursor-pointer hover:border-blue-400 dark:hover:border-blue-500 has-[:checked]:border-blue-500 has-[:checked]:bg-blue-50 dark:has-[:checked]:bg-blue-950/30 transition-colors"
        >
          <input
            type="radio"
            name="english-level"
            value={level}
            defaultChecked={level === defaultLevel}
            onChange={() => onChange(level)}
            className="mt-0.5 accent-blue-600"
          />
          <span className="flex flex-col">
            <span className="font-medium text-gray-900 dark:text-gray-100">{level}</span>
            <span className="text-sm text-gray-500 dark:text-gray-400">
              {LEVEL_DESCRIPTIONS[level]}
            </span>
          </span>
        </label>
      ))}
    </fieldset>
  );
}
