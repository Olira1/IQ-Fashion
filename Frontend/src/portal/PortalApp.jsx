import { BrowserRouter } from 'react-router-dom'
import { AuthProvider } from './app/providers/AuthProvider.jsx'
import { PortalFilterProvider } from './app/providers/PortalFilterProvider.jsx'
import App from './app/App.jsx'
import './styles/index.css'

export default function PortalApp() {
  return (
    <BrowserRouter basename="/login">
      <AuthProvider>
        <PortalFilterProvider><App /></PortalFilterProvider>
      </AuthProvider>
    </BrowserRouter>
  )
}
