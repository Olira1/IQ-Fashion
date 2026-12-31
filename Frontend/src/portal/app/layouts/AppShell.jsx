import { ArrowUpRight, Bell, ChevronDown, CircleHelp, LogOut, Menu, RotateCcw, ShieldCheck, Sparkles, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../providers/AuthProvider';
import { useDemoData } from '../providers/DemoDataProvider';
import { BrandMark } from '../../components/common/BrandMark';
import { roleHome, roleLabel } from '../../hooks/useRoleRoute';
export default function AppShell() {
    const { user, signOut } = useAuth();
    const { resetData, scopeYear, scopeBatch, scopeAdminId, availableFashionAdmins, availableYears, availableBatches, setScopeYear, setScopeBatch, setScopeAdminId } = useDemoData();
    const [menuOpen, setMenuOpen] = useState(false);
    const [profileOpen, setProfileOpen] = useState(false);
    const navigate = useNavigate();
    useEffect(() => {
        if (!user)
            return;
        setScopeAdminId(user.role === 'admin' ? user.id : 'all');
        setScopeYear('all');
        setScopeBatch('all');
    }, [setScopeAdminId, setScopeBatch, setScopeYear, user, user?.id, user?.role]);
    if (!user)
        return null;
    const navItems = user.role === 'system_admin'
        ? [['Dashboard', '/system/dashboard'], ['Users', '/system/users'], ['Configuration', '/system/configuration'], ['Audit logs', '/system/audit'], ['Security', '/system/security'], ['Backup & recovery', '/system/backup'], ['My profile', '/system/profile']]
        : user.role === 'admin'
            ? [['Dashboard', '/center/dashboard'], ['Students', '/center/students'], ['Fee management', '/center/fees'], ['Training completion', '/center/completion'], ['Certificates', '/center/certificates'], ['Training programs', '/center/programs'], ['Verification', '/center/verification'], ['Reports', '/center/reports'], ['Settings & profile', '/center/settings']]
            : [['Dashboard', '/student/dashboard'], ['My profile', '/student/profile'], ['My training', '/student/training'], ['My fees', '/student/fees'], ['My certificates', '/student/certificates']];
    const leave = () => {
        signOut();
        navigate('/');
    };
    return (<div className="app-shell">
      <aside className={`sidebar ${menuOpen ? 'sidebar-open' : ''}`}>
        <div className="sidebar-head"><BrandMark /><button className="icon-button sidebar-close" onClick={() => setMenuOpen(false)} aria-label="Close navigation"><X size={18}/></button></div>
        <div className="portal-label">WORKSPACE</div>
        <nav className="side-nav" aria-label="Portal navigation">
          {navItems.map(([label, path]) => <NavLink key={path} to={path} onClick={() => setMenuOpen(false)} className={({ isActive }) => `side-link ${isActive ? 'active' : ''}`}>{label}</NavLink>)}
        </nav>
        <div className="sidebar-bottom">
          <div className="demo-note"><Sparkles size={16}/><div><strong>Demo workspace</strong><span>Data is saved on this device.</span></div></div>
          <button className="sidebar-reset" onClick={() => { if (window.confirm('Reset all demo data to its original sample records?'))
        resetData(); }}><RotateCcw size={15}/> Reset demo data</button>
          <div className="sidebar-foot"><CircleHelp size={16}/><span>Frontend demonstration</span><ArrowUpRight size={14}/></div>
        </div>
      </aside>
      {menuOpen && <button className="sidebar-scrim" onClick={() => setMenuOpen(false)} aria-label="Close navigation"/>}
      <div className="main-column">
        <header className="topbar">
          <div className="topbar-start"><button className="icon-button mobile-menu" onClick={() => setMenuOpen(true)} aria-label="Open navigation"><Menu size={20}/></button><div className="breadcrumb"><span>{roleLabel[user.role]}</span><b>/</b><span className="current">Workspace</span></div></div>
          <div className="topbar-actions">{(user.role === 'system_admin' || user.role === 'admin') && <div className="portal-scope-filters">{user.role === 'system_admin' && <label>Center<select value={scopeAdminId} onChange={(event) => { setScopeAdminId(event.target.value); setScopeYear('all'); setScopeBatch('all'); }} aria-label="Filter portal by Admin"><option value="all">All centers</option>{availableFashionAdmins.map((admin) => <option value={admin.id} key={admin.id}>{admin.name}</option>)}</select></label>}<label>Year<select value={scopeYear} onChange={(event) => { setScopeYear(event.target.value); setScopeBatch('all'); }} aria-label="Filter portal by year"><option value="all">All years</option>{availableYears.map((year) => <option value={year} key={year}>{year}</option>)}</select></label><label>Batch<select value={scopeBatch} onChange={(event) => setScopeBatch(event.target.value)} aria-label="Filter portal by batch"><option value="all">All batches</option>{availableBatches.map((batch) => <option value={batch} key={batch}>{batch}</option>)}</select></label></div>}<button className="help-link"><CircleHelp size={17}/><span>Help center</span></button><button className="icon-button notification-button" aria-label="Notifications"><Bell size={18}/><i /></button><button className="profile-trigger" onClick={() => setProfileOpen(!profileOpen)} aria-expanded={profileOpen}><span className="avatar">{user.profileImageDataUrl ? <img src={user.profileImageDataUrl} alt=""/> : user.name.split(' ').map((part) => part[0]).slice(0, 2).join('')}</span><span className="profile-copy"><strong>{user.name}</strong><small>{roleLabel[user.role]}</small></span><ChevronDown size={15}/></button>
            {profileOpen && <div className="profile-menu"><div className="profile-menu-head"><strong>{user.name}</strong><span>{user.email}</span></div><Link to={roleHome[user.role]} onClick={() => setProfileOpen(false)}>Workspace home</Link><button onClick={leave}><LogOut size={15}/> Sign out</button></div>}
          </div>
        </header>
        <main className="page-content"><div className="demo-banner"><ShieldCheck size={16}/><span><strong>Demo mode</strong> · Frontend data is stored locally and is not production-secure.</span></div><Outlet /></main>
      </div>
    </div>);
}
