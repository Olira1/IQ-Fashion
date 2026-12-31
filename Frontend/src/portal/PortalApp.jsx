import { BrowserRouter } from 'react-router-dom'
import { AuthProvider } from './app/providers/AuthProvider.jsx'
import { DemoDataProvider } from './app/providers/DemoDataProvider.jsx'
import App from './app/App.jsx'
import './styles/index.css'

export default function PortalApp() {
  return (
    <BrowserRouter basename="/login">
      <DemoDataProvider>
        <AuthProvider>
          <App />
        </AuthProvider>
      </DemoDataProvider>
    </BrowserRouter>
  )
}
