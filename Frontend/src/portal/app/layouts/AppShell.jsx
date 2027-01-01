import { ArrowUpRight, Bell, ChevronDown, CircleHelp, LogOut, Menu, ShieldCheck, Sparkles, X } from 'lucide-react';
import { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../providers/AuthProvider';
import { BrandMark } from '../../components/common/BrandMark';
import { roleHome, roleLabel } from '../../hooks/useRoleRoute';

export default function AppShell() {
  const { user, signOut } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const navigate = useNavigate();
  if (!user) return null;

  const navItems = user.role === 'system_admin'
    ? [['Dashboard', '/system/dashboard'], ['Users', '/system/users'], ['Configuration', '/system/configuration'], ['Audit logs', '/system/audit'], ['Security', '/system/security'], ['Backup & recovery', '/system/backup'], ['My profile', '/system/profile']]
    : user.role === 'admin'
      ? [['Dashboard', '/center/dashboard'], ['Students', '/center/students'], ['Fee management', '/center/fees'], ['Training completion', '/center/completion'], ['Certificates', '/center/certificates'], ['Training programs', '/center/programs'], ['Verification', '/center/verification'], ['Reports', '/center/reports'], ['Settings & profile', '/center/settings']]
      : [['Dashboard', '/student/dashboard'], ['My profile', '/student/profile'], ['My training', '/student/training'], ['My fees', '/student/fees'], ['My certificates', '/student/certificates']];

  function leave() {
    void signOut();
    navigate('/', { replace: true });
  }

  return <div className="app-shell">
    <aside className={`sidebar ${menuOpen ? 'sidebar-open' : ''}`}>
      <div className="sidebar-head"><BrandMark/><button className="icon-button sidebar-close" onClick={() => setMenuOpen(false)} aria-label="Close navigation"><X size={18}/></button></div>
      <div className="portal-label">WORKSPACE</div>
      <nav className="side-nav" aria-label="Portal navigation">{navItems.map(([label, path]) => <NavLink key={path} to={path} onClick={() => setMenuOpen(false)} className={({ isActive }) => `side-link ${isActive ? 'active' : ''}`}>{label}</NavLink>)}</nav>
      <div className="sidebar-bottom"><div className="demo-note"><Sparkles size={16}/><div><strong>Connected account</strong><span>Sign-in uses the backend session.</span></div></div><div className="sidebar-foot"><CircleHelp size={16}/><span>IQ Fashion workspace</span><ArrowUpRight size={14}/></div></div>
    </aside>
    {menuOpen && <button className="sidebar-scrim" onClick={() => setMenuOpen(false)} aria-label="Close navigation"/>}
    <div className="main-column">
      <header className="topbar">
        <div className="topbar-start"><button className="icon-button mobile-menu" onClick={() => setMenuOpen(true)} aria-label="Open navigation"><Menu size={20}/></button><div className="breadcrumb"><span>{roleLabel[user.role]}</span><b>/</b><span className="current">Workspace</span></div></div>
        <div className="topbar-actions"><button className="help-link"><CircleHelp size={17}/><span>Help center</span></button><button className="icon-button notification-button" aria-label="Notifications"><Bell size={18}/><i/></button><button className="profile-trigger" onClick={() => setProfileOpen(!profileOpen)} aria-expanded={profileOpen}><span className="avatar">{user.name.split(' ').map((part) => part[0]).slice(0, 2).join('')}</span><span className="profile-copy"><strong>{user.name}</strong><small>{roleLabel[user.role]}</small></span><ChevronDown size={15}/></button>
          {profileOpen && <div className="profile-menu"><div className="profile-menu-head"><strong>{user.name}</strong><span>{user.email}</span></div><Link to={roleHome[user.role]} onClick={() => setProfileOpen(false)}>Workspace home</Link><button onClick={leave}><LogOut size={15}/> Sign out</button></div>}
        </div>
      </header>
      <main className="page-content"><div className="demo-banner"><ShieldCheck size={16}/><span><strong>Data connection in progress</strong> · Some portal pages still show sample records.</span></div><Outlet/></main>
    </div>
  </div>;
}
