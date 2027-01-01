import { Check, GraduationCap, RotateCcw, Search, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { apiRequest } from '../../services/apiClient';
import { useAdminWorkspace } from '../../hooks/useAdminWorkspace';
import { formatDate } from '../system-admin/systemAdminUtils';

export default function TrainingCompletionPage() {
  const { data, loading, error: loadError, reload } = useAdminWorkspace();
  const [filter, setFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState('');
  const records = useMemo(() => data.enrollments.filter((item) => (filter === 'all' || item.status === filter) && `${item.studentName} ${item.programName} ${item.batchName || ''}`.toLowerCase().includes(search.trim().toLowerCase())).sort((a, b) => String(b.expectedCompletionAt).localeCompare(String(a.expectedCompletionAt))), [data.enrollments, filter, search]);

  async function setStatus(enrollment, status) {
    setBusyId(enrollment.id); setError('');
    try {
      await apiRequest(status === 'reopen' ? `/api/v1/portal/enrollments/${enrollment.id}/reopen` : `/api/v1/portal/enrollments/${enrollment.id}/status`, { method: status === 'reopen' ? 'POST' : 'PATCH', body: status === 'reopen' ? {} : { status } });
      setNotice(status === 'reopen' ? `${enrollment.studentName}’s enrollment was reopened.` : `${enrollment.studentName}’s completion was recorded.`);
      await reload();
    } catch (requestError) { setError(requestError.message); }
    finally { setBusyId(''); }
  }

  return <>
    <div className="page-heading"><div><div className="eyebrow">FASHION CENTER</div><h1>Training completion</h1><p>Confirm and reopen enrollment completion records.</p></div></div>
    {(notice || error || loadError) && <div className={`inline-notice ${(error || loadError) ? 'notice-error' : ''}`}><span>{error || loadError ? '!' : <Check size={14}/>}</span>{error || loadError || notice}<button onClick={() => { setNotice(''); setError(''); }} aria-label="Dismiss message"><X size={14}/></button></div>}
    <div className="user-stat-row"><div className="user-stat"><span className="user-stat-icon user-stat-tone-0"><GraduationCap size={16}/></span><span><small>Total enrollments</small><strong>{data.enrollments.length}</strong></span></div><div className="user-stat"><span className="user-stat-icon user-stat-tone-1"><Check size={16}/></span><span><small>Completed</small><strong>{data.enrollments.filter((item) => item.status === 'completed').length}</strong></span></div><div className="user-stat"><span className="user-stat-icon user-stat-tone-2"><GraduationCap size={16}/></span><span><small>In progress</small><strong>{data.enrollments.filter((item) => item.status === 'in_progress').length}</strong></span></div><div className="user-stat"><span className="user-stat-icon user-stat-tone-3"><GraduationCap size={16}/></span><span><small>Enrolled</small><strong>{data.enrollments.filter((item) => item.status === 'enrolled').length}</strong></span></div></div>
    <section className="surface-card users-panel"><div className="users-panel-head"><h2>Enrollment records <span>{records.length}</span></h2><p>Completion updates are written to the center database and audit log.</p></div><div className="user-filters"><label className="user-search"><Search size={15}/><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search student, program, or batch"/></label><label className="select-filter"><select value={filter} onChange={(event) => setFilter(event.target.value)} aria-label="Filter enrollments"><option value="all">All statuses</option><option value="enrolled">Enrolled</option><option value="in_progress">In progress</option><option value="paused">Paused</option><option value="completed">Completed</option></select></label></div>{loading ? <div className="users-empty">Loading enrollment records…</div> : <div className="table-scroll"><table className="data-table"><thead><tr><th>STUDENT</th><th>PROGRAM</th><th>BATCH</th><th>STARTED</th><th>EXPECTED</th><th>STATUS</th><th>ACTION</th></tr></thead><tbody>{records.map((item) => <tr key={item.id}><td>{item.studentName}</td><td>{item.programName}</td><td>{item.batchName || '—'}</td><td>{formatDate(item.startedAt)}</td><td>{formatDate(item.expectedCompletionAt)}</td><td><span className={`status-badge ${item.status === 'completed' ? 'status-active' : item.status === 'paused' ? 'status-inactive' : 'status-progress'}`}><i/> {item.status.replace('_', ' ')}</span></td><td>{item.status === 'completed' ? <button className="button button-outline" disabled={busyId === item.id} onClick={() => setStatus(item, 'reopen')}><RotateCcw size={13}/> Reopen</button> : <button className="button button-primary" disabled={busyId === item.id} onClick={() => setStatus(item, 'completed')}><Check size={13}/> Confirm complete</button>}</td></tr>)}{records.length === 0 && <tr><td colSpan="7"><div className="users-empty">No enrollment records match.</div></td></tr>}</tbody></table></div>}</section>
  </>;
}
