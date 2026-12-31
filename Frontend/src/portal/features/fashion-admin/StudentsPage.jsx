import { Check, ChevronDown, Eye, KeyRound, Pencil, Plus, Search, UserRound, UserRoundX, UsersRound, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useAuth } from '../../app/providers/AuthProvider';
import { useDemoData } from '../../app/providers/DemoDataProvider';
import { getEnrollmentFinance, newPayment } from '../../services/fashionCenterService';
import { appendSystemAudit, createRecordId, formatDate, initials } from '../system-admin/systemAdminUtils';
import { compressImageFile } from '../../utils/imageCompression';
const money = new Intl.NumberFormat('en-ET', { style: 'currency', currency: 'ETB', maximumFractionDigits: 0 });
export default function StudentsPage() {
    const { user: actor } = useAuth();
    const { data, scopedData, updateData } = useDemoData();
    const [search, setSearch] = useState('');
    const [programFilter, setProgramFilter] = useState('all');
    const [trainingFilter, setTrainingFilter] = useState('all');
    const [accountFilter, setAccountFilter] = useState('all');
    const [dialog, setDialog] = useState(null);
    const [notice, setNotice] = useState('');
    const [error, setError] = useState('');
    const [photo, setPhoto] = useState();
    const students = useMemo(() => scopedData.users.filter((account) => account.role === 'student'), [scopedData.users]);
    const enrollmentsByStudent = useMemo(() => new Map(students.map((student) => [student.id, scopedData.enrollments.filter((enrollment) => enrollment.studentUserId === student.id)])), [scopedData.enrollments, students]);
    const filtered = useMemo(() => students.filter((student) => {
        const enrollments = enrollmentsByStudent.get(student.id) ?? [];
        const searchText = `${student.name} ${student.email} ${student.phone ?? ''} ${student.studentId ?? ''}`.toLowerCase();
        const matchesProgram = programFilter === 'all' || enrollments.some((item) => item.programId === programFilter);
        const matchesTraining = trainingFilter === 'all' || enrollments.some((item) => item.status === trainingFilter);
        return searchText.includes(search.toLowerCase().trim()) && matchesProgram && matchesTraining && (accountFilter === 'all' || student.status === accountFilter);
    }).sort((a, b) => a.name.localeCompare(b.name)), [accountFilter, enrollmentsByStudent, programFilter, search, students, trainingFilter]);
    function openCreate() {
        setDialog({ kind: 'create' });
        setError('');
        setPhoto(undefined);
    }
    function onPhotoChange(event) {
        const file = event.target.files?.[0];
        if (!file)
            return;
        if (!file.type.startsWith('image/') || file.size > 3 * 1024 * 1024) {
            setError('Choose an image file no larger than 3 MB.');
            event.target.value = '';
            return;
        }
        void compressImageFile(file, 800).then(setPhoto).catch(() => setError('This image could not be prepared for preview. Try another file.'));
    }
    function saveStudent(event) {
        event.preventDefault();
        if (!actor || !dialog || dialog.kind === 'view')
            return;
        const form = new FormData(event.currentTarget);
        const name = String(form.get('name')).trim();
        const email = String(form.get('email')).trim().toLowerCase();
        const phone = String(form.get('phone')).trim();
        const genderValue = String(form.get('gender'));
        const gender = genderValue === 'female' || genderValue === 'male' || genderValue === 'prefer_not_to_say' ? genderValue : undefined;
        const duplicate = data.users.some((student) => student.role === 'student' && student.email.toLowerCase() === email && (dialog.kind === 'create' || student.id !== dialog.student.id));
        if (duplicate) {
            setError('A student with this email address already exists.');
            return;
        }
        if (dialog.kind === 'create') {
            const program = data.programs.find((item) => item.id === String(form.get('programId')) && item.status === 'active');
            const fashionAdminUserId = String(form.get('fashionAdminUserId') ?? actor.id);
            const fashionAdmin = data.users.find((item) => item.id === fashionAdminUserId && item.role === 'admin' && item.status === 'active');
            if (!program) {
                setError('Select an active training program.');
                return;
            }
            if (!fashionAdmin) {
                setError('Select an active Admin.');
                return;
            }
            const firstPaymentEtb = Number(form.get('firstPaymentEtb') || 0);
            const firstPaymentMethod = String(form.get('firstPaymentMethod') || 'cash');
            const firstPaymentReference = String(form.get('firstPaymentReference') || '').trim();
            if (!Number.isFinite(firstPaymentEtb) || firstPaymentEtb < 0 || firstPaymentEtb > program.feeEtb) {
                setError(`Enter a first payment from ETB 0 to ${program.feeEtb}.`);
                return;
            }
            if (firstPaymentMethod !== 'cash' && firstPaymentMethod !== 'bank_transfer') {
                setError('Choose a supported payment method.');
                return;
            }
            const studentCount = students.length + 1;
            const createdAt = new Date().toISOString();
            const student = { id: createRecordId('student'), name, email, phone, gender, profileImageDataUrl: photo, role: 'student', status: 'active', studentId: `FD-${new Date().getFullYear()}-${String(studentCount).padStart(3, '0')}`, fashionAdminUserId, createdAt };
            const start = new Date(`${String(form.get('startDate'))}T09:00:00`);
            const expected = new Date(start);
            expected.setMonth(expected.getMonth() + program.durationMonths);
            const batchName = String(form.get('batchName') ?? '').trim();
            const enrollment = { id: createRecordId('enrollment'), studentUserId: student.id, programId: program.id, batchName, startedAt: start.toISOString(), expectedCompletionAt: expected.toISOString(), status: 'enrolled' };
            const assignment = { id: createRecordId('fee-assignment'), enrollmentId: enrollment.id, assignedAmountEtb: program.feeEtb, discountAmountEtb: 0, createdAt };
            const payment = firstPaymentEtb > 0 ? newPayment({ studentUserId: student.id, enrollmentId: enrollment.id, recordedByUserId: actor.id, amountEtb: firstPaymentEtb, method: firstPaymentMethod, paidAt: new Date().toISOString(), reference: firstPaymentReference || undefined }) : undefined;
            const next = { ...data, users: [...data.users, student], enrollments: [...data.enrollments, enrollment], feeAssignments: [...data.feeAssignments, assignment], payments: payment ? [...data.payments, payment] : data.payments };
            updateData({ ...next, auditEvents: appendSystemAudit(next, actor, 'Registered student', `${student.name} · ${program.name}`) });
            setNotice(`${student.name} was registered in ${program.name}${payment ? ` with a first payment of ${money.format(firstPaymentEtb)}.` : '.'}`);
        }
        else {
            const student = dialog.student;
            const nextUsers = data.users.map((item) => item.id === student.id ? { ...item, name, email, phone, gender, profileImageDataUrl: photo ?? item.profileImageDataUrl } : item);
            const next = { ...data, users: nextUsers };
            updateData({ ...next, auditEvents: appendSystemAudit(next, actor, 'Updated student information', name) });
            setNotice(`${name}’s student information was updated.`);
        }
        setDialog(null);
        setError('');
    }
    function toggleStatus(student) {
        if (!actor)
            return;
        const status = student.status === 'active' ? 'inactive' : 'active';
        const next = { ...data, users: data.users.map((item) => item.id === student.id ? { ...item, status } : item) };
        updateData({ ...next, auditEvents: appendSystemAudit(next, actor, status === 'active' ? 'Activated student account' : 'Deactivated student account', student.name) });
        setNotice(`${student.name}’s account is now ${status}.`);
    }
    function resetStudentPasswordDemo(student) {
        if (!actor || student.role !== 'student')
            return;
        const next = { ...data, auditEvents: appendSystemAudit(data, actor, 'Opened demo password reset', student.name) };
        updateData(next);
        setNotice(`Password reset for ${student.name} is a demo action. No password is stored or changed in this application.`);
    }
    return <>
    <div className="page-heading"><div><div className="eyebrow">FASHION CENTER</div><h1>Students</h1><p>Register learners and review their training records.</p></div><button className="button button-primary" onClick={openCreate}><Plus size={15}/> Register student</button></div>
    {notice && <div className="inline-notice"><span><Check size={14}/></span>{notice}<button onClick={() => setNotice('')} aria-label="Dismiss notification">×</button></div>}
    <div className="user-stat-row"><div className="user-stat"><span className="user-stat-icon user-stat-tone-0"><UsersRound size={16}/></span><span><small>Students in selection</small><strong>{students.length}</strong></span></div><div className="user-stat"><span className="user-stat-icon user-stat-tone-3"><Check size={16}/></span><span><small>Active accounts</small><strong>{students.filter((item) => item.status === 'active').length}</strong></span></div><div className="user-stat"><span className="user-stat-icon user-stat-tone-1"><UserRound size={16}/></span><span><small>In training</small><strong>{scopedData.enrollments.filter((item) => item.status === 'in_progress' || item.status === 'enrolled').length}</strong></span></div><div className="user-stat"><span className="user-stat-icon user-stat-tone-2"><Check size={16}/></span><span><small>Completed</small><strong>{scopedData.enrollments.filter((item) => item.status === 'completed').length}</strong></span></div></div>
    <section className="surface-card users-panel"><div className="users-panel-head"><h2>Student records <span>{filtered.length}</span></h2><p>Filter by program and training status or open a student’s profile.</p></div><div className="user-filters"><label className="user-search"><Search size={16}/><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search name, student ID, email, or phone"/></label><label className="select-filter"><ChevronDown size={13}/><select value={programFilter} onChange={(event) => setProgramFilter(event.target.value)} aria-label="Filter students by program"><option value="all">All programs</option>{data.programs.map((program) => <option key={program.id} value={program.id}>{program.name}</option>)}</select></label><label className="select-filter"><ChevronDown size={13}/><select value={trainingFilter} onChange={(event) => setTrainingFilter(event.target.value)} aria-label="Filter students by training status"><option value="all">All training statuses</option><option value="enrolled">Enrolled</option><option value="in_progress">In progress</option><option value="completed">Completed</option><option value="paused">Paused</option></select></label><label className="select-filter"><ChevronDown size={13}/><select value={accountFilter} onChange={(event) => setAccountFilter(event.target.value)} aria-label="Filter students by account status"><option value="all">Any account status</option><option value="active">Active account</option><option value="inactive">Inactive account</option></select></label></div><div className="table-scroll"><table className="data-table users-table"><thead><tr><th>STUDENT</th><th>PROGRAM</th><th>TRAINING STATUS</th><th>REGISTERED</th><th>ACCOUNT</th><th>ACTIONS</th></tr></thead><tbody>{filtered.map((student, index) => { const enrollment = (enrollmentsByStudent.get(student.id) ?? [])[0]; const program = enrollment ? data.programs.find((item) => item.id === enrollment.programId) : undefined; return <tr key={student.id}><td><div className="person-cell">{student.profileImageDataUrl ? <img className="person-avatar image-avatar" src={student.profileImageDataUrl} alt=""/> : <span className={`person-avatar avatar-tone-${index % 4}`}>{initials(student.name)}</span>}<span><strong>{student.name}</strong><small>{student.studentId} · {student.email}</small></span></div></td><td>{program?.name ?? 'Not enrolled'}</td><td>{enrollment ? <TrainingStatusBadge status={enrollment.status}/> : <span className="status-badge status-inactive">No program</span>}</td><td>{formatDate(student.createdAt)}</td><td><span className={`status-badge ${student.status === 'active' ? 'status-active' : 'status-inactive'}`}><i /> {student.status}</span></td><td><div className="account-actions"><button className="table-action" aria-label={`View ${student.name}`} onClick={() => setDialog({ kind: 'view', student })}><Eye size={14}/></button><button className="table-action" aria-label={`Edit ${student.name}`} onClick={() => { setDialog({ kind: 'edit', student }); setPhoto(student.profileImageDataUrl); setError(''); }}><Pencil size={14}/></button><button className="table-action" onClick={() => resetStudentPasswordDemo(student)} aria-label={`Reset password for ${student.name}`} title="Reset password (demo)"><KeyRound size={14}/></button><button className="table-action" aria-label={`${student.status === 'active' ? 'Deactivate' : 'Activate'} ${student.name}`} onClick={() => toggleStatus(student)}>{student.status === 'active' ? <UserRoundX size={14}/> : <Check size={14}/>}</button></div></td></tr>; })}</tbody></table>{filtered.length === 0 && <div className="users-empty"><Search size={20}/><strong>No students match these filters.</strong><span>Try another search or program.</span></div>}</div></section>
    {dialog && <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget)
        setDialog(null); }}><section className="admin-modal student-modal" role="dialog" aria-modal="true" aria-labelledby="student-modal-title"><div className="modal-head"><div><span className="eyebrow">STUDENT RECORD</span><h2 id="student-modal-title">{dialog.kind === 'create' ? 'Register a student' : dialog.kind === 'edit' ? 'Edit student' : 'Student profile'}</h2></div><button className="icon-button" onClick={() => setDialog(null)} aria-label="Close dialog"><X size={18}/></button></div>{dialog.kind === 'view' ? <StudentDetails student={dialog.student} enrollments={enrollmentsByStudent.get(dialog.student.id) ?? []}/> : <form className="account-form" onSubmit={saveStudent}><div className="student-photo-row"><span className="student-photo-preview">{photo ? <img src={photo} alt="Student preview"/> : <UserRound size={20}/>}</span><label className="button button-outline upload-photo-button">{photo ? 'Change profile photo' : 'Add profile photo'}<input type="file" accept="image/*" onChange={onPhotoChange}/></label><small>Optional · PNG/JPG, max 3 MB</small></div><label>Full name<input name="name" required maxLength={100} defaultValue={dialog.kind === 'edit' ? dialog.student.name : ''} placeholder="Student full name"/></label><div className="student-form-pair"><label>Email address<input type="email" name="email" required defaultValue={dialog.kind === 'edit' ? dialog.student.email : ''} placeholder="student@example.com"/></label><label>Phone number<input name="phone" maxLength={40} defaultValue={dialog.kind === 'edit' ? dialog.student.phone ?? '' : ''} placeholder="+251 ..."/></label></div><label>Gender <span className="optional-label">Optional</span><select name="gender" defaultValue={dialog.kind === 'edit' ? dialog.student.gender ?? '' : ''}><option value="">Not specified</option><option value="female">Female</option><option value="male">Male</option><option value="prefer_not_to_say">Prefer not to say</option></select></label>{dialog.kind === 'create' ? <><label>Responsible Admin<select name="fashionAdminUserId" required defaultValue={actor?.id ?? ''}>{data.users.filter((item) => item.role === 'admin' && item.status === 'active').map((admin) => <option key={admin.id} value={admin.id}>{admin.name} - {admin.email}</option>)}</select></label><label>Training program<select name="programId" required defaultValue=""><option value="" disabled>Select an active program</option>{data.programs.filter((item) => item.status === 'active').map((program) => <option key={program.id} value={program.id}>{program.name} · {program.durationMonths} months · {money.format(program.feeEtb)}</option>)}</select></label><label>Batch / intake name<input name="batchName" required maxLength={80} defaultValue={`Batch ${new Date().getFullYear()}-A`} placeholder="e.g. Batch 2026-A"/></label><label>Training start date<input name="startDate" type="date" required defaultValue={new Date().toISOString().slice(0, 10)}/></label><div className="first-payment-fields"><h3>First payment (optional)</h3><p>Enter an amount to record the payment with this registration.</p><div className="student-form-pair"><label>Amount · ETB<input name="firstPaymentEtb" type="number" min="0" step="1" defaultValue="0"/></label><label>Payment method<select name="firstPaymentMethod" defaultValue="cash"><option value="cash">Cash</option><option value="bank_transfer">Bank transfer</option></select></label></div><label>Payment reference <span className="optional-label">Optional</span><input name="firstPaymentReference" maxLength={80} placeholder="Bank receipt or transaction reference"/></label></div></> : <div className="form-help"><UserRound size={14}/> Student ID and existing enrollment details remain linked to this record.</div>}{error && <div className="form-error">{error}</div>}<div className="modal-actions"><button type="button" className="button button-outline" onClick={() => setDialog(null)}>Cancel</button><button className="button button-primary" type="submit">{dialog.kind === 'create' ? 'Register student' : 'Save changes'}</button></div></form>}</section></div>}
  </>;
}
function TrainingStatusBadge({ status }) {
    const key = status === 'completed' ? 'status-active' : status === 'paused' ? 'status-inactive' : status === 'enrolled' ? 'status-pending' : 'status-progress';
    return <span className={`status-badge ${key}`}><i /> {status.replace('_', ' ')}</span>;
}
function StudentDetails({ student, enrollments }) {
    const { data } = useDemoData();
    const finance = enrollments.reduce((acc, item) => { const value = getEnrollmentFinance(data, item.id); return { paid: acc.paid + value.confirmedPaymentsEtb, outstanding: acc.outstanding + value.outstandingEtb }; }, { paid: 0, outstanding: 0 });
    return <div className="student-detail-view"><div className="user-detail-identity">{student.profileImageDataUrl ? <img className="user-detail-avatar image-avatar" src={student.profileImageDataUrl} alt=""/> : <span className="user-detail-avatar">{initials(student.name)}</span>}<div><h3>{student.name}</h3><span className={`status-badge ${student.status === 'active' ? 'status-active' : 'status-inactive'}`}><i /> {student.status} account</span></div></div><div className="detail-grid"><Detail label="Student ID" value={student.studentId ?? 'Not assigned'}/><Detail label="Email" value={student.email}/><Detail label="Phone" value={student.phone || 'Not provided'}/><Detail label="Registered" value={formatDate(student.createdAt)}/><Detail label="Confirmed payments" value={money.format(finance.paid)}/><Detail label="Outstanding balance" value={money.format(finance.outstanding)}/></div><div className="student-enrollment-detail"><strong>Training records</strong>{enrollments.length ? enrollments.map((enrollment) => <div key={enrollment.id}><span>{data.programs.find((item) => item.id === enrollment.programId)?.name ?? 'Training program'}</span><TrainingStatusBadge status={enrollment.status}/></div>) : <small>No training programs enrolled.</small>}</div></div>;
}
function Detail({ label, value }) {
    return <div className="detail-item"><small>{label}</small><strong>{value}</strong></div>;
}
