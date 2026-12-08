import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useAuth } from '../auth'
import { supabase } from '../lib/supabase'
import type { Exercise, ProgramDay, ProgramRow } from '../lib/types'

const blankExercise = (): Exercise => ({ name: '', sets: '', reps: '', load: '', notes: '' })
const blankDay = (n: number): ProgramDay => ({ name: `Day ${n}`, focus: '', exercises: [blankExercise()] })

export default function ProgramEditor() {
  const { id: athleteId, programId } = useParams()
  const navigate = useNavigate()
  const { profile: me } = useAuth()
  const back = `/coach/athletes/${athleteId}?tab=program`
  const [loaded, setLoaded] = useState(!programId)
  const [f, setF] = useState({ title: '', phase: '', overview: '', start_date: '', end_date: '', status: 'active' as ProgramRow['status'] })
  const [days, setDays] = useState<ProgramDay[]>([blankDay(1)])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!programId) return
    void (async () => {
      const { data, error } = await supabase.from('programs').select('*').eq('id', programId).maybeSingle()
      if (error || !data) return setError(error?.message ?? 'Program not found.')
      const p = data as ProgramRow
      setF({ title: p.title, phase: p.phase ?? '', overview: p.overview ?? '', start_date: p.start_date ?? '', end_date: p.end_date ?? '', status: p.status })
      setDays(p.days?.length ? p.days : [blankDay(1)])
      setLoaded(true)
    })()
  }, [programId])

  const setDay = (i: number, patch: Partial<ProgramDay>) => setDays(days.map((d, j) => (j === i ? { ...d, ...patch } : d)))
  const setEx = (i: number, k: number, patch: Partial<Exercise>) =>
    setDay(i, { exercises: days[i].exercises.map((x, j) => (j === k ? { ...x, ...patch } : x)) })
  function move<T>(arr: T[], from: number, to: number): T[] {
    if (to < 0 || to >= arr.length) return arr
    const next = [...arr]
    next.splice(to, 0, next.splice(from, 1)[0])
    return next
  }

  async function save(e: FormEvent) {
    e.preventDefault()
    setBusy(true); setError('')
    const clean = days
      .map((d) => ({ ...d, name: d.name.trim(), exercises: d.exercises.filter((x) => x.name.trim()) }))
      .filter((d) => d.name || d.exercises.length)
    const row = {
      title: f.title.trim(), phase: f.phase.trim() || null, overview: f.overview.trim() || null,
      start_date: f.start_date || null, end_date: f.end_date || null, status: f.status, days: clean,
    }
    const res = programId
      ? await supabase.from('programs').update(row).eq('id', programId)
      : await supabase.from('programs').insert({ ...row, athlete_id: athleteId, created_by: me?.id })
    if (res.error) { setError(res.error.message); setBusy(false); return }
    navigate(back)
  }
  async function remove() {
    if (!window.confirm('Delete this program for good?')) return
    const { error } = await supabase.from('programs').delete().eq('id', programId!)
    if (error) setError(error.message)
    else navigate(back)
  }

  if (!loaded) return error ? <p className="error" role="alert">{error}</p> : <div className="spinner" />

  return (
    <form onSubmit={save} className="editor">
      <Link to={back} className="back">‹ Back to athlete</Link>
      <div className="page-head">
        <div><div className="eyebrow">Custom program</div><h1>{programId ? 'Edit program' : 'New program'}</h1></div>
        {programId && <button type="button" className="btn danger" onClick={() => void remove()}>Delete</button>}
      </div>

      <div className="card form-grid">
        <label>Program name<input value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} required placeholder="e.g. Off-season strength block" /></label>
        <label>Phase<input value={f.phase} onChange={(e) => setF({ ...f, phase: e.target.value })} placeholder="e.g. Phase 1 · Level 4" /></label>
        <label>Start date<input type="date" value={f.start_date} onChange={(e) => setF({ ...f, start_date: e.target.value })} /></label>
        <label>End date<input type="date" value={f.end_date} onChange={(e) => setF({ ...f, end_date: e.target.value })} /></label>
        <label className="span2">Overview for the athlete<textarea rows={3} value={f.overview} onChange={(e) => setF({ ...f, overview: e.target.value })} placeholder="Goals, weekly schedule, what to focus on" /></label>
        <label className="span2">Status
          <select value={f.status} onChange={(e) => setF({ ...f, status: e.target.value as ProgramRow['status'] })}>
            <option value="active">Active: athlete sees it as their current program</option>
            <option value="draft">Draft: hidden from the athlete</option>
            <option value="archived">Archived: shown under past programs</option>
          </select>
        </label>
      </div>

      {days.map((d, i) => (
        <div className="card day-edit" key={i}>
          <div className="day-edit-head">
            <span className="day-n">{String(i + 1).padStart(2, '0')}</span>
            <input className="grow" value={d.name} onChange={(e) => setDay(i, { name: e.target.value })} aria-label="Day name" placeholder="Day name" />
            <button type="button" className="icon-btn" onClick={() => setDays(move(days, i, i - 1))} disabled={i === 0} aria-label="Move day up">↑</button>
            <button type="button" className="icon-btn" onClick={() => setDays(move(days, i, i + 1))} disabled={i === days.length - 1} aria-label="Move day down">↓</button>
            <button type="button" className="icon-btn" onClick={() => setDays(days.filter((_, j) => j !== i))} aria-label="Remove day">×</button>
          </div>
          <input value={d.focus ?? ''} onChange={(e) => setDay(i, { focus: e.target.value })} aria-label="Day focus" placeholder="Focus (e.g. Lower body power, rotational strength)" />
          <div className="table-scroll">
            <table className="grid-table ex-table">
              <thead><tr><th>Exercise</th><th>Sets</th><th>Reps</th><th>Load / speed</th><th>Notes</th><th /></tr></thead>
              <tbody>
                {d.exercises.map((x, k) => (
                  <tr key={k}>
                    <td><input value={x.name} onChange={(e) => setEx(i, k, { name: e.target.value })} aria-label="Exercise" placeholder="Exercise" /></td>
                    <td><input value={x.sets ?? ''} onChange={(e) => setEx(i, k, { sets: e.target.value })} aria-label="Sets" placeholder="3" /></td>
                    <td><input value={x.reps ?? ''} onChange={(e) => setEx(i, k, { reps: e.target.value })} aria-label="Reps" placeholder="8" /></td>
                    <td><input value={x.load ?? ''} onChange={(e) => setEx(i, k, { load: e.target.value })} aria-label="Load" placeholder="e.g. 0.75 m/s" /></td>
                    <td><input value={x.notes ?? ''} onChange={(e) => setEx(i, k, { notes: e.target.value })} aria-label="Notes" placeholder="Cues" /></td>
                    <td><button type="button" className="icon-btn" onClick={() => setDay(i, { exercises: d.exercises.filter((_, j) => j !== k) })} aria-label="Remove exercise">×</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <button type="button" className="btn small" onClick={() => setDay(i, { exercises: [...d.exercises, blankExercise()] })}>Add exercise</button>
        </div>
      ))}
      <button type="button" className="btn" onClick={() => setDays([...days, blankDay(days.length + 1)])}>Add training day</button>

      {error && <p className="error" role="alert">{error}</p>}
      <div className="sticky-save"><button className="btn primary" disabled={busy}>{busy ? 'Saving…' : 'Save program'}</button></div>
    </form>
  )
}
