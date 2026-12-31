import { AlertTriangle, Check, Download, FileArchive, FileUp, HardDriveDownload, History, ShieldCheck, Upload } from 'lucide-react';
import { useRef, useState } from 'react';
import { useAuth } from '../../app/providers/AuthProvider';
import { useDemoData } from '../../app/providers/DemoDataProvider';
import { demoDataService } from '../../services/demoDataService';
import { appendSystemAudit, formatDate } from './systemAdminUtils';
export default function SystemBackupPage() {
    const { user } = useAuth();
    const { data, updateData } = useDemoData();
    const fileRef = useRef(null);
    const [history, setHistory] = useState([]);
    const [message, setMessage] = useState('');
    function addHistory(action, result) {
        setHistory((previous) => [{ id: `${Date.now()}-${Math.random()}`, action, time: new Date().toISOString(), result }, ...previous].slice(0, 5));
    }
    function downloadSnapshot() {
        const body = JSON.stringify({ version: 2, exportedAt: new Date().toISOString(), data }, null, 2);
        const blob = new Blob([body], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const anchor = document.createElement('a');
        anchor.href = url;
        anchor.download = `atelier-demo-snapshot-${new Date().toISOString().slice(0, 10)}.json`;
        anchor.click();
        URL.revokeObjectURL(url);
        addHistory('Downloaded local data snapshot', 'success');
        setMessage('A JSON snapshot of the current browser demo data was downloaded.');
    }
    async function restoreSnapshot(event) {
        const file = event.target.files?.[0];
        if (!file)
            return;
        const raw = await file.text();
        const restored = demoDataService.parseSnapshot(raw);
        if (!restored) {
            addHistory('Restore local snapshot', 'error');
            setMessage('This file does not contain a valid Atelier demo data snapshot.');
            event.target.value = '';
            return;
        }
        const confirmed = window.confirm('Replace this browser’s current demo records with the selected snapshot? This will not change any server or shared account.');
        if (!confirmed) {
            event.target.value = '';
            return;
        }
        if (!user)
            return;
        const next = { ...restored, auditEvents: appendSystemAudit(restored, user, 'Restored local demo snapshot', file.name) };
        updateData(next);
        addHistory('Restored local browser snapshot', 'success');
        setMessage('The local demo records were restored from the selected snapshot.');
        event.target.value = '';
    }
    return <>
    <div className="page-heading"><div><div className="eyebrow">PLATFORM ADMINISTRATION</div><h1>Backup & recovery</h1><p>Export or restore demonstration records stored in this browser.</p></div><span className="backup-demo-pill"><HardDriveDownload size={14}/> Browser data only</span></div>
    <div className="backup-warning"><AlertTriangle size={16}/><div><strong>This is not a server backup system.</strong><span>There is no database, remote storage, schedule, or production recovery service connected. The snapshot below is a local JSON file of this browser’s demo data.</span></div></div>
    {message && <div className={`inline-notice ${message.startsWith('This file') ? 'notice-error' : ''}`}><span>{message.startsWith('This file') ? <AlertTriangle size={14}/> : <Check size={14}/>}</span>{message}<button onClick={() => setMessage('')} aria-label="Dismiss notification">×</button></div>}
    <div className="backup-action-grid"><section className="surface-card backup-action-card"><span className="backup-card-icon"><Download size={19}/></span><span className="eyebrow">EXPORT</span><h2>Download demo snapshot</h2><p>Save the current users, programs, enrollments, payments, certificates, and settings as a JSON file.</p><div className="snapshot-counts"><span><strong>{data.users.length}</strong> users</span><span><strong>{data.programs.length}</strong> programs</span><span><strong>{data.certificates.length}</strong> certificates</span></div><button className="button button-primary" onClick={downloadSnapshot}><FileArchive size={15}/> Download JSON snapshot</button></section><section className="surface-card backup-action-card"><span className="backup-card-icon restore-icon"><Upload size={19}/></span><span className="eyebrow">RESTORE</span><h2>Restore a local snapshot</h2><p>Import a valid snapshot JSON file to replace the current demo records in this browser.</p><div className="restore-limit"><ShieldCheck size={15}/><span>Only files from this app’s demo snapshot format are accepted.</span></div><input ref={fileRef} className="hidden-file-input" type="file" accept=".json,application/json" onChange={restoreSnapshot}/><button className="button button-outline" onClick={() => fileRef.current?.click()}><FileUp size={15}/> Choose snapshot file</button></section></div>
    <section className="surface-card snapshot-history"><div className="surface-head"><div><h2>Recent snapshot actions</h2><p>Actions in this panel are held in memory for the current page session.</p></div><History size={18} className="head-accent"/></div>{history.length ? <div className="snapshot-history-list">{history.map((item) => <div className="snapshot-history-item" key={item.id}><span className={`history-result-icon ${item.result}`}><Check size={13}/></span><div><strong>{item.action}</strong><small>{formatDate(item.time)} · {new Date(item.time).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}</small></div><span className={`history-status ${item.result}`}>{item.result === 'success' ? 'Complete' : 'Could not restore'}</span></div>)}</div> : <div className="backup-empty"><FileArchive size={18}/><span>No snapshot actions in this session yet.</span></div>}</section>
  </>;
}
