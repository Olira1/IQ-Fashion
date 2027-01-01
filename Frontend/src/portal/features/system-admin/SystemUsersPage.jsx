import { Building2, Check, Plus, Search, Shield, UserRound, UsersRound } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useAuth } from '../../app/providers/AuthProvider';
import { apiRequest } from '../../services/apiClient';
import { formatDate, initials, roleName } from './systemAdminUtils';

export default function SystemUsersPage() {
  const { user: actor } = useAuth();
  const [users, setUsers] = useState([]);
  const [centers, setCenters] = useState([]);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [dialog, setDialog] = useState(null);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      const [usersResult, centersResult] = await Promise.all([
        apiRequest('/api/v1/portal/users?limit=100'),
        apiRequest('/api/v1/portal/centers'),
      ]);
      setUsers([actor, ...usersResult.data.map((item) => ({ ...item, name: item.fullName }))]);
      setCenters(centersResult.data);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  }, [actor]);

  useEffect(() => {
    let active = true;
    Promise.all([
      apiRequest('/api/v1/portal/users?limit=100'),
      apiRequest('/api/v1/portal/centers'),
    ]).then(([usersResult, centersResult]) => {
      if (!active) return;
      setUsers([actor, ...usersResult.data.map((item) => ({ ...item, name: item.fullName }))]);
      setCenters(centersResult.data);
    }).catch((requestError) => {
      if (active) setError(requestError.message);
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, [actor]);

  const filtered = useMemo(() => users.filter((account) => {
    const text = `${account.name} ${account.email} ${account.phone || ''} ${account.studentId || ''}`.toLowerCase();
    return text.includes(search.trim().toLowerCase())
      && (roleFilter === 'all' || account.role === roleFilter)
      && (statusFilter === 'all' || account.status === statusFilter);
  }).sort((a, b) => a.name.localeCompare(b.name)), [users, roleFilter, search, statusFilter]);

  async function createCenter(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const name = String(form.get('name')).trim();
    const slug = String(form.get('slug')).trim().toLowerCase();
    setSaving(true);
    setError('');
    try {
      await apiRequest('/api/v1/portal/centers', { method: 'POST', body: { name, slug } });
      setNotice(`${name} was added.`);
      setDialog(null);
      await load();
    } catch (requestError) {
      setError(requestError.message);
    } finally { setSaving(false); }
  }

  async function createAdmin(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const body = {
      centerId: String(form.get('centerId')),
      fullName: String(form.get('fullName')).trim(),
      email: String(form.get('email')).trim().toLowerCase(),
      phone: String(form.get('phone')).trim(),
      password: String(form.get('password')),
    };
    setSaving(true);
    setError('');
    try {
      await apiRequest('/api/v1/portal/admins', { method: 'POST', body });
      setNotice(`The Admin account for ${body.fullName} was created.`);
      setDialog(null);
      await load();
    } catch (requestError) {
      setError(requestError.message);
    } finally { setSaving(false); }
  }

  async function toggleStatus(account) {
    if (!window.confirm(`${account.status === 'active' ? 'Deactivate' : 'Activate'} ${account.name}’s account?`)) return;
    const status = account.status === 'active' ? 'inactive' : 'active';
    try {
      await apiRequest(`/api/v1/portal/users/${account.id}/status`, { method: 'PATCH', body: { status } });
      setNotice(`${account.name}’s account is now ${status}.`);
      await load();
    } catch (requestError) { setError(requestError.message); }
  }

  return <>
    <div className="page-heading"><div><div className="eyebrow">PLATFORM ADMINISTRATION</div><h1>User management</h1><p>Manage center Admin accounts from the backend.</p></div><div className="heading-actions"><button className="button button-outline" onClick={() => { setError(''); setDialog('center'); }}><Building2 size={15}/> Add center</button><button className="button button-primary" onClick={() => { setError(''); setDialog('admin'); }}><Plus size={15}/> Create Admin</button></div></div>
    {notice && <div className="inline-notice"><span><Check size={14}/></span>{notice}<button onClick={() => setNotice('')} aria-label="Dismiss notification">×</button></div>}
    {error && !dialog && <div className="form-error login-error" role="alert">{error}<button className="error-retry" onClick={() => { setError(''); void load(); }}>Retry</button></div>}
    <div className="user-stat-row">
      {[['All accounts', 'all', users.length], ['System Admins', 'system_admin', users.filter((item) => item.role === 'system_admin').length], ['Admins', 'admin', users.filter((item) => item.role === 'admin').length], ['Students', 'student', users.filter((item) => item.role === 'student').length]].map(([label, filter, value], index) => <button key={filter} className={`user-stat ${roleFilter === filter ? 'selected' : ''}`} onClick={() => setRoleFilter(filter)}><span className={`user-stat-icon user-stat-tone-${index}`}><UsersRound size={16}/></span><span><small>{label}</small><strong>{value}</strong></span></button>)}
    </div>
    <section className="surface-card users-panel"><div className="users-panel-head"><div><h2>Registered accounts <span>{filtered.length}</span></h2><p>Accounts are loaded from MySQL. Student accounts are included for review.</p></div></div><div className="user-filters"><label className="user-search"><Search size={16}/><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search name, email, phone, or ID"/></label><label className="select-filter"><select value={roleFilter} onChange={(event) => setRoleFilter(event.target.value)} aria-label="Filter by account type"><option value="all">All account types</option><option value="system_admin">System Admin</option><option value="admin">Admin</option><option value="student">Student</option></select></label><label className="select-filter"><select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} aria-label="Filter by account status"><option value="all">Any status</option><option value="active">Active</option><option value="inactive">Inactive</option></select></label></div>
      {loading ? <div className="users-empty"><span className="route-loading">Loading accounts…</span></div> : <div className="table-scroll"><table className="data-table users-table"><thead><tr><th>ACCOUNT</th><th>ACCOUNT TYPE</th><th>CONTACT</th><th>CENTER</th><th>CREATED</th><th>STATUS</th><th className="actions-column">ACTIONS</th></tr></thead><tbody>{filtered.map((account, index) => <tr key={account.id}><td><div className="person-cell"><span className={`person-avatar avatar-tone-${index % 4}`}>{initials(account.name)}</span><span><strong>{account.name}</strong><small>{account.studentId ?? account.id.slice(0, 13)}</small></span></div></td><td><span className={`account-role role-${account.role}`}>{account.role === 'system_admin' ? <Shield size={12}/> : <UserRound size={12} />}{roleName(account.role)}</span></td><td><div className="contact-cell"><span>{account.email}</span>{account.phone && <small>{account.phone}</small>}</div></td><td>{centers.find((center) => center.id === account.centerId)?.name || (account.role === 'system_admin' ? 'Platform' : '—')}</td><td>{account.createdAt ? formatDate(account.createdAt) : '—'}</td><td><span className={`status-badge ${account.status === 'active' ? 'status-active' : 'status-inactive'}`}><i/> {account.status === 'active' ? 'Active' : 'Inactive'}</span></td><td><div className="account-actions">{account.role !== 'system_admin' && <button className="table-action" onClick={() => toggleStatus(account)} aria-label={`${account.status === 'active' ? 'Deactivate' : 'Activate'} ${account.name}`} title={`${account.status === 'active' ? 'Deactivate' : 'Activate'} account`}>{account.status === 'active' ? '×' : '✓'}</button>}</div></td></tr>)}{filtered.length === 0 && <tr><td colSpan="7"><div className="users-empty">{users.length ? 'No accounts match these filters.' : 'No accounts are available yet.'}</div></td></tr>}</tbody></table></div>}
    </section>
    {dialog && <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget && !saving) setDialog(null); }}><section className="admin-modal" role="dialog" aria-modal="true" aria-labelledby="system-users-dialog"><div className="modal-head"><div><span className="eyebrow">SYSTEM ADMIN</span><h2 id="system-users-dialog">{dialog === 'center' ? 'Add a fashion center' : 'Create an Admin account'}</h2></div><button className="icon-button" onClick={() => setDialog(null)} aria-label="Close dialog">×</button></div>
      {dialog === 'center' ? <form className="account-form" onSubmit={createCenter}><label>Center name<input name="name" required maxLength={160} placeholder="IQ Fashion Center"/></label><label>URL slug<input name="slug" required maxLength={100} pattern="[a-z0-9]+(-[a-z0-9]+)*" placeholder="iq-fashion-center"/></label>{error && <div className="form-error">{error}</div>}<div className="modal-actions"><button className="button button-outline" type="button" onClick={() => setDialog(null)}>Cancel</button><button className="button button-primary" disabled={saving}>{saving ? 'Saving…' : 'Create center'}</button></div></form>
        : <form className="account-form" onSubmit={createAdmin}><label>Fashion center<select name="centerId" required defaultValue=""><option value="" disabled>Select a center</option>{centers.filter((center) => center.status === 'active').map((center) => <option key={center.id} value={center.id}>{center.name}</option>)}</select></label><label>Full name<input name="fullName" required maxLength={160}/></label><label>Email address<input name="email" type="email" required maxLength={254}/></label><label>Phone number<input name="phone" maxLength={40}/></label><label>Initial password<input name="password" type="password" autoComplete="new-password" minLength={12} maxLength={1024} required/><small className="optional-label">At least 12 characters. Share it with the Admin through a secure channel.</small></label>{error && <div className="form-error">{error}</div>}{centers.length === 0 && <div className="form-help">Add a center before creating its Admin account.</div>}<div className="modal-actions"><button className="button button-outline" type="button" onClick={() => setDialog(null)}>Cancel</button><button className="button button-primary" disabled={saving || centers.length === 0}>{saving ? 'Saving…' : 'Create Admin'}</button></div></form>}
    </section></div>}
  </>;
}
