import { AlertTriangle, Check, ChevronDown, Clock3, GraduationCap, Search, UserCheck, UserRoundX, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useAuth } from '../../app/providers/AuthProvider';
import { useDemoData } from '../../app/providers/DemoDataProvider';
import { appendSystemAudit, formatDate, initials } from '../system-admin/systemAdminUtils';
export default function TrainingCompletionPage() {
    const { user: actor } = useAuth();
    const { data, scopedData, updateData } = useDemoData();
    const [query, setQuery] = useState('');
    const [programFilter, setProgramFilter] = useState('all');
    const [statusFilter, setStatusFilter] = useState('review');
    const [dialog, setDialog] = useState(null);
    const [notice, setNotice] = useState('');
    const scopeActive = scopedData.enrollments.length !== data.enrollments.length;
    const scopedStudentNames = scopedData.users.filter((item) => item.role === 'student').map((item) => item.name);
    const history = [...data.auditEvents].filter((event) => (event.action.toLowerCase().includes('completion') || event.action.toLowerCase().includes('training status')) && (!scopeActive || scopedStudentNames.some((name) => event.target.includes(name)))).slice(0, 8);
    const rows = useMemo(() => scopedData.enrollments.filter((enrollment) => {
        const student = scopedData.users.find((item) => item.id === enrollment.studentUserId);
        const program = data.programs.find((item) => item.id === enrollment.programId);
        const searchText = `${student?.name ?? ''} ${student?.studentId ?? ''} ${program?.name ?? ''}`.toLowerCase();
        const matchesStatus = statusFilter === 'all' || (statusFilter === 'review' ? enrollment.status !== 'completed' : enrollment.status === statusFilter);
        return searchText.includes(query.toLowerCase().trim()) && (programFilter === 'all' || enrollment.programId === programFilter) && matchesStatus;
    }).sort((a, b) => a.expectedCompletionAt.localeCompare(b.expectedCompletionAt)), [data.programs, scopedData.enrollments, scopedData.users, programFilter, query, statusFilter]);
    const completedCount = scopedData.enrollments.filter((item) => item.status === 'completed').length;
    const reviewCount = scopedData.enrollments.filter((item) => item.status !== 'completed').length;
    function confirmCompletion(event) {
        event.preventDefault();
        if (!actor || !dialog)
            return;
        const form = new FormData(event.currentTarget);
        const confirmed = form.get('confirmRequirements') === 'on';
        if (!confirmed)
            return;
        const enrollment = dialog.enrollment;
        const student = data.users.find((item) => item.id === enrollment.studentUserId);
        const program = data.programs.find((item) => item.id === enrollment.programId);
        const updated = { ...enrollment, status: 'completed', completedAt: new Date().toISOString(), completionConfirmedBy: actor.id };
        const next = { ...data, enrollments: data.enrollments.map((item) => item.id === enrollment.id ? updated : item) };
        updateData({ ...next, auditEvents: appendSystemAudit(next, actor, 'Confirmed training completion', `${student?.name ?? 'Student'} · ${program?.name ?? 'Program'}`) });
        setNotice(`${student?.name ?? 'Student'} was marked as completed. A certificate can now be reviewed.`);
        setDialog(null);
    }
    function reopen(enrollment) {
        if (!actor)
            return;
        const student = data.users.find((item) => item.id === enrollment.studentUserId);
        const program = data.programs.find((item) => item.id === enrollment.programId);
        const rest = { ...enrollment };
        delete rest.completedAt;
        delete rest.completionConfirmedBy;
        const next = { ...data, enrollments: data.enrollments.map((item) => item.id === enrollment.id ? { ...rest, status: 'in_progress' } : item) };
        updateData({ ...next, auditEvents: appendSystemAudit(next, actor, 'Reopened training completion', `${student?.name ?? 'Student'} · ${program?.name ?? 'Program'}`) });
        setNotice(`${student?.name ?? 'Student'}’s completion was reopened for review.`);
        setDialog(null);
    }
    return <>
    <div className="page-heading"><div><div className="eyebrow">FASHION CENTER</div><h1>Training completion</h1><p>Review progress and explicitly confirm when a student has fulfilled requirements.</p></div></div>
    <div className="completion-policy"><AlertTriangle size={16}/><span><strong>Completion is an admin decision.</strong> Expected end dates never automatically mark a student complete.</span></div>
    {notice && <div className="inline-notice"><span><Check size={14}/></span>{notice}<button onClick={() => setNotice('')} aria-label="Dismiss notification">×</button></div>}
    <div className="user-stat-row"><div className="user-stat"><span className="user-stat-icon user-stat-tone-0"><Clock3 size={16}/></span><span><small>Awaiting review</small><strong>{reviewCount}</strong></span></div><div className="user-stat"><span className="user-stat-icon user-stat-tone-3"><UserCheck size={16}/></span><span><small>Admin confirmed</small><strong>{completedCount}</strong></span></div><div className="user-stat"><span className="user-stat-icon user-stat-tone-1"><GraduationCap size={16}/></span><span><small>Certificate reviews</small><strong>{scopedData.certificates.filter((item) => item.status === 'pending').length}</strong></span></div><div className="user-stat"><span className="user-stat-icon user-stat-tone-2"><Clock3 size={16}/></span><span><small>Completion events</small><strong>{history.length}</strong></span></div></div>
    <section className="surface-card users-panel"><div className="users-panel-head"><h2>Training records <span>{rows.length}</span></h2><p>Confirm each student after checking the center’s training requirements.</p></div><div className="user-filters"><label className="user-search"><Search size={15}/><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search student or program"/></label><label className="select-filter"><ChevronDown size={13}/><select value={programFilter} onChange={(event) => setProgramFilter(event.target.value)} aria-label="Filter by program"><option value="all">All programs</option>{data.programs.map((program) => <option key={program.id} value={program.id}>{program.name}</option>)}</select></label><label className="select-filter"><ChevronDown size={13}/><select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} aria-label="Filter by status"><option value="review">Awaiting review</option><option value="completed">Completed</option><option value="all">All records</option><option value="in_progress">In progress</option><option value="enrolled">Enrolled</option><option value="paused">Paused</option></select></label></div><div className="table-scroll"><table className="data-table completion-table"><thead><tr><th>STUDENT</th><th>PROGRAM</th><th>EXPECTED END</th><th>TRAINING STATUS</th><th>COMPLETION CONFIRMATION</th><th>ACTION</th></tr></thead><tbody>{rows.map((enrollment, index) => { const student = data.users.find((item) => item.id === enrollment.studentUserId); const program = data.programs.find((item) => item.id === enrollment.programId); return <tr key={enrollment.id}><td><div className="person-cell"><span className={`person-avatar avatar-tone-${index % 4}`}>{initials(student?.name ?? '?')}</span><span><strong>{student?.name ?? 'Student'}</strong><small>{student?.studentId ?? ''}</small></span></div></td><td>{program?.name ?? 'Program'}</td><td>{formatDate(enrollment.expectedCompletionAt)}</td><td><span className={`status-badge ${enrollment.status === 'completed' ? 'status-active' : enrollment.status === 'paused' ? 'status-inactive' : 'status-progress'}`}><i /> {enrollment.status.replace('_', ' ')}</span></td><td>{enrollment.completedAt ? <div className="confirmed-cell"><Check size={13}/><span>{formatDate(enrollment.completedAt)}<small>Confirmed by {data.users.find((item) => item.id === enrollment.completionConfirmedBy)?.name ?? 'Center admin'}</small></span></div> : <span className="not-confirmed">Not confirmed</span>}</td><td>{enrollment.status === 'completed' ? <button className="small-text-action reopen-action" onClick={() => setDialog({ kind: 'reopen', enrollment })}><UserRoundX size={13}/> Reopen</button> : <button className="small-text-action" onClick={() => setDialog({ kind: 'complete', enrollment })}><UserCheck size={13}/> Confirm complete</button>}</td></tr>; })}</tbody></table>{rows.length === 0 && <div className="users-empty"><Search size={20}/><strong>No training records match.</strong><span>Adjust the filters to see more records.</span></div>}</div></section>
    <section className="surface-card completion-history"><div className="surface-head"><div><h2>Completion history</h2><p>Recent completion confirmations and reopened records.</p></div><Clock3 size={18} className="head-accent"/></div>{history.length ? <div className="completion-history-list">{history.map((event) => { const actorUser = data.users.find((item) => item.id === event.actorUserId); return <div key={event.id}><span className="history-check"><Check size={13}/></span><span><strong>{event.action}</strong><small>{event.target} · {actorUser?.name ?? 'Center Admin'}</small></span><time>{formatDate(event.occurredAt)}</time></div>; })}</div> : <div className="empty-state"><span>No completion history recorded yet.</span><small>Admin completion actions will appear here.</small></div>}</section>
    {dialog && <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget)
        setDialog(null); }}><section className="admin-modal" role="dialog" aria-modal="true" aria-labelledby="completion-modal-title"><div className="modal-head"><div><span className="eyebrow">COMPLETION REVIEW</span><h2 id="completion-modal-title">{dialog.kind === 'complete' ? 'Confirm training completion' : 'Reopen completion record'}</h2></div><button className="icon-button" onClick={() => setDialog(null)} aria-label="Close dialog"><X size={18}/></button></div>{dialog.kind === 'complete' ? <form className="account-form" onSubmit={confirmCompletion}><div className="completion-review-summary"><strong>{data.users.find((item) => item.id === dialog.enrollment.studentUserId)?.name}</strong><span>{data.programs.find((item) => item.id === dialog.enrollment.programId)?.name}</span><small>Expected completion: {formatDate(dialog.enrollment.expectedCompletionAt)}</small></div><div className="completion-confirm-check"><label><input type="checkbox" name="confirmRequirements" required/> I confirm that this student fulfilled the training requirements.</label></div><div className="form-help"><GraduationCap size={14}/> This explicit confirmation is required before certificate review. The expected end date alone is not enough.</div><div className="modal-actions"><button type="button" className="button button-outline" onClick={() => setDialog(null)}>Cancel</button><button className="button button-primary" type="submit">Confirm completion</button></div></form> : <div className="account-form"><div className="completion-review-summary"><strong>{data.users.find((item) => item.id === dialog.enrollment.studentUserId)?.name}</strong><span>{data.programs.find((item) => item.id === dialog.enrollment.programId)?.name}</span><small>Reopening removes the current completion confirmation and pauses certificate eligibility.</small></div><div className="modal-actions"><button className="button button-outline" onClick={() => setDialog(null)}>Keep completed</button><button className="button button-primary" onClick={() => reopen(dialog.enrollment)}>Reopen record</button></div></div>}</section></div>}
  </>;
}
