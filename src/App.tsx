import { Navigate, Route, Routes, useParams } from 'react-router-dom'
import { useAuth } from './auth'
import { isConfigured } from './lib/supabase'
import Layout from './components/Layout'
import Login from './pages/Login'
import ResetPassword from './pages/ResetPassword'
import CoachHome from './pages/CoachHome'
import AthletePage from './pages/AthletePage'
import TestView from './pages/TestView'
import TestEditor from './pages/TestEditor'
import ProgramEditor from './pages/ProgramEditor'

function CoachAthlete() {
  const { id } = useParams()
  return <AthletePage athleteId={id!} />
}

export default function App() {
  const { session, profile, loading, recovery, signOut } = useAuth()

  if (!isConfigured) {
    return (
      <div className="center-screen">
        <div className="card narrow">
          <h2>Setup needed</h2>
          <p className="muted">
            Add <code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_ANON_KEY</code> to the environment (see
            README), then rebuild.
          </p>
        </div>
      </div>
    )
  }
  if (loading) return <div className="center-screen"><div className="spinner" aria-label="Loading" /></div>
  if (recovery) return <ResetPassword />
  if (!session) return <Login />
  if (!profile) {
    return (
      <div className="center-screen">
        <div className="card narrow">
          <h2>Account not ready</h2>
          <p className="muted">We could not load your profile. Please contact Fuel Sports Performance staff.</p>
          <button className="btn" onClick={() => void signOut()}>Sign out</button>
        </div>
      </div>
    )
  }

  const coach = profile.role === 'coach'
  return (
    <Layout>
      <Routes>
        {coach ? (
          <>
            <Route path="/coach" element={<CoachHome />} />
            <Route path="/coach/athletes/:id" element={<CoachAthlete />} />
            <Route path="/coach/athletes/:id/tests/new" element={<TestEditor />} />
            <Route path="/coach/athletes/:id/tests/:testId/edit" element={<TestEditor />} />
            <Route path="/coach/athletes/:id/programs/new" element={<ProgramEditor />} />
            <Route path="/coach/athletes/:id/programs/:programId/edit" element={<ProgramEditor />} />
            <Route path="/tests/:testId" element={<TestView />} />
            <Route path="*" element={<Navigate to="/coach" replace />} />
          </>
        ) : (
          <>
            <Route path="/me" element={<AthletePage athleteId={profile.id} />} />
            <Route path="/tests/:testId" element={<TestView />} />
            <Route path="*" element={<Navigate to="/me" replace />} />
          </>
        )}
      </Routes>
    </Layout>
  )
}
