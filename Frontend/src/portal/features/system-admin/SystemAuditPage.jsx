import { Activity, ArrowDown, CalendarDays, Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useDemoData } from '../../app/providers/DemoDataProvider';
import { formatDate, initials, roleName } from './systemAdminUtils';
export default function SystemAuditPage() {
    const { data } = useDemoData();
    const [query, setQuery] = useState('');
    const [actionFilter, setActionFilter] = useState('all');
    const actions = useMemo(() => [...new Set(data.auditEvents.map((event) => event.action))], [data.auditEvents]);
    const events = useMemo(() => [...data.auditEvents].sort((a, b) => b.occurredAt.localeCompare(a.occurredAt)).filter((event) => {
        const actor = data.users.find((account) => account.id === event.actorUserId);
        const text = `${event.action} ${event.target} ${actor?.name ?? ''}`.toLowerCase();
        return text.includes(query.toLowerCase().trim()) && (actionFilter === 'all' || event.action === actionFilter);
    }), [actionFilter, data.auditEvents, data.users, query]);
    return <>
    <div className="page-heading"><div><div className="eyebrow">PLATFORM ADMINISTRATION</div><h1>Audit log</h1><p>Review account and configuration activity recorded in this demo.</p></div><span className="system-date-chip"><Activity size={14}/> {data.auditEvents.length} events</span></div>
    <div className="audit-notice"><Activity size={15}/><span>Events are written by frontend demo workflows and stored in this browser. This is not a tamper-proof server audit trail.</span></div>
    <section className="surface-card audit-panel"><div className="user-filters audit-filters"><label className="user-search"><Search size={16}/><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search action, target, or user"/></label><label className="select-filter"><CalendarDays size={14}/><select value={actionFilter} onChange={(event) => setActionFilter(event.target.value)} aria-label="Filter audit actions"><option value="all">All activity types</option>{actions.map((action) => <option key={action} value={action}>{action}</option>)}</select><ArrowDown size={13}/></label></div><div className="table-scroll"><table className="data-table audit-table"><thead><tr><th>ACTIVITY</th><th>ACTOR</th><th>TARGET</th><th>DATE & TIME</th></tr></thead><tbody>{events.map((event, index) => { const actor = data.users.find((account) => account.id === event.actorUserId); return <tr key={event.id}><td><div className="audit-action-cell"><span className={`audit-icon audit-tone-${index % 4}`}><Activity size={14}/></span><strong>{event.action}</strong></div></td><td>{actor ? <div className="audit-actor"><span className={`person-avatar avatar-tone-${index % 4}`}>{initials(actor.name)}</span><span><strong>{actor.name}</strong><small>{roleName(actor.role)}</small></span></div> : <span className="unknown-actor">System</span>}</td><td><span className="audit-target">{event.target}</span></td><td><div className="audit-time"><strong>{formatDate(event.occurredAt)}</strong><small>{new Date(event.occurredAt).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}</small></div></td></tr>; })}</tbody></table>{events.length === 0 && <div className="users-empty"><Search size={20}/><strong>No matching activity.</strong><span>Try another search or activity type.</span></div>}</div><div className="audit-table-foot">Showing {events.length} of {data.auditEvents.length} recorded events</div></section>
  </>;
}
