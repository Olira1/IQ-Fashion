import { createContext, useContext } from 'react';

export const FilterContext = createContext(null);
export function usePortalFilters() {
  return useContext(FilterContext) ?? { year: 'all', batch: 'all' };
}
