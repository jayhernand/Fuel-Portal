import { useState } from 'react'
import { Link } from 'react-router-dom'
import { formatDate, type ProgramRow } from '../lib/types'

export default function ProgramView({ program, collapsed = false, editTo }: { program: ProgramRow; collapsed?: boolean; editTo?: string }) {
  const [open, setOpen] = useState(!collapsed)
  const dates = [formatDate(program.start_date), formatDate(program.end_date)].filter(Boolean).join(' – ')
  return (
    <article className="card program">
      <div className="program-head">
        <div>
          <div className="eyebrow">
            {program.phase || 'Program'}
            {program.status !== 'active' && <span className="chip">{program.status === 'draft' ? 'Draft · hidden from athlete' : 'Archived'}</span>}
          </div>
          <h2>{program.title}</h2>
          {dates && <p className="muted">{dates}</p>}
        </div>
        <div className="program-actions">
          {editTo && <Link className="btn small" to={editTo}>Edit</Link>}
          {collapsed && <button className="btn ghost small" onClick={() => setOpen((v) => !v)} aria-expanded={open}>{open ? 'Hide' : 'View'}</button>}
        </div>
      </div>
      {open && (
        <>
          {program.overview && <p className="overview">{program.overview}</p>}
          {program.days.length === 0 && <p className="muted">No training days added yet.</p>}
          <div className="days">
            {program.days.map((d, i) => (
              <section key={i} className="day">
                <header>
                  <span className="day-n">{String(i + 1).padStart(2, '0')}</span>
                  <div><h3>{d.name || `Day ${i + 1}`}</h3>{d.focus && <p className="muted">{d.focus}</p>}</div>
                </header>
                <ol className="exercises">
                  {d.exercises.map((x, j) => (
                    <li key={j}>
                      <div className="ex-main">
                        <strong>{x.name}</strong>
                        {x.notes && <em>{x.notes}</em>}
                      </div>
                      <div className="ex-rx">
                        {(x.sets || x.reps) && <b>{[x.sets, x.reps].filter(Boolean).join(' × ')}</b>}
                        {x.load && <small>{x.load}</small>}
                      </div>
                    </li>
                  ))}
                </ol>
              </section>
            ))}
          </div>
        </>
      )}
    </article>
  )
}
