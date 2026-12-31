import { ArrowRight, Award, BookOpen, CalendarDays, CircleDollarSign, GraduationCap, ReceiptText } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../app/providers/AuthProvider';
import { useDemoData } from '../../app/providers/DemoDataProvider';
import { getEnrollmentFinance } from '../../services/fashionCenterService';
import { formatDate } from '../system-admin/systemAdminUtils';
const money = new Intl.NumberFormat('en-ET', { style: 'currency', currency: 'ETB', maximumFractionDigits: 0 });
export default function StudentDashboard() {
    const { user } = useAuth();
    const { data } = useDemoData();
    if (!user)
        return null;
    const enrollments = data.enrollments.filter((item) => item.studentUserId === user.id);
    const current = enrollments.find((item) => item.status !== 'completed') ?? enrollments[0];
    const currentProgram = current ? data.programs.find((item) => item.id === current.programId) : undefined;
    const certificates = data.certificates.filter((item) => item.studentUserId === user.id);
    const issuedCertificate = certificates.find((item) => item.status === 'issued');
    const pendingCertificate = certificates.find((item) => item.status === 'pending');
    const revokedCertificate = certificates.find((item) => item.status === 'revoked');
    const certificateStatus = issuedCertificate ? 'Certificate issued' : revokedCertificate ? 'Certificate revoked' : pendingCertificate || enrollments.some((item) => item.status === 'completed') ? 'Pending approval' : 'Not yet eligible';
    const finances = enrollments.map((item) => getEnrollmentFinance(data, item.id));
    const expected = finances.reduce((sum, item) => sum + item.netFeeEtb, 0);
    const paid = finances.reduce((sum, item) => sum + item.confirmedPaymentsEtb, 0);
    const outstanding = finances.reduce((sum, item) => sum + item.outstandingEtb, 0);
    const recentPayments = data.payments.filter((item) => item.studentUserId === user.id).sort((a, b) => b.paidAt.localeCompare(a.paidAt)).slice(0, 3);
    const stats = [
        { label: 'Current program', value: currentProgram?.name ?? 'Not enrolled', detail: current ? current.status.replace('_', ' ') : 'Ask your center admin to enroll you', icon: BookOpen, tone: 'orange' },
        { label: 'Training status', value: current?.status.replace('_', ' ') ?? 'Not enrolled', detail: currentProgram ? `${currentProgram.durationMonths} month program` : 'No active training record', icon: GraduationCap, tone: 'blue' },
        { label: 'Certificate status', value: certificateStatus, detail: issuedCertificate?.certificateNumber ?? pendingCertificate?.certificateNumber ?? 'Based on your training record', icon: Award, tone: certificateStatus === 'Certificate issued' ? 'green' : 'violet' },
        { label: 'Remaining balance', value: money.format(outstanding), detail: `${money.format(paid)} paid of ${money.format(expected)}`, icon: CircleDollarSign, tone: 'orange' },
    ];
    return <>
    <div className="student-welcome"><div className="student-welcome-copy"><span className="eyebrow">STUDENT PORTAL</span><h1>Welcome back, {user.name.split(' ')[0]}.</h1><p>Your training, payments, and certificates in one place.</p></div><div className="student-welcome-profile">{user.profileImageDataUrl ? <img src={user.profileImageDataUrl} alt=""/> : <span>{user.name.split(' ').map((part) => part[0]).slice(0, 2).join('')}</span>}<div><strong>{user.name}</strong><small>{user.studentId ?? 'Student account'}</small></div></div></div>
    <div className="student-overview-grid">{stats.map(({ label, value, detail, icon: Icon, tone }) => <article className="surface-card student-overview-card" key={label}><div className="student-overview-top"><span>{label}</span><span className={`metric-icon ${tone}`}><Icon size={17}/></span></div><strong className="student-overview-value">{value}</strong><small>{detail}</small></article>)}</div>
    <div className="student-main-grid"><section className="surface-card student-current-card"><div className="surface-head"><div><h2>My training</h2><p>Your most recent enrollment.</p></div><Link className="text-link no-top-margin" to="/student/training">All training <ArrowRight size={14}/></Link></div>{current && currentProgram ? <div className="student-training-summary"><div className="student-training-icon"><BookOpen size={20}/></div><div className="student-training-detail"><span className="eyebrow">TRAINING PROGRAM</span><h3>{currentProgram.name}</h3><div className="student-training-badges"><span className={`status-badge ${current.status === 'completed' ? 'status-active' : current.status === 'paused' ? 'status-inactive' : 'status-progress'}`}><i /> {current.status.replace('_', ' ')}</span><span>{currentProgram.durationMonths} months</span></div></div><div className="student-date-block"><CalendarDays size={15}/><span><small>Expected completion</small><strong>{formatDate(current.expectedCompletionAt)}</strong></span></div><div className="student-confirmation-note">{current.status === 'completed' ? 'Completion was confirmed by your center admin.' : 'Your center admin will confirm completion after reviewing requirements.'}</div></div> : <div className="student-empty"><BookOpen size={20}/><strong>No training enrollment yet</strong><span>Contact your training center to confirm your enrollment.</span></div>}</section><section className="surface-card student-next-card"><span className="student-next-icon"><Award size={18}/></span><span className="eyebrow">CERTIFICATE</span><h2>{certificateStatus}</h2><p>{issuedCertificate ? `Your certificate ${issuedCertificate.certificateNumber} is ready to view.` : pendingCertificate ? 'Your training center is reviewing your certificate request.' : revokedCertificate ? 'A previous certificate record was revoked. Contact your training center for details.' : enrollments.some((item) => item.status === 'completed') ? 'Your training is marked complete and can be reviewed by your center.' : 'Complete your training first. Your center admin will then review your eligibility.'}</p><Link className="button button-outline" to="/student/certificates">View certificates <ArrowRight size={14}/></Link></section></div>
    <div className="student-bottom-grid student-bottom-single"><section className="surface-card student-payments-card"><div className="surface-head"><div><h2>Recent payments</h2><p>Your latest recorded transactions.</p></div><Link className="text-link no-top-margin" to="/student/fees">Payment history <ArrowRight size={14}/></Link></div>{recentPayments.length ? <div className="student-payment-list">{recentPayments.map((payment) => { const enrollment = data.enrollments.find((item) => item.id === payment.enrollmentId); const program = data.programs.find((item) => item.id === enrollment?.programId); return <div className="student-payment-row" key={payment.id}><span className="student-payment-icon"><ReceiptText size={16}/></span><div><strong>{money.format(payment.amountEtb)}</strong><small>{program?.name ?? 'Training fee'} · {formatDate(payment.paidAt)}</small></div><span className={`status-badge ${payment.status === 'confirmed' ? 'status-active' : 'status-inactive'}`}><i /> {payment.status}</span></div>; })}</div> : <div className="student-empty compact-empty"><ReceiptText size={18}/><strong>No payments recorded</strong><span>Payment records will appear after your center enters them.</span></div>}</section></div>
  </>;
}
