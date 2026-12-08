import { useEffect, useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { useAuth } from '../auth'
import { adminAthletes, supabase } from '../lib/supabase'
import { formatDate, formatHeight, ordinal, type Profile, type ProgramRow, type TestRow } from '../lib/types'
import ProgramView from '../components/ProgramView'

type Tab = 'tests' | 'program' | 'profile'

export default function AthletePage({ athleteId }: { athleteId: string }) {
  const { profile: me } = useAuth()
  const coach = me?.role === 'coach'
  const [params, setParams] = useSearchParams()
  const newPassword = (useLocation().state as { newPassword?: string } | null)?.newPassword ?? null
  const tab = (params.get('tab') as Tab) || 'tests'
  const [athlete, setAthlete] = useState<Profile | null>(null)
  const [tests, setTests] = useState<TestRow[] | null>(null)
  const [programs, setPrograms] = useState<ProgramRow[] | null>(null)
  const [error, setError] = useState('')

  async function load() {
    const [p, t, g] = await Promise.all([
      supabase.from('profiles').select('*').eq('id', athleteId).maybeSingle(),
      supabase.from('tests').select('*').eq('athlete_id', athleteId).order('tested_on', { ascending: false }),
      supabase.from('programs').select('*').eq('athlete_id', athleteId).order('created_at', { ascending: false }),
    ])
    const err = p.error || t.error || g.error
    if (err) return setError(err.message)
    if (!p.data) return setError('Athlete not found.')
    setAthlete(p.data as Profile)
    setTests(t.data as TestRow[])
    setPrograms(g.data as ProgramRow[])
  }
  useEffect(() => { void load() }, [athleteId])

  if (error) return <p className="error" role="alert">{error}</p>
  if (!athlete || !tests || !programs) return <div className="spinner" />

  const base = `/coach/athletes/${athleteId}`
  const facts = [athlete.sport, athlete.position, athlete.team, formatHeight(athlete.height_in), athlete.weight_lb ? `${athlete.weight_lb} lb` : '']
    .filter(Boolean).join(' · ')
  const active = programs.filter((p) => p.status === 'active')
  const others = programs.filter((p) => p.status !== 'active')

  return (
    <>
      {coach && <Link to="/coach" className="back">‹ All athletes</Link>}
      <div className="page-head">
        <div>
          <div className="eyebrow">{coach ? 'Athlete' : 'Welcome back'}</div>
          <h1>{athlete.full_name || athlete.email}</h1>
          {facts && <p className="muted">{facts}</p>}
        </div>
      </div>

      <div className="tabs" role="tablist">
        {(['tests', 'program', 'profile'] as Tab[]).map((t) => (
          <button key={t} role="tab" aria-selected={tab === t} className={tab === t ? 'tab on' : 'tab'} onClick={() => setParams({ tab: t }, { replace: true })}>
            {t === 'tests' ? 'Test results' : t === 'program' ? 'My program' : 'Profile'}
          </button>
        ))}
      </div>

      {tab === 'tests' && (
        <section>
          {coach && <div className="actions"><Link className="btn primary" to={`${base}/tests/new`}>Add test</Link></div>}
          {tests.length === 0 && <div className="card empty">{coach ? 'No tests entered yet.' : 'No test results yet. They will show up here after your next assessment.'}</div>}
          <div className="list">
            {tests.map((t) => {
              const o = t.data.overall ?? {}
              return (
                <Link key={t.id} to={`/tests/${t.id}`} className="list-row test-row">
                  <span className="grow">
                    <strong>{t.title}{!t.published && <span className="chip warn">Hidden</span>}</strong>
                    <em>{formatDate(t.tested_on)}</em>
                  </span>
                  {o.power_w != null && <span className="stat"><b>{o.power_w}</b><small>Watts</small></span>}
                  {o.power_pct != null && <span className="stat"><b>{o.power_pct}<sup>{ordinal(o.power_pct)}</sup></b><small>Power</small></span>}
                  {o.accel_pct != null && <span className="stat"><b>{o.accel_pct}<sup>{ordinal(o.accel_pct)}</sup></b><small>Accel</small></span>}
                  <span className="chev" aria-hidden="true">›</span>
                </Link>
              )
            })}
          </div>
        </section>
      )}

      {tab === 'program' && (
        <section>
          {coach && <div className="actions"><Link className="btn primary" to={`${base}/programs/new`}>New program</Link></div>}
          {programs.length === 0 && <div className="card empty">{coach ? 'No program prescribed yet.' : 'Your coach has not posted a program yet.'}</div>}
          {active.map((p) => <ProgramView key={p.id} program={p} editTo={coach ? `${base}/programs/${p.id}/edit` : undefined} />)}
          {others.length > 0 && <h3 className="section-title">{coach ? 'Drafts and past programs' : 'Past programs'}</h3>}
          {others.map((p) => <ProgramView key={p.id} program={p} collapsed editTo={coach ? `${base}/programs/${p.id}/edit` : undefined} />)}
        </section>
      )}

      {tab === 'profile' && (
        coach
          ? <CoachProfile athlete={athlete} newPassword={newPassword} onSaved={load} />
          : <OwnProfile athlete={athlete} />
      )}
    </>
  )
}

function OwnProfile({ athlete }: { athlete: Profile }) {
  const [password, setPassword] = useState('')
  const [msg, setMsg] = useState('')
  const [error, setError] = useState('')
  const rows: [string, string][] = [
    ['Email', athlete.email], ['Sport', athlete.sport ?? ''], ['Position', athlete.position ?? ''], ['Team', athlete.team ?? ''],
    ['Grad year', athlete.grad_year ? String(athlete.grad_year) : ''], ['Height', formatHeight(athlete.height_in)],
    ['Weight', athlete.weight_lb ? `${athlete.weight_lb} lb` : ''], ['Bats / throws', [athlete.bats, athlete.throws].filter(Boolean).join(' / ')],
  ]
  async function change(e: FormEvent) {
    e.preventDefault()
    setMsg(''); setError('')
    const { error } = await supabase.auth.updateUser({ password })
    if (error) setError(error.message)
    else { setMsg('Password updated.'); setPassword('') }
  }
  return (
    <section className="two-col">
      <div className="card">
        <h3>Your details</h3>
        <dl className="facts">
          {rows.filter(([, v]) => v).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
        </dl>
        <p className="hint">Something wrong? Ask your coach to update it.</p>
      </div>
      <form className="card" onSubmit={change}>
        <h3>Change password</h3>
        <label>New password<input type="password" value={password} onChange={(e) => setPassword(e.target.value)} minLength={8} required autoComplete="new-password" /></label>
        {error && <p className="error" role="alert">{error}</p>}
        {msg && <p className="notice" role="status">{msg}</p>}
        <button className="btn">Update password</button>
      </form>
    </section>
  )
}

function CoachProfile({ athlete, newPassword, onSaved }: { athlete: Profile; newPassword: string | null; onSaved: () => Promise<void> }) {
  const navigate = useNavigate()
  const [f, setF] = useState({
    full_name: athlete.full_name, sport: athlete.sport ?? '', position: athlete.position ?? '', team: athlete.team ?? '',
    grad_year: athlete.grad_year?.toString() ?? '', date_of_birth: athlete.date_of_birth ?? '',
    height_ft: athlete.height_in ? String(Math.floor(athlete.height_in / 12)) : '',
    height_in: athlete.height_in ? String(Math.round(athlete.height_in % 12)) : '',
    weight_lb: athlete.weight_lb?.toString() ?? '', bats: athlete.bats ?? '', throws: athlete.throws ?? '', coach_notes: athlete.coach_notes ?? '',
  })
  const [msg, setMsg] = useState('')
  const [error, setError] = useState('')
  const [pw, setPw] = useState('')
  const [pwMsg, setPwMsg] = useState('')
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value })
  const num = (s: string) => (s.trim() === '' || isNaN(Number(s)) ? null : Number(s))

  async function save(e: FormEvent) {
    e.preventDefault()
    setMsg(''); setError('')
    const inches = f.height_ft || f.height_in ? (num(f.height_ft) ?? 0) * 12 + (num(f.height_in) ?? 0) : null
    const { error } = await supabase.from('profiles').update({
      full_name: f.full_name.trim(), sport: f.sport || null, position: f.position || null, team: f.team || null,
      grad_year: num(f.grad_year), date_of_birth: f.date_of_birth || null, height_in: inches, weight_lb: num(f.weight_lb),
      bats: f.bats || null, throws: f.throws || null, coach_notes: f.coach_notes || null,
    }).eq('id', athlete.id)
    if (error) return setError(error.message)
    setMsg('Saved.')
    await onSaved()
  }
  async function resetPw(e: FormEvent) {
    e.preventDefault()
    setPwMsg('')
    try {
      await adminAthletes({ action: 'set_password', id: athlete.id, password: pw })
      setPwMsg(`Password set. Share it with ${athlete.full_name || 'the athlete'}.`)
    } catch (err) { setPwMsg(err instanceof Error ? err.message : 'Failed.') }
  }
  async function remove() {
    if (!window.confirm(`Delete ${athlete.full_name || athlete.email}? This removes their login, tests and programs for good.`)) return
    try {
      await adminAthletes({ action: 'delete', id: athlete.id })
      navigate('/coach')
    } catch (err) { setError(err instanceof Error ? err.message : 'Delete failed.') }
  }

  return (
    <section>
      {newPassword && (
        <div className="card callout">
          <strong>Login created.</strong> Send {athlete.full_name || 'the athlete'} these details:
          <div className="creds">Email: <b>{athlete.email}</b><br />Temporary password: <b>{newPassword}</b></div>
        </div>
      )}
      <form className="card form-grid" onSubmit={save}>
        <h3 className="span2">Profile</h3>
        <label>Full name<input value={f.full_name} onChange={set('full_name')} required /></label>
        <label>Login email<input value={athlete.email} disabled /></label>
        <label>Sport<input value={f.sport} onChange={set('sport')} /></label>
        <label>Position<input value={f.position} onChange={set('position')} /></label>
        <label>Team / school<input value={f.team} onChange={set('team')} /></label>
        <label>Grad year<input inputMode="numeric" value={f.grad_year} onChange={set('grad_year')} /></label>
        <label>Date of birth<input type="date" value={f.date_of_birth} onChange={set('date_of_birth')} /></label>
        <label>Weight (lb)<input inputMode="decimal" value={f.weight_lb} onChange={set('weight_lb')} /></label>
        <label>Height
          <span className="inline">
            <input inputMode="numeric" value={f.height_ft} onChange={set('height_ft')} aria-label="Feet" placeholder="ft" />
            <input inputMode="numeric" value={f.height_in} onChange={set('height_in')} aria-label="Inches" placeholder="in" />
          </span>
        </label>
        <label>Bats / throws
          <span className="inline">
            <input value={f.bats} onChange={set('bats')} aria-label="Bats" placeholder="Bats (R/L/S)" />
            <input value={f.throws} onChange={set('throws')} aria-label="Throws" placeholder="Throws (R/L)" />
          </span>
        </label>
        <label className="span2">Coach notes (not shown to the athlete)<textarea rows={3} value={f.coach_notes} onChange={set('coach_notes')} /></label>
        {error && <p className="error span2" role="alert">{error}</p>}
        {msg && <p className="notice span2" role="status">{msg}</p>}
        <div className="span2"><button className="btn primary">Save profile</button></div>
      </form>
      <div className="two-col">
        <form className="card" onSubmit={resetPw}>
          <h3>Reset login password</h3>
          <label>New password<input value={pw} onChange={(e) => setPw(e.target.value)} minLength={8} required /></label>
          {pwMsg && <p className="notice" role="status">{pwMsg}</p>}
          <button className="btn">Set password</button>
        </form>
        <div className="card">
          <h3>Remove athlete</h3>
          <p className="muted">Deletes the login and all of this athlete's tests and programs.</p>
          <button type="button" className="btn danger" onClick={() => void remove()}>Delete athlete</button>
        </div>
      </div>
    </section>
  )
}
