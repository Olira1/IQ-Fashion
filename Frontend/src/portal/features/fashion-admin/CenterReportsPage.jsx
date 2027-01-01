import { useMemo, useState } from 'react';
import { ArrowDownToLine, BarChart3, FileText, Printer, UsersRound } from 'lucide-react';
import { useAdminWorkspace } from '../../hooks/useAdminWorkspace';

const money = new Intl.NumberFormat('en-ET', { style: 'currency', currency: 'ETB', maximumFractionDigits: 0 });
const kinds = ['students', 'programs', 'completion', 'certificates', 'financial'];
const labels = { students: 'Registered students', programs: 'Students per program', completion: 'Training completion', certificates: 'Certificate records', financial: 'Fee collection & balances' };
export default function CenterReportsPage() {
  const { data, loading, error } = useAdminWorkspace();
  const [kind, setKind] = useState('students');
  const rows = useMemo(() => {
    if (kind === 'students') return data.students.map((row) => ({ studentId: row.studentId ?? '', name: row.fullName, email: row.email, status: row.status }));
    if (kind === 'programs') return data.programs.map((program) => ({ program: program.name, activeEnrollments: data.enrollments.filter((row) => row.programId === program.id && row.status !== 'completed').length, completed: data.enrollments.filter((row) => row.programId === program.id && row.status === 'completed').length, durationMonths: program.durationMonths, feeEtb: program.feeEtb }));
    if (kind === 'completion') return data.enrollments.map((row) => ({ student: row.studentName, program: row.programName, status: row.status, completedDate: row.completedAt ?? '' }));
    if (kind === 'certificates') return data.certificates.map((row) => ({ certificateNumber: row.certificateNumber, student: row.studentName, program: row.programName, status: row.status, issueDate: row.issuedAt ?? '' }));
    return data.fees.map((row) => ({ student: row.studentName, program: row.programName, expectedFee: money.format(row.expectedEtb), collected: money.format(row.paidEtb), outstanding: money.format(row.outstandingEtb) }));
  }, [data, kind]);
  const totals = data.reports;
  function downloadCsv() {
    const headers = rows.length ? Object.keys(rows[0]) : ['message'];
    const safe = (value) => `"${String(value ?? '').replaceAll('"', '""')}"`;
    const contents = [headers.map(safe).join(','), ...rows.map((row) => headers.map((key) => safe(row[key])).join(','))].join('\r\n');
    const link = document.createElement('a'); link.href = URL.createObjectURL(new Blob([contents], { type: 'text/csv;charset=utf-8' })); link.download = `iq-fashion-${kind}-report-${new Date().toISOString().slice(0, 10)}.csv`; link.click(); URL.revokeObjectURL(link.href);
  }
  return <>
    <div className="page-heading"><div><div className="eyebrow">FASHION CENTER</div><h1>Reports</h1><p>Review center data fetched from the backend and export the current view.</p></div><div className="heading-actions"><button className="button button-outline" onClick={() => window.print()}><Printer size={14}/> Print report</button><button className="button button-primary" onClick={downloadCsv}><ArrowDownToLine size={14}/> Download CSV</button></div></div>
    {error && <div className="form-error">{error}</div>}
    <div className="report-selector-grid">{kinds.map((report) => <button key={report} className={`report-selector ${kind === report ? 'selected' : ''}`} onClick={() => setKind(report)}><span className="report-selector-icon">{report === 'students' ? <UsersRound size={16}/> : report === 'financial' ? <BarChart3 size={16}/> : <FileText size={16}/>}</span><span>{labels[report]}</span></button>)}</div>
    <div className="report-metric-row"><Metric label="Students" value={totals?.students ?? 0}/><Metric label="Completed" value={totals?.enrollments?.completed ?? 0}/><Metric label="Certificates issued" value={totals?.certificates?.issued ?? 0}/><Metric label="Outstanding" value={money.format(totals?.financials?.outstandingEtb ?? 0)}/></div>
    <section className="surface-card report-table-card"><div className="surface-head"><div><span className="eyebrow">CURRENT VIEW</span><h2>{labels[kind]}</h2><p>{loading ? 'Loading backend records…' : `${rows.length} rows loaded from the backend.`}</p></div><button className="text-link no-top-margin" onClick={downloadCsv}><ArrowDownToLine size={14}/> Export this report</button></div><div className="table-scroll"><table className="data-table report-table"><thead><tr>{(rows.length ? Object.keys(rows[0]) : ['message']).map((key) => <th key={key}>{key.replace(/([A-Z])/g, ' $1').toUpperCase()}</th>)}</tr></thead><tbody>{rows.map((row, index) => <tr key={index}>{Object.values(row).map((value, cellIndex) => <td key={cellIndex}>{String(value)}</td>)}</tr>)}</tbody></table>{!loading && !rows.length && <div className="users-empty"><FileText size={20}/><strong>No records are available.</strong></div>}</div></section>
  </>;
}
function Metric({ label, value }) { return <div className="report-metric"><span>{label}</span><strong>{value}</strong></div>; }
