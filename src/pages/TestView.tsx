import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useAuth } from '../auth'
import { supabase } from '../lib/supabase'
import type { Profile, TestRow } from '../lib/types'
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
    <ProteusReport
      test={test}
      athlete={athlete}
      toolbar={
        <>
          <Link to={back} className="back">‹ Back to test results</Link>
          {coach && (
            <div className="actions">
              {!test.published && <span className="chip warn">Hidden from athlete</span>}
              <Link className="btn small" to={`/coach/athletes/${test.athlete_id}/tests/${test.id}/edit`}>Edit</Link>
              <button className="btn small danger" onClick={() => void remove()}>Delete</button>
            </div>
          )}
        </>
      }
    />
  )
}
