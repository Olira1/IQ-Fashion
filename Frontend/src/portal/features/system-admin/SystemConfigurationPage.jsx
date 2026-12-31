import { Check, Globe2, Mail, Save, Settings2, ShieldCheck } from 'lucide-react';
import { useState } from 'react';
import { useAuth } from '../../app/providers/AuthProvider';
import { useDemoData } from '../../app/providers/DemoDataProvider';
import { appendSystemAudit } from './systemAdminUtils';
import { SettingToggle } from './SettingToggle';
export default function SystemConfigurationPage() {
    const { user } = useAuth();
    const { data, updateData } = useDemoData();
    const [saved, setSaved] = useState(false);
    const settings = data.systemSettings;
    function submit(event) {
        event.preventDefault();
        if (!user)
            return;
        const fields = new FormData(event.currentTarget);
        const nextSettings = {
            ...settings,
            platformName: String(fields.get('platformName')).trim(),
            supportEmail: String(fields.get('supportEmail')).trim(),
            dateFormat: String(fields.get('dateFormat')),
            sessionTimeoutMinutes: Number(fields.get('sessionTimeoutMinutes')),
        };
        const next = { ...data, systemSettings: nextSettings };
        updateData({ ...next, auditEvents: appendSystemAudit(next, user, 'Updated system configuration', nextSettings.platformName) });
        setSaved(true);
        window.setTimeout(() => setSaved(false), 3200);
    }
    function toggleMaintenance(value) {
        if (!user)
            return;
        const nextSettings = { ...settings, maintenanceMode: value };
        const next = { ...data, systemSettings: nextSettings };
        updateData({ ...next, auditEvents: appendSystemAudit(next, user, value ? 'Enabled demo maintenance indicator' : 'Disabled demo maintenance indicator', 'System configuration') });
    }
    return <>
    <div className="page-heading"><div><div className="eyebrow">PLATFORM ADMINISTRATION</div><h1>System configuration</h1><p>Manage general platform preferences for this local demonstration.</p></div>{saved && <span className="saved-indicator"><Check size={14}/> Changes saved</span>}</div>
    <div className="configuration-layout"><form className="configuration-main" onSubmit={submit}><section className="surface-card settings-card"><div className="settings-card-title"><span className="settings-title-icon"><Globe2 size={17}/></span><div><h2>General settings</h2><p>Basic identity and regional display preferences.</p></div></div><div className="settings-form-grid"><label>Platform name<input name="platformName" defaultValue={settings.platformName} required maxLength={90}/></label><label>Support email<input name="supportEmail" type="email" defaultValue={settings.supportEmail} required/></label><label>Date format<select name="dateFormat" defaultValue={settings.dateFormat}><option value="en-GB">DD / MM / YYYY</option><option value="en-US">MM / DD / YYYY</option></select></label><label>Session timeout<select name="sessionTimeoutMinutes" defaultValue={settings.sessionTimeoutMinutes}><option value={30}>30 minutes</option><option value={60}>60 minutes</option><option value={120}>2 hours</option><option value={240}>4 hours</option></select></label></div><div className="readonly-config-row"><span><strong>Default currency</strong><small>Financial records are displayed in Ethiopian Birr.</small></span><span className="config-readonly-value">ETB · Ethiopian Birr</span></div></section><section className="surface-card settings-card"><div className="settings-card-title"><span className="settings-title-icon"><Settings2 size={17}/></span><div><h2>Platform behavior</h2><p>Interface-level switches for the demonstration workspace.</p></div></div><SettingToggle checked={settings.maintenanceMode} onChange={toggleMaintenance} label="Maintenance notice" description="Show a maintenance indicator in the demo workspace. This does not block access."/><SettingToggle checked={true} onChange={() => undefined} label="Demonstration mode" description="Always on. This application uses local demo data and is not production authentication."/><div className="settings-disclaimer"><ShieldCheck size={15}/><span>Configuration changes are stored on this browser. They do not change the institution profile or configure a server.</span></div></section><div className="config-submit-row"><span>Updates are recorded in the system audit log.</span><button className="button button-primary" type="submit"><Save size={14}/> Save settings</button></div></form><aside className="surface-card configuration-aside"><div className="settings-card-title"><span className="settings-title-icon orange-setting"><Mail size={16}/></span><div><h2>System support</h2><p>Default contact information</p></div></div><div className="support-info"><span>Platform support</span><strong>{settings.supportEmail}</strong><small>Displayed for demo reference</small></div><div className="support-callout"><ShieldCheck size={16}/><span>Institution details are managed separately by the Admin.</span></div></aside></div>
  </>;
}
