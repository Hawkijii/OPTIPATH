import { useEffect, useState } from 'react';
import { readStore, saveStore } from '../utils/storage';

/** Small persistence hook for non-sensitive local UI preferences only (theme, text size, accessibility). */
export function usePersistentState(key, initialValue) {
  const [value, setValue] = useState(() => readStore(key, initialValue));
  useEffect(() => saveStore(key, value), [key, value]);
  return [value, setValue];
}
