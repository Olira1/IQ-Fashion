import { Check, KeyRound, Mail, Phone, Save, Upload, UserRound } from 'lucide-react';
import { useState } from 'react';
import { useAuth } from '../../app/providers/AuthProvider';
import { useDemoData } from '../../app/providers/DemoDataProvider';
import { compressImageFile } from '../../utils/imageCompression';
import { appendSystemAudit, initials } from '../system-admin/systemAdminUtils';
export default function CenterSettingsPage() {
    const { user } = useAuth();
    const { data, updateData } = useDemoData();
    const [photo, setPhoto] = useState(user?.profileImageDataUrl);
    const [profileNotice, setProfileNotice] = useState('');
    const [passwordNotice, setPasswordNotice] = useState('');
    if (!user)
        return null;
    const currentUser = user;
    function onPhotoChange(event) {
        const file = event.target.files?.[0];
        if (!file)
            return;
        if (!file.type.startsWith('image/') || file.size > 3 * 1024 * 1024) {
            setProfileNotice('Choose an image file no larger than 3 MB.');
            event.target.value = '';
            return;
        }
        void compressImageFile(file, 800).then((value) => { setPhoto(value); setProfileNotice(''); }).catch(() => setProfileNotice('This image could not be prepared. Try another image.'));
    }
    function saveProfile(event) {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        const name = String(form.get('name') ?? '').trim();
        const phone = String(form.get('phone') ?? '').trim();
        const next = { ...data, users: data.users.map((account) => account.id === currentUser.id ? { ...account, name, phone, profileImageDataUrl: photo } : account) };
        updateData({ ...next, auditEvents: appendSystemAudit(next, currentUser, 'Updated Admin profile', name) });
        setProfileNotice('Your profile details were saved.');
    }
    function previewPasswordChange(event) {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        const newPassword = String(form.get('newPassword') ?? '');
        const confirmPassword = String(form.get('confirmPassword') ?? '');
        if (newPassword !== confirmPassword) {
            setPasswordNotice('The new password and confirmation do not match.');
            return;
        }
        setPasswordNotice('The form is valid. Password changes are not connected to authentication in this local demo.');
        event.currentTarget.reset();
    }
    return <>
    <div className="page-heading"><div><div className="eyebrow">FASHION CENTER</div><h1>Settings &amp; profile</h1><p>Update your account details and profile photo.</p></div></div>
    <div className="profile-page-grid"><section className="surface-card profile-main-card"><div className="profile-hero"><span className="profile-large-avatar">{photo ? <img src={photo} alt="Admin profile"/> : initials(user.name)}</span><div><h2>{user.name}</h2><span className="profile-admin-role"><UserRound size={13}/> Admin</span></div><span className="status-badge status-active"><i /> Active</span></div>
      {profileNotice && <div className={`inline-notice ${profileNotice.startsWith('Choose') || profileNotice.startsWith('This image') ? 'notice-error' : ''}`}><span>{profileNotice.startsWith('Choose') || profileNotice.startsWith('This image') ? '!' : <Check size={14}/>}</span>{profileNotice}<button onClick={() => setProfileNotice('')} aria-label="Dismiss notification">×</button></div>}
      <form className="profile-edit-form" onSubmit={saveProfile}><div className="profile-photo-field"><span>Profile photo</span><div className="profile-photo-control"><span className="profile-photo-preview">{photo ? <img src={photo} alt="Profile preview"/> : initials(user.name)}</span><label className="button button-outline profile-photo-button"><Upload size={14}/> {photo ? 'Change photo' : 'Upload photo'}<input type="file" accept="image/*" onChange={onPhotoChange}/></label><small>Image file, up to 3 MB</small></div></div><label>Full name<div className="field-with-icon"><UserRound size={15}/><input name="name" required maxLength={100} defaultValue={user.name}/></div></label><label>Email address<div className="field-with-icon"><Mail size={15}/><input value={user.email} readOnly/></div></label><label>Phone number<div className="field-with-icon"><Phone size={15}/><input name="phone" maxLength={40} defaultValue={user.phone ?? ''} placeholder="Add a phone number"/></div></label><button type="submit" className="button button-primary profile-save"><Save size={14}/> Save profile</button></form>
    </section><section className="surface-card password-card"><div className="password-card-heading"><span className="profile-side-icon key-icon"><KeyRound size={17}/></span><div><h2>Change password</h2><p>Update your sign-in password.</p></div></div>{passwordNotice && <div className={`inline-notice password-notice ${passwordNotice.startsWith('The new password and') ? 'notice-error' : ''}`}><span>{passwordNotice.startsWith('The new password and') ? '!' : 'i'}</span>{passwordNotice}<button onClick={() => setPasswordNotice('')} aria-label="Dismiss notification">×</button></div>}<form className="password-demo-form" onSubmit={previewPasswordChange}><label>Current password<input name="currentPassword" type="password" autoComplete="current-password" required minLength={4}/></label><label>New password<input name="newPassword" type="password" autoComplete="new-password" required minLength={8}/></label><label>Confirm new password<input name="confirmPassword" type="password" autoComplete="new-password" required minLength={8}/></label><div className="password-disclaimer"><KeyRound size={13}/><span>This local demo has no authentication service connected. The form checks the new password, but does not change sign-in credentials.</span></div><button className="button button-outline" type="submit">Validate password change</button></form></section></div>
  </>;
}
