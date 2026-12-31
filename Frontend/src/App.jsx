import { lazy, Suspense } from 'react'
import HomePage from './pages/HomePage'
import RegistrationPage from './pages/RegistrationPage'
import ChatWidget from './components/chat/ChatWidget'

const PortalApp = lazy(() => import('./portal/PortalApp.jsx'))

export default function App() {
  const normalizedPath = window.location.pathname.replace(/\/+$/, '') || '/'
  const isPortalAppPath = normalizedPath === '/login' || normalizedPath.startsWith('/login/')

  return (
    <>
      {isPortalAppPath
        ? <Suspense fallback={<div className="portal-route-loading">Loading portal…</div>}><PortalApp /></Suspense>
        : normalizedPath === '/register'
          ? <RegistrationPage />
          : <HomePage />}
      <ChatWidget />
    </>
  )
}
