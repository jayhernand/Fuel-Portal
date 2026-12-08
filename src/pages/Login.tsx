import { useState, type FormEvent } from 'react'
import { supabase } from '../lib/supabase'
import { Brand } from '../components/Layout'

type Mode = 'signin' | 'forgot' | 'staff'

export default function Login() {
  const [mode, setMode] = useState<Mode>('signin')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError('')
    setNotice('')
    try {
      if (mode === 'signin') {
        const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
        if (error) throw new Error(error.message === 'Invalid login credentials' ? 'Wrong email or password.' : error.message)
      } else if (mode === 'forgot') {
        const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: window.location.origin })
        if (error) throw error
        setNotice('If that email has an account, a reset link is on its way.')
      } else {
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: { data: { full_name: name.trim() }, emailRedirectTo: window.location.origin },
        })
        if (error) {
          throw new Error(
            /database error/i.test(error.message)
              ? 'Staff sign-up is only open to approved emails. Athletes get their login from a coach.'
              : error.message,
          )
        }
        if (!data.session) setNotice('Check your email to confirm your account, then sign in.')
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong.')
    } finally {
      setBusy(false)
    }
  }

  const title = mode === 'signin' ? 'Athlete Portal' : mode === 'forgot' ? 'Reset password' : 'Staff account'
  return (
    <div className="center-screen login">
      <form className="card narrow" onSubmit={submit}>
        <Brand />
        <h1 className="login-title">{title}</h1>
        <p className="muted">
          {mode === 'signin' && 'Your test results and training program, in one place.'}
          {mode === 'forgot' && 'Enter your email and we will send you a link to set a new password.'}
          {mode === 'staff' && 'For Fuel coaches. Your email must be approved first.'}
        </p>
        {mode === 'staff' && (
          <label>Full name<input value={name} onChange={(e) => setName(e.target.value)} required autoComplete="name" /></label>
        )}
        <label>Email<input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" /></label>
        {mode !== 'forgot' && (
          <label>Password
            <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={8}
              autoComplete={mode === 'signin' ? 'current-password' : 'new-password'} />
          </label>
        )}
        {error && <p className="error" role="alert">{error}</p>}
        {notice && <p className="notice" role="status">{notice}</p>}
        <button className="btn primary block" disabled={busy}>
          {busy ? 'Working…' : mode === 'signin' ? 'Sign in' : mode === 'forgot' ? 'Send reset link' : 'Create staff account'}
        </button>
        <div className="login-links">
          {mode !== 'signin' && <button type="button" className="link" onClick={() => setMode('signin')}>Back to sign in</button>}
          {mode === 'signin' && <button type="button" className="link" onClick={() => setMode('forgot')}>Forgot password?</button>}
          {mode === 'signin' && <button type="button" className="link" onClick={() => setMode('staff')}>Staff sign-up</button>}
        </div>
      </form>
    </div>
  )
}
