import { Archive, BookOpen, Check, Edit3, Plus, Search, UserPlus, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { apiRequest } from '../../services/apiClient';
import { useAdminWorkspace } from '../../hooks/useAdminWorkspace';
import { formatDate } from '../system-admin/systemAdminUtils';

const money = new Intl.NumberFormat('en-ET', { style: 'currency', currency: 'ETB', maximumFractionDigits: 0 });

export default function TrainingProgramsPage() {
  const { data: workspaceData, loading, error: loadError, reload } = useAdminWorkspace();
  const data = { ...workspaceData, students: workspaceData.allStudents ?? workspaceData.students };
  const [dialog, setDialog] = useState(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('active');
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const programs = useMemo(() => data.programs.filter((item) => (statusFilter === 'all' || item.status === statusFilter) && `${item.name} ${item.description || ''}`.toLowerCase().includes(search.trim().toLowerCase())).sort((a, b) => a.name.localeCompare(b.name)), [data.programs, search, statusFilter]);

  async function saveProgram(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const body = { name: String(form.get('name')).trim(), description: String(form.get('description')).trim(), durationMonths: Number(form.get('durationMonths')), feeEtb: Number(form.get('feeEtb')) };
    setSaving(true); setError('');
    try {
      const isEdit = dialog?.kind === 'edit';
      await apiRequest(isEdit ? `/api/v1/portal/programs/${dialog.program.id}` : '/api/v1/portal/programs', { method: isEdit ? 'PATCH' : 'POST', body });
      setNotice(isEdit ? `${body.name} was updated.` : `${body.name} was created.`);
      setDialog(null);
      await reload();
    } catch (requestError) { setError(requestError.message); }
    finally { setSaving(false); }
  }

  async function toggleProgram(program) {
    const status = program.status === 'active' ? 'archived' : 'active';
    try {
      await apiRequest(`/api/v1/portal/programs/${program.id}`, { method: 'PATCH', body: { status } });
      setNotice(`${program.name} is now ${status}.`);
      await reload();
    } catch (requestError) { setError(requestError.message); }
  }

  async function enrollStudent(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const program = data.programs.find((item) => item.id === String(form.get('programId')));
    const start = new Date(`${form.get('startDate')}T12:00:00.000Z`);
    const expected = new Date(start);
    expected.setUTCMonth(expected.getUTCMonth() + Number(program?.durationMonths || 0));
    setSaving(true); setError('');
    try {
      await apiRequest('/api/v1/portal/enrollments', { method: 'POST', body: { studentId: String(form.get('studentId')), programId: program.id, batchName: String(form.get('batchName')).trim(), startedAt: start.toISOString(), expectedCompletionAt: expected.toISOString() } });
      window.dispatchEvent(new Event('iqf:enrollments-changed'));
      setNotice('Student enrollment was saved and the initial program fee was assigned.');
      setDialog(null);
      await reload();
    } catch (requestError) { setError(requestError.message); }
    finally { setSaving(false); }
  }

  return <>
    <div className="page-heading"><div><div className="eyebrow">FASHION CENTER</div><h1>Training programs</h1><p>Manage program details, fees, durations, and student enrollment.</p></div><div className="heading-actions"><button className="button button-outline" onClick={() => { setDialog({ kind: 'enroll' }); setError(''); }}><UserPlus size={14}/> Enroll student</button><button className="button button-primary" onClick={() => { setDialog({ kind: 'create' }); setError(''); }}><Plus size={15}/> New program</button></div></div>
    {(notice || error || loadError) && <div className={`inline-notice ${(error || loadError) ? 'notice-error' : ''}`}><span>{error || loadError ? '!' : <Check size={14}/>}</span>{error || loadError || notice}<button onClick={() => { setNotice(''); setError(''); }} aria-label="Dismiss message"><X size={14}/></button></div>}
    <div className="user-stat-row"><div className="user-stat"><span className="user-stat-icon user-stat-tone-0"><BookOpen size={16}/></span><span><small>Total programs</small><strong>{data.programs.length}</strong></span></div><div className="user-stat"><span className="user-stat-icon user-stat-tone-3"><Check size={16}/></span><span><small>Active programs</small><strong>{data.programs.filter((item) => item.status === 'active').length}</strong></span></div><div className="user-stat"><span className="user-stat-icon user-stat-tone-1"><UserPlus size={16}/></span><span><small>Current enrollments</small><strong>{data.enrollments.filter((item) => ['enrolled', 'in_progress'].includes(item.status)).length}</strong></span></div><div className="user-stat"><span className="user-stat-icon user-stat-tone-2"><Archive size={16}/></span><span><small>Archived programs</small><strong>{data.programs.filter((item) => item.status === 'archived').length}</strong></span></div></div>
    <section className="surface-card users-panel"><div className="users-panel-head"><h2>Program catalog <span>{programs.length}</span></h2><p>Changing a program fee does not alter earlier fee assignments.</p></div><div className="user-filters"><label className="user-search"><Search size={15}/><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search program name or description"/></label><label className="select-filter"><select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} aria-label="Filter programs"><option value="active">Active programs</option><option value="archived">Archived programs</option><option value="all">All programs</option></select></label></div>{loading ? <div className="users-empty">Loading programs…</div> : <div className="program-card-grid">{programs.map((program) => <article className={`program-card ${program.status === 'archived' ? 'archived-program' : ''}`} key={program.id}><div className="program-card-top"><span className="program-card-icon"><BookOpen size={17}/></span><span className={`status-badge ${program.status === 'active' ? 'status-active' : 'status-inactive'}`}><i/> {program.status}</span></div><h3>{program.name}</h3><p>{program.description || 'No program description provided.'}</p><div className="program-card-facts"><span><strong>{program.durationMonths}</strong> months</span><span><strong>{money.format(program.feeEtb)}</strong> tuition</span><span><strong>{data.enrollments.filter((item) => item.programId === program.id && item.status !== 'completed').length}</strong> active learners</span></div><div className="program-card-foot"><small>Created {formatDate(program.createdAt)}</small><div><button className="table-action" onClick={() => { setDialog({ kind: 'edit', program }); setError(''); }} aria-label={`Edit ${program.name}`}><Edit3 size={14}/></button><button className="table-action" onClick={() => toggleProgram(program)} aria-label={`${program.status === 'active' ? 'Archive' : 'Activate'} ${program.name}`}><Archive size={14}/></button></div></div></article>)}{programs.length === 0 && <div className="users-empty program-empty"><Search size={20}/><strong>No programs match this filter.</strong></div>}</div>}</section>
    {dialog && <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget && !saving) setDialog(null); }}><section className="admin-modal" role="dialog" aria-modal="true" aria-labelledby="program-dialog-title"><div className="modal-head"><div><span className="eyebrow">TRAINING PROGRAM</span><h2 id="program-dialog-title">{dialog.kind === 'enroll' ? 'Enroll a student' : dialog.kind === 'create' ? 'Create program' : 'Edit program'}</h2></div><button className="icon-button" onClick={() => setDialog(null)} aria-label="Close dialog"><X size={18}/></button></div>{dialog.kind === 'enroll' ? <form className="account-form" onSubmit={enrollStudent}><label>Student<select name="studentId" required defaultValue=""><option value="" disabled>Choose a student</option>{data.students.filter((student) => student.status === 'active').map((student) => <option key={student.id} value={student.id}>{student.name} · {student.studentId || student.email}</option>)}</select></label><label>Training program<select name="programId" required defaultValue=""><option value="" disabled>Choose an active program</option>{data.programs.filter((item) => item.status === 'active').map((program) => <option key={program.id} value={program.id}>{program.name} · {program.durationMonths} months</option>)}</select></label><label>Batch / intake<input name="batchName" maxLength={100}/></label><label>Start date<input type="date" name="startDate" required defaultValue={new Date().toISOString().slice(0, 10)}/></label>{error && <div className="form-error">{error}</div>}<div className="modal-actions"><button className="button button-outline" type="button" onClick={() => setDialog(null)}>Cancel</button><button className="button button-primary" disabled={saving}>{saving ? 'Saving…' : 'Confirm enrollment'}</button></div></form> : <form className="account-form" onSubmit={saveProgram}><label>Program name<input name="name" required maxLength={160} defaultValue={dialog.kind === 'edit' ? dialog.program.name : ''}/></label><label>Description<textarea name="description" rows={3} maxLength={10000} defaultValue={dialog.kind === 'edit' ? dialog.program.description : ''}/></label><div className="student-form-pair"><label>Duration in months<input name="durationMonths" type="number" min="1" max="120" required defaultValue={dialog.kind === 'edit' ? dialog.program.durationMonths : 6}/></label><label>Training fee · ETB<input name="feeEtb" type="number" min="0" step="0.01" required defaultValue={dialog.kind === 'edit' ? dialog.program.feeEtb : 0}/></label></div>{error && <div className="form-error">{error}</div>}<div className="modal-actions"><button className="button button-outline" type="button" onClick={() => setDialog(null)}>Cancel</button><button className="button button-primary" disabled={saving}>{saving ? 'Saving…' : dialog.kind === 'edit' ? 'Save changes' : 'Create program'}</button></div></form>}</section></div>}
  </>;
}
