import { Check, ImagePlus, Save, ShieldCheck, Upload, X } from 'lucide-react';
import { useState } from 'react';
import { useAuth } from '../../app/providers/AuthProvider';
import { useDemoData } from '../../app/providers/DemoDataProvider';
import { appendSystemAudit } from '../system-admin/systemAdminUtils';
import { SettingToggle } from '../system-admin/SettingToggle';
import { compressImageFile } from '../../utils/imageCompression';
export default function CenterInstitutionPage() {
    const { user } = useAuth();
    const { data, updateData } = useDemoData();
    const [notice, setNotice] = useState('');
    const institution = data.institution;
    function saveProfile(event) {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        const nextInstitution = {
            ...institution,
            name: String(form.get('name')).trim(),
            address: String(form.get('address')).trim(),
            email: String(form.get('email')).trim(),
            phone: String(form.get('phone')).trim(),
            website: String(form.get('website')).trim(),
            description: String(form.get('description')).trim(),
        };
        const next = { ...data, institution: nextInstitution };
        updateData({ ...next, auditEvents: user ? appendSystemAudit(next, user, 'Updated fashion center information', nextInstitution.name) : next.auditEvents });
        setNotice('Training center details have been saved.');
    }
    function changeAsset(key, event) {
        const file = event.target.files?.[0];
        if (!file)
            return;
        if (!file.type.startsWith('image/')) {
            setNotice('Please choose an image file for this asset.');
            return;
        }
        if (file.size > 3 * 1024 * 1024) {
            setNotice('Image files must be 3 MB or smaller for this browser demo.');
            return;
        }
        void compressImageFile(file).then((imageData) => {
            const nextInstitution = { ...data.institution, [key]: imageData };
            const next = { ...data, institution: nextInstitution };
            updateData({ ...next, auditEvents: user ? appendSystemAudit(next, user, 'Updated certificate asset', key.replace('DataUrl', '')) : next.auditEvents });
            setNotice('Image preview saved in this browser.');
        }).catch(() => setNotice('This image could not be prepared for preview. Try another file.'));
        event.target.value = '';
    }
    function updateCertificateRule(value) {
        const nextInstitution = { ...data.institution, requireFullPaymentForCertificate: value };
        const next = { ...data, institution: nextInstitution };
        updateData({ ...next, auditEvents: user ? appendSystemAudit(next, user, 'Updated certificate fee policy', value ? 'Full payment required' : 'Payment not required') : next.auditEvents });
    }
    return <>
    <div className="page-heading"><div><div className="eyebrow">FASHION CENTER</div><h1>Fashion center</h1><p>Manage institution details and assets used on your certificates.</p></div><span className="center-profile-pill"><ShieldCheck size={14}/> Institution profile</span></div>
    {notice && <div className="inline-notice"><span><Check size={14}/></span>{notice}<button onClick={() => setNotice('')} aria-label="Dismiss notification"><X size={14}/></button></div>}
    <div className="institution-layout"><form className="surface-card institution-form" onSubmit={saveProfile}><div className="settings-card-title"><span className="settings-title-icon"><ImagePlus size={17}/></span><div><h2>Institution information</h2><p>These details are separate from the System Admin profile.</p></div></div><div className="institution-form-grid"><label>Institution name<input name="name" defaultValue={institution.name} required maxLength={120}/></label><label>Contact email<input name="email" type="email" defaultValue={institution.email} required/></label><label>Phone number<input name="phone" defaultValue={institution.phone} maxLength={40}/></label><label>Website<input name="website" defaultValue={institution.website} maxLength={160}/></label><label className="wide-field">Institution address<input name="address" defaultValue={institution.address} maxLength={180}/></label><label className="wide-field">Institution description<textarea name="description" rows={4} defaultValue={institution.description} maxLength={700}/></label></div><div className="institution-form-actions"><span>Saved locally in the demo browser.</span><button className="button button-primary" type="submit"><Save size={14}/> Save institution</button></div></form><aside className="institution-assets surface-card"><div className="settings-card-title"><span className="settings-title-icon orange-setting"><Upload size={16}/></span><div><h2>Certificate assets</h2><p>Upload images for certificate previews.</p></div></div><AssetUpload title="Institution logo" description="PNG or JPG · max 3 MB" value={institution.logoDataUrl} onSelect={(event) => changeAsset('logoDataUrl', event)}/> <AssetUpload title="Official seal" description="Transparent PNG works well" value={institution.sealDataUrl} onSelect={(event) => changeAsset('sealDataUrl', event)}/><AssetUpload title="Authorized signature" description="A clear image on a transparent background" value={institution.signatureDataUrl} onSelect={(event) => changeAsset('signatureDataUrl', event)}/><div className="asset-note"><ShieldCheck size={14}/> These images are stored as browser demo data and will be used on generated certificate previews.</div></aside></div>
    <section className="surface-card certificate-policy-card"><div className="settings-card-title"><span className="settings-title-icon"><ShieldCheck size={17}/></span><div><h2>Certificate fee policy</h2><p>Choose whether unpaid fees prevent certificate issuance.</p></div></div><SettingToggle checked={institution.requireFullPaymentForCertificate} onChange={updateCertificateRule} label="Require full payment before issuing a certificate" description="When enabled, admins can review completed training but cannot issue a certificate while a balance remains. This is independent from training completion."/></section>
  </>;
}
function AssetUpload({ title, description, value, onSelect }) {
    return <label className="asset-upload"><span className="asset-preview">{value ? <img src={value} alt={`${title} preview`}/> : <ImagePlus size={18}/>}</span><span className="asset-copy"><strong>{title}</strong><small>{description}</small></span><span className="asset-button">{value ? 'Replace' : 'Upload'}<Upload size={12}/></span><input type="file" accept="image/*" onChange={onSelect}/></label>;
}
