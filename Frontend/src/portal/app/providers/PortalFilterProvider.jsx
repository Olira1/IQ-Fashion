import { useEffect, useMemo, useState } from 'react';
import { useAuth } from './AuthProvider';
import { FilterContext } from './PortalFilterContext';
import { apiRequest } from '../../services/apiClient';

const EMPTY_ENROLLMENTS = [];
const ethYear = (value) => new Intl.DateTimeFormat('en-u-ca-ethiopic', { year: 'numeric' }).formatToParts(new Date(value)).find((part) => part.type === 'year')?.value ?? '';

export function PortalFilterProvider({ children }) {
  const { user } = useAuth();
  const [year, setYear] = useState('all');
  const [batch, setBatch] = useState('all');
  const [loaded, setLoaded] = useState({ userId: null, enrollments: [] });
  useEffect(() => {
    let active = true;
    const refresh = () => apiRequest('/api/v1/portal/enrollments?limit=100').then(({ data }) => { if (active) setLoaded({ userId: user.id, enrollments: data }); }).catch(() => { if (active) setLoaded({ userId: user.id, enrollments: [] }); });
    if (user?.role === 'admin') {
      void refresh();
      window.addEventListener('iqf:enrollments-changed', refresh);
    }
    return () => { active = false; window.removeEventListener('iqf:enrollments-changed', refresh); };
  }, [user?.id, user?.role]);
  const enrollments = useMemo(() => user?.role === 'admin' && loaded.userId === user.id ? loaded.enrollments : EMPTY_ENROLLMENTS, [user?.id, user?.role, loaded]);
  const years = useMemo(() => [...new Set(enrollments.map((row) => ethYear(row.startedAt)))].sort((a, b) => Number(b) - Number(a)), [enrollments]);
  const batches = useMemo(() => [...new Set(enrollments.map((row) => row.batchName).filter(Boolean))].sort((a, b) => a.localeCompare(b)), [enrollments]);
  const value = useMemo(() => ({ year, setYear, batch, setBatch, years, batches }), [year, batch, years, batches]);
  return <FilterContext.Provider value={value}>{children}</FilterContext.Provider>;
}
