import { Check, Fingerprint, KeyRound, LockKeyhole, Shield, ShieldCheck, Smartphone } from 'lucide-react';
import { useAuth } from '../../app/providers/AuthProvider';
import { useDemoData } from '../../app/providers/DemoDataProvider';
import { appendSystemAudit } from './systemAdminUtils';
import { SettingToggle } from './SettingToggle';
export default function SystemSecurityPage() {
    const { user } = useAuth();
    const { data, updateData } = useDemoData();
    const settings = data.systemSettings;
    function updateFlag(key, value) {
        if (!user)
            return;
        const nextSettings = { ...settings, [key]: value };
        const next = { ...data, systemSettings: nextSettings };
        const target = key === 'adminTwoFactorDemo' ? 'Admin two-step sign-in' : 'Login notification preferences';
        updateData({ ...next, auditEvents: appendSystemAudit(next, user, value ? 'Enabled demo security setting' : 'Disabled demo security setting', target) });
    }
    return <>
    <div className="page-heading"><div><div className="eyebrow">PLATFORM ADMINISTRATION</div><h1>Security settings</h1><p>Review account safety options for the frontend demonstration.</p></div><span className="security-demo-pill"><ShieldCheck size={14}/> Demo controls</span></div>
    <div className="security-callout"><Shield size={17}/><div><strong>These controls do not secure a production account.</strong><span>Real sign-in, session enforcement, and security policy must be implemented by the future backend. No password or authentication secret is stored here.</span></div></div>
    <div className="security-layout"><section className="surface-card security-main"><div className="settings-card-title"><span className="settings-title-icon"><LockKeyhole size={17}/></span><div><h2>Account protection</h2><p>Visual preference settings for this local demo.</p></div></div><SettingToggle checked={settings.adminTwoFactorDemo} onChange={(value) => updateFlag('adminTwoFactorDemo', value)} label="Two-step sign-in preference" description="Records a preference for a second sign-in step. No verification code is sent or enforced."/><SettingToggle checked={settings.loginNotificationsDemo} onChange={(value) => updateFlag('loginNotificationsDemo', value)} label="Sign-in activity notifications" description="Records whether the demo account would request sign-in notices. No messages are sent."/><div className="security-session"><span className="security-option-icon"><KeyRound size={16}/></span><div><strong>Session handling</strong><small>Demo session uses browser session storage and can be cleared when you sign out.</small></div><span className="session-value">{data.systemSettings.sessionTimeoutMinutes} min setting</span></div></section><aside className="surface-card security-summary"><div className="security-summary-icon"><Fingerprint size={21}/></div><span className="eyebrow">CURRENT DEMO STATE</span><h2>Interface only</h2><p>Security options are saved with the demonstration settings so you can explore the administrative screens.</p><div className="security-check-row"><Check size={14}/><span>Demo mode stays enabled</span></div><div className="security-check-row"><Check size={14}/><span>No real credentials are stored</span></div><div className="security-check-row"><Check size={14}/><span>Role checks only control the UI</span></div><div className="security-mini-note"><Smartphone size={14}/> Local browser data can be cleared by the user.</div></aside></div>
  </>;
}
