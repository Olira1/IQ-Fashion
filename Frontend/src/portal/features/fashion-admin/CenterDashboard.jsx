import { ArrowRight, Award, CircleDollarSign, GraduationCap, UsersRound } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAdminWorkspace } from '../../hooks/useAdminWorkspace';

const money = new Intl.NumberFormat('en-ET', { style: 'currency', currency: 'ETB', maximumFractionDigits: 0 });
const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export default function CenterDashboard() {
  const { data, loading, error } = useAdminWorkspace();
  const stats = data.reports;
  const series = Array(12).fill(0);
  data.payments.filter((row) => row.status === 'confirmed').forEach((row) => { if (row.paidAt) series[new Date(row.paidAt).getMonth()] += Number(row.amountEtb); });
  const max = Math.max(1, ...series);
  const cards = [
    ['Total students', stats?.students ?? 0, UsersRound, 'blue', '/center/students'],
    ['Active enrollments', stats?.enrollments?.active ?? 0, UsersRound, 'blue', '/center/students'],
    ['Completed training', stats?.enrollments?.completed ?? 0, GraduationCap, 'green', '/center/completion'],
    ['Training programs', data.programs.filter((row) => row.status === 'active').length, GraduationCap, 'violet', '/center/programs'],
    ['Certificates issued', stats?.certificates?.issued ?? 0, Award, 'green', '/center/certificates'],
    ['Expected fees', money.format(data.fees.reduce((sum, row) => sum + row.expectedEtb, 0)), CircleDollarSign, 'violet', '/center/fees'],
    ['Collected payments', money.format(stats?.financials?.collectedEtb ?? 0), CircleDollarSign, 'green', '/center/fees'],
    ['Outstanding balance', money.format(stats?.financials?.outstandingEtb ?? 0), CircleDollarSign, 'orange', '/center/fees'],
  ];
  return <>
    <div className="page-heading"><div><div className="eyebrow">FASHION CENTER</div><h1>Center overview</h1><p>Student progress and financial activity loaded from the backend.</p></div><div className="heading-actions"><Link className="button button-outline" to="/center/reports">View reports <ArrowRight size={14}/></Link><Link className="button button-primary" to="/center/students"><UsersRound size={14}/> Add a student</Link></div></div>
    {error && <div className="form-error">{error}</div>}
    <div className="metric-grid center-stats">{cards.map(([label, value, Icon, tone, to]) => <Link className="metric-card metric-card-link" key={label} to={to}><div className="metric-top"><span>{label}</span><span className={`metric-icon ${tone}`}><Icon size={17}/></span></div><div className="metric-value">{loading ? '—' : value}</div><div className="metric-foot"><span>Backend data</span><span>View details <ArrowRight size={12}/></span></div></Link>)}</div>
    <section className="surface-card center-chart-card"><div className="surface-head"><div><h2>Monthly payment collection</h2><p>Confirmed payment records currently loaded from the backend · ETB</p></div><CircleDollarSign size={18} className="head-accent"/></div><div className="mini-chart"><div className="mini-bar-row">{series.map((amount, index) => <div className="mini-bar-column" key={index} title={`${months[index]}: ${money.format(amount)}`}><div className={`mini-bar ${amount ? 'has-value' : ''}`} style={{ height: `${Math.max(amount ? 8 : 2, amount / max * 100)}%` }}/></div>)}</div><div className="mini-chart-labels">{months.map((month) => <span key={month}>{month}</span>)}</div></div></section>
  </>;
}
