import { Check, KeyRound, Mail, Phone, Save, UserRound } from 'lucide-react';
import { useState } from 'react';
import { useAuth } from '../../app/providers/AuthProvider';
import { apiRequest } from '../../services/apiClient';
import { useStudentWorkspace } from '../../hooks/useStudentWorkspace';

export default function StudentProfilePage() {
  const { user } = useAuth(); const { data, loading, error: loadError } = useStudentWorkspace();
  const [notice, setNotice] = useState(''); const [error, setError] = useState('');
  async function save(event) {
    event.preventDefault(); setError(''); setNotice(''); const form = new FormData(event.currentTarget);
    try { await apiRequest('/api/v1/portal/profile', { method: 'PATCH', body: { fullName: String(form.get('fullName')).trim(), phone: String(form.get('phone')).trim() } }); setNotice('Profile saved. Reload the page to refresh the name shown in the portal header.'); }
    catch (requestError) { setError(requestError.message || 'Could not save your profile.'); }
  }
  return <><div className="page-heading"><div><div className="eyebrow">STUDENT PORTAL</div><h1>My profile</h1><p>Update the personal details stored in your account.</p></div></div>{(error || loadError || notice) && <div className={`inline-notice ${error || loadError ? 'notice-error' : ''}`}><span>{error || loadError ? '!' : <Check size={14}/>}</span>{error || loadError || notice}</div>}{loading ? <div className="surface-card">Loading profile…</div> : <div className="student-profile-simple-grid"><section className="surface-card student-profile-card"><div className="student-profile-head"><div className="student-photo-wrap"><span>{user?.name?.split(' ').map((part) => part[0]).slice(0, 2).join('')}</span></div><div><span className="eyebrow">STUDENT PROFILE</span><h2>{data.profile?.fullName}</h2><span className="student-id-pill">{data.profile?.studentId ?? 'Student'}</span></div><span className="status-badge status-active"><i/> {data.profile?.status}</span></div><form className="profile-edit-form" onSubmit={save}><label>Full name<div className="field-with-icon"><UserRound size={15}/><input name="fullName" required maxLength={160} defaultValue={data.profile?.fullName ?? ''}/></div></label><label>Email address<div className="field-with-icon"><Mail size={15}/><input value={data.profile?.email ?? ''} readOnly/></div></label><label>Phone number<div className="field-with-icon"><Phone size={15}/><input name="phone" maxLength={40} defaultValue={data.profile?.phone ?? ''}/></div></label><button className="button button-primary" type="submit"><Save size={14}/> Save profile</button></form></section><section className="surface-card student-password-card"><div className="password-card-heading"><span className="profile-side-icon key-icon"><KeyRound size={16}/></span><div><h2>Password settings</h2><p>Password reset and change are planned for a later backend phase.</p></div></div><div className="password-disclaimer"><KeyRound size={13}/><span>This page does not collect or locally store password changes.</span></div><button className="button button-outline" disabled>Change password</button></section></div>}</>;
}
