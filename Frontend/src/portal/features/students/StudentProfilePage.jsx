import { Camera, Check, KeyRound, Save, UserRound, X } from 'lucide-react';
import { useState } from 'react';
import { useAuth } from '../../app/providers/AuthProvider';
import { useDemoData } from '../../app/providers/DemoDataProvider';
import { compressImageFile } from '../../utils/imageCompression';
export default function StudentProfilePage() {
    const { user } = useAuth();
    const { data, updateData } = useDemoData();
    const [photo, setPhoto] = useState(user?.profileImageDataUrl);
    const [notice, setNotice] = useState('');
    const [passwordNotice, setPasswordNotice] = useState('');
    if (!user)
        return null;
    const currentUser = user;
    function selectPhoto(event) {
        const file = event.target.files?.[0];
        if (!file)
            return;
        if (!file.type.startsWith('image/') || file.size > 3 * 1024 * 1024) {
            setNotice('Choose an image file no larger than 3 MB.');
            event.target.value = '';
            return;
        }
        void compressImageFile(file, 800).then((value) => { setPhoto(value); setNotice(''); }).catch(() => setNotice('This image could not be prepared. Try another file.'));
        event.target.value = '';
    }
    function savePhoto(event) {
        event.preventDefault();
        updateData({ ...data, users: data.users.map((account) => account.id === currentUser.id ? { ...account, profileImageDataUrl: photo } : account) });
        setNotice('Your profile photo was saved.');
    }
    function passwordDemo(event) {
        event.preventDefault();
        event.currentTarget.reset();
        setPasswordNotice('This is a frontend demonstration. No password was stored or changed.');
    }
    return <>
    <div className="page-heading"><div><div className="eyebrow">STUDENT PORTAL</div><h1>My profile</h1><p>Update your profile picture or preview the password form.</p></div></div>
    <div className="student-profile-simple-grid"><section className="surface-card student-profile-card"><div className="student-profile-head"><div className="student-photo-wrap">{photo ? <img src={photo} alt={`${user.name} profile`}/> : <span>{user.name.split(' ').map((part) => part[0]).slice(0, 2).join('')}</span>}<label className="photo-edit-button" aria-label="Change profile photo"><Camera size={13}/><input type="file" accept="image/*" onChange={selectPhoto}/></label></div><div><span className="eyebrow">STUDENT PROFILE</span><h2>{user.name}</h2><span className="student-id-pill">{user.studentId ?? 'Student'}</span></div><span className={`status-badge ${user.status === 'active' ? 'status-active' : 'status-inactive'}`}><i /> {user.status}</span></div>{notice && <div className={`inline-notice ${notice.startsWith('Choose') || notice.startsWith('This image') ? 'notice-error' : ''}`}><span>{notice.startsWith('Choose') || notice.startsWith('This image') ? '!' : <Check size={14}/>}</span>{notice}<button onClick={() => setNotice('')} aria-label="Dismiss notification"><X size={14}/></button></div>}<form className="student-photo-save-form" onSubmit={savePhoto}><div className="form-help"><UserRound size={14}/> Choose an image up to 3 MB. Your photo appears in your student profile and dashboard.</div><button className="button button-primary student-profile-save" type="submit"><Save size={14}/> Save profile photo</button></form></section>
      <section className="surface-card student-password-card"><div className="password-card-heading"><span className="profile-side-icon key-icon"><KeyRound size={16}/></span><div><h2>Password demonstration</h2><p>Not connected to authentication</p></div></div>{passwordNotice && <div className="inline-notice password-notice"><span>i</span>{passwordNotice}<button onClick={() => setPasswordNotice('')} aria-label="Dismiss notification">×</button></div>}<form className="password-demo-form" onSubmit={passwordDemo}><label>Current password<input type="password" autoComplete="current-password" required minLength={4}/></label><label>New password<input type="password" autoComplete="new-password" required minLength={8}/></label><label>Confirm new password<input type="password" autoComplete="new-password" required minLength={8}/></label><div className="password-disclaimer"><KeyRound size={13}/><span>Values are not saved or sent anywhere.</span></div><button className="button button-outline" type="submit">Preview password change</button></form></section>
    </div>
  </>;
}
