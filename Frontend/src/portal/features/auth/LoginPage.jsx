import { ArrowRight, BookOpenCheck, Scissors, ShieldCheck } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../../app/providers/AuthProvider.jsx'
import { useDemoData } from '../../app/providers/DemoDataProvider.jsx'
import { roleHome, roleLabel } from '../../hooks/useRoleRoute.js'

const roles = [
  { role: 'system_admin', initials: 'SA', description: 'Manage platform users and system settings.', Icon: ShieldCheck },
  { role: 'admin', initials: 'AD', description: 'Manage students, training, fees, and certificates.', Icon: Scissors },
  { role: 'student', initials: 'ST', description: 'View training progress, payments, and certificates.', Icon: BookOpenCheck },
]

export default function LoginPage() {
  const { user, signInAs } = useAuth()
  const { data } = useDemoData()
  const navigate = useNavigate()

  if (user) {
    return (
      <main className="landing-wrap login-wrap">
        <header className="landing-nav"><strong className="login-brand">IQ Fashion School</strong><span className="status-pill"><i /> Demo mode</span></header>
        <section className="login-content">
          <span className="eyebrow">WELCOME BACK</span>
          <h1>Continue to your workspace</h1>
          <p>Signed in as {user.name} · {roleLabel[user.role]}</p>
          <button className="button button-primary" onClick={() => navigate(roleHome[user.role])}>Open workspace <ArrowRight size={16} /></button>
        </section>
      </main>
    )
  }

  return (
    <main className="landing-wrap login-wrap">
      <header className="landing-nav"><strong className="login-brand">IQ Fashion School</strong><span className="status-pill"><i /> Frontend demo</span></header>
      <section className="login-content">
        <span className="eyebrow">PORTAL SIGN IN</span>
        <h1>Choose a workspace</h1>
        <p>Select a demo role to explore the portal. Backend authentication will be added in a future phase.</p>
        <div className="role-grid login-role-grid">
          {roles.map(({ role, initials, description, Icon }) => {
            const accounts = data.users.filter((account) => account.role === role && account.status === 'active')
            return <RoleCard key={role} role={role} initials={initials} description={description} Icon={Icon} accounts={accounts} onChoose={(userId) => {
              signInAs(role, userId)
              navigate(roleHome[role])
            }} />
          })}
        </div>
        <a className="login-home-link" href="/">Return to IQ Fashion home</a>
      </section>
    </main>
  )
}

function RoleCard({ role, initials, description, Icon, accounts, onChoose }) {
  const [selectedUserId, setSelectedUserId] = useState(accounts[0]?.id ?? '')

  return (
    <article className="role-card">
      <div className="role-card-top"><span className="role-icon"><Icon size={19} /></span><span className="role-initials">{initials}</span></div>
      <div className="role-card-copy"><h3>{roleLabel[role]}</h3><p>{description}</p></div>
      {accounts.length > 1 && <label className="role-account-select"><span>Demo account</span><select value={selectedUserId} onChange={(event) => setSelectedUserId(event.target.value)} aria-label={`Choose ${roleLabel[role]} account`}>{accounts.map((account) => <option key={account.id} value={account.id}>{account.name} · {account.email}</option>)}</select></label>}
      <button className="role-card-bottom" disabled={!selectedUserId} onClick={() => onChoose(selectedUserId)}><span>Open workspace</span><ArrowRight size={16} /></button>
    </article>
  )
}
