import { UnitsContext } from './UnitsContext.js';

export function UnitsProvider({ value, children }) {
  return <UnitsContext.Provider value={value}>{children}</UnitsContext.Provider>;
}
