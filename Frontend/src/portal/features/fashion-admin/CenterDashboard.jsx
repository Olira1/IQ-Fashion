import { ArrowRight, Award, CircleDollarSign, GraduationCap, UsersRound } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useDemoData } from '../../app/providers/DemoDataProvider';
import { getFinancialSummary, getMonthlySeries } from '../../services/fashionCenterService';
const money = new Intl.NumberFormat('en-ET', { style: 'currency', currency: 'ETB', maximumFractionDigits: 0 });
const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export default function CenterDashboard() {
    const { scopedData: data } = useDemoData();
    const students = data.users.filter((user) => user.role === 'student');
    const finance = getFinancialSummary(data);
    const activeStudents = students.filter((student) => student.status === 'active').length;
    const completed = data.enrollments.filter((enrollment) => enrollment.status === 'completed').length;
    const enrolled = data.enrollments.filter((enrollment) => ['enrolled', 'in_progress'].includes(enrollment.status)).length;
    const issued = data.certificates.filter((certificate) => certificate.status === 'issued').length;
    const pending = data.certificates.filter((certificate) => certificate.status === 'pending').length;
    const paymentSeries = getMonthlySeries(data, 'payments');
    const maxPayment = Math.max(1, ...paymentSeries);
    const stats = [
        { label: 'Total students', value: students.length.toString(), icon: UsersRound, tone: 'orange' },
        { label: 'Active students', value: activeStudents.toString(), icon: UsersRound, tone: 'blue' },
        { label: 'Completed training', value: completed.toString(), icon: GraduationCap, tone: 'green' },
        { label: 'Training programs', value: data.programs.filter((program) => program.status === 'active').length.toString(), icon: GraduationCap, tone: 'violet' },
        { label: 'Currently enrolled', value: enrolled.toString(), icon: UsersRound, tone: 'blue' },
        { label: 'Certificates issued', value: issued.toString(), icon: Award, tone: 'green' },
        { label: 'Pending approvals', value: pending.toString(), icon: Award, tone: 'orange' },
        { label: 'Expected fees', value: money.format(finance.expectedEtb), icon: CircleDollarSign, tone: 'violet' },
        { label: 'Collected payments', value: money.format(finance.collectedEtb), icon: CircleDollarSign, tone: 'green' },
        { label: 'Outstanding balance', value: money.format(finance.outstandingEtb), icon: CircleDollarSign, tone: 'orange' },
    ];
    return <>
    <div className="page-heading"><div><div className="eyebrow">FASHION CENTER</div><h1>Center overview</h1><p>Student progress, daily operations, and financial activity at a glance.</p></div><div className="heading-actions"><Link className="button button-outline" to="/center/reports">View reports <ArrowRight size={14}/></Link><Link className="button button-primary" to="/center/students"><UsersRound size={14}/> Add a student</Link></div></div>
    <div className="metric-grid center-stats">{stats.map(({ label, value, icon: Icon, tone }) => <article className="metric-card" key={label}><div className="metric-top"><span>{label}</span><span className={`metric-icon ${tone}`}><Icon size={17}/></span></div><div className={`metric-value ${value.length > 10 ? 'metric-value-small' : ''}`}>{value}</div><div className="metric-foot"><span className="metric-trend neutral">Live total</span><span>From center records</span></div></article>)}</div>
    <div className="dashboard-grid center-chart-grid"><section className="surface-card center-chart-card"><div className="surface-head"><div><h2>Monthly payment collection</h2><p>Confirmed payments · ETB</p></div><CircleDollarSign size={18} className="head-accent"/></div><MiniBars values={paymentSeries} max={maxPayment}/></section></div>
    <div className="center-quick-links"><Link to="/center/completion"><GraduationCap size={15}/> Review training completions <ArrowRight size={13}/></Link><Link to="/center/certificates"><Award size={15}/> Review certificate requests <ArrowRight size={13}/></Link><Link to="/center/fees"><CircleDollarSign size={15}/> Record a student payment <ArrowRight size={13}/></Link></div>
  </>;
}
function MiniBars({ values, max }) {
    return <div className="mini-chart"><div className="mini-chart-grid"><i /><i /><i /></div><div className="mini-bar-row">{values.map((value, index) => <div className="mini-bar-column" key={index} title={`${months[index]}: ${money.format(value)}`}><div className={`mini-bar ${value ? 'has-value' : ''}`} style={{ height: `${Math.max(value ? 8 : 2, value / max * 100)}%` }}/></div>)}</div><div className="mini-chart-labels">{months.map((month) => <span key={month}>{month}</span>)}</div><div className="mini-chart-total"><span><i /> Monthly collection</span><strong>{money.format(values.reduce((sum, value) => sum + value, 0))}</strong></div></div>;
}
