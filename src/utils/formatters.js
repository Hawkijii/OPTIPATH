export const number = (value) => Math.round(Number(value) || 0).toLocaleString('en-US');
export const makeId = () => `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
export const initials = (name = '') => name.split(/\s+/).filter(Boolean).map((part) => part[0]).slice(0, 2).join('').toUpperCase();
