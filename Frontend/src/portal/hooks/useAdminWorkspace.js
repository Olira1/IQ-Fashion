import { useCallback, useEffect, useState } from 'react';
import { apiRequest } from '../services/apiClient';
import { usePortalFilters } from '../app/providers/PortalFilterContext';

const emptyData = { programs: [], students: [], allStudents: [], enrollments: [], fees: [], payments: [], certificates: [], settings: null, reports: null };
const paths = ['/api/v1/portal/programs', '/api/v1/portal/programs?status=archived', '/api/v1/portal/students?limit=100', '/api/v1/portal/enrollments?limit=100', '/api/v1/portal/fees', '/api/v1/portal/payments?limit=100', '/api/v1/portal/certificates', '/api/v1/portal/settings', '/api/v1/portal/reports'];

function normalize([programs, archivedPrograms, students, enrollments, fees, payments, certificates, settings, reports], year, batch) {
  const selectedEnrollments = enrollments.data.filter((row) => (year === 'all' || new Intl.DateTimeFormat('en-u-ca-ethiopic', { year: 'numeric' }).formatToParts(new Date(row.startedAt)).find((part) => part.type === 'year')?.value === year) && (batch === 'all' || row.batchName === batch));
  const enrollmentIds = new Set(selectedEnrollments.map((row) => row.id));
  const selectedFees = fees.data.filter((row) => enrollmentIds.has(row.enrollmentId));
  const selectedStudents = year === 'all' && batch === 'all' ? students.data : students.data.filter((student) => selectedEnrollments.some((row) => row.studentId === student.id));
  const selectedPayments = payments.data.filter((row) => enrollmentIds.has(row.enrollmentId));
  const selectedCertificates = certificates.data.filter((row) => enrollmentIds.has(row.enrollmentId));
  const assigned = selectedFees.reduce((sum, row) => sum + Number(row.assignedEtb) - Number(row.discountEtb), 0);
  const paid = selectedFees.reduce((sum, row) => sum + Number(row.paidEtb), 0);
  return {
    programs: [...programs.data, ...archivedPrograms.data].map((row) => ({ ...row, feeEtb: Number(row.feeEtb) })),
    allStudents: students.data.map((row) => ({ ...row, name: row.fullName })),
    students: selectedStudents.map((row) => ({ ...row, name: row.fullName })),
    enrollments: selectedEnrollments,
    fees: selectedFees.map((row) => ({ ...row, assignedEtb: Number(row.assignedEtb), discountEtb: Number(row.discountEtb), expectedEtb: Number(row.assignedEtb) - Number(row.discountEtb), paidEtb: Number(row.paidEtb), outstandingEtb: Number(row.balanceEtb) })),
    payments: selectedPayments,
    certificates: selectedCertificates,
    settings: settings.data,
    reports: { ...reports.data, students: selectedStudents.length, enrollments: { ...reports.data.enrollments, total: selectedEnrollments.length, completed: selectedEnrollments.filter((row) => row.status === 'completed').length, active: selectedEnrollments.filter((row) => ['enrolled', 'in_progress'].includes(row.status)).length }, financials: { ...reports.data.financials, collectedEtb: paid, outstandingEtb: Math.max(assigned - paid, 0) }, certificates: { issued: selectedCertificates.filter((row) => row.status === 'issued').length, revoked: selectedCertificates.filter((row) => row.status === 'revoked').length, pending: selectedCertificates.filter((row) => row.status === 'pending').length } },
  };
}

export function useAdminWorkspace() {
  const [data, setData] = useState(emptyData);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const { year, batch } = usePortalFilters();
  useEffect(() => {
    let active = true;
    Promise.all(paths.map((path) => apiRequest(path))).then((result) => {
      if (active) setData(normalize(result, year, batch));
    }).catch((requestError) => {
      if (active) setError(requestError.message || 'Could not load Admin portal data.');
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, [year, batch]);
  const reload = useCallback(async () => {
    setError('');
    try { setData(normalize(await Promise.all(paths.map((path) => apiRequest(path))), year, batch)); }
    catch (requestError) { setError(requestError.message || 'Could not load Admin portal data.'); }
    finally { setLoading(false); }
  }, [year, batch]);
  return { data, loading, error, reload };
}
