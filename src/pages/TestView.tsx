import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useAuth } from '../auth'
import { supabase } from '../lib/supabase'
import { formatDate, type Profile, type TestRow } from '../lib/types'
import ProteusReport from '../components/ProteusReport'

export default function TestView() {
  const { testId } = useParams()
  const navigate = useNavigate()
  const { profile: me } = useAuth()
  const coach = me?.role === 'coach'
  const [test, setTest] = useState<TestRow | null>(null)
  const [athlete, setAthlete] = useState<Profile | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    void (async () => {
      const { data, error } = await supabase.from('tests').select('*').eq('id', testId!).maybeSingle()
      if (error || !data) return setError(error?.message ?? 'Test not found.')
      setTest(data as TestRow)
      const p = await supabase.from('profiles').select('*').eq('id', data.athlete_id).maybeSingle()
      setAthlete((p.data as Profile | null) ?? null)
    })()
  }, [testId])

  if (error) return <p className="error" role="alert">{error}</p>
  if (!test) return <div className="spinner" />
  const back = coach ? `/coach/athletes/${test.athlete_id}` : '/me'

  async function remove() {
    if (!window.confirm('Delete this test for good?')) return
    const { error } = await supabase.from('tests').delete().eq('id', test!.id)
    if (error) setError(error.message)
    else navigate(back)
  }

  return (
    <>
      <Link to={back} className="back">‹ Back to test results</Link>
      <div className="page-head">
        <div>
          <div className="eyebrow">{test.title} · Tested {formatDate(test.tested_on)}</div>
          <h1 className="hero-name">{athlete?.full_name ?? ''}</h1>
        </div>
        {coach && (
          <div className="actions">
            <Link className="btn" to={`/coach/athletes/${test.athlete_id}/tests/${test.id}/edit`}>Edit</Link>
            <button className="btn danger" onClick={() => void remove()}>Delete</button>
          </div>
        )}
      </div>
      {coach && !test.published && <div className="card callout">This test is hidden from the athlete until you publish it.</div>}
      <ProteusReport data={test.data} />
    </>
  )
}
