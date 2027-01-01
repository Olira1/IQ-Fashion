import { useState } from 'react';
import { Check, KeyRound, Mail, Phone, Save, UserRound } from 'lucide-react';
import { useAuth } from '../../app/providers/AuthProvider';
import { apiRequest } from '../../services/apiClient';
import { useAdminWorkspace } from '../../hooks/useAdminWorkspace';
import ProfilePhotoField from '../../components/common/ProfilePhotoField';

export default function CenterSettingsPage() {
  const { user, updateProfilePhoto } = useAuth();
  const { data, loading, error: loadError, reload } = useAdminWorkspace();
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  async function saveProfile(event) {
    event.preventDefault(); setSaving(true); setError(''); setNotice('');
    const form = new FormData(event.currentTarget);
    try {
      await apiRequest('/api/v1/portal/profile', { method: 'PATCH', body: { fullName: String(form.get('fullName')).trim(), phone: String(form.get('phone')).trim() } });
      setNotice('Your profile details were saved. Sign out and back in to refresh the name shown in the header.');
    } catch (requestError) { setError(requestError.message || 'Could not save your profile.'); }
    finally { setSaving(false); }
  }

  async function saveCenter(event) {
    event.preventDefault(); setSaving(true); setError(''); setNotice('');
    const form = new FormData(event.currentTarget);
    const body = Object.fromEntries(['name', 'address', 'email', 'phone', 'website', 'description'].map((key) => [key, String(form.get(key) ?? '').trim()]));
    body.requireFullPaymentForCertificate = form.get('requireFullPaymentForCertificate') === 'on';
    try {
      await apiRequest('/api/v1/portal/settings', { method: 'PATCH', body });
      setNotice('Center settings were saved.'); await reload();
    } catch (requestError) { setError(requestError.message || 'Could not save center settings.'); }
    finally { setSaving(false); }
  }

  const center = data.settings ?? {};
  return <>
    <div className="page-heading"><div><div className="eyebrow">FASHION CENTER</div><h1>Settings &amp; profile</h1><p>Update center information and your Admin account profile.</p></div></div>
    {(notice || error || loadError) && <div className={`inline-notice ${error || loadError ? 'notice-error' : ''}`}><span>{error || loadError ? '!' : <Check size={14}/>}</span>{error || loadError || notice}<button onClick={() => { setNotice(''); setError(''); }} aria-label="Dismiss notification">×</button></div>}
    {loading ? <div className="surface-card">Loading center settings…</div> : <div className="profile-page-grid">
      <section className="surface-card profile-main-card"><div className="profile-hero"><span className="profile-large-avatar">{user?.profilePhotoUrl ? <img src={user.profilePhotoUrl} alt={`${user.name} profile`}/> : <UserRound size={24}/>}</span><div><h2>{user?.name}</h2><span className="profile-admin-role"><UserRound size={13}/> Admin</span></div></div><ProfilePhotoField name={user?.name} photoUrl={user?.profilePhotoUrl} onUploaded={updateProfilePhoto}/><form className="profile-edit-form" onSubmit={saveProfile}><label>Full name<div className="field-with-icon"><UserRound size={15}/><input name="fullName" required maxLength={160} defaultValue={user?.name ?? ''}/></div></label><label>Email address<div className="field-with-icon"><Mail size={15}/><input value={user?.email ?? ''} readOnly/></div></label><label>Phone number<div className="field-with-icon"><Phone size={15}/><input name="phone" maxLength={40} defaultValue={user?.phone ?? ''} placeholder="Add a phone number"/></div></label><button type="submit" className="button button-primary profile-save" disabled={saving}><Save size={14}/> Save profile</button></form></section>
      <section className="surface-card password-card"><div className="password-card-heading"><span className="profile-side-icon key-icon"><KeyRound size={17}/></span><div><h2>Change password</h2><p>Password changes are not available in this backend phase.</p></div></div><div className="password-disclaimer"><KeyRound size={13}/><span>Password reset and change flows are planned for a later phase. No password is stored or changed from this page.</span></div><button className="button button-outline" type="button" disabled>Change password</button></section>
      <section className="surface-card profile-main-card center-settings-form"><div className="password-card-heading"><span className="profile-side-icon"><Save size={17}/></span><div><h2>Center information</h2><p>These details and the certificate fee rule are stored in MySQL.</p></div></div><form className="profile-edit-form" onSubmit={saveCenter}><label>Center name<input name="name" required maxLength={160} defaultValue={center.name ?? ''}/></label><label>Email<input name="email" type="email" maxLength={254} defaultValue={center.email ?? ''}/></label><label>Phone<input name="phone" maxLength={40} defaultValue={center.phone ?? ''}/></label><label>Address<input name="address" maxLength={500} defaultValue={center.address ?? ''}/></label><label>Website<input name="website" maxLength={255} defaultValue={center.website ?? ''}/></label><label>Description<textarea name="description" maxLength={5000} rows={3} defaultValue={center.description ?? ''}/></label><label className="center-policy-toggle"><input name="requireFullPaymentForCertificate" type="checkbox" defaultChecked={Boolean(center.requireFullPaymentForCertificate)}/> Require full payment before certificate issuance</label><button type="submit" className="button button-primary profile-save" disabled={saving}><Save size={14}/> Save center settings</button></form></section>
    </div>}
  </>;
}
