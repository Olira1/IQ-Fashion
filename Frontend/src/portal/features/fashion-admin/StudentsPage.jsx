import { useMemo, useState } from 'react';
import { Check, Eye, Pencil, Plus, Search, UserRound, UserRoundX, UsersRound, X } from 'lucide-react';
import { apiRequest } from '../../services/apiClient';
import { useAdminWorkspace } from '../../hooks/useAdminWorkspace';
import { formatDate, initials } from '../system-admin/systemAdminUtils';

const money = new Intl.NumberFormat('en-ET', { style: 'currency', currency: 'ETB', maximumFractionDigits: 0 });
const ETHIOPIAN_MONTHS = ['Meskerem', 'Tikimt', 'Hidar', 'Tahsas', 'Tir', 'Yekatit', 'Megabit', 'Miyazya', 'Ginbot', 'Sene', 'Hamle', 'Nehase', 'Pagume'];
function currentEthiopianDate() {
  const parts = new Intl.DateTimeFormat('en-u-ca-ethiopic-nu-latn', { year: 'numeric', month: 'numeric', day: 'numeric', timeZone: 'UTC' }).formatToParts(new Date());
  return Object.fromEntries(parts.filter((part) => ['year', 'month', 'day'].includes(part.type)).map((part) => [part.type, Number(part.value)]));
}
function gregorianJdn(year, month, day) {
  const a = Math.floor((14 - month) / 12);
  const y = year + 4800 - a;
  const m = month + 12 * a - 3;
  return day + Math.floor((153 * m + 2) / 5) + 365 * y + Math.floor(y / 4) - Math.floor(y / 100) + Math.floor(y / 400) - 32045;
}
function ethiopianDateToIso(day, month, year) {
  const maxDay = month === 13 ? (year % 4 === 3 ? 6 : 5) : 30;
  if (!Number.isInteger(day) || !Number.isInteger(month) || !Number.isInteger(year) || year < 1 || month < 1 || month > 13 || day < 1 || day > maxDay) return '';
  // The known calendar correspondence anchors the Ethiopic epoch and keeps
  // Ethiopian 23/04/2019 aligned with Gregorian 2027-01-01.
  const epoch = gregorianJdn(2027, 1, 1) - (365 * (2019 - 1) + Math.floor(2019 / 4) + 30 * (4 - 1) + 23 - 1);
  const jdn = epoch + 365 * (year - 1) + Math.floor(year / 4) + 30 * (month - 1) + day - 1;
  const a = jdn + 32044;
  const b = Math.floor((4 * a + 3) / 146097);
  const c = a - Math.floor((146097 * b) / 4);
  const d = Math.floor((4 * c + 3) / 1461);
  const e = c - Math.floor((1461 * d) / 4);
  const m = Math.floor((5 * e + 2) / 153);
  const gregorianDay = e - Math.floor((153 * m + 2) / 5) + 1;
  const gregorianMonth = m + 3 - 12 * Math.floor(m / 10);
  const gregorianYear = 100 * b + d - 4800 + Math.floor(m / 10);
  return `${String(gregorianYear).padStart(4, '0')}-${String(gregorianMonth).padStart(2, '0')}-${String(gregorianDay).padStart(2, '0')}`;
}

export default function StudentsPage() {
  const { data, loading, error: loadError, reload } = useAdminWorkspace();
  const [search, setSearch] = useState('');
  const [dialog, setDialog] = useState(null);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const enrollmentsByStudent = useMemo(() => new Map(data.students.map((student) => [student.id, data.enrollments.filter((item) => item.studentId === student.id).sort((a, b) => String(b.startedAt).localeCompare(String(a.startedAt)))])), [data.enrollments, data.students]);
  const students = data.students.filter((student) => `${student.name} ${student.email} ${student.phone ?? ''} ${student.studentId ?? ''}`.toLowerCase().includes(search.trim().toLowerCase())).sort((a, b) => a.name.localeCompare(b.name));

  async function saveStudent(event) {
    event.preventDefault(); setError(''); setSaving(true);
    const form = new FormData(event.currentTarget);
    const body = { fullName: String(form.get('fullName')).trim(), email: String(form.get('email')).trim().toLowerCase(), phone: String(form.get('phone')).trim(), studentId: String(form.get('studentId')).trim(), gender: String(form.get('gender') ?? '') };
    if (dialog.kind === 'create') {
      body.password = String(form.get('password'));
      body.programId = String(form.get('programId') ?? '');
      body.batchName = body.programId ? String(form.get('batchName') ?? '').trim() : '';
      body.trainingStartedAt = body.programId ? ethiopianDateToIso(Number(form.get('trainingStartDay')), Number(form.get('trainingStartMonth')), Number(form.get('trainingStartYear'))) : '';
      body.firstPaymentEtb = body.programId ? String(form.get('firstPaymentEtb') ?? '').trim() : '';
      body.firstPaymentMethod = String(form.get('firstPaymentMethod') ?? 'cash');
      if (body.programId && !body.trainingStartedAt) { setError('Choose a training start date when enrolling the student.'); setSaving(false); return; }
    }
    try {
      if (dialog.kind === 'create') await apiRequest('/api/v1/portal/students', { method: 'POST', body });
      else await apiRequest(`/api/v1/portal/students/${dialog.student.id}`, { method: 'PATCH', body });
      if (dialog.kind === 'create' && body.programId) window.dispatchEvent(new Event('iqf:enrollments-changed'));
      setNotice(dialog.kind === 'create' ? `Student account for ${body.fullName} was created.` : `${body.fullName}’s record was updated.`);
      setDialog(null); await reload();
    } catch (requestError) { setError(requestError.message || 'Could not save the student record.'); }
    finally { setSaving(false); }
  }

  async function toggleStatus(student) {
    const status = student.status === 'active' ? 'inactive' : 'active';
    if (!window.confirm(`${status === 'active' ? 'Activate' : 'Deactivate'} ${student.name}’s account?`)) return;
    try { await apiRequest(`/api/v1/portal/students/${student.id}/status`, { method: 'PATCH', body: { status } }); setNotice(`${student.name}’s account is now ${status}.`); await reload(); }
    catch (requestError) { setError(requestError.message || 'Could not update account status.'); }
  }

  const active = data.students.filter((row) => row.status === 'active').length;
  const current = data.enrollments.filter((row) => ['enrolled', 'in_progress'].includes(row.status)).length;
  const completed = data.enrollments.filter((row) => row.status === 'completed').length;
  return <>
    <div className="page-heading"><div><div className="eyebrow">FASHION CENTER</div><h1>Students</h1><p>Student accounts and training records from your center.</p></div><button className="button button-primary" onClick={() => { setError(''); setDialog({ kind: 'create' }); }}><Plus size={15}/> Register student</button></div>
    {(notice || error || loadError) && <div className={`inline-notice ${error || loadError ? 'notice-error' : ''}`}><span>{error || loadError ? '!' : <Check size={14}/>}</span>{error || loadError || notice}<button onClick={() => { setNotice(''); setError(''); }} aria-label="Dismiss message"><X size={14}/></button></div>}
    <div className="user-stat-row">{[['Students', data.students.length, UsersRound], ['Active accounts', active, Check], ['Active training', current, UserRound], ['Completed training', completed, Check]].map(([label, value, Icon]) => <div className="user-stat" key={label}><span className="user-stat-icon user-stat-tone-0"><Icon size={16}/></span><span><small>{label}</small><strong>{value}</strong></span></div>)}</div>
    <section className="surface-card users-panel"><div className="users-panel-head"><h2>Student records <span>{students.length}</span></h2><p>Enrollment details are stored with the student registration when selected.</p></div><label className="user-search"><Search size={16}/><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search name, student ID, email, or phone"/></label>{loading ? <div className="users-empty">Loading student records…</div> : <div className="table-scroll"><table className="data-table users-table"><thead><tr><th>STUDENT</th><th>PROGRAM</th><th>BATCH</th><th>TRAINING STATUS</th><th>ACCOUNT</th><th>ACTIONS</th></tr></thead><tbody>{students.map((student, index) => { const enrollment = (enrollmentsByStudent.get(student.id) || [])[0]; return <tr key={student.id}><td><div className="person-cell"><span className={`person-avatar avatar-tone-${index % 4}`}>{initials(student.name)}</span><span><strong>{student.name}</strong><small>{student.studentId || 'No student ID'} · {student.email}</small></span></div></td><td>{enrollment?.programName || 'Not enrolled'}</td><td>{enrollment?.batchName || '—'}</td><td>{enrollment ? enrollment.status.replace('_', ' ') : '—'}</td><td><span className={`status-badge ${student.status === 'active' ? 'status-active' : 'status-inactive'}`}><i/> {student.status}</span></td><td><div className="account-actions"><button className="table-action" onClick={() => setDialog({ kind: 'view', student })} aria-label={`View ${student.name}`}><Eye size={14}/></button><button className="table-action" onClick={() => { setError(''); setDialog({ kind: 'edit', student }); }} aria-label={`Edit ${student.name}`}><Pencil size={14}/></button><button className="table-action" onClick={() => void toggleStatus(student)} aria-label={`${student.status === 'active' ? 'Deactivate' : 'Activate'} ${student.name}`}>{student.status === 'active' ? <UserRoundX size={14}/> : <Check size={14}/>}</button></div></td></tr>; })}{students.length === 0 && <tr><td colSpan="6"><div className="users-empty">No students match this search.</div></td></tr>}</tbody></table></div>}</section>
    {dialog && <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget && !saving) setDialog(null); }}><section className="admin-modal student-modal" role="dialog" aria-modal="true" aria-labelledby="student-modal-title"><div className="modal-head"><div><span className="eyebrow">STUDENT RECORD</span><h2 id="student-modal-title">{dialog.kind === 'create' ? 'Register a student' : dialog.kind === 'edit' ? 'Edit student' : 'Student profile'}</h2></div><button className="icon-button" onClick={() => setDialog(null)} aria-label="Close dialog"><X size={18}/></button></div>
      {dialog.kind === 'view' ? <StudentSummary student={dialog.student} enrollments={enrollmentsByStudent.get(dialog.student.id) || []} fees={data.fees}/> : <form className="account-form" onSubmit={saveStudent}>
        <label>Full name<input name="fullName" required maxLength={160} defaultValue={dialog.kind === 'edit' ? dialog.student.name : ''}/></label>
        <label>Email address<input type="email" name="email" required maxLength={254} defaultValue={dialog.kind === 'edit' ? dialog.student.email : ''}/></label>
        <div className="student-form-pair"><label>Phone number<input name="phone" maxLength={40} defaultValue={dialog.kind === 'edit' ? dialog.student.phone || '' : ''}/></label><label>Student ID<input name="studentId" maxLength={40} defaultValue={dialog.kind === 'edit' ? dialog.student.studentId || '' : ''}/></label></div>
        <label>Gender<select name="gender" defaultValue={dialog.kind === 'edit' ? dialog.student.gender || '' : ''}><option value="">Select gender</option><option value="female">Female</option><option value="male">Male</option><option value="other">Other</option><option value="prefer_not_to_say">Prefer not to say</option></select></label>
        {dialog.kind === 'create' && <>
          <label>Initial password<input name="password" type="password" autoComplete="new-password" minLength={12} maxLength={1024} required/><small className="optional-label">At least 12 characters. Share it privately with the student.</small></label>
          <label>Training program <span className="optional-label">Optional</span><select name="programId" defaultValue=""><option value="">No enrollment yet</option>{data.programs.filter((row) => row.status === 'active').map((program) => <option key={program.id} value={program.id}>{program.name} · {program.durationMonths} months · {money.format(program.feeEtb)}</option>)}</select></label>
          <div className="student-form-pair"><label>Batch<input name="batchName" maxLength={100} placeholder="e.g. Batch 2019 A"/></label><fieldset className="ethiopian-date-field"><legend>Training start date (E.C.)</legend><div className="ethiopian-date-fields">{(() => { const date = currentEthiopianDate(); return <><label>Day<input name="trainingStartDay" type="number" min="1" max="30" defaultValue={date.day} required/></label><label>Month<select name="trainingStartMonth" defaultValue={date.month} required>{ETHIOPIAN_MONTHS.map((month, index) => <option key={month} value={index + 1}>{String(index + 1).padStart(2, '0')} · {month}</option>)}</select></label><label>Year<input name="trainingStartYear" type="number" min="1900" max="2200" defaultValue={date.year} required/></label></>; })()}</div><small className="optional-label">Day / Month / Year</small></fieldset></div>
          <div className="student-form-pair"><label>First payment · ETB <span className="optional-label">Optional</span><input name="firstPaymentEtb" type="number" min="0.01" step="0.01" placeholder="Leave blank for none"/></label><label>Payment method<select name="firstPaymentMethod"><option value="cash">Cash</option><option value="bank_transfer">Bank transfer</option></select></label></div>
        </>}
        {error && <div className="form-error">{error}</div>}<div className="modal-actions"><button className="button button-outline" type="button" onClick={() => setDialog(null)}>Cancel</button><button className="button button-primary" disabled={saving}>{saving ? 'Saving…' : dialog.kind === 'create' ? 'Create student' : 'Save changes'}</button></div>
      </form>}</section></div>}
  </>;
}

function StudentSummary({ student, enrollments, fees }) {
  const ids = new Set(enrollments.map((row) => row.id));
  const studentFees = fees.filter((row) => ids.has(row.enrollmentId));
  const paid = studentFees.reduce((sum, row) => sum + row.paidEtb, 0);
  const outstanding = studentFees.reduce((sum, row) => sum + row.outstandingEtb, 0);
  return <div className="student-detail-view"><div className="user-detail-identity"><span className="user-detail-avatar">{initials(student.name)}</span><div><h3>{student.name}</h3><span className={`status-badge ${student.status === 'active' ? 'status-active' : 'status-inactive'}`}><i/> {student.status} account</span></div></div><div className="detail-grid"><Detail label="Student ID" value={student.studentId || 'Not assigned'}/><Detail label="Gender" value={student.gender || 'Not provided'}/><Detail label="Email" value={student.email}/><Detail label="Phone" value={student.phone || 'Not provided'}/><Detail label="Registered" value={formatDate(student.createdAt)}/><Detail label="Confirmed payments" value={money.format(paid)}/><Detail label="Outstanding balance" value={money.format(outstanding)}/></div><div className="student-enrollment-detail"><strong>Training records</strong>{enrollments.length ? enrollments.map((row) => <div key={row.id}>{row.programName} · {row.batchName || 'No batch'} · {row.status} · expected {formatDate(row.expectedCompletionAt)}</div>) : <span>No enrollment records yet.</span>}</div></div>;
}
function Detail({ label, value }) { return <div><small>{label}</small><strong>{value}</strong></div>; }
