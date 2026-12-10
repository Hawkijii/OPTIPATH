import { createContext } from 'react';

const DEFAULT_UNITS = { energy: 'kcal', weight: 'kg', height: 'cm' };

export const UnitsContext = createContext(DEFAULT_UNITS);
