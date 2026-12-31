import { AlertTriangle, Banknote, CalendarDays, Check, CircleDollarSign, FileText, Filter, Printer, ReceiptText, RotateCcw, Search, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../app/providers/AuthProvider';
import { useDemoData } from '../../app/providers/DemoDataProvider';
import { getEnrollmentFinance, getFinancialSummary, newPayment } from '../../services/fashionCenterService';
import { appendSystemAudit, formatDate } from '../system-admin/systemAdminUtils';
const money = new Intl.NumberFormat('en-ET', { style: 'currency', currency: 'ETB', maximumFractionDigits: 0 });
export default function FeeManagementPage() {
    const { user: actor } = useAuth();
    const { data, scopedData, updateData } = useDemoData();
    const [dialog, setDialog] = useState(null);
    const [query, setQuery] = useState('');
    const [studentFilter, setStudentFilter] = useState('all');
    const [dateFrom, setDateFrom] = useState('');
    const [dateTo, setDateTo] = useState('');
    const [notice, setNotice] = useState('');
    const [error, setError] = useState('');
    const summary = getFinancialSummary(scopedData);
    const financeRows = scopedData.enrollments.map((enrollment) => ({ enrollment, finance: getEnrollmentFinance(scopedData, enrollment.id) }));
    const filteredPayments = useMemo(() => [...scopedData.payments].filter((payment) => {
        const student = scopedData.users.find((item) => item.id === payment.studentUserId);
        const text = `${student?.name ?? ''} ${student?.studentId ?? ''} ${payment.reference ?? ''} ${payment.method}`.toLowerCase();
        const paidAt = payment.paidAt.slice(0, 10);
        return text.includes(query.toLowerCase().trim()) && (studentFilter === 'all' || payment.studentUserId === studentFilter) && (!dateFrom || paidAt >= dateFrom) && (!dateTo || paidAt <= dateTo);
    }).sort((a, b) => b.paidAt.localeCompare(a.paidAt)), [scopedData.payments, scopedData.users, dateFrom, dateTo, query, studentFilter]);
    function recordPayment(event) {
        event.preventDefault();
        if (!actor || !dialog || dialog.kind !== 'payment')
            return;
        const form = new FormData(event.currentTarget);
        const enrollmentId = dialog.enrollmentId ?? String(form.get('enrollmentId'));
        const enrollment = data.enrollments.find((item) => item.id === enrollmentId);
        const amountEtb = Number(form.get('amountEtb'));
        if (!enrollment || !Number.isFinite(amountEtb) || amountEtb <= 0) {
            setError('Choose an enrollment and enter a payment greater than zero.');
            return;
        }
        const finance = getEnrollmentFinance(data, enrollment.id);
        if (amountEtb > finance.outstandingEtb) {
            setError(`Payment cannot exceed the outstanding balance of ${money.format(finance.outstandingEtb)}.`);
            return;
        }
        const payment = newPayment({ studentUserId: enrollment.studentUserId, enrollmentId, recordedByUserId: actor.id, amountEtb, method: String(form.get('method')), paidAt: new Date(`${String(form.get('paidAt'))}T12:00:00`).toISOString(), reference: String(form.get('reference')).trim() || undefined });
        const next = { ...data, payments: [...data.payments, payment] };
        const student = data.users.find((item) => item.id === payment.studentUserId);
        updateData({ ...next, auditEvents: appendSystemAudit(next, actor, 'Recorded student payment', `${student?.name ?? 'Student'} · ${money.format(payment.amountEtb)}`) });
        setNotice(`Payment of ${money.format(payment.amountEtb)} was recorded.`);
        setDialog(null);
        setError('');
    }
    function saveDiscount(event) {
        event.preventDefault();
        if (!actor || !dialog || dialog.kind !== 'discount')
            return;
        const form = new FormData(event.currentTarget);
        const enrollmentId = dialog.enrollmentId ?? String(form.get('enrollmentId'));
        const discountAmountEtb = Number(form.get('discountAmountEtb'));
        const discountReason = String(form.get('discountReason')).trim();
        const assignment = data.feeAssignments.find((item) => item.enrollmentId === enrollmentId);
        const enrollment = data.enrollments.find((item) => item.id === enrollmentId);
        const assignedAmount = assignment?.assignedAmountEtb ?? data.programs.find((item) => item.id === enrollment?.programId)?.feeEtb ?? 0;
        const paid = data.payments.filter((item) => item.enrollmentId === enrollmentId && item.status === 'confirmed').reduce((sum, item) => sum + item.amountEtb, 0);
        if (!enrollment || !Number.isFinite(discountAmountEtb) || discountAmountEtb < 0 || discountAmountEtb + paid > assignedAmount || !discountReason) {
            setError('Enter a valid discount, reason, and make sure the discounted total is not below confirmed payments.');
            return;
        }
        const nextAssignments = assignment
            ? data.feeAssignments.map((item) => item.id === assignment.id ? { ...item, discountAmountEtb, discountReason } : item)
            : [...data.feeAssignments, { id: `fee-${crypto.randomUUID()}`, enrollmentId, assignedAmountEtb: assignedAmount, discountAmountEtb, discountReason, createdAt: new Date().toISOString() }];
        const next = { ...data, feeAssignments: nextAssignments };
        const student = data.users.find((item) => item.id === enrollment.studentUserId);
        updateData({ ...next, auditEvents: appendSystemAudit(next, actor, 'Applied student fee discount', `${student?.name ?? 'Student'} · ${discountReason}`) });
        setNotice(`Discount of ${money.format(discountAmountEtb)} was applied with a recorded reason.`);
        setDialog(null);
        setError('');
    }
    function reversePayment(event) {
        event.preventDefault();
        if (!actor || !dialog || dialog.kind !== 'reverse')
            return;
        const reason = String(new FormData(event.currentTarget).get('reason')).trim();
        if (reason.length < 4) {
            setError('Add a short reason for this reversal.');
            return;
        }
        const payment = dialog.payment;
        const next = { ...data, payments: data.payments.map((item) => item.id === payment.id ? { ...item, status: 'reversed', reversalReason: reason } : item) };
        const student = data.users.find((item) => item.id === payment.studentUserId);
        updateData({ ...next, auditEvents: appendSystemAudit(next, actor, 'Reversed confirmed payment', `${student?.name ?? 'Student'} · ${money.format(payment.amountEtb)} · ${reason}`) });
        setNotice(`Payment ${money.format(payment.amountEtb)} was reversed. The original record remains in history.`);
        setDialog(null);
        setError('');
    }
    function openDialog(next) { setDialog(next); setError(''); }
    function printReceipt() {
        document.body.classList.add('printing-receipt');
        window.addEventListener('afterprint', () => document.body.classList.remove('printing-receipt'), { once: true });
        window.print();
    }
    return <>
    <div className="page-heading"><div><div className="eyebrow">FASHION CENTER</div><h1>Fee management</h1><p>Track training fees, discounts, partial payments, and outstanding balances.</p></div><div className="heading-actions"><Link className="button button-outline" to="/center/programs">Fee structures</Link><button className="button button-primary" onClick={() => openDialog({ kind: 'payment' })}><CircleDollarSign size={14}/> Record payment</button></div></div>
    {notice && <div className="inline-notice"><span><Check size={14}/></span>{notice}<button onClick={() => setNotice('')} aria-label="Dismiss notification">×</button></div>}
    <div className="finance-summary-grid"><FinanceStat label="Expected fees" value={money.format(summary.expectedEtb)} detail="Net of recorded discounts" icon={FileText} tone="blue"/><FinanceStat label="Collected payments" value={money.format(summary.collectedEtb)} detail="Confirmed records only" icon={CircleDollarSign} tone="green"/><FinanceStat label="Outstanding balances" value={money.format(summary.outstandingEtb)} detail="Assigned fees less payments" icon={AlertTriangle} tone="orange"/><FinanceStat label="Payment records" value={data.payments.length.toString()} detail={`${data.payments.filter((item) => item.status === 'reversed').length} reversed`} icon={ReceiptText} tone="violet"/></div>
    <section className="surface-card fee-assignment-panel"><div className="surface-head"><div><h2>Student fee assignments</h2><p>Expected amounts follow the assigned program fee; discounts are recorded separately.</p></div><button className="text-link no-top-margin" onClick={() => openDialog({ kind: 'discount' })}>Apply discount <CircleDollarSign size={14}/></button></div><div className="table-scroll"><table className="data-table fee-table"><thead><tr><th>STUDENT</th><th>PROGRAM</th><th>ASSIGNED FEE</th><th>DISCOUNT</th><th>PAID</th><th>REMAINING</th><th /></tr></thead><tbody>{financeRows.map(({ enrollment, finance }) => { const student = data.users.find((item) => item.id === enrollment.studentUserId); const program = data.programs.find((item) => item.id === enrollment.programId); const assignment = data.feeAssignments.find((item) => item.enrollmentId === enrollment.id); return <tr key={enrollment.id}><td><strong className="table-primary-text">{student?.name ?? 'Student'}</strong><small className="table-secondary-text">{student?.studentId}</small></td><td>{program?.name ?? 'Program'}</td><td>{money.format(finance.assignedEtb)}</td><td>{finance.discountEtb ? <span className="discount-value">âˆ’{money.format(finance.discountEtb)}</span> : <span className="zero-value">—</span>}</td><td>{money.format(finance.confirmedPaymentsEtb)}</td><td><strong className={finance.outstandingEtb ? 'balance-due' : 'balance-paid'}>{money.format(finance.outstandingEtb)}</strong></td><td><div className="fee-row-actions"><button className="small-text-action" disabled={!finance.outstandingEtb} title={finance.outstandingEtb ? 'Record a payment' : 'No remaining balance'} onClick={() => openDialog({ kind: 'payment', enrollmentId: enrollment.id })}>Record payment</button><button className="small-text-action discount-action" onClick={() => openDialog({ kind: 'discount', enrollmentId: enrollment.id })}>Discount</button></div>{assignment?.discountReason && <small className="discount-reason">{assignment.discountReason}</small>}</td></tr>; })}</tbody></table></div></section>
    <section className="surface-card payment-history-panel"><div className="surface-head"><div><h2>Payment history</h2><p>Confirmed and reversed transactions remain in the record.</p></div><span className="payment-history-count">{filteredPayments.length} records</span></div><div className="user-filters payment-filters"><label className="user-search"><Search size={15}/><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search student, reference, or method"/></label><label className="select-filter"><Filter size={13}/><select value={studentFilter} onChange={(event) => setStudentFilter(event.target.value)} aria-label="Filter payments by student"><option value="all">All students</option>{scopedData.users.filter((item) => item.role === 'student').map((student) => <option key={student.id} value={student.id}>{student.name}</option>)}</select></label><label className="date-filter"><CalendarDays size={13}/><input type="date" value={dateFrom} onChange={(event) => setDateFrom(event.target.value)} aria-label="Payments from date"/></label><label className="date-filter"><span>to</span><input type="date" value={dateTo} onChange={(event) => setDateTo(event.target.value)} aria-label="Payments to date"/></label></div><div className="table-scroll"><table className="data-table payment-table"><thead><tr><th>PAYMENT</th><th>STUDENT</th><th>PROGRAM</th><th>DATE</th><th>METHOD / REFERENCE</th><th>AMOUNT</th><th>STATUS</th><th>ACTIONS</th></tr></thead><tbody>{filteredPayments.map((payment) => { const student = data.users.find((item) => item.id === payment.studentUserId); const programName = data.programs.find((item) => item.id === data.enrollments.find((item) => item.id === payment.enrollmentId)?.programId)?.name; return <tr key={payment.id}><td><span className="payment-record-id">{payment.id.slice(-8)}</span></td><td>{student?.name ?? 'Student'}</td><td>{programName ?? 'Program'}</td><td>{formatDate(payment.paidAt)}</td><td><span>{payment.method === 'cash' ? 'Cash' : 'Bank transfer'}</span>{payment.reference && <small className="table-secondary-text">{payment.reference}</small>}</td><td><strong className="table-primary-text">{money.format(payment.amountEtb)}</strong></td><td><span className={`status-badge ${payment.status === 'confirmed' ? 'status-active' : 'status-inactive'}`}><i /> {payment.status}</span></td><td><div className="account-actions"><button className="table-action" title="View printable receipt" aria-label={`View receipt ${payment.id}`} onClick={() => openDialog({ kind: 'receipt', payment })}><Printer size={14}/></button>{payment.status === 'confirmed' && <button className="table-action action-deactivate" title="Reverse payment" aria-label={`Reverse payment ${payment.id}`} onClick={() => openDialog({ kind: 'reverse', payment })}><RotateCcw size={14}/></button>}</div></td></tr>; })}</tbody></table>{filteredPayments.length === 0 && <div className="users-empty"><Search size={20}/><strong>No payments match those filters.</strong><span>Try another student or date range.</span></div>}</div></section>
    {dialog && <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget)
        setDialog(null); }}><section className={`admin-modal ${dialog.kind === 'receipt' ? 'receipt-modal' : ''}`} role="dialog" aria-modal="true" aria-labelledby="fee-modal-title"><div className="modal-head"><div><span className="eyebrow">FEE MANAGEMENT</span><h2 id="fee-modal-title">{dialog.kind === 'payment' ? 'Record student payment' : dialog.kind === 'discount' ? 'Apply fee discount' : dialog.kind === 'reverse' ? 'Reverse confirmed payment' : 'Payment receipt'}</h2></div><button className="icon-button modal-close-print" onClick={() => setDialog(null)} aria-label="Close dialog"><X size={18}/></button></div>{dialog.kind === 'payment' ? <form className="account-form" onSubmit={recordPayment}><label>Student enrollment<select name="enrollmentId" required disabled={!!dialog.enrollmentId} defaultValue={dialog.enrollmentId ?? ''}><option value="" disabled>Choose a student and program</option>{scopedData.enrollments.map((enrollment) => { const student = data.users.find((item) => item.id === enrollment.studentUserId); const program = data.programs.find((item) => item.id === enrollment.programId); const finance = getEnrollmentFinance(data, enrollment.id); return <option key={enrollment.id} value={enrollment.id}>{student?.name} · {program?.name} · Due {money.format(finance.outstandingEtb)}</option>; })}</select></label>{dialog.enrollmentId && <input type="hidden" name="enrollmentId" value={dialog.enrollmentId}/>}<div className="student-form-pair"><label>Amount · ETB<input name="amountEtb" type="number" min="1" step="1" required/></label><label>Payment date<input name="paidAt" type="date" defaultValue={new Date().toISOString().slice(0, 10)} required/></label></div><label>Payment method<select name="method"><option value="cash">Cash</option><option value="bank_transfer">Bank transfer</option></select></label><label>Payment reference <span className="optional-label">Optional</span><input name="reference" maxLength={80} placeholder="Bank receipt or transaction reference"/></label><div className="form-help"><Banknote size={14}/> Partial payments are allowed. Confirmed payment records cannot be edited or deleted; incorrect transactions can be reversed.</div>{error && <div className="form-error">{error}</div>}<div className="modal-actions"><button type="button" className="button button-outline" onClick={() => setDialog(null)}>Cancel</button><button className="button button-primary" type="submit">Confirm payment</button></div></form> : dialog.kind === 'discount' ? <form className="account-form" onSubmit={saveDiscount}><label>Student enrollment<select name="enrollmentId" required disabled={!!dialog.enrollmentId} defaultValue={dialog.enrollmentId ?? ''}><option value="" disabled>Choose student and program</option>{scopedData.enrollments.map((enrollment) => { const student = data.users.find((item) => item.id === enrollment.studentUserId); const program = data.programs.find((item) => item.id === enrollment.programId); return <option key={enrollment.id} value={enrollment.id}>{student?.name} · {program?.name}</option>; })}</select></label>{dialog.enrollmentId && <input type="hidden" name="enrollmentId" value={dialog.enrollmentId}/>}<label>Discount amount · ETB<input name="discountAmountEtb" type="number" min="0" step="50" required/></label><label>Discount reason<textarea name="discountReason" required minLength={4} maxLength={250} rows={3} placeholder="Record why this discount was applied"/></label><div className="form-help"><AlertTriangle size={14}/> Discount reasons remain in the financial record. Confirmed payments are not changed.</div>{error && <div className="form-error">{error}</div>}<div className="modal-actions"><button type="button" className="button button-outline" onClick={() => setDialog(null)}>Cancel</button><button className="button button-primary" type="submit">Save discount</button></div></form> : dialog.kind === 'reverse' ? <form className="account-form" onSubmit={reversePayment}><div className="reverse-payment-summary"><AlertTriangle size={17}/><span><strong>{money.format(dialog.payment.amountEtb)}</strong><small>{data.users.find((item) => item.id === dialog.payment.studentUserId)?.name} · {formatDate(dialog.payment.paidAt)}</small></span></div><label>Reason for reversal<textarea name="reason" required minLength={4} maxLength={250} rows={3} placeholder="Explain the correction"/></label><div className="form-help">The payment record remains in history with a reversed status. A reversal restores the amount to the outstanding balance.</div>{error && <div className="form-error">{error}</div>}<div className="modal-actions"><button type="button" className="button button-outline" onClick={() => setDialog(null)}>Cancel</button><button className="button button-primary" type="submit">Confirm reversal</button></div></form> : <ReceiptView payment={dialog.payment} onPrint={printReceipt}/>}</section></div>}
  </>;
}
function FinanceStat({ label, value, detail, icon: Icon, tone }) {
    return <article className="metric-card finance-stat"><div className="metric-top"><span>{label}</span><span className={`metric-icon ${tone}`}><Icon size={17}/></span></div><div className={`metric-value ${value.length > 11 ? 'metric-value-small' : ''}`}>{value}</div><div className="metric-foot"><span>{detail}</span></div></article>;
}
function ReceiptView({ payment, onPrint }) {
    const { data } = useDemoData();
    const student = data.users.find((item) => item.id === payment.studentUserId);
    const enrollment = data.enrollments.find((item) => item.id === payment.enrollmentId);
    const program = data.programs.find((item) => item.id === enrollment?.programId);
    return <><div className="receipt-print-sheet"><div className="receipt-brand-row"><span className="receipt-seal">A</span><div><strong>{data.institution.name}</strong><small>PAYMENT RECEIPT</small></div></div><div className="receipt-divider"/><div className="receipt-row"><span>Receipt number</span><strong>{payment.id}</strong></div><div className="receipt-row"><span>Student</span><strong>{student?.name ?? 'Student'}</strong></div><div className="receipt-row"><span>Student ID</span><strong>{student?.studentId ?? 'Not assigned'}</strong></div><div className="receipt-row"><span>Training program</span><strong>{program?.name ?? 'Program'}</strong></div><div className="receipt-row"><span>Payment date</span><strong>{formatDate(payment.paidAt)}</strong></div><div className="receipt-row"><span>Payment method</span><strong>{payment.method === 'cash' ? 'Cash' : 'Bank transfer'}</strong></div><div className="receipt-row"><span>Reference</span><strong>{payment.reference || '—'}</strong></div><div className="receipt-total"><span>Amount received</span><strong>{money.format(payment.amountEtb)}</strong></div><div className="receipt-footer"><span>{data.institution.address}</span><span>{data.institution.phone} · {data.institution.email}</span></div></div><div className="modal-actions receipt-actions"><button className="button button-outline" onClick={onPrint}><Printer size={14}/> Print receipt</button></div></>;
}
