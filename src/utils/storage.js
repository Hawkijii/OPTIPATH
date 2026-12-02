export function readStore(key, fallback) {
  try { const value = localStorage.getItem(key); return value ? JSON.parse(value) : fallback; }
  catch { return fallback; }
}
export function saveStore(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); }
  catch { /* Browser storage may be disabled or full. */ }
}
