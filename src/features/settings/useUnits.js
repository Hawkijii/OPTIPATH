import { useContext } from 'react';
import { UnitsContext } from './UnitsContext.js';

export function useUnits() {
  return useContext(UnitsContext);
}
