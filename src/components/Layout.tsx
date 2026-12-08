import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../auth'

export function Brand() {
  return (
    <span className="brand">
      <span className="brand-fuel">FUEL</span>
      <span className="brand-sub">Sports Performance</span>
    </span>
  )
}

export default function Layout({ children }: { children: ReactNode }) {
  const { profile, signOut } = useAuth()
  return (
    <>
      <header className="topbar">
        <div className="wrap topbar-in">
          <Link to="/" className="brand-link" aria-label="Home"><Brand /></Link>
          <div className="topbar-right">
            <span className="who">
              {profile?.full_name || profile?.email}
              {profile?.role === 'coach' && <span className="chip">Coach</span>}
            </span>
            <button className="btn ghost small" onClick={() => void signOut()}>Sign out</button>
          </div>
        </div>
      </header>
      <main className="wrap main">{children}</main>
    </>
  )
}
