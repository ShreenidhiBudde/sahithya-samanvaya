import { useEffect, useState } from 'react'
import { api, useApi } from '../api'
import { useAuth } from '../auth'
import { fmtDateTime } from '../time'
import { inputCls } from './Form'

function AdmissionYearForm() {
  const { refresh } = useAuth()
  const ist = new Date(Date.now() + 330 * 60000)
  const start = ist.getUTCMonth() >= 6 ? ist.getUTCFullYear() : ist.getUTCFullYear() - 1
  const years = Array.from({ length: 7 }, (_, i) => start - i)
  const [year, setYear] = useState('')
  const [roll, setRoll] = useState('')
  const [err, setErr] = useState('')

  const save = async ev => {
    ev.preventDefault(); setErr('')
    try {
      await api('/api/auth/profile', { method: 'PATCH',
        body: { admission_year: Number(year), roll_number: roll.trim() || null } })
      await refresh()
    } catch (e) { setErr(e.message) }
  }

  return (
    <form onSubmit={save} className="space-y-3">
      <p>One-time setup: the committee uses this to run events fairly. <b>You cannot change it later</b>, so please check it.</p>
      <select required className={inputCls} value={year} onChange={e => setYear(e.target.value)}>
        <option value="">Year you joined IIT Mandi</option>
        {years.map(y => <option key={y} value={y}>{y}</option>)}
      </select>
      <input className={inputCls} placeholder="Roll number (optional)" value={roll} onChange={e => setRoll(e.target.value)} />
      {err && <p className="text-maroon">{err}</p>}
      <button className="rounded bg-maroon px-5 py-2 font-semibold text-ivory">Save</button>
    </form>
  )
}

function SelfTeamForm({ event, onChanged }) {
  const { data, reload } = useApi(`/api/events/${event.id}/my-team`)
  const [name, setName] = useState('')
  const [rows, setRows] = useState(null)
  const [err, setErr] = useState('')
  const [ok, setOk] = useState(false)
  const [busy, setBusy] = useState(false)
  const min = event.team_size_min, max = event.team_size_max
  const blank = () => ({ name: '', email: '' })

  useEffect(() => {
    if (!data || rows !== null) return
    const t = data.team
    if (t) {
      setName(t.name)
      setRows(t.members.filter(m => !m.is_captain).map(m => ({ name: m.name, email: m.email ?? '' })))
    } else setRows(Array.from({ length: Math.max(min - 1, 1) }, blank))
  }, [data, rows, min])

  if (!data || rows === null) return <p>Loading…</p>
  const team = data.team

  if (team && !team.is_captain) {
    return <p className="font-semibold text-peacock">You are in team “{team.name}”. Your captain manages this registration.</p>
  }

  const setRow = (i, k, v) => setRows(rows.map((r, j) => (j === i ? { ...r, [k]: v } : r)))
  const save = async ev => {
    ev.preventDefault(); setBusy(true); setErr(''); setOk(false)
    try {
      await api(`/api/events/${event.id}/my-team`, { method: 'PUT', body: {
        team_name: name.trim(), members: rows.map(r => ({ name: r.name.trim(), email: r.email.trim() })) } })
      setOk(true); await reload(); onChanged()
    } catch (e) { setErr(e.message) }
    setBusy(false)
  }
  const withdraw = async () => {
    if (!window.confirm('Withdraw your whole team?')) return
    setBusy(true); setErr('')
    try {
      await api(`/api/events/${event.id}/my-team`, { method: 'DELETE' })
      setRows(null); setName(''); await reload(); onChanged()
    } catch (e) { setErr(e.message) }
    setBusy(false)
  }

  return (
    <form onSubmit={save} className="space-y-4">
      <p>
        {team ? 'You are the captain. You can update your team below.' : 'One person (the captain) registers the whole team.'}
        {' '}Team size: {min} to {max} including you. Enter each member’s <b>full name as it appears on their institute ID</b>,
        and their institute email.
      </p>
      <input required className={inputCls} placeholder="Team name" maxLength={60} value={name} onChange={e => setName(e.target.value)} />
      <p className="text-sm font-bold text-peacock">Teammates (you are added automatically)</p>
      {rows.map((r, i) => (
        <div key={i} className="grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
          <input required className={inputCls} placeholder="Full name" value={r.name} onChange={e => setRow(i, 'name', e.target.value)} />
          <input required type="email" className={inputCls} placeholder="b24xxx@students.iitmandi.ac.in" value={r.email} onChange={e => setRow(i, 'email', e.target.value)} />
          <button type="button" onClick={() => setRows(rows.filter((_, j) => j !== i))} className="text-maroon underline">Remove</button>
        </div>
      ))}
      {rows.length + 1 < max && (
        <button type="button" onClick={() => setRows([...rows, blank()])} className="rounded border border-maroon px-4 py-2 text-maroon">+ Add teammate</button>
      )}
      {err && <p className="rounded bg-maroon/10 px-3 py-2 text-maroon">{err}</p>}
      <div className="flex flex-wrap items-center gap-3">
        <button disabled={busy} className="rounded bg-maroon px-6 py-2.5 font-semibold text-ivory disabled:opacity-50">
          {team ? 'Update team' : 'Register team'}
        </button>
        {team && <button type="button" disabled={busy} onClick={withdraw} className="rounded border border-maroon px-6 py-2.5 font-semibold text-maroon">Withdraw team</button>}
        {ok && <span className="font-semibold text-peacock">Saved</span>}
      </div>
    </form>
  )
}

export default function RegistrationPanel({ event }) {
  const { user } = useAuth()
  const { data, reload } = useApi(`/api/events/${event.id}/registration`, { poll: 60000 })
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)

  if (!data || data.mode === 'none') return null
  const selfTeams = data.mode === 'self_teams'

  const act = async method => {
    setBusy(true); setErr('')
    try { await api(`/api/events/${event.id}/register`, { method }); await reload() }
    catch (e) { setErr(e.message) }
    setBusy(false)
  }

  let body
  if (data.state === 'not_open') {
    body = <p>Registration opens on <b>{fmtDateTime(event.registration_open_at)}</b>.</p>
  } else if (data.state === 'closed') {
    body = data.registered
      ? <p className="font-semibold text-peacock">You are registered for this event.</p>
      : <p>Registration is closed.</p>
  } else if (!user) {
    body = <a href="/api/auth/login" className="inline-block rounded bg-maroon px-5 py-2 font-semibold text-ivory">Login to register</a>
  } else if (!user.is_student) {
    body = <p>Only students can register.</p>
  } else if (user.admission_year == null && !data.registered) {
    body = <AdmissionYearForm />
  } else if (selfTeams) {
    body = <SelfTeamForm event={event} onChanged={reload} />
  } else {
    body = (
      <>
        {data.registered
          ? <p className="font-semibold text-peacock">You are registered.</p>
          : <p>Register with your institute account in one click.</p>}
        <button disabled={busy} onClick={() => act(data.registered ? 'DELETE' : 'POST')}
          className={`mt-3 rounded px-6 py-2.5 font-semibold disabled:opacity-50 ${
            data.registered ? 'border border-maroon text-maroon' : 'bg-maroon text-ivory'}`}>
          {data.registered ? 'Withdraw' : 'Register'}
        </button>
        {err && <p className="mt-3 text-maroon">{err}</p>}
      </>
    )
  }

  return (
    <section className="mt-8 rounded-lg border-2 border-gold bg-sandal p-6">
      <h2 className="font-display text-2xl text-maroon">Registration</h2>
      <p className="mb-3 text-sm text-ink/70">{data.count} {selfTeams ? 'people' : ''} registered so far</p>
      {body}
      {data.state === 'open' && (
        <p className="mt-4 text-sm text-ink/70">
          You can withdraw until registration closes on {fmtDateTime(event.registration_close_at)}.
          After that, only the core team can remove you, so please contact us if you can't participate.
        </p>
      )}
    </section>
  )
}