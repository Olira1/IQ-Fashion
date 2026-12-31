import { ArrowLeft, ArrowRight, Award, BadgeCheck, BookOpen, CalendarDays, Check, CircleAlert, Clock3, ExternalLink, Fingerprint, Search, ShieldCheck } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { BrandMark } from '../../components/common/BrandMark';
import { useDemoData } from '../../app/providers/DemoDataProvider';
export default function CertificateVerificationPage() {
    const { certificateNumber: routeNumber } = useParams();
    return <CertificateVerificationContent key={routeNumber ?? 'lookup'} routeNumber={routeNumber}/>;
}
function CertificateVerificationContent({ routeNumber }) {
    const navigate = useNavigate();
    const { data, updateData } = useDemoData();
    const lastLookupKey = useRef(null);
    const decodedRouteNumber = safeDecode(routeNumber ?? '');
    const [query, setQuery] = useState(decodedRouteNumber);
    const normalizedQuery = query.trim().toUpperCase();
    const certificate = useMemo(() => routeNumber
        ? data.certificates.find((item) => item.certificateNumber.toLowerCase() === safeDecode(routeNumber).trim().toLowerCase())
        : undefined, [data.certificates, routeNumber]);
    const state = !routeNumber
        ? 'idle'
        : !certificate
            ? 'not-found'
            : certificate.status === 'issued'
                ? 'found'
                : certificate.status === 'revoked'
                    ? 'revoked'
                    : 'pending';
    useEffect(() => {
        if (!routeNumber) {
            lastLookupKey.current = null;
            return;
        }
        const certificateNumber = safeDecode(routeNumber).trim().toUpperCase();
        const key = `${certificateNumber}:${state}`;
        if (lastLookupKey.current === key)
            return;
        lastLookupKey.current = key;
        if (state === 'idle')
            return;
        const result = state === 'found' ? 'issued' : state === 'not-found' ? 'not_found' : state;
        const verificationEvent = { id: `verify-${globalThis.crypto?.randomUUID?.() ?? Date.now()}`, certificateNumber, result, accessedAt: new Date().toISOString() };
        updateData({ ...data, verificationEvents: [verificationEvent, ...data.verificationEvents].slice(0, 500) });
    }, [data, routeNumber, state, updateData]);
    function handleSubmit(event) {
        event.preventDefault();
        if (!normalizedQuery)
            return;
        navigate(`/verify/${encodeURIComponent(normalizedQuery)}`);
    }
    const student = certificate ? data.users.find((user) => user.id === certificate.studentUserId) : undefined;
    const enrollment = certificate ? data.enrollments.find((item) => item.id === certificate.enrollmentId) : undefined;
    const program = enrollment ? data.programs.find((item) => item.id === enrollment.programId) : undefined;
    return <main className="verification-page">
    <header className="verification-header"><Link to="/" aria-label="Atelier home"><BrandMark /></Link><Link className="verification-header-link" to="/">Training center portal <ArrowRight size={14}/></Link></header>
    <section className="verification-intro">
      <span className="verify-hero-icon"><ShieldCheck size={22}/></span>
      <span className="eyebrow">CREDENTIAL CHECK</span>
      <h1>Verify a certificate</h1>
      <p>Confirm the current status of a certificate issued by Atelier Fashion Training Center.</p>
      <form className="verification-search" onSubmit={handleSubmit}>
        <label htmlFor="certificate-number">Certificate number</label>
        <div className="search-input-wrap"><Search size={17}/><input id="certificate-number" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="e.g. CERT-2026-0001" autoComplete="off" spellCheck={false}/><button className="button button-primary" type="submit">Verify <ArrowRight size={15}/></button></div>
        <small>Enter the certificate number shown on the document.</small>
      </form>
    </section>
    {state === 'idle' ? <section className="verify-idle-card"><div className="idle-art"><div className="idle-document"><Award size={25}/><span>ATELIER</span><i /><i /><i /><b>✳</b></div><span className="idle-check"><Check size={16}/></span></div><div><span className="eyebrow">PUBLIC VERIFICATION</span><h2>Trust, made easy to check.</h2><p>Enter a certificate number above to see whether its credential is currently issued, pending, or revoked.</p><div className="idle-traits"><span><Fingerprint size={15}/> Number lookup</span><span><ShieldCheck size={15}/> Status confirmation</span></div></div></section> : <VerificationResult state={state} certificate={certificate} studentName={student?.name} programName={program?.name} durationMonths={program?.durationMonths} institutionName={data.institution.name}/>}
    <footer className="verification-footer"><Link to="/" className="back-link"><ArrowLeft size={14}/> Back to Atelier</Link><span><ShieldCheck size={14}/> Public verification · No sign-in required</span></footer>
  </main>;
}
function VerificationResult({ state, certificate, studentName, programName, durationMonths, institutionName }) {
    if (state === 'not-found')
        return <section className="verification-result result-warning"><div className="result-status"><span className="result-status-icon"><CircleAlert size={21}/></span><div><span className="eyebrow">NO MATCH FOUND</span><h2>We couldn’t find this certificate.</h2><p>Check the certificate number and try again. Certificate numbers do not contain spaces.</p></div></div><div className="result-number"><span>SEARCHED NUMBER</span><strong>{certificateNumberFromPath()}</strong></div><p className="privacy-hint">If you believe this is an error, contact the issuing training center.</p></section>;
    if (!certificate)
        return null;
    if (state === 'revoked')
        return <section className="verification-result result-revoked"><div className="result-status"><span className="result-status-icon"><CircleAlert size={21}/></span><div><span className="eyebrow">CERTIFICATE REVOKED</span><h2>This certificate is no longer valid.</h2><p>The issuing center has revoked this credential. Do not accept it as current proof of completion.</p></div></div><CertificateNumberRow certificate={certificate}/><div className="revocation-note"><strong>Revocation notice</strong><span>The issuing center has changed this certificate’s status. Contact the institution for details.</span></div><p className="privacy-hint">Private administrative notes are not shown on this public page.</p></section>;
    if (state === 'pending')
        return <section className="verification-result result-pending"><div className="result-status"><span className="result-status-icon"><Clock3 size={21}/></span><div><span className="eyebrow">REVIEW IN PROGRESS</span><h2>This certificate has not been issued.</h2><p>The training center has a certificate record in review, but it is not yet an issued credential.</p></div></div><CertificateNumberRow certificate={certificate}/><p className="privacy-hint">A pending record is not proof of course completion.</p></section>;
    return <section className="verification-result result-valid"><div className="result-status"><span className="result-status-icon"><BadgeCheck size={22}/></span><div><span className="eyebrow">VERIFIED CERTIFICATE</span><h2>This credential is currently valid.</h2><p>Our records confirm that this certificate was issued by the institution below.</p></div><span className="valid-pill"><i /> Valid</span></div><div className="verified-document"><div className="verified-document-brand"><span className="mini-seal"><Award size={19}/></span><div><strong>{institutionName}</strong><small>OFFICIAL TRAINING CREDENTIAL</small></div><span className="document-corner">✳</span></div><div className="verified-document-rule"/><span className="document-label">THIS CERTIFICATE IS AWARDED TO</span><h3>{studentName || 'Student record unavailable'}</h3><p>for successful completion of the training program</p><strong className="verified-program">{programName || 'Program record unavailable'}</strong><div className="verified-document-foot"><div><span>Certificate number</span><strong>{certificate.certificateNumber}</strong></div><div><span>Issued on</span><strong>{certificate.issuedAt ? new Date(certificate.issuedAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }) : 'Date not recorded'}</strong></div></div></div><div className="verified-facts"><Fact icon={BookOpen} label="Training program" value={programName || 'Not available'}/><Fact icon={Clock3} label="Training duration" value={durationMonths ? `${durationMonths} months` : 'Not available'}/><Fact icon={CalendarDays} label="Issue date" value={certificate.issuedAt ? new Date(certificate.issuedAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }) : 'Not recorded'}/></div><CertificateNumberRow certificate={certificate}/><div className="privacy-hint"><ShieldCheck size={14}/><span>Verification shows limited certificate details. Private contact and payment information are not shared.</span></div></section>;
}
function Fact({ icon: Icon, label, value }) {
    return <div className="verified-fact"><span><Icon size={15}/></span><div><small>{label}</small><strong>{value}</strong></div></div>;
}
function CertificateNumberRow({ certificate }) {
    return <div className="result-number"><span>CERTIFICATE NUMBER</span><strong>{certificate.certificateNumber}</strong><span className="record-source"><ExternalLink size={12}/> Issuing center record</span></div>;
}
function certificateNumberFromPath() {
    return typeof window === 'undefined' ? '' : safeDecode(window.location.pathname.split('/').pop() || '');
}
function safeDecode(value) {
    try {
        return decodeURIComponent(value);
    }
    catch {
        return value;
    }
}
