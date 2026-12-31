import { Check, KeyRound, Mail, Phone, Save, ShieldCheck, UserRound } from 'lucide-react';
import { useState } from 'react';
import { useAuth } from '../../app/providers/AuthProvider';
import { useDemoData } from '../../app/providers/DemoDataProvider';
import { compressImageFile } from '../../utils/imageCompression';
import { appendSystemAudit, formatDate, initials } from './systemAdminUtils';
export default function SystemProfilePage() {
    const { user } = useAuth();
    const { data, updateData } = useDemoData();
    if (!user)
        return null;
    const currentUser = user;
    const [profileNotice, setProfileNotice] = useState('');
    const [passwordNotice, setPasswordNotice] = useState('');
    const [photo, setPhoto] = useState(currentUser?.profileImageDataUrl);
    function onPhotoChange(event) {
        const file = event.target.files?.[0];
        if (!file)
            return;
        if (!file.type.startsWith('image/') || file.size > 3 * 1024 * 1024) {
            setProfileNotice('Choose an image file no larger than 3 MB.');
            event.target.value = '';
            return;
        }
        void compressImageFile(file, 800)
            .then((value) => { setPhoto(value); setProfileNotice(''); })
            .catch(() => setProfileNotice('This image could not be prepared. Try another image.'));
    }
    function saveProfile(event) {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        const name = String(form.get('name')).trim();
        const email = String(form.get('email')).trim().toLowerCase();
        const phone = String(form.get('phone')).trim();
        const duplicate = data.users.some((account) => account.email.toLowerCase() === email && account.id !== currentUser.id);
        if (duplicate) {
            setProfileNotice('That email address is already used by another account.');
            return;
        }
        const next = { ...data, users: data.users.map((account) => account.id === currentUser.id ? { ...account, name, email, phone, profileImageDataUrl: photo } : account) };
        updateData({ ...next, auditEvents: appendSystemAudit(next, currentUser, 'Updated system profile', name) });
        setProfileNotice('Your profile details were saved on this device.');
    }
    function demoPassword(event) {
        event.preventDefault();
        event.currentTarget.reset();
        setPasswordNotice('This password interaction is only a UI demonstration. No password was stored or changed.');
    }
    return <>
    <div className="page-heading"><div><div className="eyebrow">PLATFORM ADMINISTRATION</div><h1>My profile</h1><p>Manage your System Admin contact details.</p></div></div>
    <div className="profile-page-grid">
      <section className="surface-card profile-main-card">
        <div className="profile-hero">
          <span className="profile-large-avatar">{photo ? <img src={photo} alt="System Admin profile"/> : initials(currentUser.name)}</span>
          <div><h2>{currentUser.name}</h2><span className="profile-admin-role"><ShieldCheck size={13}/> System Admin</span></div>
          <span className="status-badge status-active"><i /> Active</span>
        </div>
        <div className="profile-section-heading"><div><h3>Personal information</h3><p>These details belong to your platform account.</p></div></div>
        {profileNotice && <div className={`inline-notice ${profileNotice.startsWith('That email') || profileNotice.startsWith('Choose') || profileNotice.startsWith('This image') ? 'notice-error' : ''}`}><span>{profileNotice.startsWith('That email') || profileNotice.startsWith('Choose') || profileNotice.startsWith('This image') ? '!' : <Check size={14}/>}</span>{profileNotice}<button onClick={() => setProfileNotice('')} aria-label="Dismiss notification">×</button></div>}
        <form className="profile-edit-form" onSubmit={saveProfile}>
          <div className="profile-photo-field"><span>Profile photo</span><div className="profile-photo-control"><span className="profile-photo-preview">{photo ? <img src={photo} alt="Profile preview"/> : initials(currentUser.name)}</span><label className="button button-outline profile-photo-button">{photo ? 'Change photo' : 'Upload photo'}<input type="file" accept="image/*" onChange={onPhotoChange}/></label><small>Image file, up to 3 MB</small></div></div>
          <label>Full name<div className="field-with-icon"><UserRound size={15}/><input name="name" required maxLength={100} defaultValue={currentUser.name}/></div></label>
          <label>Email address<div className="field-with-icon"><Mail size={15}/><input name="email" type="email" required maxLength={160} defaultValue={currentUser.email}/></div></label>
          <label>Phone number<div className="field-with-icon"><Phone size={15}/><input name="phone" maxLength={40} defaultValue={currentUser.phone ?? ''} placeholder="Add a phone number"/></div></label>
          <div className="profile-readonly"><span>Account type</span><strong>System Admin</strong></div>
          <div className="profile-readonly"><span>Member since</span><strong>{formatDate(currentUser.createdAt)}</strong></div>
          <button type="submit" className="button button-primary profile-save"><Save size={14}/> Save profile</button>
        </form>
      </section>
      <aside className="profile-side-column">
        <section className="surface-card profile-info-card"><span className="profile-side-icon"><ShieldCheck size={18}/></span><span className="eyebrow">ACCOUNT SCOPE</span><h2>Platform administrator</h2><p>Your profile is separate from each training center's institutional settings.</p><div className="scope-line"><Check size={14}/><span>Manage platform accounts</span></div><div className="scope-line"><Check size={14}/><span>Review system activity</span></div><div className="scope-line muted-scope"><span className="scope-dash">-</span><span>Center branding is managed by its Admin.</span></div></section>
        <section className="surface-card password-card"><div className="password-card-heading"><span className="profile-side-icon key-icon"><KeyRound size={17}/></span><div><h2>Password demonstration</h2><p>Frontend interface only</p></div></div>{passwordNotice && <div className="inline-notice password-notice"><span>i</span>{passwordNotice}<button onClick={() => setPasswordNotice('')} aria-label="Dismiss notification">×</button></div>}<form className="password-demo-form" onSubmit={demoPassword}><label>Current password<input type="password" autoComplete="current-password" required minLength={4}/></label><label>New password<input type="password" autoComplete="new-password" required minLength={8}/></label><label>Confirm new password<input type="password" autoComplete="new-password" required minLength={8}/></label><div className="password-disclaimer"><KeyRound size={13}/><span>Values stay in this form only. Passwords are not persisted or changed.</span></div><button className="button button-outline" type="submit">Preview password change</button></form></section>
      </aside>
    </div>
  </>;
}
