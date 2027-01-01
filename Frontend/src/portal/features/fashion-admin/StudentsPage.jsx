import { Check, ChevronDown, Eye, Pencil, Plus, Search, UserRound, UserRoundX, UsersRound, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { apiRequest } from '../../services/apiClient';
import { useAdminWorkspace } from '../../hooks/useAdminWorkspace';
import { formatDate, initials } from '../system-admin/systemAdminUtils';

export default function StudentsPage() {
  const { data, loading, error: loadError, reload } = useAdminWorkspace();
  const [search, setSearch] = useState('');
  const [programFilter, setProgramFilter] = useState('all');
  const [trainingFilter, setTrainingFilter] = useState('all');
  const [accountFilter, setAccountFilter] = useState('all');
  const [dialog, setDialog] = useState(null);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const enrollmentsByStudent = useMemo(() => new Map(data.students.map((student) => [student.id, data.enrollments.filter((item) => item.studentId === student.id).sort((a, b) => String(b.startedAt).localeCompare(String(a.startedAt)))])), [data.enrollments, data.students]);
  const filtered = useMemo(() => data.students.filter((student) => {
    const records = enrollmentsByStudent.get(student.id) || [];
    const text = `${student.name} ${student.email} ${student.phone || ''} ${student.studentId || ''}`.toLowerCase();
    return text.includes(search.trim().toLowerCase())
      && (programFilter === 'all' || records.some((item) => item.programId === programFilter))
      && (trainingFilter === 'all' || records.some((item) => item.status === trainingFilter))
      && (accountFilter === 'all' || student.status === accountFilter);
  }).sort((a, b) => a.name.localeCompare(b.name)), [accountFilter, data.students, enrollmentsByStudent, programFilter, search, trainingFilter]);

  async function saveStudent(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const body = { fullName: String(form.get('fullName')).trim(), email: String(form.get('email')).trim().toLowerCase(), phone: String(form.get('phone')).trim(), studentId: String(form.get('studentId')).trim() };
    if (dialog.kind === 'create') {
      body.password = String(form.get('password'));
    }
    setSaving(true); setError('');
    try {
      if (dialog.kind === 'create') {
        await apiRequest('/api/v1/portal/students', { method: 'POST', body });
        setNotice(`Student account for ${body.fullName} was created.`);
      } else {
        await apiRequest(`/api/v1/portal/students/${dialog.student.id}`, { method: 'PATCH', body });
        setNotice(`${body.fullName}’s student record was updated.`);
      }
      setDialog(null);
      await reload();
    } catch (requestError) { setError(requestError.message); }
    finally { setSaving(false); }
  }

  async function toggleStatus(student) {
    const status = student.status === 'active' ? 'inactive' : 'active';
    if (!window.confirm(`${status === 'active' ? 'Activate' : 'Deactivate'} ${student.name}’s account?`)) return;
    try {
      await apiRequest(`/api/v1/portal/students/${student.id}/status`, { method: 'PATCH', body: { status } });
      setNotice(`${student.name}’s account is now ${status}.`);
      await reload();
    } catch (requestError) { setError(requestError.message); }
  }

  const activeCount = data.students.filter((student) => student.status === 'active').length;
  const activeEnrollments = data.enrollments.filter((item) => ['enrolled', 'in_progress'].includes(item.status)).length;
  const completedEnrollments = data.enrollments.filter((item) => item.status === 'completed').length;

  return <>
    <div className="page-heading"><div><div className="eyebrow">FASHION CENTER</div><h1>Students</h1><p>Student accounts and training records from your center.</p></div><button className="button button-primary" onClick={() => { setDialog({ kind: 'create' }); setError(''); }}><Plus size={15}/> Register student</button></div>
    {(notice || error || loadError) && <div className={`inline-notice ${(error || loadError) ? 'notice-error' : ''}`}><span>{error || loadError ? '!' : <Check size={14}/>}</span>{error || loadError || notice}<button onClick={() => { setNotice(''); setError(''); }} aria-label="Dismiss message"><X size={14}/></button></div>}
    <div className="user-stat-row"><div className="user-stat"><span className="user-stat-icon user-stat-tone-0"><UsersRound size={16}/></span><span><small>Students</small><strong>{data.students.length}</strong></span></div><div className="user-stat"><span className="user-stat-icon user-stat-tone-3"><Check size={16}/></span><span><small>Active accounts</small><strong>{activeCount}</strong></span></div><div className="user-stat"><span className="user-stat-icon user-stat-tone-1"><UserRound size={16}/></span><span><small>Active training</small><strong>{activeEnrollments}</strong></span></div><div className="user-stat"><span className="user-stat-icon user-stat-tone-2"><Check size={16}/></span><span><small>Completed training</small><strong>{completedEnrollments}</strong></span></div></div>
    <section className="surface-card users-panel"><div className="users-panel-head"><h2>Student records <span>{filtered.length}</span></h2><p>Training enrollment is managed from Training programs.</p></div><div className="user-filters"><label className="user-search"><Search size={16}/><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search name, student ID, email, or phone"/></label><label className="select-filter"><ChevronDown size={13}/><select value={programFilter} onChange={(event) => setProgramFilter(event.target.value)} aria-label="Filter by program"><option value="all">All programs</option>{data.programs.map((program) => <option key={program.id} value={program.id}>{program.name}</option>)}</select></label><label className="select-filter"><ChevronDown size={13}/><select value={trainingFilter} onChange={(event) => setTrainingFilter(event.target.value)} aria-label="Filter by training status"><option value="all">All training statuses</option><option value="enrolled">Enrolled</option><option value="in_progress">In progress</option><option value="completed">Completed</option><option value="paused">Paused</option></select></label><label className="select-filter"><ChevronDown size={13}/><select value={accountFilter} onChange={(event) => setAccountFilter(event.target.value)} aria-label="Filter by account status"><option value="all">Any account status</option><option value="active">Active</option><option value="inactive">Inactive</option></select></label></div>
      {loading ? <div className="users-empty">Loading student records…</div> : <div className="table-scroll"><table className="data-table users-table"><thead><tr><th>STUDENT</th><th>PROGRAM</th><th>TRAINING STATUS</th><th>REGISTERED</th><th>ACCOUNT</th><th>ACTIONS</th></tr></thead><tbody>{filtered.map((student, index) => { const enrollment = (enrollmentsByStudent.get(student.id) || [])[0]; return <tr key={student.id}><td><div className="person-cell"><span className={`person-avatar avatar-tone-${index % 4}`}>{initials(student.name)}</span><span><strong>{student.name}</strong><small>{student.studentId || 'No student ID'} · {student.email}</small></span></div></td><td>{enrollment?.programName || 'Not enrolled'}</td><td>{enrollment ? <span className={`status-badge ${enrollment.status === 'completed' ? 'status-active' : enrollment.status === 'paused' ? 'status-inactive' : 'status-progress'}`}><i/> {enrollment.status.replace('_', ' ')}</span> : <span className="status-badge status-inactive">No program</span>}</td><td>{formatDate(student.createdAt)}</td><td><span className={`status-badge ${student.status === 'active' ? 'status-active' : 'status-inactive'}`}><i/> {student.status}</span></td><td><div className="account-actions"><button className="table-action" onClick={() => setDialog({ kind: 'view', student })} aria-label={`View ${student.name}`}><Eye size={14}/></button><button className="table-action" onClick={() => { setDialog({ kind: 'edit', student }); setError(''); }} aria-label={`Edit ${student.name}`}><Pencil size={14}/></button><button className="table-action" onClick={() => toggleStatus(student)} aria-label={`${student.status === 'active' ? 'Deactivate' : 'Activate'} ${student.name}`}>{student.status === 'active' ? <UserRoundX size={14}/> : <Check size={14}/>}</button></div></td></tr>; })}{filtered.length === 0 && <tr><td colSpan="6"><div className="users-empty">No students match these filters.</div></td></tr>}</tbody></table></div>}
    </section>
    {dialog && <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget && !saving) setDialog(null); }}><section className="admin-modal student-modal" role="dialog" aria-modal="true" aria-labelledby="student-modal-title"><div className="modal-head"><div><span className="eyebrow">STUDENT RECORD</span><h2 id="student-modal-title">{dialog.kind === 'create' ? 'Register a student' : dialog.kind === 'edit' ? 'Edit student' : 'Student profile'}</h2></div><button className="icon-button" onClick={() => setDialog(null)} aria-label="Close dialog"><X size={18}/></button></div>{dialog.kind === 'view' ? <StudentSummary student={dialog.student} enrollments={enrollmentsByStudent.get(dialog.student.id) || []} fees={data.fees}/> : <form className="account-form" onSubmit={saveStudent}><label>Full name<input name="fullName" required maxLength={160} defaultValue={dialog.kind === 'edit' ? dialog.student.name : ''}/></label><label>Email address<input type="email" name="email" required maxLength={254} defaultValue={dialog.kind === 'edit' ? dialog.student.email : ''}/></label><label>Phone number<input name="phone" maxLength={40} defaultValue={dialog.kind === 'edit' ? dialog.student.phone || '' : ''}/></label><label>Student ID<input name="studentId" maxLength={40} defaultValue={dialog.kind === 'edit' ? dialog.student.studentId || '' : ''}/></label>{dialog.kind === 'create' && <label>Initial password<input name="password" type="password" autoComplete="new-password" minLength={12} maxLength={1024} required/><small className="optional-label">At least 12 characters. Share it privately with the student.</small></label>}{error && <div className="form-error">{error}</div>}<div className="modal-actions"><button className="button button-outline" type="button" onClick={() => setDialog(null)}>Cancel</button><button className="button button-primary" disabled={saving}>{saving ? 'Saving…' : dialog.kind === 'create' ? 'Create student' : 'Save changes'}</button></div></form>}</section></div>}
  </>;
}

function StudentSummary({ student, enrollments, fees }) {
  const studentEnrollmentIds = new Set(enrollments.map((item) => item.id));
  const studentFees = fees.filter((item) => studentEnrollmentIds.has(item.enrollmentId));
  const outstanding = studentFees.reduce((total, item) => total + item.outstandingEtb, 0);
  const paid = studentFees.reduce((total, item) => total + item.paidEtb, 0);
  const money = new Intl.NumberFormat('en-ET', { style: 'currency', currency: 'ETB', maximumFractionDigits: 0 });
  return <div className="student-detail-view"><div className="user-detail-identity"><span className="user-detail-avatar">{initials(student.name)}</span><div><h3>{student.name}</h3><span className={`status-badge ${student.status === 'active' ? 'status-active' : 'status-inactive'}`}><i/> {student.status} account</span></div></div><div className="detail-grid"><Detail label="Student ID" value={student.studentId || 'Not assigned'}/><Detail label="Email" value={student.email}/><Detail label="Phone" value={student.phone || 'Not provided'}/><Detail label="Registered" value={formatDate(student.createdAt)}/><Detail label="Confirmed payments" value={money.format(paid)}/><Detail label="Outstanding balance" value={money.format(outstanding)}/></div><div className="student-enrollment-detail"><strong>Training records</strong>{enrollments.length ? enrollments.map((item) => <div key={item.id}>{item.programName} · {item.status} · expected {formatDate(item.expectedCompletionAt)}</div>) : <span>No enrollment records yet.</span>}</div></div>;
}

function Detail({ label, value }) { return <div><small>{label}</small><strong>{value}</strong></div>; }
