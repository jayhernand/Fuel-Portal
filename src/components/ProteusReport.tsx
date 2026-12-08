import { ordinal, type ProteusData } from '../lib/types'

const has = (v: unknown): v is number => typeof v === 'number' && !isNaN(v)
const tier = (p: number) => (p >= 70 ? 'hi' : p >= 40 ? 'mid' : 'lo')
const TIER_NAME = { hi: 'Weapon', mid: 'Solid', lo: 'Build' }

function Pct({ value }: { value: number }) {
  return <>{value}<sup>{ordinal(value)}</sup></>
}

function Bar({ value, label }: { value: number; label: string }) {
  const t = tier(value)
  return (
    <div className="pbar" role="img" aria-label={`${label}: ${value}${ordinal(value)} percentile`}>
      <i className={`fill t-${t}`} style={{ width: `${Math.max(2, Math.min(100, value))}%` }} />
    </div>
  )
}

export default function ProteusReport({ data }: { data: ProteusData }) {
  const o = data.overall ?? {}
  const cats = (data.categories ?? []).filter((c) => has(c.power_pct) || has(c.accel_pct) || has(c.watts))
  const bal = (data.balance ?? []).filter((b) => has(b.left_w) && has(b.right_w))
  const chain = data.chain ?? {}
  const hit = data.hitting ?? {}
  const plan = data.plan ?? {}
  const maxBal = Math.max(1, ...bal.flatMap((b) => [b.left_w!, b.right_w!]))
  const chainRows = ([['Upper body', chain.upper_mph], ['Core', chain.core_mph], ['Lower body', chain.lower_mph]] as [string, number | null | undefined][])
    .filter((r): r is [string, number] => has(r[1]))
  const maxChain = Math.max(1, ...chainRows.map((r) => r[1]))
  const swing = ([['Rotate', hit.rotate_mph], ['Thrust', hit.thrust_mph], ['Drive', hit.drive_mph]] as [string, number | null | undefined][])
    .filter((r): r is [string, number] => has(r[1]))
  const accelLeads = cats.length > 0 && cats.every((c) => has(c.power_pct) && has(c.accel_pct))
    ? cats.filter((c) => c.accel_pct! > c.power_pct!).length : null
  const quad = [
    has(o.power_w) && { label: 'Overall power', value: o.power_w, unit: 'W', sub: has(o.power_pct) ? `${o.power_pct}${ordinal(o.power_pct)} percentile` : '' },
    has(o.accel) && { label: 'Overall acceleration', value: o.accel, unit: 'm/s²', sub: has(o.accel_pct) ? `${o.accel_pct}${ordinal(o.accel_pct)} percentile` : '' },
    has(o.power_per_lb) && { label: 'Power per pound', value: o.power_per_lb, unit: 'W/lb', sub: has(o.power_per_lb_pct) ? `${o.power_per_lb_pct}${ordinal(o.power_per_lb_pct)} percentile` : '' },
    has(o.power_age) && { label: 'Power age', value: o.power_age, unit: 'yrs', sub: 'Average across all movements' },
  ].filter(Boolean) as { label: string; value: number; unit: string; sub: string }[]
  const standing = ([['Acceleration', 'How fast you get a movement up to speed', o.accel_pct], ['Power per pound', 'Output relative to body weight', o.power_per_lb_pct], ['Total power', 'Force produced at speed', o.power_pct]] as [string, string, number | null | undefined][])
    .filter((r): r is [string, string, number] => has(r[2]))

  return (
    <div className="report">
      {(data.headline || data.summary) && (
        <section className="r-sec">
          {data.headline && <p className="thesis">{data.headline}</p>}
          {data.summary && <p className="lede">{data.summary}</p>}
        </section>
      )}

      {quad.length > 0 && (
        <div className="quad">
          {quad.map((q) => (
            <div key={q.label}>
              <div className="lab">{q.label}</div>
              <div className="num">{q.value}<small>{q.unit}</small></div>
              {q.sub && <p>{q.sub}</p>}
            </div>
          ))}
        </div>
      )}

      {standing.length > 0 && (
        <section className="r-sec">
          <div className="eyebrow">Where you stand</div>
          <h2>Measured against <em>{data.compared_with ? 'the field' : 'the database'}</em></h2>
          {data.compared_with && <p className="lede">Percentiles compare you with {data.compared_with}. A 50 is dead center of that group.</p>}
          <div className="card rank">
            {standing.map(([name, sub, v]) => (
              <div className="rk" key={name}>
                <div className="rk-name"><strong>{name}</strong><span>{sub}</span></div>
                <div className="rk-bar median"><Bar value={v} label={name} /></div>
                <div className="num rk-num"><Pct value={v} /></div>
              </div>
            ))}
          </div>
        </section>
      )}

      {cats.length > 0 && (
        <section className="r-sec">
          <div className="eyebrow">Your power map</div>
          <h2>{cats.length} movements. <em>Two scores each.</em></h2>
          <p className="lede">Each movement gets a percentile for power and for acceleration. The white tick marks the median.</p>
          <div className="legend lab">
            <span className="k t-hi">Weapon 70+</span><span className="k t-mid">Solid 40 to 69</span><span className="k t-lo">Build under 40</span>
          </div>
          {accelLeads !== null && accelLeads >= cats.length * 0.8 && (
            <div className="card call"><div className="num">{accelLeads}/{cats.length}</div>
              <p><b>Acceleration ranks higher than power in {accelLeads === cats.length ? 'every category' : 'most categories'}.</b> The speed is already there. What is missing is force, and force is very trainable.</p></div>
          )}
          <div className="cats">
            {cats.map((c, i) => (
              <div className="cat card" key={i}>
                <div className="cat-head">
                  <span className="n">{i + 1}</span>
                  <div className="grow"><strong>{c.name}</strong><em>{[c.detail, has(c.watts) ? `${c.watts} W` : ''].filter(Boolean).join(' · ')}</em></div>
                </div>
                {has(c.power_pct) && (
                  <div className="cat-row"><span className="lab">Power</span><div className="median grow"><Bar value={c.power_pct} label={`${c.name} power`} /></div>
                    <b className={`t-${tier(c.power_pct)}`} title={TIER_NAME[tier(c.power_pct)]}>{c.power_pct}</b></div>
                )}
                {has(c.accel_pct) && (
                  <div className="cat-row"><span className="lab">Accel</span><div className="median grow"><Bar value={c.accel_pct} label={`${c.name} acceleration`} /></div>
                    <b className={`t-${tier(c.accel_pct)}`} title={TIER_NAME[tier(c.accel_pct)]}>{c.accel_pct}</b></div>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {chainRows.length > 0 && (
        <section className="r-sec">
          <div className="eyebrow">The kinetic chain</div>
          <h2>Ground to <em>hand.</em></h2>
          <p className="lede">Proteus matches each region of your body to the throwing velocity it supports. Energy travels from the legs, through the core, to the hand.</p>
          <div className="card chain">
            {chainRows.map(([name, v]) => (
              <div className="seg" key={name}>
                <div className="num">{v}<small>MPH</small></div>
                <div className="grow"><strong>{name}</strong><div className="chain-bar"><i style={{ width: `${(v / maxChain) * 100}%` }} /></div></div>
              </div>
            ))}
            {has(chain.combined_mph) && <p className="muted">Combined physical foundation: <b>{chain.combined_mph} mph</b>.</p>}
          </div>
        </section>
      )}

      {(has(hit.exit_velo) || has(hit.engine_mph) || swing.length > 0) && (
        <section className="r-sec">
          <div className="eyebrow">At the plate</div>
          <h2>Skill vs <em>engine.</em></h2>
          <div className="two-col">
            {(has(hit.exit_velo) || has(hit.engine_mph)) && (
              <div className="card gk">
                {has(hit.engine_mph) && <div><div className="num blue">{hit.engine_mph}</div><div className="lab">Engine, mph</div></div>}
                {has(hit.exit_velo) && <div><div className="num">{hit.exit_velo}</div><div className="lab">Exit velo, mph</div></div>}
                {has(hit.engine_mph) && has(hit.exit_velo) && (
                  <p className="muted span2">
                    {hit.exit_velo > hit.engine_mph
                      ? `Your swing is ${hit.exit_velo - hit.engine_mph} mph ahead of what your current power supports. Skill is carrying it; building strength closes the gap.`
                      : hit.exit_velo < hit.engine_mph
                        ? `Your power supports ${hit.engine_mph - hit.exit_velo} mph more than you are getting. The engine is there; the work is in the swing.`
                        : 'Your exit velocity matches what your power supports.'}
                  </p>
                )}
              </div>
            )}
            {swing.length > 0 && (
              <div className="card">
                <div className="lab">What each piece of your swing supports</div>
                {swing.map(([name, v]) => (
                  <div className="seg small" key={name}>
                    <div className="num">{v}<small>MPH</small></div>
                    <div className="grow"><strong>{name}</strong>
                      <div className="chain-bar"><i style={{ width: `${Math.max(4, Math.min(100, ((v - 50) / 60) * 100))}%` }} /></div></div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      )}

      {bal.length > 0 && (
        <section className="r-sec">
          <div className="eyebrow">Left vs right</div>
          <h2>Side to side <em>balance.</em></h2>
          <div className="card">
            <div className="bh"><div className="lab">Left, watts</div><div /><div className="lab">Right, watts</div></div>
            {bal.map((b) => {
              const l = b.left_w!, r = b.right_w!
              const diff = Math.round((Math.abs(l - r) / Math.max(l, r)) * 100)
              const side = l === r ? '' : r > l ? 'right' : 'left'
              return (
                <div className={diff >= 10 ? 'br flag' : 'br'} key={b.movement}>
                  <div className={l > r ? 'half l win' : 'half l'}><i style={{ width: `${(l / maxBal) * 70}%` }} /><b>{l}</b></div>
                  <div className="mid">{b.movement}<small>{side ? `${diff}% ${side}` : 'Even'}</small></div>
                  <div className={r > l ? 'half win' : 'half'}><i style={{ width: `${(r / maxBal) * 70}%` }} /><b>{r}</b></div>
                </div>
              )
            })}
          </div>
        </section>
      )}

      {(plan.strength || plan.power || plan.program_match || data.coach_notes) && (
        <section className="r-sec">
          <div className="eyebrow">The plan</div>
          <h2>Find the gap. <em>Train it.</em></h2>
          <div className="two-col">
            {plan.strength && <div className="card"><div className="eyebrow">Train strength</div><p className="pre">{plan.strength}</p></div>}
            {plan.power && <div className="card"><div className="eyebrow sky">Train power</div><p className="pre">{plan.power}</p></div>}
          </div>
          {plan.program_match && <div className="card call"><p><b>Program match:</b> {plan.program_match}</p></div>}
          {data.coach_notes && <div className="card"><div className="eyebrow">Coach notes</div><p className="pre">{data.coach_notes}</p></div>}
        </section>
      )}
    </div>
  )
}
