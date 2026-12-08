import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useAuth } from '../auth'
import { supabase } from '../lib/supabase'
import { PROTEUS_BALANCE, PROTEUS_CATEGORIES, type ProteusData, type TestRow } from '../lib/types'

// The form keeps every value as text; numbers are parsed on save.
type S = Record<string, string>
interface CatForm { name: string; detail: string; power_pct: string; accel_pct: string; watts: string }
interface BalForm { movement: string; left_w: string; right_w: string }

const str = (v: unknown) => (v === null || v === undefined ? '' : String(v))
const num = (s: string) => (s.trim() === '' || isNaN(Number(s)) ? null : Number(s))
const today = () => {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

const OVERALL: [string, string][] = [
  ['power_w', 'Overall power (W)'], ['power_pct', 'Power percentile'],
  ['accel', 'Overall acceleration (m/s²)'], ['accel_pct', 'Acceleration percentile'],
  ['power_per_lb', 'Power per pound (W/lb)'], ['power_per_lb_pct', 'Power per pound percentile'],
  ['power_age', 'Power age'],
]
const CHAIN: [string, string][] = [['lower_mph', 'Lower body (mph)'], ['core_mph', 'Core (mph)'], ['upper_mph', 'Upper body (mph)'], ['combined_mph', 'Combined (mph)']]
const HITTING: [string, string][] = [['exit_velo', 'Exit velocity (mph)'], ['engine_mph', 'Power supports (mph)'], ['rotate_mph', 'Rotate (mph)'], ['thrust_mph', 'Thrust (mph)'], ['drive_mph', 'Drive (mph)']]

function toText(obj: Record<string, unknown> | undefined, keys: [string, string][]): S {
  return Object.fromEntries(keys.map(([k]) => [k, str(obj?.[k])]))
}
function toNums(s: S) {
  return Object.fromEntries(Object.entries(s).map(([k, v]) => [k, num(v)]))
}

export default function TestEditor() {
  const { id: athleteId, testId } = useParams()
  const navigate = useNavigate()
  const { profile: me } = useAuth()
  const [loaded, setLoaded] = useState(!testId)
  const [title, setTitle] = useState('Proteus Power Profile')
  const [testedOn, setTestedOn] = useState(today())
  const [published, setPublished] = useState(true)
  const [text, setText] = useState<S>({ power_rank: '', lower_note: '', core_note: '', upper_note: '', rotate_note: '', thrust_note: '', drive_note: '', hit_note: '', compared_with: '', headline: '', summary: '', strength: '', power: '', program_match: '', coach_notes: '' })
  const [overall, setOverall] = useState<S>(toText(undefined, OVERALL))
  const [chain, setChain] = useState<S>(toText(undefined, CHAIN))
  const [hitting, setHitting] = useState<S>(toText(undefined, HITTING))
  const [cats, setCats] = useState<CatForm[]>(PROTEUS_CATEGORIES.map(([name, detail]) => ({ name, detail, power_pct: '', accel_pct: '', watts: '' })))
  const [bal, setBal] = useState<BalForm[]>(PROTEUS_BALANCE.map((movement) => ({ movement, left_w: '', right_w: '' })))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!testId) return
    void (async () => {
      const { data, error } = await supabase.from('tests').select('*').eq('id', testId).maybeSingle()
      if (error || !data) return setError(error?.message ?? 'Test not found.')
      const t = data as TestRow
      const d = t.data ?? {}
      setTitle(t.title); setTestedOn(t.tested_on); setPublished(t.published)
      setText({
        compared_with: d.compared_with ?? '', headline: d.headline ?? '', summary: d.summary ?? '',
        power_rank: d.overall?.power_rank ?? '', lower_note: d.chain?.lower_note ?? '', core_note: d.chain?.core_note ?? '', upper_note: d.chain?.upper_note ?? '',
        rotate_note: d.hitting?.rotate_note ?? '', thrust_note: d.hitting?.thrust_note ?? '', drive_note: d.hitting?.drive_note ?? '', hit_note: d.hitting?.note ?? '',
        strength: d.plan?.strength ?? '', power: d.plan?.power ?? '', program_match: d.plan?.program_match ?? '', coach_notes: d.coach_notes ?? '',
      })
      setOverall(toText(d.overall, OVERALL)); setChain(toText(d.chain, CHAIN)); setHitting(toText(d.hitting, HITTING))
      if (d.categories?.length) setCats(d.categories.map((c) => ({ name: c.name, detail: c.detail ?? '', power_pct: str(c.power_pct), accel_pct: str(c.accel_pct), watts: str(c.watts) })))
      if (d.balance?.length) setBal(d.balance.map((b) => ({ movement: b.movement, left_w: str(b.left_w), right_w: str(b.right_w) })))
      setLoaded(true)
    })()
  }, [testId])

  async function save(e: FormEvent) {
    e.preventDefault()
    setBusy(true); setError('')
    const t = (k: string) => text[k].trim() || undefined
    const data: ProteusData = {
      compared_with: text.compared_with.trim() || undefined,
      headline: text.headline.trim() || undefined,
      summary: text.summary.trim() || undefined,
      overall: { ...toNums(overall), power_rank: t('power_rank') },
      categories: cats.filter((c) => c.name.trim()).map((c) => ({ name: c.name.trim(), detail: c.detail.trim() || undefined, power_pct: num(c.power_pct), accel_pct: num(c.accel_pct), watts: num(c.watts) })),
      balance: bal.filter((b) => b.movement.trim()).map((b) => ({ movement: b.movement.trim(), left_w: num(b.left_w), right_w: num(b.right_w) })),
      chain: { ...toNums(chain), lower_note: t('lower_note'), core_note: t('core_note'), upper_note: t('upper_note') },
      hitting: { ...toNums(hitting), rotate_note: t('rotate_note'), thrust_note: t('thrust_note'), drive_note: t('drive_note'), note: t('hit_note') },
      plan: { strength: text.strength.trim() || undefined, power: text.power.trim() || undefined, program_match: text.program_match.trim() || undefined },
      coach_notes: text.coach_notes.trim() || undefined,
    }
    const row = { title: title.trim() || 'Proteus Power Profile', tested_on: testedOn, published, data }
    const res = testId
      ? await supabase.from('tests').update(row).eq('id', testId).select('id').single()
      : await supabase.from('tests').insert({ ...row, athlete_id: athleteId, test_type: 'proteus', created_by: me?.id }).select('id').single()
    if (res.error) { setError(res.error.message); setBusy(false); return }
    navigate(`/tests/${res.data.id}`)
  }

  if (!loaded) return error ? <p className="error" role="alert">{error}</p> : <div className="spinner" />

  const field = (state: S, set: (s: S) => void) => ([k, label]: [string, string]) => (
    <label key={k}>{label}<input inputMode="decimal" value={state[k]} onChange={(e) => set({ ...state, [k]: e.target.value })} /></label>
  )
  const setCat = (i: number, k: keyof CatForm, v: string) => setCats(cats.map((c, j) => (j === i ? { ...c, [k]: v } : c)))
  const setB = (i: number, k: keyof BalForm, v: string) => setBal(bal.map((b, j) => (j === i ? { ...b, [k]: v } : b)))
  const tx = (k: string) => ({ value: text[k], onChange: (e: { target: { value: string } }) => setText({ ...text, [k]: e.target.value }) })

  return (
    <form onSubmit={save} className="editor">
      <Link to={`/coach/athletes/${athleteId}`} className="back">‹ Back to athlete</Link>
      <div className="page-head"><div><div className="eyebrow">Proteus test</div><h1>{testId ? 'Edit test' : 'Add test'}</h1>
        <p className="muted">Copy the numbers from the Proteus report. Leave anything blank that was not tested; empty sections are left off the athlete's report.</p></div></div>

      <div className="card form-grid">
        <h3 className="span2">Test</h3>
        <label>Title<input value={title} onChange={(e) => setTitle(e.target.value)} required /></label>
        <label>Date tested<input type="date" value={testedOn} onChange={(e) => setTestedOn(e.target.value)} required /></label>
        <label className="span2">Compared with<input placeholder="e.g. 1,729 male professional baseball players" {...tx('compared_with')} /></label>
        <label className="span2">Headline for the athlete<input placeholder="e.g. You move fast. Now we build the force behind it." {...tx('headline')} /></label>
        <label className="span2">Summary<textarea rows={3} {...tx('summary')} /></label>
        <label className="check span2"><input type="checkbox" checked={published} onChange={(e) => setPublished(e.target.checked)} /> Visible to the athlete</label>
      </div>

      <div className="card form-grid three"><h3 className="span-all">Overall</h3>{OVERALL.map(field(overall, setOverall))}
        <label>Power rank<input placeholder="e.g. 1,257 of 1,729" {...tx('power_rank')} /></label></div>

      <div className="card">
        <h3>Movement categories</h3>
        <div className="table-scroll">
          <table className="grid-table">
            <thead><tr><th>Movement</th><th>Power %ile</th><th>Accel %ile</th><th>Watts</th><th /></tr></thead>
            <tbody>
              {cats.map((c, i) => (
                <tr key={i}>
                  <td><input value={c.name} onChange={(e) => setCat(i, 'name', e.target.value)} aria-label="Movement" /></td>
                  <td><input inputMode="decimal" value={c.power_pct} onChange={(e) => setCat(i, 'power_pct', e.target.value)} aria-label={`${c.name} power percentile`} /></td>
                  <td><input inputMode="decimal" value={c.accel_pct} onChange={(e) => setCat(i, 'accel_pct', e.target.value)} aria-label={`${c.name} acceleration percentile`} /></td>
                  <td><input inputMode="decimal" value={c.watts} onChange={(e) => setCat(i, 'watts', e.target.value)} aria-label={`${c.name} watts`} /></td>
                  <td><button type="button" className="icon-btn" onClick={() => setCats(cats.filter((_, j) => j !== i))} aria-label={`Remove ${c.name}`}>×</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <button type="button" className="btn small" onClick={() => setCats([...cats, { name: '', detail: '', power_pct: '', accel_pct: '', watts: '' }])}>Add movement</button>
      </div>

      <div className="card">
        <h3>Left vs right (watts)</h3>
        <div className="table-scroll">
          <table className="grid-table">
            <thead><tr><th>Movement</th><th>Left</th><th>Right</th><th /></tr></thead>
            <tbody>
              {bal.map((b, i) => (
                <tr key={i}>
                  <td><input value={b.movement} onChange={(e) => setB(i, 'movement', e.target.value)} aria-label="Movement" /></td>
                  <td><input inputMode="decimal" value={b.left_w} onChange={(e) => setB(i, 'left_w', e.target.value)} aria-label={`${b.movement} left`} /></td>
                  <td><input inputMode="decimal" value={b.right_w} onChange={(e) => setB(i, 'right_w', e.target.value)} aria-label={`${b.movement} right`} /></td>
                  <td><button type="button" className="icon-btn" onClick={() => setBal(bal.filter((_, j) => j !== i))} aria-label={`Remove ${b.movement}`}>×</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <button type="button" className="btn small" onClick={() => setBal([...bal, { movement: '', left_w: '', right_w: '' }])}>Add movement</button>
      </div>

      <div className="card form-grid four"><h3 className="span-all">Kinetic chain (velocity each region supports)</h3>{CHAIN.map(field(chain, setChain))}
        <label className="span-all">Lower body note<input placeholder="e.g. Vertical jump: 94 W, 53rd percentile for power and 72nd for acceleration." {...tx('lower_note')} /></label>
        <label className="span-all">Core note<input placeholder="e.g. Shot put: 360 W, 20th percentile for power, 82nd for acceleration." {...tx('core_note')} /></label>
        <label className="span-all">Upper body note<input placeholder="e.g. PNF D2 extension: 97 W, 16th percentile." {...tx('upper_note')} /></label></div>
      <div className="card form-grid three"><h3 className="span-all">Hitting</h3>{HITTING.map(field(hitting, setHitting))}
        <label className="span-all">Rotate note<input placeholder="e.g. Trunk rotation acceleration 16.4 m/s². Target: +1 m/s² to match 90." {...tx('rotate_note')} /></label>
        <label className="span-all">Thrust note<input placeholder="e.g. Vertical jump power 94 W. Target: +15 W to match 90." {...tx('thrust_note')} /></label>
        <label className="span-all">Drive note<input placeholder="e.g. Shot put power 360 W. Target: +138 W to match 90." {...tx('drive_note')} /></label>
        <label className="span-all">Proteus flag (optional)<textarea rows={2} placeholder="e.g. Skill runs 10 mph ahead of the physical foundation; focus on building physical power." {...tx('hit_note')} /></label></div>

      <div className="card form-grid">
        <h3 className="span2">Plan</h3>
        <label>Train strength<textarea rows={5} placeholder={"One per line, as Category: exercises\nCore rotation: Seated trunk rotations, anti-rotation press"} {...tx('strength')} /></label>
        <label>Train power<textarea rows={5} placeholder={"One per line, as Category: exercises\nLateral push: Lateral lunge, lateral sled drag"} {...tx('power')} /></label>
        <label className="span2">Program match<input placeholder="e.g. Phase 1 Level 4 Standard" {...tx('program_match')} /></label>
        <label className="span2">Coach notes (shown to the athlete)<textarea rows={3} {...tx('coach_notes')} /></label>
      </div>

      {error && <p className="error" role="alert">{error}</p>}
      <div className="sticky-save"><button className="btn primary" disabled={busy}>{busy ? 'Saving…' : 'Save test'}</button></div>
    </form>
  )
}
