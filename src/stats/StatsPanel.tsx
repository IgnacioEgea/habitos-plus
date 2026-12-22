import { useEffect, useMemo, useState } from 'react'
import type { DayCounts } from '../../api/_usage'
import { ColumnChart } from '../components/charts'
import { isOwnerDevice, setOwnerDevice } from '../lib/usage'
import { breakdown, change, kpisFor, sampleDays, sumCounts, type Kpis } from './kpis'
import './stats.css'

/**
 * The owner's private usage panel, at /#kpis. It is not linked anywhere and
 * the numbers come from /api/stats, which only answers with the secret key.
 */

const KEY = 'habitos-stats-key'
const RANGES = [7, 30, 90] as const
type State =
  | { s: 'locked'; error?: string }
  | { s: 'loading' }
  | { s: 'ready'; days: DayCounts[]; sample: boolean }
  | { s: 'setup'; reason: string }

const FEATURE_LABEL: Record<string, string> = {
  set_logged: 'Series registradas', checkin: 'Check-ins de hábitos', workout_start: 'Entrenos empezados',
  workout_finish: 'Entrenos terminados', 'view:plan': 'Vio Plan', 'view:food': 'Vio Comida', food_logged: 'Alimentos apuntados', weight_logged: 'Pesos apuntados', goal_set: 'Objetivos guardados', workout_resume: 'Retomó un entreno', 'view:dashboard': 'Vio Progreso', 'view:insights': 'Vio Hábitos y rendimiento',
  'view:library': 'Vio Ejercicios', 'view:settings': 'Abrió Ajustes', machine_busy: '«Máquina ocupada»',
  routine_saved: 'Guardó su propia rutina', export: 'Exportó copia', import: 'Importó copia', demo: 'Probó el modo demo',
  profile_added: 'Añadió otra persona', install: 'Instaló la app',
}
const DEVICE_LABEL: Record<string, string> = { mobile: 'Móvil', desktop: 'Ordenador', tablet: 'Tableta' }
const MODE_LABEL: Record<string, string> = { guided: 'Guíame', custom: 'Ya tengo mi rutina' }

const nf = new Intl.NumberFormat('es-ES', { maximumFractionDigits: 1 })
const pct = (p: number) => `${Math.round(p * 100)} %`

async function fetchDays(key: string, days: number): Promise<Response> {
  return fetch(`/api/stats?days=${days}`, { headers: { Authorization: `Bearer ${key}` }, cache: 'no-store' })
}

export default function StatsPanel() {
  const [state, setState] = useState<State>({ s: 'locked' })
  const [range, setRange] = useState<(typeof RANGES)[number]>(30)
  const [draft, setDraft] = useState('')

  const load = async (key: string) => {
    setState({ s: 'loading' })
    try {
      const res = await fetchDays(key, 180)
      if (res.status === 401) { localStorage.removeItem(KEY); return setState({ s: 'locked', error: 'Clave incorrecta.' }) }
      const body = await res.json().catch(() => ({}))
      if (!res.ok) return setState({ s: 'setup', reason: body.error ?? `error ${res.status}` })
      localStorage.setItem(KEY, key)
      setOwnerDevice(true)
      setState({ s: 'ready', days: body.days, sample: false })
    } catch {
      setState({ s: 'setup', reason: 'sin-conexion' })
    }
  }

  useEffect(() => {
    document.title = 'Panel de uso · Hábitos +'
    const saved = localStorage.getItem(KEY)
    if (saved) void load(saved)
  }, [])

  const sample = () => setState({ s: 'ready', days: sampleDays(180), sample: true })
  const lock = () => { localStorage.removeItem(KEY); setState({ s: 'locked' }) }

  if (state.s === 'loading') return <main className="stats" aria-busy><p className="muted">Cargando…</p></main>
  if (state.s === 'locked' || state.s === 'setup') {
    return (
      <main className="stats stats-gate">
        <p className="eyebrow">Hábitos + · solo para ti</p>
        <h1 className="h1">Panel de uso</h1>
        {state.s === 'setup'
          ? <SetupHelp reason={state.reason} />
          : (
            <form className="card" onSubmit={(e) => { e.preventDefault(); if (draft) void load(draft) }}>
              <label className="stepper-label" htmlFor="stats-key">Clave del panel</label>
              <input id="stats-key" className="stats-input" type="password" autoComplete="current-password"
                value={draft} onChange={(e) => setDraft(e.target.value)} />
              {state.error && <p className="notice" role="alert">{state.error}</p>}
              <button type="submit" className="btn btn-primary" disabled={!draft}>Entrar</button>
            </form>
          )}
        <button type="button" className="btn btn-ghost" onClick={sample}>Ver con datos de ejemplo</button>
        <a className="link-btn" href="/">← Volver a la app</a>
      </main>
    )
  }
  return <Dashboard days={state.days} sample={state.sample} range={range} onRange={setRange} onLock={lock} />
}

function SetupHelp({ reason }: { reason: string }) {
  return (
    <section className="card">
      <h2 className="card-title">Falta configurar el servidor</h2>
      <p className="muted small">Respuesta: <code>{reason}</code></p>
      <ol className="stats-steps">
        <li>En Vercel, proyecto habitos-plus → <b>Storage</b> → <b>Upstash for Redis</b> (plan gratis) → conectar al proyecto.</li>
        <li>En <b>Settings → Environment Variables</b> crea <code>STATS_KEY</code> con una clave larga solo tuya.</li>
        <li>Vuelve a desplegar y entra aquí con esa clave.</li>
      </ol>
      <a className="link-btn" href="/#kpis" onClick={() => location.reload()}>Reintentar</a>
    </section>
  )
}

interface DashProps { days: DayCounts[]; sample: boolean; range: number; onRange: (r: (typeof RANGES)[number]) => void; onLock: () => void }

function Dashboard({ days, sample, range, onRange, onLock }: DashProps) {
  const now = useMemo(() => days.slice(-range), [days, range])
  const before = useMemo(() => days.slice(-2 * range, -range), [days, range])
  const k = useMemo(() => kpisFor(now), [now])
  const prev = useMemo(() => kpisFor(before), [before])
  const totals = useMemo(() => sumCounts(now), [now])
  const [sel, setSel] = useState(now.length - 1)
  const [owner, setOwner] = useState(isOwnerDevice)
  const selDay = now[Math.min(sel, now.length - 1)]
  const hasData = k.opens > 0

  return (
    <main className="stats">
      <header className="stats-head">
        <div>
          <p className="eyebrow">Hábitos + · solo para ti</p>
          <h1 className="h1">Panel de uso</h1>
        </div>
        <div className="stats-range" role="group" aria-label="Periodo">
          {RANGES.map((r) => (
            <button key={r} type="button" aria-pressed={r === range} className={`btn btn-sm ${r === range ? 'btn-secondary' : 'btn-ghost'}`}
              onClick={() => { onRange(r); setSel(r - 1) }}>{r} días</button>
          ))}
          <button type="button" className="btn btn-sm btn-ghost" onClick={onLock}>Salir</button>
        </div>
      </header>

      {sample && <p className="notice stats-sample" role="status">Datos de ejemplo inventados para ver el diseño. No son visitas reales.</p>}
      {!hasData && <p className="notice">Aún no hay visitas en este periodo. Los contadores empiezan a sumar desde que se activó la medición.</p>}

      <section className="stats-tiles" aria-label="Resumen">
        <Tile label="Visitas diarias" hint="dispositivos distintos cada día, sumados" value={k.dailyDevices} prev={prev.dailyDevices}
          extra={`${nf.format(k.avgDailyDevices)} al día`} />
        <Tile label="Dispositivos nuevos" hint="primera vez que abren la app" value={k.newDevices} prev={prev.newDevices} />
        <Tile label="Vuelven" hint="visitas diarias de quien ya la conocía" value={k.returningDevices} prev={prev.returningDevices}
          extra={k.dailyDevices ? `${pct(k.returningDevices / k.dailyDevices)} del total` : undefined} />
        <Tile label="Entrenos terminados" value={k.workouts} prev={prev.workouts}
          extra={k.setsPerWorkout ? `${nf.format(k.setsPerWorkout)} series por entreno` : undefined} />
        <Tile label="Series registradas" value={k.sets} prev={prev.sets} />
        <Tile label="Check-ins" value={k.checkins} prev={prev.checkins} />
      </section>

      <div className="stats-grid">
        <section className="card stats-wide">
          <h2 className="card-title">Visitas diarias</h2>
          <p className="muted small">{selDay ? `${fmtDate(selDay.date)}: ${selDay.counts.dev_day ?? 0} dispositivos, ${selDay.counts.open ?? 0} aperturas` : ''}</p>
          <ColumnChart
            ariaLabel={`Dispositivos por día en los últimos ${range} días`}
            data={now.map((d, i) => ({ label: labelEvery(now.length, i) ? d.date.slice(8) : '', value: d.counts.dev_day ?? 0 }))}
            selected={Math.min(sel, now.length - 1)} onSelect={setSel} height={200} />
        </section>

        <section className="card">
          <h2 className="card-title">Embudo de activación</h2>
          <p className="muted small">Cuántos llegan a cada paso. Entre corchetes, el intervalo de confianza del 95 %.</p>
          <Funnel k={k} />
        </section>

        <section className="card">
          <h2 className="card-title">Qué se usa más</h2>
          <Bars items={k.features.slice(0, 10).map((f) => ({ label: FEATURE_LABEL[f.key] ?? f.key, value: f.value }))} />
        </section>

        <section className="card">
          <h2 className="card-title">Calidad del uso</h2>
          <dl className="stats-dl">
            <div><dt>Entrenos que se terminan</dt><dd>{k.completion ? <>{pct(k.completion.p)} <Ci r={k.completion} /></> : '—'}</dd></div>
            <div><dt>Series por entreno</dt><dd>{k.setsPerWorkout ? nf.format(k.setsPerWorkout) : '—'}</dd></div>
            <div><dt>Aperturas por visita diaria</dt><dd>{k.dailyDevices ? nf.format(k.opens / k.dailyDevices) : '—'}</dd></div>
          </dl>
          <h3 className="stats-h3">Cómo entrenan</h3>
          <Bars items={k.modes.map((m) => ({ label: MODE_LABEL[m.key] ?? m.key, value: m.value }))} />
        </section>

        <section className="card">
          <h2 className="card-title">Quién entra</h2>
          <h3 className="stats-h3">Dispositivo</h3>
          <Bars items={breakdown(totals, 'device').map((d) => ({ label: DEVICE_LABEL[d.key] ?? d.key, value: d.value }))} share />
          <h3 className="stats-h3">Idioma</h3>
          <Bars items={breakdown(totals, 'lang_dev').map((d) => ({ label: d.key === 'es' ? 'Español' : 'English', value: d.value }))} share />
          <h3 className="stats-h3">País</h3>
          <Bars items={topWithOther(breakdown(totals, 'country'), 5).map((d) => ({ label: countryName(d.key), value: d.value }))} share />
        </section>

        <section className="card stats-wide">
          <h2 className="card-title">A qué hora</h2>
          <p className="muted small">Aperturas según la hora local de quien entra.</p>
          <HourChart totals={totals} />
        </section>
      </div>

      <section className="card stats-foot">
        <h2 className="card-title">Cómo se mide</h2>
        <p className="muted small">
          Solo contadores por día, sin cookies, sin IP y sin identificadores. «Visitas diarias» cuenta cada navegador una vez al día,
          así que una persona con móvil y ordenador cuenta dos veces. El embudo compara totales del mismo periodo, no sigue a nadie,
          por eso es una aproximación. Quien activa «No rastrear» o desactiva las estadísticas en Ajustes no aparece.
        </p>
        <button type="button" className="btn btn-ghost toggle-row" role="switch" aria-checked={owner}
          onClick={() => { setOwnerDevice(!owner); setOwner(!owner) }}>
          <span>No contar mis visitas desde este dispositivo</span>
          <span className={`switch ${owner ? 'is-on' : ''}`} aria-hidden />
        </button>
      </section>
    </main>
  )
}

function Tile({ label, hint, value, prev, extra }: { label: string; hint?: string; value: number; prev: number; extra?: string }) {
  const c = change(value, prev)
  return (
    <div className="stats-tile">
      <p className="stats-tile-label">{label}</p>
      <p className="stats-tile-value tabular">{nf.format(value)}</p>
      <p className="muted small">
        {c === null ? 'sin periodo anterior' : <span className={c >= 0 ? 'stats-up' : 'stats-down'}>{c >= 0 ? '▲' : '▼'} {pct(Math.abs(c))} vs periodo anterior</span>}
      </p>
      {extra && <p className="muted small">{extra}</p>}
      {hint && <p className="muted stats-hint">{hint}</p>}
    </div>
  )
}

function Ci({ r }: { r: { lo: number; hi: number } }) {
  return <span className="muted small">[{Math.round(r.lo * 100)}–{Math.round(r.hi * 100)} %]</span>
}

const FUNNEL_LABEL: Record<Kpis['funnel'][number]['key'], string> = {
  new: 'Abren la app por primera vez', onboarded: 'Crean su perfil', firstWorkout: 'Terminan su primer entreno',
}

function Funnel({ k }: { k: Kpis }) {
  const top = Math.max(1, k.funnel[0].value)
  return (
    <ol className="stats-funnel">
      {k.funnel.map((f) => (
        <li key={f.key}>
          <div className="stats-bar-row"><span>{FUNNEL_LABEL[f.key]}</span><span className="tabular">{f.value}</span></div>
          <div className="stats-track"><div className="stats-fill" style={{ width: `${Math.min(100, (f.value / top) * 100)}%` }} /></div>
          {f.rate && <p className="muted small">{pct(f.rate.p)} del paso anterior <Ci r={f.rate} /></p>}
        </li>
      ))}
    </ol>
  )
}

function Bars({ items, share }: { items: { label: string; value: number }[]; share?: boolean }) {
  if (!items.length) return <p className="muted small">Sin datos todavía.</p>
  const max = Math.max(...items.map((i) => i.value), 1)
  const total = items.reduce((s, i) => s + i.value, 0) || 1
  return (
    <ul className="stats-bars" role="list">
      {items.map((i) => (
        <li key={i.label}>
          <div className="stats-bar-row"><span>{i.label}</span><span className="tabular">{share ? pct(i.value / total) : nf.format(i.value)}</span></div>
          <div className="stats-track" aria-hidden><div className="stats-fill" style={{ width: `${(i.value / max) * 100}%` }} /></div>
        </li>
      ))}
    </ul>
  )
}

function HourChart({ totals }: { totals: Record<string, number> }) {
  const data = Array.from({ length: 24 }, (_, h) => ({ label: h % 6 === 0 ? `${h}h` : '', value: totals[`hour:${h}`] ?? 0 }))
  const best = data.reduce((b, d, i) => (d.value > data[b].value ? i : b), 0)
  const [sel, setSel] = useState(best)
  return (
    <>
      <p className="small">{`${sel}:00–${sel + 1}:00 · ${data[sel].value} aperturas`}</p>
      <ColumnChart ariaLabel="Aperturas por hora del día" data={data} selected={sel} onSelect={setSel} height={160} />
    </>
  )
}

function labelEvery(n: number, i: number): boolean {
  const step = n <= 10 ? 1 : n <= 31 ? 5 : 15
  return (n - 1 - i) % step === 0
}

function fmtDate(iso: string): string {
  return new Date(`${iso}T12:00:00Z`).toLocaleDateString('es-ES', { weekday: 'short', day: 'numeric', month: 'short' })
}

function topWithOther(items: { key: string; value: number }[], n: number) {
  if (items.length <= n) return items
  const rest = items.slice(n).reduce((s, i) => s + i.value, 0)
  return [...items.slice(0, n), { key: 'other', value: rest }]
}

function countryName(cc: string): string {
  if (cc === 'other') return 'Otros'
  if (cc === 'XX') return 'Desconocido'
  try { return new Intl.DisplayNames(['es'], { type: 'region' }).of(cc) ?? cc } catch { return cc }
}
