import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { adminAthletes, supabase } from '../lib/supabase'
import type { Profile } from '../lib/types'

function randomPassword(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789'
  const bytes = crypto.getRandomValues(new Uint8Array(12))
  return Array.from(bytes, (b) => chars[b % chars.length]).join('')
}

export default function CoachHome() {
  const navigate = useNavigate()
  const [athletes, setAthletes] = useState<Profile[] | null>(null)
  const [loadError, setLoadError] = useState('')
  const [query, setQuery] = useState('')
  const [adding, setAdding] = useState(false)
  const [form, setForm] = useState({ full_name: '', email: '', password: randomPassword(), sport: 'Baseball', position: '' })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function load() {
    const { data, error } = await supabase.from('profiles').select('*').eq('role', 'athlete').order('full_name')
    if (error) setLoadError(error.message)
    else setAthletes(data as Profile[])
  }
  useEffect(() => { void load() }, [])

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase()
    return (athletes ?? []).filter((a) => !q || `${a.full_name} ${a.email} ${a.team ?? ''} ${a.position ?? ''}`.toLowerCase().includes(q))
  }, [athletes, query])

  async function create(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      const res = await adminAthletes<{ id: string }>({
        action: 'create',
        email: form.email,
        password: form.password,
        profile: { full_name: form.full_name.trim(), sport: form.sport.trim(), position: form.position.trim() },
      })
      navigate(`/coach/athletes/${res.id}?tab=profile`, { state: { newPassword: form.password } })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create athlete.')
      setBusy(false)
    }
  }

  return (
    <>
      <div className="page-head">
        <div>
          <div className="eyebrow">Coach</div>
          <h1>Athletes</h1>
        </div>
        <button className="btn primary" onClick={() => setAdding((v) => !v)}>{adding ? 'Cancel' : 'Add athlete'}</button>
      </div>

      {adding && (
        <form className="card form-grid" onSubmit={create}>
          <h3 className="span2">New athlete</h3>
          <label>Full name<input value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} required /></label>
          <label>Email (their login)<input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required /></label>
          <label>Sport<input value={form.sport} onChange={(e) => setForm({ ...form, sport: e.target.value })} /></label>
          <label>Position<input value={form.position} onChange={(e) => setForm({ ...form, position: e.target.value })} /></label>
          <label className="span2">Temporary password
            <input value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} required minLength={8} />
            <span className="hint">Share this with the athlete. They can change it after signing in.</span>
          </label>
          {error && <p className="error span2" role="alert">{error}</p>}
          <div className="span2"><button className="btn primary" disabled={busy}>{busy ? 'Creating…' : 'Create profile and login'}</button></div>
        </form>
      )}

      <input className="search" placeholder="Search athletes" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Search athletes" />

      {loadError && <p className="error" role="alert">{loadError}</p>}
      {!athletes && !loadError && <div className="spinner" />}
      {athletes && shown.length === 0 && (
        <div className="card empty">{athletes.length === 0 ? 'No athletes yet. Add your first one above.' : 'No athletes match that search.'}</div>
      )}
      <div className="list">
        {shown.map((a) => (
          <Link key={a.id} to={`/coach/athletes/${a.id}`} className="list-row">
            <span className="avatar">{(a.full_name || a.email).slice(0, 1).toUpperCase()}</span>
            <span className="grow">
              <strong>{a.full_name || a.email}</strong>
              <em>{[a.sport, a.position, a.team].filter(Boolean).join(' · ') || a.email}</em>
            </span>
            <span className="chev" aria-hidden="true">›</span>
          </Link>
        ))}
      </div>
    </>
  )
}
