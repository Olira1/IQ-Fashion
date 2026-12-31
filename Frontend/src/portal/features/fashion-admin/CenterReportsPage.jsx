import { ArrowDownToLine, BarChart3, FileText, Printer, RefreshCw, UsersRound } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useDemoData } from '../../app/providers/DemoDataProvider';
import { getEnrollmentFinance, getFinancialSummary, getMonthlySeries } from '../../services/fashionCenterService';
import { formatDate } from '../system-admin/systemAdminUtils';
const money = new Intl.NumberFormat('en-ET', { style: 'currency', currency: 'ETB', maximumFractionDigits: 0 });
export default function CenterReportsPage() {
    const { scopedData: data } = useDemoData();
    const [kind, setKind] = useState('students');
    const financial = getFinancialSummary(data);
    const rows = useMemo(() => getReportRows(data, kind), [data, kind]);
    const revenueSeries = getMonthlySeries(data, 'payments');
    const max = Math.max(1, ...revenueSeries);
    function downloadCsv() {
        const header = rows.length ? Object.keys(rows[0]) : ['message'];
        const lines = [header.map(csvSafe).join(','), ...rows.map((row) => header.map((key) => csvSafe(String(row[key] ?? ''))).join(','))];
        const blob = new Blob([lines.join('\r\n')], { type: 'text/csv;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `atelier-${kind}-report-${new Date().toISOString().slice(0, 10)}.csv`;
        link.click();
        URL.revokeObjectURL(url);
    }
    const labels = { students: 'Registered students', programs: 'Students per program', completion: 'Training completion', certificates: 'Certificate records', financial: 'Fee collection & balances' };
    return <>
    <div className="page-heading"><div><div className="eyebrow">FASHION CENTER</div><h1>Reports</h1><p>Review center operations and export printable or downloadable summaries.</p></div><div className="heading-actions"><button className="button button-outline" onClick={() => window.print()}><Printer size={14}/> Print report</button><button className="button button-primary" onClick={downloadCsv}><ArrowDownToLine size={14}/> Download CSV</button></div></div>
    <div className="report-selector-grid">{['students', 'programs', 'completion', 'certificates', 'financial'].map((report) => <button key={report} className={`report-selector ${kind === report ? 'selected' : ''}`} onClick={() => setKind(report)}><span className="report-selector-icon">{report === 'students' ? <UsersRound size={16}/> : report === 'financial' ? <BarChart3 size={16}/> : <FileText size={16}/>}</span><span>{labels[report]}</span></button>)}</div>
    <div className="report-metric-row"><ReportMetric label="Students" value={data.users.filter((item) => item.role === 'student').length.toString()}/><ReportMetric label="Completed" value={data.enrollments.filter((item) => item.status === 'completed').length.toString()}/><ReportMetric label="Certificates issued" value={data.certificates.filter((item) => item.status === 'issued').length.toString()}/><ReportMetric label="Outstanding" value={money.format(financial.outstandingEtb)}/></div>
    <section className="surface-card report-chart-card"><div className="surface-head"><div><h2>Monthly payment collection</h2><p>Confirmed payment amount by month · ETB</p></div><RefreshCw size={16} className="head-accent"/></div><div className="report-chart">{revenueSeries.map((value, index) => <div className="report-chart-column" key={index}><div className={`report-chart-bar ${value ? 'active' : ''}`} style={{ height: `${Math.max(value ? 6 : 2, value / max * 100)}%` }} title={`${value} ETB`}/><span>{['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][index]}</span></div>)}</div><div className="report-chart-total"><span>Expected fees {money.format(financial.expectedEtb)}</span><strong>Collected {money.format(financial.collectedEtb)}</strong><span>Outstanding {money.format(financial.outstandingEtb)}</span></div></section>
    <section className="surface-card report-table-card"><div className="surface-head"><div><span className="eyebrow">CURRENT VIEW</span><h2>{labels[kind]}</h2><p>{rows.length} rows · Based on current demo records.</p></div><button className="text-link no-top-margin" onClick={downloadCsv}><ArrowDownToLine size={14}/> Export this report</button></div><div className="table-scroll"><table className="data-table report-table"><thead><tr>{(rows.length ? Object.keys(rows[0]) : ['message']).map((key) => <th key={key}>{key.replace(/([A-Z])/g, ' $1').toUpperCase()}</th>)}</tr></thead><tbody>{rows.map((row, index) => <tr key={index}>{Object.values(row).map((value, cellIndex) => <td key={cellIndex}>{String(value)}</td>)}</tr>)}</tbody></table>{rows.length === 0 && <div className="users-empty"><FileText size={20}/><strong>This report has no rows.</strong></div>}</div></section>
  </>;
}
function ReportMetric({ label, value }) {
    return <div className="report-metric"><span>{label}</span><strong>{value}</strong></div>;
}
function getReportRows(data, kind) {
    if (kind === 'students')
        return data.users.filter((user) => user.role === 'student').map((student) => ({ studentId: student.studentId ?? '', name: student.name, email: student.email, status: student.status, registrationDate: formatDate(student.createdAt) }));
    if (kind === 'programs')
        return data.programs.map((program) => ({ program: program.name, activeEnrollments: data.enrollments.filter((item) => item.programId === program.id && item.status !== 'completed').length, completed: data.enrollments.filter((item) => item.programId === program.id && item.status === 'completed').length, durationMonths: program.durationMonths, feeEtb: program.feeEtb }));
    if (kind === 'completion')
        return data.enrollments.map((enrollment) => ({ student: data.users.find((item) => item.id === enrollment.studentUserId)?.name ?? 'Student', program: data.programs.find((item) => item.id === enrollment.programId)?.name ?? 'Program', status: enrollment.status, completedDate: enrollment.completedAt ? formatDate(enrollment.completedAt) : '', confirmedBy: data.users.find((item) => item.id === enrollment.completionConfirmedBy)?.name ?? '' }));
    if (kind === 'certificates')
        return data.certificates.map((certificate) => ({ certificateNumber: certificate.certificateNumber, student: data.users.find((item) => item.id === certificate.studentUserId)?.name ?? 'Student', program: data.programs.find((item) => item.id === data.enrollments.find((enrollment) => enrollment.id === certificate.enrollmentId)?.programId)?.name ?? 'Program', status: certificate.status, issueDate: certificate.issuedAt ? formatDate(certificate.issuedAt) : '' }));
    return data.enrollments.map((enrollment) => { const finance = getEnrollmentFinance(data, enrollment.id); return { student: data.users.find((item) => item.id === enrollment.studentUserId)?.name ?? 'Student', program: data.programs.find((item) => item.id === enrollment.programId)?.name ?? 'Program', expectedFee: finance.netFeeEtb, collected: finance.confirmedPaymentsEtb, outstanding: finance.outstandingEtb }; });
}
function csvSafe(value) {
    const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
    return `"${safe.replaceAll('"', '""')}"`;
}
