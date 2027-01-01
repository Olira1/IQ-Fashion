import { ArrowLeft, ArrowRight, Award, BadgeCheck, BookOpen, CalendarDays, CircleAlert, Clock3, ExternalLink, Fingerprint, Search, ShieldCheck } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { BrandMark } from '../../components/common/BrandMark';
import { apiRequest } from '../../services/apiClient';

export default function CertificateVerificationPage() {
  const { certificateNumber: routeNumber } = useParams();
  return <VerificationContent key={routeNumber || 'lookup'} routeNumber={routeNumber}/>;
}

function VerificationContent({ routeNumber }) {
  const navigate = useNavigate();
  const decodedNumber = safeDecode(routeNumber || '');
  const [query, setQuery] = useState(decodedNumber);
  const [state, setState] = useState(routeNumber ? 'loading' : 'idle');
  const [certificate, setCertificate] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!routeNumber) {
      return undefined;
    }
    let active = true;
    apiRequest(`/api/v1/certificates/${encodeURIComponent(decodedNumber.trim())}`)
      .then((result) => {
        if (!active) return;
        const record = result.data;
        setCertificate(record);
        setState(record.status === 'issued' ? 'found' : record.status === 'revoked' ? 'revoked' : record.status === 'pending' ? 'pending' : 'not-found');
      })
      .catch((requestError) => {
        if (!active) return;
        setError(requestError.message);
        setState('error');
      });
    return () => { active = false; };
  }, [decodedNumber, routeNumber]);

  function handleSubmit(event) {
    event.preventDefault();
    const number = query.trim();
    if (number) navigate(`/verify/${encodeURIComponent(number)}`);
  }

  return <main className="verification-page">
    <header className="verification-header"><a href="/" aria-label="IQ Fashion home"><BrandMark /></a><a className="verification-header-link" href="/">IQ Fashion home <ArrowRight size={14}/></a></header>
    <section className="verification-intro">
      <span className="verify-hero-icon"><ShieldCheck size={22}/></span>
      <span className="eyebrow">CREDENTIAL CHECK</span>
      <h1>Verify a certificate</h1>
      <p>Check the current status of a certificate issued by IQ Fashion.</p>
      <form className="verification-search" onSubmit={handleSubmit}>
        <label htmlFor="certificate-number">Certificate number</label>
        <div className="search-input-wrap"><Search size={17}/><input id="certificate-number" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Enter a certificate number" autoComplete="off" spellCheck={false}/><button className="button button-primary" type="submit">Verify <ArrowRight size={15}/></button></div>
        <small>Enter the certificate number shown on the document.</small>
      </form>
    </section>
    {state === 'idle' ? <section className="verify-idle-card"><div className="idle-art"><div className="idle-document"><Award size={25}/><span>IQ FASHION</span><i /><i /><i /><b>✳</b></div><span className="idle-check"><ShieldCheck size={16}/></span></div><div><span className="eyebrow">PUBLIC VERIFICATION</span><h2>Check a credential</h2><p>Enter a certificate number to see whether the issuing center currently lists it as issued, pending, or revoked.</p><div className="idle-traits"><span><Fingerprint size={15}/> Number lookup</span><span><ShieldCheck size={15}/> Status confirmation</span></div></div></section>
      : state === 'loading' ? <section className="verification-result result-pending" role="status"><div className="result-status"><span className="result-status-icon"><Clock3 size={21}/></span><div><span className="eyebrow">CHECKING RECORD</span><h2>Looking up this certificate…</h2><p>Please wait while we check the issuing center’s records.</p></div></div></section>
        : state === 'error' ? <section className="verification-result result-warning" role="alert"><div className="result-status"><span className="result-status-icon"><CircleAlert size={21}/></span><div><span className="eyebrow">LOOKUP UNAVAILABLE</span><h2>We couldn’t check this certificate.</h2><p>{error}</p></div></div></section>
          : <VerificationResult state={state} certificate={certificate} searchedNumber={decodedNumber} />}
    <footer className="verification-footer"><a href="/" className="back-link"><ArrowLeft size={14}/> Back to IQ Fashion</a><span><ShieldCheck size={14}/> Public verification · No sign-in required</span></footer>
  </main>;
}

function VerificationResult({ state, certificate, searchedNumber }) {
  if (state === 'not-found') return <section className="verification-result result-warning"><div className="result-status"><span className="result-status-icon"><CircleAlert size={21}/></span><div><span className="eyebrow">NO MATCH FOUND</span><h2>We couldn’t find this certificate.</h2><p>Check the certificate number and try again.</p></div></div><div className="result-number"><span>SEARCHED NUMBER</span><strong>{searchedNumber}</strong></div><p className="privacy-hint">If you believe this is an error, contact the issuing training center.</p></section>;
  if (!certificate) return null;
  if (state === 'revoked') return <section className="verification-result result-revoked"><div className="result-status"><span className="result-status-icon"><CircleAlert size={21}/></span><div><span className="eyebrow">CERTIFICATE REVOKED</span><h2>This certificate is no longer valid.</h2><p>The issuing center has revoked this credential.</p></div></div><CertificateNumberRow certificate={certificate}/><p className="privacy-hint">Contact the issuing center for details.</p></section>;
  if (state === 'pending') return <section className="verification-result result-pending"><div className="result-status"><span className="result-status-icon"><Clock3 size={21}/></span><div><span className="eyebrow">REVIEW IN PROGRESS</span><h2>This certificate has not been issued.</h2><p>The center has a certificate record in review, but it is not yet an issued credential.</p></div></div><CertificateNumberRow certificate={certificate}/><p className="privacy-hint">A pending record is not proof of course completion.</p></section>;
  return <section className="verification-result result-valid"><div className="result-status"><span className="result-status-icon"><BadgeCheck size={22}/></span><div><span className="eyebrow">VERIFIED CERTIFICATE</span><h2>This credential is currently valid.</h2><p>The issuing center’s records show this certificate as issued.</p></div><span className="valid-pill"><i /> Valid</span></div><div className="verified-document"><div className="verified-document-brand"><span className="mini-seal"><Award size={19}/></span><div><strong>{certificate.centerName || 'IQ Fashion'}</strong><small>OFFICIAL TRAINING CREDENTIAL</small></div><span className="document-corner">✳</span></div><div className="verified-document-rule"/><span className="document-label">CERTIFICATE RECORD</span><h3>{certificate.programName || 'Training program'}</h3><p>is listed as an issued credential</p><div className="verified-document-foot"><div><span>Certificate number</span><strong>{certificate.certificateNumber}</strong></div><div><span>Issued on</span><strong>{formatDate(certificate.issuedAt)}</strong></div></div></div><div className="verified-facts"><Fact icon={BookOpen} label="Training program" value={certificate.programName || 'Not available'}/><Fact icon={CalendarDays} label="Issue date" value={formatDate(certificate.issuedAt)}/></div><CertificateNumberRow certificate={certificate}/><div className="privacy-hint"><ShieldCheck size={14}/><span>Student names and private account details are not displayed in public verification.</span></div></section>;
}

function Fact({ icon: Icon, label, value }) {
  return <div className="verified-fact"><span><Icon size={15}/></span><div><small>{label}</small><strong>{value}</strong></div></div>;
}

function CertificateNumberRow({ certificate }) {
  return <div className="result-number"><span>CERTIFICATE NUMBER</span><strong>{certificate.certificateNumber}</strong><span className="record-source"><ExternalLink size={12}/> Issuing center record</span></div>;
}

function safeDecode(value) {
  try { return decodeURIComponent(value); } catch { return value; }
}

function formatDate(value) {
  if (!value) return 'Date not recorded';
  const date = new Date(value);
  return Number.isNaN(date.valueOf()) ? 'Date not recorded' : date.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
}
