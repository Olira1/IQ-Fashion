import { useEffect, useState } from 'react';
import { apiRequest } from '../services/apiClient';

export function useStudentWorkspace() {
  const [data, setData] = useState({ dashboard: null, profile: null, enrollments: [], fees: [], payments: [], certificates: [], programs: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  useEffect(() => {
    let active = true;
    Promise.all(['/api/v1/portal/dashboard', '/api/v1/portal/profile', '/api/v1/portal/enrollments?limit=100', '/api/v1/portal/fees', '/api/v1/portal/payments?limit=100', '/api/v1/portal/certificates', '/api/v1/portal/programs'].map((path) => apiRequest(path))).then(([dashboard, profile, enrollments, fees, payments, certificates, programs]) => {
      if (active) setData({ dashboard: dashboard.data, profile: profile.data, enrollments: enrollments.data, fees: fees.data.map((row) => ({ ...row, assignedEtb: Number(row.assignedEtb), discountEtb: Number(row.discountEtb), paidEtb: Number(row.paidEtb), balanceEtb: Number(row.balanceEtb) })), payments: payments.data.map((row) => ({ ...row, amountEtb: Number(row.amountEtb) })), certificates: certificates.data, programs: programs.data });
    }).catch((requestError) => { if (active) setError(requestError.message || 'Could not load student portal data.'); }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);
  return { data, loading, error };
}
