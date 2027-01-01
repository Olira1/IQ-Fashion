import { useState } from 'react';
import { ArrowRight, BadgeCheck, CircleAlert, Search, ShieldCheck } from 'lucide-react';
import { Link } from 'react-router-dom';
import { apiRequest } from '../../services/apiClient';

export default function CenterVerificationPage() {
  const [number, setNumber] = useState('');
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  async function verify(event) {
    event.preventDefault(); setError(''); setResult(null); setLoading(true);
    try { const response = await apiRequest(`/api/v1/certificates/${encodeURIComponent(number.trim())}`); setResult(response.data); }
    catch (requestError) { setError(requestError.message || 'Could not check this certificate.'); }
    finally { setLoading(false); }
  }
  return <>
    <div className="page-heading"><div><div className="eyebrow">FASHION CENTER</div><h1>Certificate verification</h1><p>Check a certificate against the live backend record.</p></div><Link className="button button-outline" to="/verify"><ShieldCheck size={14}/> Open public page <ArrowRight size={14}/></Link></div>
    <section className="surface-card center-verification-search"><div className="settings-card-title"><span className="settings-title-icon"><Search size={17}/></span><div><h2>Search by certificate number</h2><p>The public verification endpoint records the lookup in the database.</p></div></div><form onSubmit={verify} className="user-search"><Search size={16}/><input value={number} onChange={(event) => setNumber(event.target.value)} required maxLength={80} placeholder="Enter certificate number"/><button className="button button-primary" disabled={loading}>{loading ? 'Checking…' : 'Verify'}</button></form>{error && <div className="form-error">{error}</div>}{result && <div className="center-certificate-result"><span className={`result-status-icon small-result-icon ${result.valid ? 'issued' : 'revoked'}`}>{result.valid ? <BadgeCheck size={17}/> : <CircleAlert size={17}/>}</span><div><span className="eyebrow">VERIFICATION RESULT</span><h3>{result.certificateNumber || number}</h3><div className="center-result-facts"><span><small>Status</small><strong>{result.status}</strong></span>{result.centerName && <span><small>Center</small><strong>{result.centerName}</strong></span>}{result.programName && <span><small>Program</small><strong>{result.programName}</strong></span>}{result.issuedAt && <span><small>Issued</small><strong>{new Date(result.issuedAt).toLocaleDateString()}</strong></span>}</div></div></div>}</section>
  </>;
}
