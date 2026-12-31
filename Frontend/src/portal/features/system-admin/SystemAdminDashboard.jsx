import { ArrowUpRight, Clock3, UserCheck, UsersRound } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../app/providers/AuthProvider';
import { useDemoData } from '../../app/providers/DemoDataProvider';
import { getAdminBatchCollections } from '../../services/fashionCenterService';
import { initials, roleName } from './systemAdminUtils';
export default function SystemAdminDashboard() {
    const { user } = useAuth();
    const { scopedData: data } = useDemoData();
    if (!user)
        return null;
    const fashionAdmins = data.users.filter((account) => account.role === 'admin');
    const students = data.users.filter((account) => account.role === 'student');
    const cards = [
        { label: 'Total accounts', value: data.users.length, detail: 'All registered users', icon: UsersRound, tone: 'orange' },
        { label: 'Admins', value: fashionAdmins.length, detail: 'Center administrators', icon: UserCheck, tone: 'blue' },
        { label: 'Student accounts', value: students.length, detail: 'Registered learners', icon: UsersRound, tone: 'green' },
    ];
    const newest = [...data.users].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 5);
    const adminBatchCollections = getAdminBatchCollections(data);
    return <>
    <div className="page-heading"><div><div className="eyebrow">PLATFORM ADMINISTRATION</div><h1>System overview</h1><p>Monitor administrator accounts and center activity at a glance.</p></div><div className="heading-actions"><span className="system-date-chip"><Clock3 size={14}/> {new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}</span><Link className="button button-primary" to="/system/users"><UsersRound size={15}/> Manage users</Link></div></div>
    <div className="metric-grid">{cards.map(({ label, value, detail, icon: Icon, tone }) => <article className="metric-card" key={label}><div className="metric-top"><span>{label}</span><span className={`metric-icon ${tone}`}><Icon size={18}/></span></div><div className="metric-value">{value}</div><div className="metric-foot"><span className="metric-trend neutral"><ArrowUpRight size={13}/> Platform</span><span>{detail}</span></div></article>)}</div>
    <section className="surface-card table-card new-users-card system-recent-accounts"><div className="surface-head"><div><h2>Recently added accounts</h2><p>New users registered on the platform.</p></div><Link className="text-link no-top-margin" to="/system/users">View all <ArrowUpRight size={14}/></Link></div><div className="new-account-list">{newest.map((account, index) => <div className="new-account-row" key={account.id}><span className={`person-avatar avatar-tone-${index % 4}`}>{initials(account.name)}</span><div><strong>{account.name}</strong><small>{roleName(account.role)}</small></div><span className={`mini-status ${account.status}`}>{account.status}</span></div>)}</div></section>
    <section className="surface-card table-card admin-batch-collections"><div className="surface-head"><div><h2>Collections by Admin and batch</h2><p>Confirmed and reversed payments are grouped by the admin who recorded them and the student's batch.</p></div></div>{adminBatchCollections.length ? <div className="table-scroll"><table className="data-table"><thead><tr><th>ADMIN</th><th>BATCH / INTAKE</th><th>CONFIRMED COLLECTION</th><th>REVERSED</th><th>PAYMENT RECORDS</th></tr></thead><tbody>{adminBatchCollections.map((row) => <tr key={`${row.fashionAdminUserId}-${row.batchName}`}><td>{row.fashionAdminName}</td><td>{row.batchName}</td><td><strong className="table-primary-text">ETB {row.confirmedEtb.toLocaleString('en-ET')}</strong></td><td>{row.reversedEtb ? `ETB ${row.reversedEtb.toLocaleString('en-ET')}` : 'ETB 0'}</td><td>{row.paymentCount}</td></tr>)}</tbody></table></div> : <div className="empty-state"><span>No Admin or batch collection records yet.</span></div>}</section>
  </>;
}
