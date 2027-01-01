import { useMemo, useState } from 'react';
import { AlertTriangle, Banknote, Check, CircleDollarSign, Filter, ReceiptText, RotateCcw, Search } from 'lucide-react';
import { apiRequest } from '../../services/apiClient';
import { useAdminWorkspace } from '../../hooks/useAdminWorkspace';

const money = new Intl.NumberFormat('en-ET', { style: 'currency', currency: 'ETB', maximumFractionDigits: 0 });
const today = () => new Date().toISOString().slice(0, 10);

export default function FeeManagementPage() {
  const { data, loading, error: loadError, reload } = useAdminWorkspace();
  const [dialog, setDialog] = useState(null);
  const [query, setQuery] = useState('');
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const expected = data.fees.reduce((sum, item) => sum + item.expectedEtb, 0);
  const collected = data.fees.reduce((sum, item) => sum + item.paidEtb, 0);
  const outstanding = data.fees.reduce((sum, item) => sum + item.outstandingEtb, 0);
  const payments = useMemo(() => data.payments.filter((row) => `${row.studentName} ${row.programName} ${row.reference ?? ''} ${row.method}`.toLowerCase().includes(query.trim().toLowerCase())), [data.payments, query]);
  const labelFor = (enrollment) => `${enrollment.studentName} · ${enrollment.programName}`;

  async function recordPayment(event) {
    event.preventDefault(); setError('');
    const form = new FormData(event.currentTarget);
    const enrollmentId = String(form.get('enrollmentId'));
    const amountEtb = Number(form.get('amountEtb'));
    const fee = data.fees.find((row) => row.enrollmentId === enrollmentId);
    if (!fee || !Number.isFinite(amountEtb) || amountEtb <= 0 || amountEtb > fee.outstandingEtb) {
      setError('Enter an amount within the enrollment’s outstanding balance.'); return;
    }
    try {
      await apiRequest(`/api/v1/portal/enrollments/${encodeURIComponent(enrollmentId)}/payments`, { method: 'POST', body: { amountEtb, method: String(form.get('method')), paidAt: String(form.get('paidAt')), reference: String(form.get('reference')).trim() || undefined } });
      setNotice(`Payment of ${money.format(amountEtb)} was recorded.`); setDialog(null); await reload();
    } catch (requestError) { setError(requestError.message || 'Could not record the payment.'); }
  }

  async function saveDiscount(event) {
    event.preventDefault(); setError('');
    const form = new FormData(event.currentTarget);
    const enrollmentId = String(form.get('enrollmentId'));
    const discountAmountEtb = Number(form.get('discountAmountEtb'));
    const discountReason = String(form.get('discountReason')).trim();
    const fee = data.fees.find((row) => row.enrollmentId === enrollmentId);
    if (!fee || !Number.isFinite(discountAmountEtb) || discountAmountEtb < 0 || discountAmountEtb > fee.assignedEtb || fee.assignedEtb - discountAmountEtb < fee.paidEtb || !discountReason) {
      setError('Enter a valid discount and reason. The remaining fee cannot be lower than payments already received.'); return;
    }
    try {
      await apiRequest(`/api/v1/portal/enrollments/${encodeURIComponent(enrollmentId)}/fees`, { method: 'POST', body: { assignedAmountEtb: fee.assignedEtb, discountAmountEtb, discountReason } });
      setNotice(`Discount of ${money.format(discountAmountEtb)} was saved.`); setDialog(null); await reload();
    } catch (requestError) { setError(requestError.message || 'Could not save the discount.'); }
  }

  async function reversePayment(event) {
    event.preventDefault(); setError('');
    const reason = String(new FormData(event.currentTarget).get('reason')).trim();
    try {
      await apiRequest(`/api/v1/portal/payments/${encodeURIComponent(dialog.payment.id)}/reverse`, { method: 'POST', body: { reason } });
      setNotice('Payment reversed. The original record remains in the history.'); setDialog(null); await reload();
    } catch (requestError) { setError(requestError.message || 'Could not reverse the payment.'); }
  }

  return <>
    <div className="page-heading"><div><div className="eyebrow">FASHION CENTER</div><h1>Fee management</h1><p>Track training fees, discounts, partial payments, and outstanding balances.</p></div><button className="button button-primary" onClick={() => { setError(''); setDialog({ kind: 'payment' }); }}><CircleDollarSign size={14}/> Record payment</button></div>
    {notice && <div className="inline-notice"><span><Check size={14}/></span>{notice}<button onClick={() => setNotice('')} aria-label="Dismiss notification">×</button></div>}
    {(loadError || error) && <div className="form-error">{error || loadError}</div>}
    <div className="finance-summary-grid">{[['Expected fees', money.format(expected)], ['Collected payments', money.format(collected)], ['Outstanding balances', money.format(outstanding)], ['Payment records', String(data.payments.length)]].map(([label, value]) => <article className="metric-card finance-stat" key={label}><div className="metric-top"><span>{label}</span><span className="metric-icon blue"><ReceiptText size={17}/></span></div><div className="metric-value">{value}</div></article>)}</div>
    <section className="surface-card fee-assignment-panel"><div className="surface-head"><div><h2>Student fee assignments</h2><p>Assigned fee and discounts are stored in the center database.</p></div><button className="text-link no-top-margin" onClick={() => { setError(''); setDialog({ kind: 'discount' }); }}>Apply discount</button></div><div className="table-scroll"><table className="data-table fee-table"><thead><tr><th>STUDENT</th><th>PROGRAM</th><th>ASSIGNED FEE</th><th>DISCOUNT</th><th>PAID</th><th>REMAINING</th><th>ACTIONS</th></tr></thead><tbody>{data.fees.map((fee) => <tr key={fee.enrollmentId}><td>{fee.studentName}</td><td>{fee.programName}</td><td>{money.format(fee.assignedEtb)}</td><td>{money.format(fee.discountEtb)}</td><td>{money.format(fee.paidEtb)}</td><td><strong>{money.format(fee.outstandingEtb)}</strong></td><td><div className="fee-row-actions"><button className="small-text-action" disabled={!fee.outstandingEtb} onClick={() => { setError(''); setDialog({ kind: 'payment', enrollmentId: fee.enrollmentId }); }}>Record payment</button><button className="small-text-action" onClick={() => { setError(''); setDialog({ kind: 'discount', enrollmentId: fee.enrollmentId }); }}>Discount</button></div></td></tr>)}</tbody></table>{!loading && !data.fees.length && <div className="users-empty">No fee assignments yet. Enroll students in programs to create them.</div>}</div></section>
    <section className="surface-card payment-history-panel"><div className="surface-head"><div><h2>Payment history</h2><p>Confirmed and reversed transactions remain in the database.</p></div></div><label className="user-search"><Search size={15}/><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search student, reference, or method"/><Filter size={14}/></label><div className="table-scroll"><table className="data-table payment-table"><thead><tr><th>STUDENT</th><th>PROGRAM</th><th>DATE</th><th>METHOD / REFERENCE</th><th>AMOUNT</th><th>STATUS</th><th>ACTION</th></tr></thead><tbody>{payments.map((payment) => <tr key={payment.id}><td>{payment.studentName}</td><td>{payment.programName}</td><td>{payment.paidAt ? new Date(payment.paidAt).toLocaleDateString() : '—'}</td><td>{payment.method}{payment.reference && <small className="table-secondary-text">{payment.reference}</small>}</td><td>{money.format(Number(payment.amountEtb))}</td><td>{payment.status}</td><td>{payment.status === 'confirmed' && <button className="table-action action-deactivate" title="Reverse payment" onClick={() => { setError(''); setDialog({ kind: 'reverse', payment }); }}><RotateCcw size={14}/></button>}</td></tr>)}</tbody></table>{!payments.length && <div className="users-empty">No payments match this search.</div>}</div></section>
    {dialog && <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setDialog(null); }}><section className="admin-modal" role="dialog" aria-modal="true"><div className="modal-head"><div><span className="eyebrow">FEE MANAGEMENT</span><h2>{dialog.kind === 'payment' ? 'Record student payment' : dialog.kind === 'discount' ? 'Apply fee discount' : 'Reverse payment'}</h2></div><button className="icon-button" onClick={() => setDialog(null)}>×</button></div>
      {dialog.kind === 'payment' ? <form className="account-form" onSubmit={recordPayment}><label>Student enrollment<select name="enrollmentId" required disabled={!!dialog.enrollmentId} defaultValue={dialog.enrollmentId ?? ''}><option value="" disabled>Choose enrollment</option>{data.enrollments.map((row) => <option key={row.id} value={row.id}>{labelFor(row)} · due {money.format(data.fees.find((fee) => fee.enrollmentId === row.id)?.outstandingEtb ?? 0)}</option>)}</select></label>{dialog.enrollmentId && <input type="hidden" name="enrollmentId" value={dialog.enrollmentId}/>}<label>Amount · ETB<input name="amountEtb" type="number" min="1" required/></label><label>Payment date<input name="paidAt" type="date" defaultValue={today()} required/></label><label>Payment method<select name="method"><option value="cash">Cash</option><option value="bank_transfer">Bank transfer</option></select></label><label>Reference <span className="optional-label">Optional</span><input name="reference" maxLength={120}/></label><div className="form-help"><Banknote size={14}/> Partial payments are allowed.</div>{error && <div className="form-error">{error}</div>}<div className="modal-actions"><button type="button" className="button button-outline" onClick={() => setDialog(null)}>Cancel</button><button className="button button-primary">Confirm payment</button></div></form> : dialog.kind === 'discount' ? <form className="account-form" onSubmit={saveDiscount}><label>Student enrollment<select name="enrollmentId" required disabled={!!dialog.enrollmentId} defaultValue={dialog.enrollmentId ?? ''}><option value="" disabled>Choose enrollment</option>{data.enrollments.map((row) => <option key={row.id} value={row.id}>{labelFor(row)}</option>)}</select></label>{dialog.enrollmentId && <input type="hidden" name="enrollmentId" value={dialog.enrollmentId}/>}<label>Discount amount · ETB<input name="discountAmountEtb" type="number" min="0" required/></label><label>Reason<textarea name="discountReason" minLength={4} maxLength={500} required/></label>{error && <div className="form-error">{error}</div>}<div className="modal-actions"><button type="button" className="button button-outline" onClick={() => setDialog(null)}>Cancel</button><button className="button button-primary">Save discount</button></div></form> : <form className="account-form" onSubmit={reversePayment}><div className="form-help"><AlertTriangle size={14}/> Reversal is permanent and recorded in the audit history.</div><label>Reason<textarea name="reason" minLength={4} maxLength={500} required/></label>{error && <div className="form-error">{error}</div>}<div className="modal-actions"><button type="button" className="button button-outline" onClick={() => setDialog(null)}>Cancel</button><button className="button button-primary">Confirm reversal</button></div></form>}</section></div>}
  </>;
}
