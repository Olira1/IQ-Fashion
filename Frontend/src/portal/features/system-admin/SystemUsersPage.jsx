import { Check, ChevronDown, Eye, Filter, KeyRound, Pencil, Plus, Search, Shield, UserRound, UserRoundX, UsersRound, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useAuth } from '../../app/providers/AuthProvider';
import { useDemoData } from '../../app/providers/DemoDataProvider';
import { appendSystemAudit, createRecordId, formatDate, initials, roleName } from './systemAdminUtils';
import { compressImageFile } from '../../utils/imageCompression';
export default function SystemUsersPage() {
    const { user: actor } = useAuth();
    const { data, scopedData, updateData } = useDemoData();
    const [search, setSearch] = useState('');
    const [roleFilter, setRoleFilter] = useState('all');
    const [statusFilter, setStatusFilter] = useState('all');
    const [dialog, setDialog] = useState(null);
    const [notice, setNotice] = useState('');
    const [error, setError] = useState('');
    const [certificateTemplate, setCertificateTemplate] = useState(null);
    async function onTemplateChange(event) {
        const file = event.target.files?.[0];
        if (!file)
            return;
        const isImage = file.type.startsWith('image/');
        const isPdf = file.type === 'application/pdf';
        if ((!isImage && !isPdf) || file.size > (isImage ? 3 : 1) * 1024 * 1024) {
            setError(isImage || isPdf ? 'Certificate templates must be images up to 3 MB or PDF files up to 1 MB.' : 'Choose a certificate template image or PDF.');
            event.target.value = '';
            return;
        }
        try {
            const dataUrl = isImage ? await compressImageFile(file, 1500) : await new Promise((resolve, reject) => {
                const reader = new FileReader();
                reader.onload = () => typeof reader.result === 'string' ? resolve(reader.result) : reject(new Error('Could not read file'));
                reader.onerror = () => reject(new Error('Could not read file'));
                reader.readAsDataURL(file);
            });
            setCertificateTemplate({ dataUrl, name: file.name });
            setError('');
        }
        catch {
            setError('This certificate template could not be prepared. Try another file.');
        }
    }
    const scopedStudentIds = new Set(scopedData.users.filter((account) => account.role === 'student').map((account) => account.id));
    const scopedAccountIds = new Set(scopedData.users.map((account) => account.id));
    const accountsInScope = data.users.filter((account) => account.role === 'system_admin' || scopedAccountIds.has(account.id));
    const filtered = useMemo(() => accountsInScope.filter((account) => {
        const searchText = `${account.name} ${account.email} ${account.phone ?? ''} ${account.studentId ?? ''}`.toLowerCase();
        return searchText.includes(search.toLowerCase().trim())
            && (roleFilter === 'all' || account.role === roleFilter)
            && (statusFilter === 'all' || account.status === statusFilter);
    }).sort((a, b) => a.name.localeCompare(b.name)), [accountsInScope, roleFilter, search, statusFilter]);
    function toggleFashionAdminStatus(account) {
        if (!actor || account.role !== 'admin')
            return;
        const status = account.status === 'active' ? 'inactive' : 'active';
        if (!window.confirm(`${status === 'active' ? 'Activate' : 'Deactivate'} ${account.name}'s Admin account?`))
            return;
        const next = { ...data, users: data.users.map((item) => item.id === account.id ? { ...item, status } : item) };
        updateData({ ...next, auditEvents: appendSystemAudit(next, actor, status === 'active' ? 'Activated Admin' : 'Deactivated Admin', account.name) });
        setNotice(`${account.name}'s account is now ${status}.`);
    }
    function resetFashionAdminPasswordDemo(account) {
        if (!actor || account.role !== 'admin')
            return;
        const next = { ...data, auditEvents: appendSystemAudit(data, actor, 'Opened demo password reset', account.name) };
        updateData(next);
        setNotice(`Password reset for ${account.name} is a demo action. No password is stored or changed in this application.`);
    }
    function saveAccount(event) {
        event.preventDefault();
        if (!actor || !dialog || dialog.kind === 'view')
            return;
        const form = new FormData(event.currentTarget);
        const name = String(form.get('name') ?? '').trim();
        const email = String(form.get('email') ?? '').trim().toLowerCase();
        const phone = String(form.get('phone') ?? '').trim();
        const duplicate = data.users.some((account) => account.email.toLowerCase() === email && (dialog.kind === 'create' || account.id !== dialog.user.id));
        if (duplicate) {
            setError('That email address is already connected to an account.');
            return;
        }
        if (dialog.kind === 'create') {
            const roleValue = String(form.get('role'));
            if (roleValue !== 'system_admin' && roleValue !== 'admin') {
                setError('System Admin can create System Admin and Admin accounts only.');
                return;
            }
            const role = roleValue;
            const nextUser = {
                id: createRecordId('user'), name, email, phone, role, status: 'active', createdAt: new Date().toISOString(),
                ...(role === 'admin' && certificateTemplate ? { certificateTemplateDataUrl: certificateTemplate.dataUrl, certificateTemplateName: certificateTemplate.name } : {}),
            };
            const next = { ...data, users: [...data.users, nextUser] };
            updateData({ ...next, auditEvents: appendSystemAudit(next, actor, 'Created user account', nextUser.name) });
            setNotice(`${nextUser.name}’s account was created.`);
        }
        else {
            const original = dialog.user;
            const nextUsers = data.users.map((account) => account.id === original.id ? { ...account, name, email, phone, ...(original.role === 'admin' && certificateTemplate ? { certificateTemplateDataUrl: certificateTemplate.dataUrl, certificateTemplateName: certificateTemplate.name } : {}) } : account);
            const next = { ...data, users: nextUsers };
            updateData({ ...next, auditEvents: appendSystemAudit(next, actor, 'Updated user account', name) });
            setNotice(`${name}’s account details were updated.`);
        }
        setDialog(null);
        setError('');
    }
    const roleCounts = [
        ['All accounts', 'all', accountsInScope.length],
        ['System Admins', 'system_admin', accountsInScope.filter((account) => account.role === 'system_admin').length],
        ['Admins', 'admin', accountsInScope.filter((account) => account.role === 'admin').length],
        ['Students', 'student', scopedStudentIds.size],
    ];
    const fashionAdmins = scopedData.users.filter((account) => account.role === 'admin');
    const students = scopedData.users.filter((account) => account.role === 'student');
    const unassignedStudents = students.filter((student) => !fashionAdmins.some((admin) => admin.id === student.fashionAdminUserId));
    return <>
    <div className="page-heading"><div><div className="eyebrow">PLATFORM ADMINISTRATION</div><h1>User management</h1><p>Create administrator accounts and review all registered users.</p></div><button className="button button-primary" onClick={() => { setDialog({ kind: 'create' }); setCertificateTemplate(null); setError(''); }}><Plus size={15}/> Create admin account</button></div>
    {notice && <div className="inline-notice"><span><Check size={14}/></span>{notice}<button onClick={() => setNotice('')} aria-label="Dismiss notification"><X size={14}/></button></div>}
    <div className="user-stat-row">{roleCounts.map(([label, filter, value], index) => <button key={filter} className={`user-stat ${roleFilter === filter ? 'selected' : ''}`} onClick={() => setRoleFilter(filter)}><span className={`user-stat-icon user-stat-tone-${index}`}><UsersRound size={16}/></span><span><small>{label}</small><strong>{value}</strong></span></button>)}</div>
    <section className="surface-card users-panel"><div className="users-panel-head"><div><h2>Registered accounts <span>{filtered.length}</span></h2><p>Search and filter users, then open a record to manage it.</p></div></div><div className="user-filters"><label className="user-search"><Search size={16}/><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search name, email, phone, or ID"/></label><label className="select-filter"><Filter size={14}/><select value={roleFilter} onChange={(event) => setRoleFilter(event.target.value)} aria-label="Filter by account type"><option value="all">All account types</option><option value="system_admin">System Admin</option><option value="admin">Admin</option><option value="student">Student</option></select><ChevronDown size={13}/></label><label className="select-filter"><select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} aria-label="Filter by account status"><option value="all">Any status</option><option value="active">Active</option><option value="inactive">Inactive</option></select><ChevronDown size={13}/></label></div>
      <div className="table-scroll"><table className="data-table users-table"><thead><tr><th>ACCOUNT</th><th>ACCOUNT TYPE</th><th>CONTACT</th><th>CREATED</th><th>STATUS</th><th className="actions-column">ACTIONS</th></tr></thead><tbody>{filtered.map((account, index) => <tr key={account.id}><td><div className="person-cell"><span className={`person-avatar avatar-tone-${index % 4}`}>{initials(account.name)}</span><span><strong>{account.name}</strong><small>{account.studentId ?? account.id.slice(0, 13)}</small></span></div></td><td><span className={`account-role role-${account.role}`}>{account.role === 'system_admin' ? <Shield size={12}/> : account.role === 'admin' ? <UserRound size={12}/> : <UsersRound size={12}/>}{roleName(account.role)}</span></td><td><div className="contact-cell"><span>{account.email}</span>{account.phone && <small>{account.phone}</small>}</div></td><td>{formatDate(account.createdAt)}</td><td><span className={`status-badge ${account.status === 'active' ? 'status-active' : 'status-inactive'}`}><i /> {account.status === 'active' ? 'Active' : 'Inactive'}</span></td><td><div className="account-actions"><button className="table-action" onClick={() => setDialog({ kind: 'view', user: account })} aria-label={`View ${account.name}`} title="View details"><Eye size={14}/></button>{account.role !== 'student' && <button className="table-action" onClick={() => { setDialog({ kind: 'edit', user: account }); setCertificateTemplate(null); setError(''); }} aria-label={`Edit ${account.name}`} title="Edit account"><Pencil size={14}/></button>}{account.role === 'admin' && <><button className="table-action" onClick={() => resetFashionAdminPasswordDemo(account)} aria-label={`Reset password for ${account.name}`} title="Reset password (demo)"><KeyRound size={14}/></button><button className="table-action" onClick={() => toggleFashionAdminStatus(account)} aria-label={`${account.status === 'active' ? 'Deactivate' : 'Activate'} ${account.name}`} title={account.status === 'active' ? 'Deactivate account' : 'Activate account'}>{account.status === 'active' ? <UserRoundX size={14}/> : <Check size={14}/>}</button></>}</div></td></tr>)}</tbody></table>{filtered.length === 0 && <div className="users-empty"><Search size={20}/><strong>No accounts match those filters.</strong><span>Try a different search or account type.</span></div>}</div>
    </section>
    <section className="surface-card admin-student-groups"><div className="surface-head"><div><h2>Students by Admin</h2><p>View the students assigned to each center administrator.</p></div><span className="history-total">{students.length} students</span></div>{fashionAdmins.length ? fashionAdmins.map((admin) => { const owned = students.filter((student) => student.fashionAdminUserId === admin.id); return <details className="admin-student-group" key={admin.id}><summary><span><strong>{admin.name}</strong><small>{admin.email}</small></span><span className="student-group-count">{owned.length} students</span></summary>{owned.length ? <div className="table-scroll"><table className="data-table"><thead><tr><th>STUDENT</th><th>STUDENT ID</th><th>EMAIL</th><th>PROGRAMS</th></tr></thead><tbody>{owned.map((student) => { const programs = scopedData.enrollments.filter((enrollment) => enrollment.studentUserId === student.id).map((enrollment) => data.programs.find((program) => program.id === enrollment.programId)?.name).filter(Boolean); return <tr key={student.id}><td><button className="text-link" onClick={() => setDialog({ kind: 'view', user: student })}>{student.name}</button></td><td>{student.studentId ?? 'Not assigned'}</td><td>{student.email}</td><td>{programs.length ? programs.join(', ') : 'No program'}</td></tr>; })}</tbody></table></div> : <p className="admin-student-empty">No students are assigned to this administrator yet.</p>}</details>; }) : <div className="empty-state"><span>No Admin accounts have been created yet.</span></div>}{unassignedStudents.length > 0 && <p className="admin-student-empty">{unassignedStudents.length} students do not have an assigned Admin.</p>}</section>
    {dialog && <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget)
        setDialog(null); }}><section className="admin-modal" role="dialog" aria-modal="true" aria-labelledby="user-dialog-title"><div className="modal-head"><div><span className="eyebrow">USER ACCOUNT</span><h2 id="user-dialog-title">{dialog.kind === 'create' ? 'Create an admin account' : dialog.kind === 'edit' ? 'Edit account details' : 'Account details'}</h2></div><button className="icon-button" onClick={() => setDialog(null)} aria-label="Close dialog"><X size={18}/></button></div>{dialog.kind === 'view' ? <UserDetails account={dialog.user} onEdit={dialog.user.role === 'student' ? undefined : () => { setCertificateTemplate(null); setDialog({ kind: 'edit', user: dialog.user }); }}/> : <form onSubmit={saveAccount} className="account-form"><label>Full name<input name="name" required maxLength={100} defaultValue={dialog.kind === 'edit' ? dialog.user.name : ''} placeholder="Enter full name"/></label><label>Email address<input type="email" name="email" required maxLength={160} defaultValue={dialog.kind === 'edit' ? dialog.user.email : ''} placeholder="name@example.demo"/></label><label>Phone number <span className="optional-label">Optional</span><input name="phone" maxLength={40} defaultValue={dialog.kind === 'edit' ? dialog.user.phone ?? '' : ''} placeholder="+251 ..."/></label>{dialog.kind === 'edit' && dialog.user.role === 'admin' && <div className="certificate-template-field"><strong>Full certificate template</strong>{dialog.user.certificateTemplateName && !certificateTemplate && <small>Current file: {dialog.user.certificateTemplateName}</small>}{certificateTemplate && <small>Selected file: {certificateTemplate.name}</small>}<label className="button button-outline certificate-template-button">Upload PDF or image<input type="file" accept="application/pdf,image/*" onChange={onTemplateChange}/></label><small>PDF up to 1 MB or image up to 3 MB. This stores a complete certificate design for this admin.</small></div>}<label>Account type{dialog.kind === 'edit' ? <div className="fixed-role"><Shield size={14}/> {roleName(dialog.user.role)} <span>Type is fixed after account creation to preserve linked records.</span></div> : <select name="role" defaultValue="admin"><option value="admin">Admin</option><option value="system_admin">System Admin</option></select>}</label>{error && <div className="form-error">{error}</div>}<div className="form-help"><Shield size={14}/> Student accounts are registered and managed by their Admin.</div><div className="modal-actions"><button type="button" className="button button-outline" onClick={() => setDialog(null)}>Cancel</button><button type="submit" className="button button-primary">{dialog.kind === 'create' ? 'Create admin account' : 'Save changes'}</button></div></form>}</section></div>}
  </>;
}
function UserDetails({ account, onEdit }) {
    return <div className="user-detail-view"><div className="user-detail-identity"><span className="user-detail-avatar">{initials(account.name)}</span><div><h3>{account.name}</h3><span className={`status-badge ${account.status === 'active' ? 'status-active' : 'status-inactive'}`}><i /> {account.status}</span></div></div><div className="detail-grid"><Detail label="Account type" value={roleName(account.role)}/><Detail label="Email address" value={account.email}/><Detail label="Phone number" value={account.phone || 'Not provided'}/><Detail label="Student ID" value={account.studentId || 'Not applicable'}/><Detail label="Created" value={formatDate(account.createdAt)}/><Detail label="Account ID" value={account.id}/></div>{account.role === 'admin' && <div className="certificate-template-summary"><strong>Certificate template</strong>{account.certificateTemplateDataUrl ? <a href={account.certificateTemplateDataUrl} download={account.certificateTemplateName || 'certificate-template'}>{account.certificateTemplateName || 'Download uploaded template'}</a> : <span>No template uploaded</span>}</div>}{onEdit && <div className="modal-actions"><button className="button button-outline" onClick={onEdit}><Pencil size={14}/> Edit details</button></div>}</div>;
}
function Detail({ label, value }) {
    return <div className="detail-item"><small>{label}</small><strong>{value}</strong></div>;
}
