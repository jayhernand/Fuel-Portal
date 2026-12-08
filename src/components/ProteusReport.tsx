import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { formatHeight, ordinal, type Profile, type ProteusData, type TestRow } from '../lib/types'
import { bolts, city, tier, tower } from './reportCanvas'
import './report.css'

const has = (v: unknown): v is number => typeof v === 'number' && !isNaN(v)
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v))
const css = (vars: Record<string, string | number>) => vars as CSSProperties
const plural = (n: number, one: string, many: string) => (n === 1 ? one : many)

function dotDate(iso: string) {
  const [y, m, d] = iso.slice(0, 10).split('-')
  return `${m}.${d}.${y}`
}
/** "Label: text" lines become rows; lines without a label become full-width rows. */
function planRows(text: string | undefined) {
  return (text ?? '').split('\n').map((l) => l.trim()).filter(Boolean).map((l) => {
    const i = l.indexOf(':')
    return i > 0 && i < 48 ? { label: l.slice(0, i).trim(), body: l.slice(i + 1).trim() } : { label: '', body: l }
  })
}
const gaugePoint = (mph: number) => {
  const a = (clamp((mph - 80) * 3, -90, 90) * Math.PI) / 180
  return `${(220 + 180 * Math.sin(a)).toFixed(1)} ${(220 - 180 * Math.cos(a)).toFixed(1)}`
}

interface Props { test: TestRow; athlete: Profile | null; toolbar?: ReactNode }

export default function ProteusReport({ test, athlete, toolbar }: Props) {
  const data: ProteusData = test.data ?? {}
  const root = useRef<HTMLDivElement>(null)
  const boltsRef = useRef<HTMLCanvasElement>(null)
  const cityRef = useRef<HTMLCanvasElement>(null)
  const tipRef = useRef<HTMLDivElement>(null)
  const towerRef = useRef<HTMLCanvasElement>(null)
  const cityApi = useRef<ReturnType<typeof city> | null>(null)
  const [focus, setFocus] = useState(-1)

  const o = data.overall ?? {}
  const cats = (data.categories ?? []).filter((c) => has(c.power_pct) || has(c.accel_pct))
  const bal = (data.balance ?? []).filter((b) => has(b.left_w) && has(b.right_w))
  const ch = data.chain ?? {}
  const hit = data.hitting ?? {}
  const plan = data.plan ?? {}
  const group = data.compared_with?.trim() ?? ''
  const pros = /\bpro/i.test(group)
  const vs = pros ? 'against pros' : 'against the field'
  const medianLabel = pros ? 'PRO MEDIAN' : 'MEDIAN'
  const hasChain = has(ch.lower_mph) && has(ch.core_mph) && has(ch.upper_mph)

  // Best single score across every category, for the fourth headline cell.
  let best: { name: string; kind: string; p: number } | null = null
  for (const c of cats) for (const [kind, p] of [['power', c.power_pct], ['acceleration', c.accel_pct]] as const)
    if (has(p) && (!best || p > best.p)) best = { name: c.name, kind, p }

  const both = cats.filter((c) => has(c.power_pct) && has(c.accel_pct))
  const accelLeads = both.filter((c) => c.accel_pct! > c.power_pct!).length
  const powerLeads = both.filter((c) => c.power_pct! > c.accel_pct!).length

  const name = (athlete?.full_name || '').trim()
  const sp = name.indexOf(' ')
  const first = sp > 0 ? name.slice(0, sp) : name
  const rest = sp > 0 ? name.slice(sp + 1) : ''
  const headline = data.headline?.trim() ?? ''
  const cut = headline.search(/[.!?]\s/)

  const catKey = cats.map((c) => `${c.name}|${c.power_pct}|${c.accel_pct}`).join(';')
  useEffect(() => (boltsRef.current ? bolts(boltsRef.current) : undefined), [])
  useEffect(() => {
    if (!cityRef.current || !tipRef.current || cats.length === 0) return
    const api = city(cityRef.current, tipRef.current, cats.map((c) => ({ name: c.name, power: has(c.power_pct) ? c.power_pct : null, accel: has(c.accel_pct) ? c.accel_pct : null })), medianLabel)
    cityApi.current = api
    return () => { api.destroy(); cityApi.current = null }
  }, [catKey, medianLabel])
  useEffect(() => { cityApi.current?.setFocus(focus) }, [focus])
  useEffect(() => {
    if (!towerRef.current || !hasChain) return
    return tower(towerRef.current, { lower: ch.lower_mph!, core: ch.core_mph!, upper: ch.upper_mph! })
  }, [hasChain, ch.lower_mph, ch.core_mph, ch.upper_mph])

  // Count-up numbers and reveal-on-scroll, as in the printed profile.
  useEffect(() => {
    const el = root.current
    if (!el || matchMedia('(prefers-reduced-motion:reduce)').matches) return
    let dead = false
    el.querySelectorAll<HTMLElement>('[data-count]').forEach((node) => {
      const end = Number(node.dataset.count), dec = Number(node.dataset.dec || 0), t0 = performance.now()
      const f = (t: number) => { if (dead) return; const k = Math.min(1, (t - t0) / 1500), e = 1 - Math.pow(1 - k, 3); node.textContent = (end * e).toFixed(dec); if (k < 1) requestAnimationFrame(f) }
      requestAnimationFrame(f)
    })
    const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.remove('wait'); io.unobserve(e.target) } }), { threshold: 0.18 })
    el.querySelectorAll('.rise').forEach((node) => { if (node.getBoundingClientRect().top > innerHeight * 0.9) { node.classList.add('wait'); io.observe(node) } })
    return () => { dead = true; io.disconnect(); el.querySelectorAll('.wait').forEach((n) => n.classList.remove('wait')) }
  }, [test.id])

  const decimals = (v: number) => (Number.isInteger(v) ? 0 : 2)
  const quad = [
    has(o.power_w) && { lab: 'Overall power', v: o.power_w, unit: 'W', p: has(o.power_pct) ? `${o.power_pct}${ordinal(o.power_pct)} percentile ${vs}.` : '' },
    has(o.accel) && { lab: 'Overall acceleration', v: o.accel, unit: 'm/s²', p: has(o.accel_pct) ? `${o.accel_pct}${ordinal(o.accel_pct)} percentile${o.accel_pct >= 45 && o.accel_pct <= 55 ? '. Right at the median.' : '.'}` : '' },
    has(o.power_per_lb) && { lab: 'Power per pound', v: o.power_per_lb, unit: 'W/lb', p: has(o.power_per_lb_pct) ? `${o.power_per_lb_pct}${ordinal(o.power_per_lb_pct)} percentile for your size.` : '' },
    best && { lab: 'Best category', v: best.p, unit: ordinal(best.p), p: `${best.name} ${best.kind}.${best.p >= 70 ? ' A real weapon.' : ''}`, sky: true },
  ].filter(Boolean) as { lab: string; v: number; unit: string; p: string; sky?: boolean }[]

  const standing = ([
    ['Acceleration', 'How fast you get a movement up to speed', o.accel_pct, 'var(--sky)'],
    ['Power per pound', athlete?.weight_lb ? `Output relative to ${athlete.weight_lb} lb` : 'Output relative to body weight', o.power_per_lb_pct, ''],
    ['Total power', 'Force produced at speed', o.power_pct, ''],
  ] as [string, string, number | null | undefined, string][]).filter((r): r is [string, string, number, string] => has(r[2]))

  const maxBal = Math.max(1, ...bal.flatMap((b) => [b.left_w!, b.right_w!]))
  const diffs = bal.map((b) => Math.round((Math.abs(b.left_w! - b.right_w!) / Math.max(Math.min(b.left_w!, b.right_w!), 1)) * 100))
  const flagged = diffs.filter((d) => d >= 10).length
  const worst = bal.length ? bal[diffs.indexOf(Math.max(...diffs))] : null

  const swing = ([['Rotate', hit.rotate_mph, hit.rotate_note], ['Thrust', hit.thrust_mph, hit.thrust_note], ['Drive', hit.drive_mph, hit.drive_note]] as [string, number | null | undefined, string | undefined][])
    .filter((r): r is [string, number, string | undefined] => has(r[1]))
  const bestSwing = swing.length ? Math.max(...swing.map((s) => s[1])) : 0
  const gap = has(hit.exit_velo) && has(hit.engine_mph) ? hit.exit_velo - hit.engine_mph : null
  const railPct = (mph: number) => clamp((mph - 50) * 1.82, 0, 100)

  const strengthRows = planRows(plan.strength), powerRows = planRows(plan.power)
  const leak = hasChain && ch.lower_mph! > ch.upper_mph! + 5

  return (
    <div className="fr" ref={root}>
      <header className="hero">
        <canvas className="bolts" ref={boltsRef} aria-hidden="true" />
        <div className="wrap">
          {toolbar && <div className="toolbar">{toolbar}</div>}
          <div className="top">
            <img className="logo" src="/logo.png" alt="Fuel Sports Performance" width={957} height={480} />
            <div className="lab">Proteus assessment lab<br />Lake Barrington, IL</div>
          </div>
          <h1>{first}{rest && <span>{rest}</span>}</h1>
          <div className="id">
            <div>{test.title.replace(/^proteus\s+/i, '') || 'Power profile'}</div>
            <div>Tested <b>{dotDate(test.tested_on)}</b></div>
            {(athlete?.height_in || athlete?.weight_lb) && (
              <div>{athlete.height_in ? <b>{formatHeight(athlete.height_in)}</b> : null}{athlete.height_in && athlete.weight_lb ? ' / ' : ''}{athlete.weight_lb ? <b>{athlete.weight_lb} lb</b> : null}</div>
            )}
            {group && <div>Compared with <b>{group}</b></div>}
          </div>
          {headline && <p className="thesis">{cut > 0 ? <>{headline.slice(0, cut + 1)} <em>{headline.slice(cut + 2)}</em></> : headline}</p>}
          {data.summary && <p className="lede summary">{data.summary}</p>}
          {quad.length > 0 && (
            <div className={`quad n${quad.length}`}>
              {quad.map((q) => (
                <div key={q.lab}>
                  <div className="lab">{q.lab}</div>
                  <div className="num" style={q.sky ? { color: 'var(--sky)' } : undefined}><span data-count={q.v} data-dec={decimals(q.v)}>{q.v}</span><small>{q.unit}</small></div>
                  {q.p && <p>{q.p}</p>}
                </div>
              ))}
            </div>
          )}
        </div>
      </header>

      {standing.length > 0 && (
        <section><div className="wrap">
          <div className="eyebrow">Where you stand</div>
          <h2>Measured against <em>{pros ? 'the pros' : 'the field'}</em></h2>
          <p className="lede">
            {group ? `Every number here is ranked against ${group} who took this same test. ` : ''}A 50 means dead center of that group. This is your baseline.
            {o.power_rank?.trim() && <> <b>Power rank: {o.power_rank.trim()}.</b></>}
          </p>
          <div className="panel rank rise">
            <div className="scale"><span /><div><span>0</span><span>{pros ? 'Pro median' : 'Median'}</span><span>100</span></div><span /></div>
            {standing.map(([label, sub, p, c]) => (
              <div className="rk" key={label}>
                <strong>{label}<span>{sub}</span></strong>
                <div className="field"><i style={css(c ? { '--p': clamp(p, 0, 100), '--c': c } : { '--p': clamp(p, 0, 100) })} /></div>
                <div className="num">{p}<small>{ordinal(p)}</small></div>
              </div>
            ))}
          </div>
        </div></section>
      )}

      {cats.length > 0 && (
        <section className="map"><div className="wrap">
          <div className="eyebrow">Your power map</div>
          <h2>{cats.length === 10 ? 'Ten' : cats.length} movements. <em>Two scores each.</em></h2>
          <p className="lede">Front tower is power. Back tower is acceleration. Height is your percentile, and the dashed line is the {pros ? 'pro ' : ''}median.</p>
          <div className="stage">
            <canvas className="city" ref={cityRef} role="img" aria-label={`3D chart of ${cats.length} movement categories with power and acceleration percentiles. The same numbers are listed below.`} />
            <div className="hint lab">Drag to spin. Tap a tower.</div>
            <div className="leg lab"><span style={css({ '--c': 'var(--sky)' })}>Weapon 70+</span><span style={css({ '--c': 'var(--blue)' })}>Solid 40 to 69</span><span style={css({ '--c': 'var(--steel)' })}>Build under 40</span></div>
            <div className="tip" ref={tipRef} role="status" />
          </div>
          {both.length >= 3 && accelLeads >= both.length * 0.8 && (
            <div className="panel call rise"><div className="num">{accelLeads}/{both.length}</div>
              <p><b>In {accelLeads === both.length ? `all ${both.length}` : `${accelLeads} of ${both.length}`} categories your acceleration ranks higher than your power.</b> The speed is already there. What is missing is force, and force is the most trainable thing on this page.</p></div>
          )}
          {both.length >= 3 && powerLeads >= both.length * 0.8 && (
            <div className="panel call rise"><div className="num">{powerLeads}/{both.length}</div>
              <p><b>In {powerLeads === both.length ? `all ${both.length}` : `${powerLeads} of ${both.length}`} categories your power ranks higher than your acceleration.</b> The force is already there. The work is moving it faster.</p></div>
          )}
          <div className="cats">
            {cats.map((c, i) => (
              <button className="cat" key={i} aria-pressed={focus === i} onClick={() => setFocus(focus === i ? -1 : i)}>
                <span className="n">{i + 1}</span>
                <span><strong>{c.name}</strong><em>{[c.detail, has(c.watts) ? `${c.watts} W` : ''].filter(Boolean).join(' · ')}</em></span>
                <span className="sc">
                  {has(c.power_pct) ? <span className={`t-${tier(c.power_pct)}`}>{c.power_pct}</span> : '–'} / {has(c.accel_pct) ? <span className={`t-${tier(c.accel_pct)}`}>{c.accel_pct}</span> : '–'}
                  <small>power / accel</small>
                </span>
              </button>
            ))}
          </div>
        </div></section>
      )}

      {hasChain && (
        <section><div className="wrap">
          <div className="eyebrow">The kinetic chain</div>
          <h2>Power starts in the legs. <em>{leak ? 'Yours leaks on the way up.' : 'Yours carries on the way up.'}</em></h2>
          <p className="lede">Proteus matches each region of your body to pitchers who throw a given velocity. Energy has to travel from the ground, through the core, to the hand. {leak ? 'Watch where it thins out.' : ''}</p>
          <div className="chain">
            <div className="panel" style={{ padding: 0 }}><canvas className="tower" ref={towerRef} role="img" aria-label={`3D rendering of three stacked body regions. Legs match ${ch.lower_mph} mph, core ${ch.core_mph} mph, upper body ${ch.upper_mph} mph.`} /></div>
            <div className="rise">
              <div className="seg"><div className="num">{ch.upper_mph}<small>MPH</small></div><div><strong>Upper body</strong>{ch.upper_note && <p>{ch.upper_note}</p>}</div></div>
              <div className="seg"><div className="num">{ch.core_mph}<small>MPH</small></div><div><strong>Core</strong>{ch.core_note && <p>{ch.core_note}</p>}</div></div>
              <div className="seg"><div className="num" style={{ color: 'var(--sky)' }}>{ch.lower_mph}<small>MPH</small></div><div><strong>Lower body</strong>{ch.lower_note && <p>{ch.lower_note}</p>}</div></div>
              {has(ch.combined_mph) && <p style={{ color: 'var(--soft)', fontSize: 15, marginTop: 18 }}>Combined physical foundation: <b style={{ color: 'var(--white)' }}>{ch.combined_mph} mph</b>.{leak ? ' The legs are ready. The work is turning that into core and upper-body output.' : ''}</p>}
            </div>
          </div>
        </div></section>
      )}

      {(gap !== null || swing.length > 0) && (
        <section className="tight"><div className="wrap">
          <div className="eyebrow">At the plate</div>
          <h2>
            {gap === null ? <>What your swing <em>is built on.</em></>
              : gap > 0 ? <>Skill dominant. <em>{gap} mph ahead of the engine.</em></>
              : gap < 0 ? <>Engine dominant. <em>{-gap} mph still in the tank.</em></>
              : <>Skill and engine. <em>Dead even.</em></>}
          </h2>
          {gap !== null && (
            <p className="lede">You reported a <b>{hit.exit_velo} mph exit velocity</b>. Your current power supports about <b>{hit.engine_mph}</b>.
              {gap > 0 ? ' The gap is skill: timing, sequencing and barrel control doing the work your strength has not caught up to yet.' : gap < 0 ? ' The power is there. The work is in the swing: timing, sequencing and barrel control.' : ''}</p>
          )}
          <div className="hit" style={gap === null || swing.length === 0 ? { gridTemplateColumns: '1fr' } : undefined}>
            {gap !== null && (
              <div className="panel gauge rise">
                <svg viewBox="0 0 440 250" aria-hidden="true">
                  <path d="M40 220A180 180 0 0 1 400 220" fill="none" stroke="#132034" strokeWidth="22" />
                  {gap !== 0 && <path d={`M${gaugePoint(Math.min(hit.exit_velo!, hit.engine_mph!))}A180 180 0 0 1 ${gaugePoint(Math.max(hit.exit_velo!, hit.engine_mph!))}`} fill="none" stroke="#058DFC" strokeWidth="22" />}
                  <g fill="#5d6b80" fontFamily="Oswald,sans-serif" fontWeight="700" fontSize="13" textAnchor="middle"><text x="24" y="240">50</text><text x="88" y="78">65</text><text x="220" y="22">80</text><text x="352" y="78">95</text><text x="416" y="240">110</text></g>
                  <g className="needle" style={{ transform: `rotate(${clamp((hit.engine_mph! - 80) * 3, -90, 90)}deg)` }}><path d="M220 220V62" stroke="#058DFC" strokeWidth="6" strokeLinecap="round" /></g>
                  <g className="needle" style={{ transform: `rotate(${clamp((hit.exit_velo! - 80) * 3, -90, 90)}deg)` }}><path d="M220 220V52" stroke="#FFFFFF" strokeWidth="6" strokeLinecap="round" /></g>
                  <circle cx="220" cy="220" r="13" fill="#FFFFFF" />
                </svg>
                <div className="gk"><div><div className="num" style={{ color: 'var(--blue)' }}>{hit.engine_mph}</div><div className="lab">Engine, mph</div></div><div><div className="num">{hit.exit_velo}</div><div className="lab">Exit velo, mph</div></div></div>
                {hit.note?.trim() && <div className="note"><b>Proteus flag:</b> {hit.note.trim()}</div>}
              </div>
            )}
            {swing.length > 0 && (
              <div className="panel rise">
                <div className="lab" style={{ marginBottom: 16 }}>What each piece of your swing supports.{has(hit.exit_velo) ? ` White line is ${hit.exit_velo} mph.` : ''}</div>
                {swing.map(([label, mph, note]) => (
                  <div className="move" key={label}>
                    <div className="num" style={mph === bestSwing && swing.length > 1 ? { color: 'var(--sky)' } : undefined}>{mph}<small>MPH</small></div>
                    <div><strong>{label}</strong>{note && <p>{note}</p>}
                      <div className="rail" style={css({ '--t': has(hit.exit_velo) ? railPct(hit.exit_velo) : 0 })}>
                        <i style={css(mph === bestSwing && swing.length > 1 ? { '--v': railPct(mph), background: 'var(--sky)' } : { '--v': railPct(mph) })} />
                        {has(hit.exit_velo) && <b />}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div></section>
      )}

      {bal.length > 0 && (
        <section className="tight"><div className="wrap">
          <div className="eyebrow">Left vs right</div>
          <h2>{flagged === 0 ? <>Balanced. <em>Side to side.</em></> : flagged === 1 ? <>Balanced overall. <em>One side to fix.</em></> : <>Side to side. <em>{flagged} gaps to close.</em></>}</h2>
          <p className="lede">
            {bal.length - flagged} of {bal.length} {plural(bal.length, 'movement is', 'movements are')} within 10%.
            {flagged > 0 && worst && <> {worst.movement} is the {flagged === 1 ? 'exception' : 'biggest gap'}: <b>{Math.max(...diffs)}%</b>.</>}
          </p>
          <div className="panel rise" style={{ marginTop: 28 }}>
            <div className="bh"><div className="lab">Left, watts</div><div /><div className="lab">Right, watts</div></div>
            <div className="bal">
              {bal.map((b, i) => {
                const l = b.left_w!, r = b.right_w!
                return (
                  <div className={diffs[i] >= 10 ? 'br flag' : 'br'} key={b.movement}>
                    <div className={l > r ? 'half l win' : 'half l'}><i style={css({ '--w': (l / maxBal) * 86 })} /><b>{l}</b></div>
                    <div className="mid">{b.movement}<small>{l === r ? 'Even' : `${Math.max(1, diffs[i])}% ${r > l ? 'right' : 'left'}`}</small></div>
                    <div className={r > l ? 'half win' : 'half'}><i style={css({ '--w': (r / maxBal) * 86 })} /><b>{r}</b></div>
                  </div>
                )
              })}
            </div>
          </div>
        </div></section>
      )}

      {(strengthRows.length > 0 || powerRows.length > 0 || plan.program_match || data.coach_notes) && (
        <section className="tight"><div className="wrap">
          <div className="eyebrow">The plan</div>
          <h2>Find the gap. <em>Train it.</em></h2>
          <p className="lede">Proteus sorts each category by the training it needs.</p>
          {(strengthRows.length > 0 || powerRows.length > 0) && (
            <div className={strengthRows.length > 0 && powerRows.length > 0 ? 'plan' : 'plan solo'}>
              {strengthRows.length > 0 && (
                <div className="panel rise"><div className="eyebrow">Strength first</div><h3>Train strength</h3><p>High resistance, controlled speed: 0 to 0.75 m/s. Raise the force ceiling.</p>
                  <div className="rows">{strengthRows.map((r, i) => <div className={r.label ? 'row' : 'row stack'} key={i}>{r.label && <strong>{r.label}</strong>}<span>{r.body}</span></div>)}</div>
                </div>
              )}
              {powerRows.length > 0 && (
                <div className="panel rise"><div className="eyebrow" style={{ color: 'var(--sky)' }}>Ready for speed</div><h3>Train power</h3><p>Moderate resistance, moved explosively: 0.75 to 1.25 m/s. Keep the weapon sharp.</p>
                  <div className="rows">{powerRows.map((r, i) => <div className="row stack" key={i}>{r.label && <strong>{r.label}</strong>}<span>{r.body}</span></div>)}</div>
                </div>
              )}
            </div>
          )}
          {(plan.program_match || has(o.power_age)) && (
            <div className="panel prog rise">
              <div className="num">{plan.program_match ? plan.program_match : <>Power age <span style={{ color: 'var(--blue)' }}>{o.power_age}</span></>}</div>
              <p>
                {plan.program_match && <><b>Proteus program match: {plan.program_match}.</b> </>}This test is your baseline.
                {has(o.power_age) && <> Your Power Age reads <b>{o.power_age}</b>. It averages every movement here, so as the force comes up, that number moves with it.</>} We retest and measure it.
              </p>
            </div>
          )}
          {data.coach_notes && <div className="panel coachnote rise"><div className="eyebrow">From your coach</div><p>{data.coach_notes}</p></div>}
        </div></section>
      )}

      <footer><div className="wrap"><div className="f">
        <div><div className="tag">Every rep <em>measured.</em></div><div style={{ marginTop: 12 }}>Fuel Sports Performance · 28039 W Northpointe Pkwy #2A, Lake Barrington, IL · fuelsportsperformance.com</div></div>
        <div style={{ maxWidth: '46ch' }}>Source: Proteus Motion test, {dotDate(test.tested_on)}.{group ? ` Percentiles are against ${group}.` : ''}{has(hit.exit_velo) ? ' Exit velocity is self-reported.' : ''}{hit.note?.trim() ? ' Any injury-risk note is the Proteus system\'s flag and is not a medical opinion.' : ''}</div>
      </div></div></footer>
    </div>
  )
}
