import { useMemo, useState } from 'react';
import { AlertTriangle, Award, Check, Search, ShieldCheck, X } from 'lucide-react';
import { apiRequest } from '../../services/apiClient';
import { useAdminWorkspace } from '../../hooks/useAdminWorkspace';

export default function CertificateManagementPage() {
  const { data, loading, error: loadError, reload } = useAdminWorkspace();
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('all');
  const [dialog, setDialog] = useState(null);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const certificates = useMemo(() => data.certificates.filter((row) => `${row.certificateNumber} ${row.studentName} ${row.programName}`.toLowerCase().includes(query.trim().toLowerCase()) && (status === 'all' || row.status === status)), [data.certificates, query, status]);
  const completedWithoutCertificate = data.enrollments.filter((row) => row.status === 'completed' && !data.certificates.some((cert) => cert.enrollmentId === row.id));
  const count = (value) => data.certificates.filter((row) => row.status === value).length;
  function nextNumber() {
    const year = new Date().getFullYear();
    const sequence = data.certificates.map((row) => row.certificateNumber.match(new RegExp(`^CERT-${year}-(\\d+)$`))).filter(Boolean).map((row) => Number(row[1]));
    return `CERT-${year}-${String(Math.max(0, ...sequence) + 1).padStart(4, '0')}`;
  }
  async function issue(enrollment) {
    setError('');
    try {
      await apiRequest('/api/v1/portal/certificates', { method: 'POST', body: { enrollmentId: enrollment.id, certificateNumber: nextNumber() } });
      setNotice(`Certificate issued for ${enrollment.studentName}.`); await reload();
    } catch (requestError) { setError(requestError.message || 'Could not issue certificate.'); }
  }
  async function revoke(event) {
    event.preventDefault(); setError('');
    try {
      await apiRequest(`/api/v1/portal/certificates/${encodeURIComponent(dialog.certificate.id)}/revoke`, { method: 'POST', body: { reason: String(new FormData(event.currentTarget).get('reason')).trim() } });
      setNotice(`${dialog.certificate.certificateNumber} was revoked.`); setDialog(null); await reload();
    } catch (requestError) { setError(requestError.message || 'Could not revoke certificate.'); }
  }
  async function reissue(event) {
    event.preventDefault(); setError('');
    try {
      const reason = String(new FormData(event.currentTarget).get('reason')).trim();
      await apiRequest(`/api/v1/portal/certificates/${encodeURIComponent(dialog.certificate.id)}/reissue`, { method: 'POST', body: { certificateNumber: nextNumber(), reason } });
      setNotice('A corrected certificate was issued with a new number.'); setDialog(null); await reload();
    } catch (requestError) { setError(requestError.message || 'Could not reissue certificate.'); }
  }
  return <>
    <div className="page-heading"><div><div className="eyebrow">FASHION CENTER</div><h1>Certificates</h1><p>Issue, revoke, and reissue certificates recorded by the backend.</p></div><span className="certificate-policy-chip"><ShieldCheck size={14}/> {data.settings?.requireFullPaymentForCertificate ? 'Full payment required' : 'Payment independent'}</span></div>
    {notice && <div className="inline-notice"><span><Check size={14}/></span>{notice}<button onClick={() => setNotice('')} aria-label="Dismiss notification">×</button></div>}{(loadError || error) && <div className="form-error">{error || loadError}</div>}
    <div className="user-stat-row">{[['Ready for review', completedWithoutCertificate.length], ['Issued', count('issued')], ['Revoked', count('revoked')]].map(([label, value]) => <div className="user-stat" key={label}><span className="user-stat-icon user-stat-tone-0"><Award size={16}/></span><span><small>{label}</small><strong>{value}</strong></span></div>)}</div>
    <section className="surface-card certificate-eligibility-panel"><div className="surface-head"><div><h2>Completed students ready for a certificate</h2><p>Issuance is checked against completion and center fee policy by the backend.</p></div></div><div className="eligible-grid">{completedWithoutCertificate.map((row) => <article className="eligible-card" key={row.id}><span className="eligible-icon"><Award size={17}/></span><div className="eligible-person"><strong>{row.studentName}</strong><small>{row.programName}</small></div><button className="button button-primary" onClick={() => void issue(row)}>Issue certificate</button></article>)}{!loading && !completedWithoutCertificate.length && <div className="eligible-empty"><Check size={17}/><span>No completed enrollment is waiting for a certificate.</span></div>}</div></section>
    <section className="surface-card certificate-list-panel"><div className="surface-head"><div><h2>Certificate records</h2><p>Certificate history is loaded from MySQL.</p></div></div><div className="user-filters"><label className="user-search"><Search size={15}/><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search certificate, student, or program"/></label><label className="select-filter"><select value={status} onChange={(event) => setStatus(event.target.value)} aria-label="Filter certificates"><option value="all">All statuses</option><option value="issued">Issued</option><option value="revoked">Revoked</option></select></label></div><div className="table-scroll"><table className="data-table certificate-table"><thead><tr><th>CERTIFICATE NUMBER</th><th>STUDENT</th><th>PROGRAM</th><th>ISSUE DATE</th><th>STATUS</th><th>ACTIONS</th></tr></thead><tbody>{certificates.map((row) => <tr key={row.id}><td><strong className="certificate-number-text">{row.certificateNumber}</strong></td><td>{row.studentName}</td><td>{row.programName}</td><td>{row.issuedAt ? new Date(row.issuedAt).toLocaleDateString() : '—'}</td><td><span className={`status-badge status-${row.status}`}><i/> {row.status}</span></td><td><div className="certificate-actions">{row.status === 'issued' && <><button className="small-text-action" onClick={() => { setError(''); setDialog({ kind: 'reissue', certificate: row }); }}>Reissue</button><button className="table-action action-deactivate" aria-label={`Revoke ${row.certificateNumber}`} onClick={() => { setError(''); setDialog({ kind: 'revoke', certificate: row }); }}><X size={14}/></button></>}</div></td></tr>)}</tbody></table>{!loading && !certificates.length && <div className="users-empty"><Search size={20}/><strong>No certificates found.</strong></div>}</div></section>
    {dialog && <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setDialog(null); }}><section className="admin-modal" role="dialog" aria-modal="true"><div className="modal-head"><div><span className="eyebrow">CERTIFICATE WORKFLOW</span><h2>{dialog.kind === 'revoke' ? 'Revoke certificate' : 'Issue corrected certificate'}</h2></div><button className="icon-button" onClick={() => setDialog(null)}>×</button></div><form className="account-form" onSubmit={dialog.kind === 'revoke' ? revoke : reissue}><div className="form-help"><AlertTriangle size={14}/>{dialog.certificate.certificateNumber} · {dialog.certificate.studentName}</div><label>{dialog.kind === 'revoke' ? 'Reason for revocation' : 'Correction details'}<textarea name="reason" required minLength={4} maxLength={500}/></label>{error && <div className="form-error">{error}</div>}<div className="modal-actions"><button type="button" className="button button-outline" onClick={() => setDialog(null)}>Cancel</button><button className="button button-primary">{dialog.kind === 'revoke' ? 'Confirm revocation' : 'Issue corrected certificate'}</button></div></form></section></div>}
  </>;
}
