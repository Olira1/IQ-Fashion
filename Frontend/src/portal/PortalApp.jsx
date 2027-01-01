import { BrowserRouter } from 'react-router-dom'
import { AuthProvider } from './app/providers/AuthProvider.jsx'
import App from './app/App.jsx'
import './styles/index.css'

export default function PortalApp() {
  return (
    <BrowserRouter basename="/login">
      <AuthProvider>
        <App />
      </AuthProvider>
    </BrowserRouter>
  )
}
