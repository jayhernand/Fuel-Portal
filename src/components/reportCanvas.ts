// Canvas drawings for the power profile: hero streaks, the 3D power map and the kinetic chain tower.
const reduced = () => matchMedia('(prefers-reduced-motion:reduce)').matches
type RGB = [number, number, number]
const rgb = (c: number[], k: number, a = 1) => `rgba(${c.map((v) => Math.round(Math.min(255, v * k))).join(',')},${a})`

export type Tier = 'hi' | 'mid' | 'lo'
export const tier = (p: number): Tier => (p >= 70 ? 'hi' : p >= 40 ? 'mid' : 'lo')
export const TIER_NAME: Record<Tier, string> = { hi: 'Weapon', mid: 'Solid', lo: 'Build' }
const COL: Record<Tier, RGB> = { hi: [109, 207, 246], mid: [5, 141, 252], lo: [93, 107, 128] }

/** Diagonal light streaks behind the hero. */
export function bolts(c: HTMLCanvasElement): () => void {
  const x = c.getContext('2d')!
  const RM = reduced()
  let W = 0, H = 0, on = true, dead = false
  const size = () => { W = c.width = c.offsetWidth; H = c.height = c.offsetHeight }
  size()
  addEventListener('resize', size)
  const S = Array.from({ length: 26 }, () => ({ x: Math.random() * 1.4 - 0.2, y: Math.random(), l: 0.05 + Math.random() * 0.16, v: 0.0018 + Math.random() * 0.004, a: 0.08 + Math.random() * 0.25, w: 1 + Math.random() * 2.4 }))
  function draw() {
    if (dead) return
    x.clearRect(0, 0, W, H)
    for (const s of S) {
      if (!RM) { s.x += s.v; s.y -= s.v * 0.62; if (s.x > 1.25 || s.y < -0.25) { s.x = -0.25 + Math.random() * 0.6; s.y = 1 + Math.random() * 0.3 } }
      const x0 = s.x * W, y0 = s.y * H, x1 = x0 + s.l * W, y1 = y0 - s.l * W * 0.62
      const g = x.createLinearGradient(x0, y0, x1, y1)
      g.addColorStop(0, 'rgba(5,141,252,0)'); g.addColorStop(1, `rgba(109,207,246,${s.a})`)
      x.strokeStyle = g; x.lineWidth = s.w; x.beginPath(); x.moveTo(x0, y0); x.lineTo(x1, y1); x.stroke()
    }
    if (on && !RM) requestAnimationFrame(draw)
  }
  const io = new IntersectionObserver((e) => { const was = on; on = e[0].isIntersecting; if (on && !was) requestAnimationFrame(draw) })
  io.observe(c)
  draw()
  return () => { dead = true; io.disconnect(); removeEventListener('resize', size) }
}

export interface MapCat { name: string; power: number | null; accel: number | null }

/** Rotating 3D bar chart: front tower is power, back tower is acceleration, height is percentile. */
export function city(cv: HTMLCanvasElement, tip: HTMLElement, CATS: MapCat[], medianLabel: string) {
  const g = cv.getContext('2d')!
  const RM = reduced()
  const n = CATS.length, half = (n - 1) / 2
  const PITCH = 0.56, CAM = 17, MAXH = 4.4, SP = 1.12
  let W = 0, H = 0, yaw = -0.36, userYaw = 0, grow = RM ? 1 : 0, visible = false, running = false, t0 = 0, dead = false, focus = -1
  let drag: { x: number; y0: number } | null = null
  interface BarT { i: number; p: number; kind: string; cx: number; cz: number; d: number }
  let hot: BarT | null = null
  let tops: { b: BarT; x: number; y: number; by: number }[] = []
  type P = [number, number, number]

  function size() { const d = Math.min(2, devicePixelRatio || 1); W = cv.clientWidth; H = cv.clientHeight; cv.width = W * d; cv.height = H * d; g.setTransform(d, 0, 0, d, 0, 0) }
  function proj(x: number, y: number, z: number): P {
    const cy = Math.cos(yaw + userYaw), sy = Math.sin(yaw + userYaw), X = x * cy - z * sy, Z = x * sy + z * cy, cp = Math.cos(PITCH), sp = Math.sin(PITCH)
    const Y = y * cp + Z * sp, Z2 = -y * sp + Z * cp, s = Math.min(W / (2 * half * SP + 3.42), H / 8.2) * CAM / (CAM + Z2)
    return [W / 2 + X * s, H * 0.68 - Y * s, Z2]
  }
  function poly(p: P[], fill?: string | CanvasGradient, stroke?: string) {
    g.beginPath(); p.forEach((q, i) => (i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]))); g.closePath()
    if (fill) { g.fillStyle = fill; g.fill() }
    if (stroke) { g.strokeStyle = stroke; g.stroke() }
  }
  function box(cx: number, cz: number, h: number, c: number[], alpha: number): P[] {
    const w = 0.34, b = [[cx - w, 0, cz - w], [cx + w, 0, cz - w], [cx + w, 0, cz + w], [cx - w, 0, cz + w]]
    const B = b.map((p) => proj(p[0], p[1], p[2])), T = b.map((p) => proj(p[0], h, p[2]))
    const F = [[0, 1], [1, 2], [2, 3], [3, 0]], N = [[0, -1], [1, 0], [0, 1], [-1, 0]], sy = Math.sin(yaw + userYaw), cy = Math.cos(yaw + userYaw)
    F.forEach((f, k) => {
      if (N[k][0] * sy + N[k][1] * cy < 0) {
        const q = [B[f[0]], B[f[1]], T[f[1]], T[f[0]]], gr = g.createLinearGradient(0, q[2][1], 0, q[0][1]), k1 = [0.8, 0.55, 0.66, 0.92][k]
        gr.addColorStop(0, rgb(c, k1, alpha)); gr.addColorStop(1, rgb(c, k1 * 0.3, alpha)); poly(q, gr)
      }
    })
    poly(T, rgb(c, 1.25, alpha))
    return T
  }
  function draw(now: number) {
    running = false
    if (dead || !W) return
    if (!t0) t0 = now
    const el = (now - t0) / 1000
    if (!RM) { grow = Math.min(1, el / 1.9); yaw = -0.36 + Math.sin(el * 0.32) * 0.24 }
    g.clearRect(0, 0, W, H)
    const x0 = -half * SP - 0.75, x1 = half * SP + 0.75, z0 = -1.35, z1 = 1.35
    poly([proj(x0, 0, z0), proj(x1, 0, z0), proj(x1, 0, z1), proj(x0, 0, z1)], 'rgba(10,17,28,.9)', 'rgba(5,141,252,.35)')
    g.lineWidth = 1
    for (let i = 0; i < n - 1; i++) { const x = (i - half) * SP + SP / 2, a = proj(x, 0, z0), b = proj(x, 0, z1); g.strokeStyle = 'rgba(5,141,252,.12)'; g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke() }
    const mh = MAXH * 0.5, fr = [[x0, mh, z0], [x1, mh, z0], [x1, mh, z1], [x0, mh, z1]].map((p) => proj(p[0], p[1], p[2]))
    const ed = [[0, 1], [1, 2], [2, 3], [3, 0]].map((e) => ({ e, d: (fr[e[0]][2] + fr[e[1]][2]) / 2 })).sort((a, b) => b.d - a.d)
    const edge = (e: number[], a: number) => { g.strokeStyle = `rgba(255,255,255,${a})`; g.lineWidth = 1.4; g.setLineDash([7, 6]); g.beginPath(); g.moveTo(fr[e[0]][0], fr[e[0]][1]); g.lineTo(fr[e[1]][0], fr[e[1]][1]); g.stroke(); g.setLineDash([]) }
    edge(ed[0].e, 0.3); edge(ed[1].e, 0.3)
    const bars: BarT[] = []
    CATS.forEach((a, i) => ([[a.power, -1, 'Power'], [a.accel, 1, 'Acceleration']] as [number | null, number, string][]).forEach((r) => {
      if (r[0] === null) return
      const cx = (i - half) * SP, cz = r[1] * 0.55
      bars.push({ i, p: r[0], kind: r[2], cx, cz, d: proj(cx, 0, cz)[2] })
    }))
    bars.sort((a, b) => b.d - a.d)
    tops = []
    const stag = (i: number) => (RM ? 1 : Math.max(0, Math.min(1, grow * 1.9 - i * 0.09))), ease = (k: number) => 1 - Math.pow(1 - k, 3)
    for (const b of bars) {
      const dim = focus >= 0 && focus !== b.i, h = Math.max(0.04, (b.p / 100) * MAXH * ease(stag(b.i))), lit = hot && hot.i === b.i && hot.kind === b.kind
      const T = box(b.cx, b.cz, h, COL[tier(b.p)].map((v) => (lit ? v + 40 : v)), dim ? 0.2 : 1), cxp = (T[0][0] + T[2][0]) / 2, cyp = (T[0][1] + T[2][1]) / 2
      tops.push({ b, x: cxp, y: cyp, by: proj(b.cx, 0, b.cz)[1] })
      if (!dim && stag(b.i) > 0.98) { g.fillStyle = tier(b.p) === 'lo' ? '#fff' : '#05080E'; g.font = `400 ${Math.max(11, Math.min(17, W / 62))}px Anton,sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(b.p), cxp, cyp + 1) }
    }
    edge(ed[2].e, 0.8); edge(ed[3].e, 0.8)
    const lab = proj(x1, mh, z1); g.fillStyle = '#fff'; g.font = '700 11.5px Oswald,sans-serif'; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(medianLabel, Math.min(lab[0] + 8, W - 84), lab[1] - 10)
    g.textAlign = 'center'; g.font = `400 ${Math.max(13, Math.min(20, W / 52))}px Anton,sans-serif`
    CATS.forEach((_, i) => { const p = proj((i - half) * SP, 0, z0 - 0.42); g.fillStyle = focus === i ? '#6DCFF6' : '#93a1b5'; g.fillText(String(i + 1), p[0], p[1]) })
    g.font = '700 11px Oswald,sans-serif'; g.fillStyle = '#93a1b5'; g.textAlign = 'right'
    const pa = proj(x0 - 0.2, 0, -0.55), pb = proj(x0 - 0.2, 0, 0.55); g.fillText('POWER', pa[0], pa[1]); g.fillText('ACCEL', pb[0], pb[1])
    if (!RM) kick()
  }
  function kick() { if (!running && visible && !dead) { running = true; requestAnimationFrame(draw) } }
  const redraw = () => requestAnimationFrame(draw)
  const onResize = () => { size(); redraw() }
  size(); addEventListener('resize', onResize)
  const io = new IntersectionObserver((e) => { visible = e[0].isIntersecting; if (visible) kick() }, { threshold: 0.05 })
  io.observe(cv); redraw()
  if (document.fonts?.ready) void document.fonts.ready.then(redraw)

  function pick(ev: PointerEvent) {
    const r = cv.getBoundingClientRect(), x = ev.clientX - r.left, y = ev.clientY - r.top
    let best: (typeof tops)[number] | null = null, bd = 1e9
    for (const t of tops) { const d = Math.hypot(t.x - x, t.y - y), within = Math.abs(t.x - x) < 20 && y > t.y - 14 && y < t.by + 8; if ((d < 30 || within) && d < bd) { bd = d; best = t } }
    hot = best ? best.b : null
    if (best) {
      tip.replaceChildren()
      const b = document.createElement('b'); b.textContent = CATS[best.b.i].name
      tip.append(b, document.createElement('br'), `${best.b.kind}: ${best.b.p} percentile. ${TIER_NAME[tier(best.b.p)]}.`)
      tip.style.left = Math.max(130, Math.min(W - 130, best.x)) + 'px'; tip.style.top = Math.max(92, best.y) + 'px'; tip.style.opacity = '1'
    } else tip.style.opacity = '0'
    redraw()
  }
  const down = (e: PointerEvent) => { drag = { x: e.clientX, y0: userYaw }; cv.setPointerCapture(e.pointerId); pick(e) }
  const moveH = (e: PointerEvent) => { if (drag) { userYaw = Math.max(-1.1, Math.min(1.1, drag.y0 + (e.clientX - drag.x) * 0.008)); redraw() } else pick(e) }
  const up = () => { drag = null }
  const leave = () => { hot = null; tip.style.opacity = '0' }
  cv.addEventListener('pointerdown', down); cv.addEventListener('pointermove', moveH)
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up); cv.addEventListener('pointerleave', leave)

  return {
    setFocus(i: number) { focus = i; redraw() },
    destroy() {
      dead = true; io.disconnect(); removeEventListener('resize', onResize)
      cv.removeEventListener('pointerdown', down); cv.removeEventListener('pointermove', moveH)
      cv.removeEventListener('pointerup', up); cv.removeEventListener('pointercancel', up); cv.removeEventListener('pointerleave', leave)
    },
  }
}

/** Three stacked drums, legs at the bottom, sized by the velocity each region supports. */
export function tower(c: HTMLCanvasElement, mph: { lower: number; core: number; upper: number }): () => void {
  const x = c.getContext('2d')!
  const RM = reduced()
  let W = 0, H = 0, vis = false, run = false, dead = false
  const SEG = [{ n: 'LOWER BODY', v: mph.lower, col: [109, 207, 246] }, { n: 'CORE', v: mph.core, col: [5, 141, 252] }, { n: 'UPPER BODY', v: mph.upper, col: [93, 107, 128] }]
  const MAX = Math.max(1, mph.lower, mph.core, mph.upper)
  const P = Array.from({ length: 150 }, () => ({ t: Math.random() * 3, a: Math.random() * 6.28, s: 0.006 + Math.random() * 0.006, top: (() => { const r = Math.random() * MAX; return r < mph.upper ? 3 : r < mph.core ? 2 : 1 })(), o: Math.random() }))
  function size() { const d = Math.min(2, devicePixelRatio || 1); W = c.clientWidth; H = c.clientHeight; c.width = W * d; c.height = H * d; x.setTransform(d, 0, 0, d, 0, 0) }
  const geo = () => ({ cx: W * 0.42, base: H * 0.9, sh: H * 0.235, R: Math.min(W * 0.3, 170), ry: 0.3 })
  type G = ReturnType<typeof geo>
  function drum(G: G, i: number, spin: number) {
    const s = SEG[i], r = Math.max(8, (G.R * s.v) / MAX), yb = G.base - i * G.sh, yt = yb - G.sh * 0.9, e = r * G.ry
    const gr = x.createLinearGradient(G.cx - r, 0, G.cx + r, 0); gr.addColorStop(0, rgb(s.col, 0.22)); gr.addColorStop(0.35, rgb(s.col, 0.95)); gr.addColorStop(0.6, rgb(s.col, 0.6)); gr.addColorStop(1, rgb(s.col, 0.14))
    x.fillStyle = gr; x.beginPath(); x.moveTo(G.cx - r, yt); x.lineTo(G.cx - r, yb); x.ellipse(G.cx, yb, r, e, 0, Math.PI, 0, true); x.lineTo(G.cx + r, yt); x.closePath(); x.fill()
    x.strokeStyle = 'rgba(5,8,14,.55)'; x.lineWidth = 1
    for (let k = 0; k < 10; k++) { const a = spin + (k * Math.PI) / 5, sx = Math.sin(a); if (Math.cos(a) > 0) { x.beginPath(); x.moveTo(G.cx + sx * r, yt + Math.cos(a) * e); x.lineTo(G.cx + sx * r, yb + Math.cos(a) * e); x.stroke() } }
    x.fillStyle = rgb(s.col, 1.2); x.beginPath(); x.ellipse(G.cx, yt, r, e, 0, 0, 6.283); x.fill(); x.strokeStyle = 'rgba(255,255,255,.55)'; x.lineWidth = 1.5; x.stroke()
    const lx = G.cx + G.R + 18, ly = (yt + yb) / 2; x.strokeStyle = 'rgba(147,161,181,.5)'; x.lineWidth = 1; x.beginPath(); x.moveTo(G.cx + r + 6, ly); x.lineTo(lx - 6, ly); x.stroke()
    x.textAlign = 'left'; x.textBaseline = 'alphabetic'; x.fillStyle = '#fff'; x.font = `400 ${Math.round(Math.min(54, W * 0.11))}px Anton,sans-serif`; x.fillText(String(s.v), lx, ly + 10)
    x.fillStyle = '#93a1b5'; x.font = '700 11px Oswald,sans-serif'; x.fillText('MPH  ·  ' + s.n, lx, ly + 28)
  }
  function dots(G: G, front: boolean) {
    for (const p of P) {
      const lvl = Math.min(2, Math.floor(p.t)), leaking = p.t >= p.top, r0 = (G.R * SEG[lvl].v) / MAX
      let r = r0 * 1.1, y = G.base - p.t * G.sh, al = 0.9
      if (leaking) { const k = p.t - p.top; r = ((G.R * SEG[p.top - 1].v) / MAX) * 1.1 + k * G.R * 1.5; y = G.base - p.top * G.sh - k * G.sh * 0.25; al = Math.max(0, 0.9 - k * 2.2) }
      const ang = p.a + p.t * 4.2, cz = Math.cos(ang); if (cz > 0 !== front) continue
      const px = G.cx + Math.sin(ang) * r, py = y + cz * r * G.ry
      x.fillStyle = leaking ? `rgba(255,255,255,${al * 0.8})` : `rgba(109,207,246,${al})`; x.beginPath(); x.arc(px, py, front ? 2.3 : 1.5, 0, 6.283); x.fill()
    }
  }
  function draw(now: number) {
    run = false
    if (dead || !W) return
    const t = now / 1000, G = geo(); x.clearRect(0, 0, W, H)
    x.fillStyle = 'rgba(5,141,252,.10)'; x.beginPath(); x.ellipse(G.cx, G.base, G.R * 1.5, G.R * 1.5 * G.ry, 0, 0, 6.283); x.fill()
    if (!RM) for (const p of P) { p.t += p.s; if (p.t > p.top + 0.42 || p.t > 3.05) { p.t = 0; p.a = Math.random() * 6.28 } }
    dots(G, false); for (let i = 0; i < 3; i++) drum(G, i, RM ? 0 : t * 0.5 * (i % 2 ? -1 : 1)); dots(G, true)
    if (!RM && vis) { run = true; requestAnimationFrame(draw) }
  }
  const onResize = () => { size(); requestAnimationFrame(draw) }
  size(); addEventListener('resize', onResize)
  const io = new IntersectionObserver((e) => { vis = e[0].isIntersecting; if (vis && !run) { run = true; requestAnimationFrame(draw) } }, { threshold: 0.05 })
  io.observe(c); requestAnimationFrame(draw)
  if (document.fonts?.ready) void document.fonts.ready.then(() => requestAnimationFrame(draw))
  return () => { dead = true; io.disconnect(); removeEventListener('resize', onResize) }
}
