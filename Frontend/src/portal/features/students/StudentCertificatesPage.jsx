import { AlertTriangle, ArrowUpRight, Award, BadgeCheck, Copy, Download, ExternalLink, FileCheck2, Link2, Printer, QrCode, ShieldCheck, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../app/providers/AuthProvider';
import { useDemoData } from '../../app/providers/DemoDataProvider';
import { downloadCertificatePdf } from '../../services/certificatePdfService';
import { formatDate } from '../system-admin/systemAdminUtils';
export default function StudentCertificatesPage() {
    const { user } = useAuth();
    const { data } = useDemoData();
    const [dialog, setDialog] = useState(null);
    const [notice, setNotice] = useState('');
    const certificates = useMemo(() => data.certificates.filter((item) => item.studentUserId === user?.id).sort((a, b) => (b.issuedAt ?? '').localeCompare(a.issuedAt ?? '')), [data.certificates, user?.id]);
    if (!user)
        return null;
    const enrollments = data.enrollments.filter((item) => item.studentUserId === user.id);
    const issued = certificates.filter((item) => item.status === 'issued');
    const pending = certificates.find((item) => item.status === 'pending');
    const revoked = certificates.find((item) => item.status === 'revoked');
    const status = issued.length ? 'Certificate issued' : pending ? 'Pending approval' : revoked ? 'Certificate revoked' : enrollments.some((item) => item.status === 'completed') ? 'Pending approval' : 'Not yet eligible';
    const statusDescription = status === 'Certificate issued' ? 'Your training center has issued a certificate. It is ready to view and download.' : status === 'Pending approval' ? 'Your training is complete or your center is reviewing a certificate request.' : status === 'Certificate revoked' ? 'A certificate record was revoked. Contact your center admin for help.' : 'Certificates are available after your center confirms that your training is complete.';
    async function copyLink(certificate) {
        const link = `${window.location.origin}/verify/${encodeURIComponent(certificate.certificateNumber)}`;
        try {
            await navigator.clipboard.writeText(link);
            setNotice('Verification link copied to your clipboard.');
        }
        catch {
            setNotice(`Verification link: ${link}`);
        }
    }
    function printCertificate() {
        document.body.classList.add('printing-certificate');
        window.addEventListener('afterprint', () => document.body.classList.remove('printing-certificate'), { once: true });
        window.print();
    }
    return <>
    <div className="page-heading"><div><div className="eyebrow">STUDENT PORTAL</div><h1>My certificates</h1><p>View certificate status and access public verification links.</p></div><span className="student-readonly-pill"><ShieldCheck size={14}/> Official records</span></div>
    {notice && <div className="inline-notice"><span><Link2 size={14}/></span>{notice}<button onClick={() => setNotice('')} aria-label="Dismiss notification">×</button></div>}
    <section className={`student-certificate-status status-panel-${status === 'Certificate issued' ? 'issued' : status === 'Certificate revoked' ? 'revoked' : status === 'Pending approval' ? 'pending' : 'waiting'}`}><span className="student-certificate-status-icon">{status === 'Certificate issued' ? <BadgeCheck size={20}/> : status === 'Certificate revoked' ? <AlertTriangle size={19}/> : status === 'Pending approval' ? <FileCheck2 size={19}/> : <Award size={19}/>}</span><div><span className="eyebrow">YOUR CERTIFICATE STATUS</span><h2>{status}</h2><p>{statusDescription}</p></div>{status === 'Certificate issued' && issued[0] && <button className="button button-primary" onClick={() => setDialog(issued[0])}>Open certificate <ArrowUpRight size={14}/></button>}</section>
    {certificates.length ? <div className="student-certificate-grid">{certificates.map((certificate) => { const enrollment = data.enrollments.find((item) => item.id === certificate.enrollmentId); const program = data.programs.find((item) => item.id === enrollment?.programId); const link = `${window.location.origin}/verify/${encodeURIComponent(certificate.certificateNumber)}`; return <article className={`surface-card student-certificate-card student-certificate-${certificate.status}`} key={certificate.id}><div className="student-certificate-card-top"><span className="certificate-card-emblem"><Award size={18}/></span><span className={`status-badge status-${certificate.status}`}><i /> {certificate.status}</span></div><span className="eyebrow">CERTIFICATE OF COMPLETION</span><h2>{program?.name ?? 'Training program'}</h2><p>Issued by {data.institution.name}</p><div className="student-certificate-person"><small>AWARDED TO</small><strong>{user.name}</strong></div><div className="student-cert-number"><span>Certificate number</span><strong>{certificate.certificateNumber}</strong></div><div className="student-certificate-dates"><span><small>Issued</small><strong>{certificate.issuedAt ? formatDate(certificate.issuedAt) : 'Not issued'}</strong></span><span><small>Training duration</small><strong>{program?.durationMonths ?? '—'} months</strong></span></div>{certificate.status === 'revoked' && <div className="student-revoked-note"><AlertTriangle size={13}/> This certificate is no longer valid.</div>}<div className="student-certificate-actions"><button className="button button-outline" onClick={() => setDialog(certificate)}><FileCheck2 size={13}/> Preview</button>{certificate.status === 'issued' && <button className="button button-primary" onClick={() => void downloadCertificatePdf(certificate, data)}><Download size={13}/> Download PDF</button>}</div>{certificate.status === 'issued' && <div className="student-verification-link"><Link to={link.replace(window.location.origin, '')} target="_blank" rel="noreferrer"><ExternalLink size={12}/> Public verification link</Link><button onClick={() => void copyLink(certificate)} aria-label="Copy verification link" title="Copy verification link"><Copy size={13}/></button></div>}</article>; })}</div> : <section className="surface-card student-cert-empty"><span><Award size={23}/></span><h2>No certificate records yet</h2><p>{enrollments.some((item) => item.status === 'completed') ? 'Your training is complete. Your center admin can review and approve certificate issuance.' : 'Your center admin will review a certificate after confirming your training completion.'}</p><Link className="text-link" to="/student/training">Review my training <ArrowUpRight size={14}/></Link></section>}
    {dialog && <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget)
        setDialog(null); }}><section className="admin-modal student-certificate-modal" role="dialog" aria-modal="true" aria-labelledby="student-certificate-modal-title"><div className="modal-head"><div><span className="eyebrow">MY CERTIFICATE</span><h2 id="student-certificate-modal-title">Certificate preview</h2></div><button className="icon-button" onClick={() => setDialog(null)} aria-label="Close preview"><X size={18}/></button></div><StudentCertificatePreview certificate={dialog} onPrint={printCertificate}/></section></div>}
  </>;
}
function StudentCertificatePreview({ certificate, onPrint }) {
    const { data } = useDemoData();
    const student = data.users.find((item) => item.id === certificate.studentUserId);
    const enrollment = data.enrollments.find((item) => item.id === certificate.enrollmentId);
    const program = data.programs.find((item) => item.id === enrollment?.programId);
    const [qr, setQr] = useState('');
    const verificationUrl = `${window.location.origin}/verify/${encodeURIComponent(certificate.certificateNumber)}`;
    useEffect(() => { void import('qrcode').then(({ default: QRCode }) => QRCode.toDataURL(verificationUrl, { margin: 1, width: 180 })).then(setQr); }, [verificationUrl]);
    return <>{certificate.status !== 'issued' && <div className="preview-status-note"><AlertTriangle size={14}/> This certificate is {certificate.status} and is not a currently valid credential.</div>}<div className={`student-certificate-preview-paper ${certificate.status !== 'issued' ? 'preview-not-issued' : ''}`}><div className="student-certificate-preview-inner"><div className="student-preview-brand"><span>{data.institution.logoDataUrl ? <img src={data.institution.logoDataUrl} alt="Institution logo"/> : <Award size={19}/>}</span><div><strong>{data.institution.name}</strong><small>OFFICIAL TRAINING CREDENTIAL</small></div>{data.institution.sealDataUrl && <span className="student-preview-seal"><img src={data.institution.sealDataUrl} alt="Official seal"/></span>}<span className="student-preview-status">{certificate.status}</span></div><div className="student-preview-rule"/><span className="student-preview-label">CERTIFICATE OF COMPLETION</span><p>This certificate is presented to</p><h3>{student?.name ?? 'Student'}</h3><span className="student-preview-body">for successful completion of the training program</span><strong className="student-preview-program">{program?.name ?? 'Training program'}</strong><span className="student-preview-duration">{program?.durationMonths ?? '—'} months of training</span><div className="student-preview-footer"><div>{data.institution.signatureDataUrl ? <img src={data.institution.signatureDataUrl} alt="Authorized signature"/> : <span className="signature-line"/>}<small>AUTHORIZED SIGNATURE</small></div><div className="student-preview-cert-number"><small>CERTIFICATE NUMBER</small><strong>{certificate.certificateNumber}</strong><small>{certificate.issuedAt ? formatDate(certificate.issuedAt) : 'Not issued'}</small></div><div className="student-preview-qr">{qr && <img src={qr} alt="Verification QR code"/>}<small>SCAN TO VERIFY</small></div></div></div></div><div className="student-preview-actions"><span><QrCode size={14}/> QR links to public verification</span>{certificate.status === 'issued' && <button className="button button-outline" onClick={onPrint}><Printer size={14}/> Print</button>}</div></>;
}
