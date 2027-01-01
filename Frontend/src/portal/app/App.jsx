import { lazy, Suspense } from 'react';
import { Navigate, Outlet, Route, Routes } from 'react-router-dom';
import { useAuth } from './providers/AuthProvider';
import AppShell from './layouts/AppShell';
import { roleHome } from '../hooks/useRoleRoute';
const LoginPage = lazy(() => import('../features/auth/LoginPage'));
const CertificateVerificationPage = lazy(() => import('../features/verification/CertificateVerificationPage'));
const SystemAdminDashboard = lazy(() => import('../features/system-admin/SystemAdminDashboard'));
const SystemUsersPage = lazy(() => import('../features/system-admin/SystemUsersPage'));
const SystemConfigurationPage = lazy(() => import('../features/system-admin/SystemConfigurationPage'));
const SystemAuditPage = lazy(() => import('../features/system-admin/SystemAuditPage'));
const SystemSecurityPage = lazy(() => import('../features/system-admin/SystemSecurityPage'));
const SystemBackupPage = lazy(() => import('../features/system-admin/SystemBackupPage'));
const SystemProfilePage = lazy(() => import('../features/system-admin/SystemProfilePage'));
const CenterDashboard = lazy(() => import('../features/fashion-admin/CenterDashboard'));
const CenterSettingsPage = lazy(() => import('../features/fashion-admin/CenterSettingsPage'));
const StudentsPage = lazy(() => import('../features/fashion-admin/StudentsPage'));
const TrainingProgramsPage = lazy(() => import('../features/fashion-admin/TrainingProgramsPage'));
const TrainingCompletionPage = lazy(() => import('../features/fashion-admin/TrainingCompletionPage'));
const FeeManagementPage = lazy(() => import('../features/fashion-admin/FeeManagementPage'));
const CertificateManagementPage = lazy(() => import('../features/fashion-admin/CertificateManagementPage'));
const CenterVerificationPage = lazy(() => import('../features/fashion-admin/CenterVerificationPage'));
const CenterReportsPage = lazy(() => import('../features/fashion-admin/CenterReportsPage'));
const StudentDashboard = lazy(() => import('../features/students/StudentDashboard'));
const StudentProfilePage = lazy(() => import('../features/students/StudentProfilePage'));
const StudentTrainingPage = lazy(() => import('../features/students/StudentTrainingPage'));
const StudentFeesPage = lazy(() => import('../features/students/StudentFeesPage'));
const StudentCertificatesPage = lazy(() => import('../features/students/StudentCertificatesPage'));
function RequireRole({ allowed }) {
    const { user, isLoading } = useAuth();
    if (isLoading)
        return <div className="route-loading" role="status">Checking your session…</div>;
    if (!user)
        return <Navigate to="/" replace/>;
    if (allowed && !allowed.includes(user.role))
        return <Navigate to={roleHome[user.role]} replace/>;
    return <Outlet />;
}
function PortalIndex() {
    const { user, isLoading } = useAuth();
    if (isLoading)
        return <div className="route-loading" role="status">Checking your session…</div>;
    return user ? <Navigate to={roleHome[user.role]} replace/> : <Navigate to="/" replace/>;
}
export default function App() {
    return <Suspense fallback={<div className="route-loading">Loading workspace…</div>}><Routes>
    <Route path="/" element={<LoginPage />}/>
    <Route path="/verify" element={<CertificateVerificationPage />}/>
    <Route path="/verify/:certificateNumber" element={<CertificateVerificationPage />}/>
    <Route element={<RequireRole allowed={['system_admin']}/>}>
      <Route element={<AppShell />}>
        <Route path="/system/dashboard" element={<SystemAdminDashboard />}/>
        <Route path="/system/users" element={<SystemUsersPage />}/>
        <Route path="/system/configuration" element={<SystemConfigurationPage />}/>
        <Route path="/system/audit" element={<SystemAuditPage />}/>
        <Route path="/system/security" element={<SystemSecurityPage />}/>
        <Route path="/system/backup" element={<SystemBackupPage />}/>
        <Route path="/system/profile" element={<SystemProfilePage />}/>
      </Route>
    </Route>
    <Route element={<RequireRole allowed={['admin']}/>}>
      <Route element={<AppShell />}>
        <Route path="/center/dashboard" element={<CenterDashboard />}/>
        <Route path="/center/institution" element={<Navigate to="/center/settings" replace/>}/>
        <Route path="/center/settings" element={<CenterSettingsPage />}/>
        <Route path="/center/students" element={<StudentsPage />}/>
        <Route path="/center/programs" element={<TrainingProgramsPage />}/>
        <Route path="/center/completion" element={<TrainingCompletionPage />}/>
        <Route path="/center/fees" element={<FeeManagementPage />}/>
        <Route path="/center/certificates" element={<CertificateManagementPage />}/>
        <Route path="/center/verification" element={<CenterVerificationPage />}/>
        <Route path="/center/reports" element={<CenterReportsPage />}/>
      </Route>
    </Route>
    <Route element={<RequireRole allowed={['student']}/>}>
      <Route element={<AppShell />}>
        <Route path="/student/dashboard" element={<StudentDashboard />}/>
        <Route path="/student/profile" element={<StudentProfilePage />}/>
        <Route path="/student/training" element={<StudentTrainingPage />}/>
        <Route path="/student/fees" element={<StudentFeesPage />}/>
        <Route path="/student/certificates" element={<StudentCertificatesPage />}/>
      </Route>
    </Route>
    <Route path="/portal" element={<PortalIndex />}/>
    <Route path="*" element={<Navigate to="/portal" replace/>}/>
  </Routes></Suspense>;
}
