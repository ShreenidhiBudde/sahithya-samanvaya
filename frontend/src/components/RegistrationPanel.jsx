import { useState } from 'react'
import { api, useApi } from '../api'
import { useAuth } from '../auth'
import { fmtDateTime } from '../time'
import { inputCls } from './Form'

function AdmissionYearForm({ onDone }) {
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
      await api('/api/auth/profile', {
        method: 'PATCH',
        body: { admission_year: Number(year), roll_number: roll.trim() || null },
      })
      await refresh(); onDone()
    } catch (e) { setErr(e.message) }
  }

  return (
    <form onSubmit={save} className="space-y-3">
      <p>One-time setup: the committee uses this to make fair teams. <b>You cannot change it later</b>, so please check it.</p>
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

export default function RegistrationPanel({ event }) {
  const { user } = useAuth()
  const { data, reload } = useApi(`/api/events/${event.id}/registration`, { poll: 60000 })
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)

  if (!data || data.mode === 'none') return null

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
    body = <AdmissionYearForm onDone={() => {}} />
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
      <p className="mb-3 text-sm text-ink/70">{data.count} registered so far</p>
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