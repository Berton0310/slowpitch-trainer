import { useState } from 'react';

/** 記在 localStorage 的單選值；儲存空間不能用時（私密瀏覽等）照樣能操作。 */
export function useStoredChoice<T extends string>(key: string, options: readonly T[], fallback: T) {
  const [value, setValue] = useState<T>(() => {
    try {
      const saved = localStorage.getItem(key) as T | null;
      return saved && options.includes(saved) ? saved : fallback;
    } catch {
      return fallback;
    }
  });

  const choose = (next: T) => {
    setValue(next);
    try {
      localStorage.setItem(key, next);
    } catch {
      // 存不進去就只在這次有效
    }
  };

  return [value, choose] as const;
}
