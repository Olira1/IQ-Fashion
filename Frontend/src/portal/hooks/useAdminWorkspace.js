import { useCallback, useEffect, useState } from 'react';
import { apiRequest } from '../services/apiClient';

const emptyData = { programs: [], students: [], enrollments: [], fees: [], payments: [], certificates: [], settings: null, reports: null };
const paths = ['/api/v1/portal/programs', '/api/v1/portal/programs?status=archived', '/api/v1/portal/students?limit=100', '/api/v1/portal/enrollments?limit=100', '/api/v1/portal/fees', '/api/v1/portal/payments?limit=100', '/api/v1/portal/certificates', '/api/v1/portal/settings', '/api/v1/portal/reports'];

function normalize([programs, archivedPrograms, students, enrollments, fees, payments, certificates, settings, reports]) {
  return {
    programs: [...programs.data, ...archivedPrograms.data].map((row) => ({ ...row, feeEtb: Number(row.feeEtb) })),
    students: students.data.map((row) => ({ ...row, name: row.fullName })),
    enrollments: enrollments.data,
    fees: fees.data.map((row) => ({ ...row, assignedEtb: Number(row.assignedEtb), discountEtb: Number(row.discountEtb), expectedEtb: Number(row.assignedEtb) - Number(row.discountEtb), paidEtb: Number(row.paidEtb), outstandingEtb: Number(row.balanceEtb) })),
    payments: payments.data,
    certificates: certificates.data,
    settings: settings.data,
    reports: reports.data,
  };
}

export function useAdminWorkspace() {
  const [data, setData] = useState(emptyData);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  useEffect(() => {
    let active = true;
    Promise.all(paths.map((path) => apiRequest(path))).then((result) => {
      if (active) setData(normalize(result));
    }).catch((requestError) => {
      if (active) setError(requestError.message || 'Could not load Admin portal data.');
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, []);
  const reload = useCallback(async () => {
    setError('');
    try { setData(normalize(await Promise.all(paths.map((path) => apiRequest(path))))); }
    catch (requestError) { setError(requestError.message || 'Could not load Admin portal data.'); }
    finally { setLoading(false); }
  }, []);
  return { data, loading, error, reload };
}
