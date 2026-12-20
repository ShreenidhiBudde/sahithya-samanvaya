import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { api, useApi } from '../../api'
import { inputCls } from '../../components/Form'
import Page from '../../components/Page'

const isTeam = m => m === 'core_teams' || m === 'self_teams'

const mix = members => {
  const c = {}
  members.forEach(m => { c[m.year_of_study] = (c[m.year_of_study] || 0) + 1 })
  return Object.entries(c).map(([y, n]) => `Y${y}: ${n}`).join(' · ')
}

const MoveSelect = ({ teams, current, onMove }) => (
  <select className="rounded border border-gold/60 bg-white/70 px-2 py-1 text-sm" value=""
    onChange={e => e.target.value && onMove(Number(e.target.value))}>
    <option value="">Move to…</option>
    {teams.filter(t => t.id !== current).map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
  </select>
)

function TeamsAdmin({ id, mode }) {
  const core = mode === 'core_teams'
  const { data, error, reload } = useApi(`/api/admin/events/${id}/teams`)
  const [n, setN] = useState(4)
  const [seed, setSeed] = useState('')
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)

  if (error) return <p className="mt-4 text-maroon">{error}</p>
  if (!data) return <p className="mt-4">Loading…</p>

  const call = async (method, path, body) => {
    setBusy(true); setMsg('')
    try { await api(`/api/admin/events/${id}/teams${path}`, { method, body }); await reload() }
    catch (e) { setMsg(e.message) }
    setBusy(false)
  }
  const generate = () => {
    if (data.teams.length && !window.confirm('This replaces the current teams, including manual moves. Continue?')) return
    call('POST', '/generate', { num_teams: Number(n), seed: seed === '' ? null : Number(seed) })
  }

  return (
    <section className="mt-10">
      <h2 className="font-display text-3xl text-maroon">Teams</h2>

      {core && data.state !== 'closed' && (
        <p className="mt-3 rounded bg-gold/25 px-4 py-3">
          Teams can be generated only after registration closes (right now: {data.state.replace('_', ' ')}).
        </p>
      )}
      {core && data.state === 'closed' && !data.published && (
        <div className="mt-4 flex flex-wrap items-end gap-4">
          <label className="block"><span className="mb-1 block text-sm font-bold text-maroon">Number of teams</span>
            <input type="number" min="2" max="26" className={`${inputCls} w-32`} value={n} onChange={e => setN(e.target.value)} /></label>
          <label className="block"><span className="mb-1 block text-sm font-bold text-maroon">Seed (optional)</span>
            <input type="number" min="0" className={`${inputCls} w-40`} placeholder="random" value={seed} onChange={e => setSeed(e.target.value)} /></label>
          <button disabled={busy} onClick={generate} className="rounded bg-maroon px-6 py-2.5 font-semibold text-ivory disabled:opacity-50">
            {data.teams.length ? 'Regenerate' : 'Generate teams'}
          </button>
        </div>
      )}

      {msg && <p className="mt-3 rounded bg-maroon/10 px-3 py-2 text-maroon">{msg}</p>}
      {!core && data.teams.length === 0 && <p className="mt-4">No teams have registered yet.</p>}

      {data.teams.length > 0 && (
        <>
          <p className="mt-6 text-sm text-ink/70">
            {core
              ? <>Status: <b>{data.published ? 'Published (visible to everyone)' : 'Draft (only admins see this)'}</b>{data.seed != null && ` · seed ${data.seed}`}</>
              : <>Teams become public when registration closes.</>}
          </p>
          <div className="mt-4 grid gap-5 lg:grid-cols-2">
            {data.teams.map(t => (
              <div key={t.id} className="rounded-lg border-l-4 border-gold bg-white/60 p-5">
                <h3 className="font-display text-2xl text-maroon">{t.name}</h3>
                <p className="text-sm text-peacock">{t.members.length} members{core && ` · ${mix(t.members)}`}</p>
                <ul className="mt-3 space-y-2">
                  {t.members.map(m => (
                    <li key={m.user_id} className="flex flex-wrap items-center justify-between gap-2">
                      <span>{m.name}{m.is_captain && ' (captain)'}{' '}
                        <span className="text-sm text-ink/60">· Y{m.year_of_study ?? '?'} · {m.roll_number ?? '-'} · {m.email}</span></span>
                      {core && <MoveSelect teams={data.teams} current={t.id} onMove={tid => call('POST', '/move', { user_id: m.user_id, team_id: tid })} />}
                    </li>
                  ))}
                </ul>
                {!core && (
                  <button disabled={busy} className="mt-3 text-maroon underline"
                    onClick={() => window.confirm(`Delete team ${t.name} and unregister its members?`) && call('DELETE', `/${t.id}`)}>
                    Delete team
                  </button>
                )}
              </div>
            ))}
          </div>

          {core && data.unassigned.length > 0 && (
            <div className="mt-6 rounded-lg border-2 border-marigold p-4">
              <p className="font-bold text-marigold">Registered but not in any team</p>
              <ul className="mt-2 space-y-2">
                {data.unassigned.map(u => (
                  <li key={u.user_id} className="flex flex-wrap items-center justify-between gap-2">
                    <span>{u.name} <span className="text-sm text-ink/60">· Y{u.year_of_study}</span></span>
                    <MoveSelect teams={data.teams} current={null} onMove={tid => call('POST', '/move', { user_id: u.user_id, team_id: tid })} />
                  </li>
                ))}
              </ul>
            </div>
          )}

          {core && (
            <div className="mt-6">
              {data.published
                ? <button disabled={busy} onClick={() => call('POST', '/unpublish')} className="rounded border border-maroon px-6 py-2.5 font-semibold text-maroon">Unpublish</button>
                : <button disabled={busy} onClick={() => call('POST', '/publish')} className="rounded bg-peacock px-6 py-2.5 font-semibold text-ivory disabled:opacity-50">Publish teams</button>}
            </div>
          )}
        </>
      )}
    </section>
  )
}

function ResultsEditor({ event }) {
  const id = event.id
  const team = isTeam(event.registration_mode)
  const opts = useApi(team ? `/api/admin/events/${id}/teams` : `/api/admin/events/${id}/registrations`)
  const saved = useApi(`/api/admin/events/${id}/results`)
  const [rows, setRows] = useState(null)
  const [msg, setMsg] = useState('')
  const [ok, setOk] = useState(false)

  useEffect(() => {
    if (saved.data && rows === null) {
      setRows(saved.data.length
        ? saved.data.map(r => ({ rank: r.rank, target: String(r.team_id ?? r.user_id), score: r.score_text ?? '' }))
        : [1, 2, 3].map(rank => ({ rank, target: '', score: '' })))
    }
  }, [saved.data, rows])

  if (!opts.data || rows === null) return <p className="mt-4">Loading…</p>
  const options = team ? opts.data.teams.map(t => [t.id, t.name]) : opts.data.registrations.map(p => [p.user_id, p.name])
  const setRow = (i, k, v) => setRows(rows.map((r, j) => (j === i ? { ...r, [k]: v } : r)))

  const save = async () => {
    setMsg(''); setOk(false)
    const results = rows.filter(r => r.target).map(r => ({
      rank: Number(r.rank), [team ? 'team_id' : 'user_id']: Number(r.target), score_text: r.score.trim() || null }))
    try { await api(`/api/admin/events/${id}/results`, { method: 'PUT', body: { results } }); setOk(true) }
    catch (e) { setMsg(e.message) }
  }

  return (
    <section className="mt-12">
      <h2 className="font-display text-3xl text-maroon">Results</h2>
      <p className="mt-1 text-sm text-ink/70">Rows with nothing selected are ignored. Saving replaces the previous results.</p>
      <div className="mt-4 space-y-3">
        {rows.map((r, i) => (
          <div key={i} className="flex flex-wrap items-center gap-3">
            <input type="number" min="1" className={`${inputCls} w-20`} value={r.rank} onChange={e => setRow(i, 'rank', e.target.value)} />
            <select className={`${inputCls} w-64`} value={r.target} onChange={e => setRow(i, 'target', e.target.value)}>
              <option value="">Select {team ? 'team' : 'person'}…</option>
              {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
            <input className={`${inputCls} w-56`} placeholder="Score (e.g. 182/5)" maxLength={100} value={r.score} onChange={e => setRow(i, 'score', e.target.value)} />
            <button onClick={() => setRows(rows.filter((_, j) => j !== i))} className="text-maroon underline">Remove</button>
          </div>
        ))}
      </div>
      <div className="mt-4 flex items-center gap-4">
        <button onClick={() => setRows([...rows, { rank: rows.length + 1, target: '', score: '' }])} className="rounded border border-maroon px-4 py-2 text-maroon">+ Add row</button>
        <button onClick={save} className="rounded bg-maroon px-6 py-2.5 font-semibold text-ivory">Save results</button>
        {ok && <span className="font-semibold text-peacock">Saved</span>}
      </div>
      {msg && <p className="mt-3 rounded bg-maroon/10 px-3 py-2 text-maroon">{msg}</p>}
    </section>
  )
}

export default function TeamsResults() {
  const { id } = useParams()
  const { data, error } = useApi(`/api/events/${id}`)
  if (error) return <Page><p className="text-maroon">{error}</p></Page>
  if (!data) return <Page><p>Loading…</p></Page>
  const e = data.event

  return (
    <Page>
      <Link to={`/events/${id}`} className="text-peacock hover:underline">← Back to event</Link>
      <h1 className="mt-3 font-display text-4xl text-maroon">{e.title}: teams and results</h1>
      {isTeam(e.registration_mode) && <TeamsAdmin id={id} mode={e.registration_mode} />}
      {e.registration_mode !== 'none'
        ? <ResultsEditor event={e} />
        : <p className="mt-6">This event has no registration, so it has no teams or results.</p>}
    </Page>
  )
}