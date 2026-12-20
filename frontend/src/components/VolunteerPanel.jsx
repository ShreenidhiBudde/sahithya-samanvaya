import { useState } from 'react'
import { api, useApi } from '../api'
import { useAuth } from '../auth'
import { fmtDateTime } from '../time'

export default function VolunteerPanel({ festival }) {
  const { user } = useAuth()
  const url = `/api/festivals/${festival.id}/volunteer`
  const { data, reload } = useApi(url, { poll: 60000 })
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)

  if (!data || data.state === 'none') return null

  const act = async method => {
    setBusy(true); setErr('')
    try { await api(url, { method }); await reload() }
    catch (e) { setErr(e.message) }
    setBusy(false)
  }

  let content
  if (data.state === 'not_open') {
    content = <p>Volunteer signup opens on <b>{fmtDateTime(festival.volunteer_open_at)}</b>.</p>
  } else if (data.state === 'closed') {
    content = data.signed_up
      ? <p className="font-semibold text-peacock">You are volunteering for this festival. Thank you!</p>
      : <p>Volunteer registration is closed.</p>
  } else if (!user) {
    content = <a href="/api/auth/login" className="inline-block rounded bg-maroon px-5 py-2 font-semibold text-ivory">Login to volunteer</a>
  } else if (!user.is_student) {
    content = <p>Only students can volunteer.</p>
  } else if (data.signed_up) {
    content = (
      <div className="space-y-3">
        <p className="font-semibold text-peacock">You are signed up as a volunteer. Thank you! The core team will tell you where help is needed.</p>
        <button disabled={busy} onClick={() => act('DELETE')}
          className="rounded border border-maroon px-5 py-2 font-semibold text-maroon">Withdraw</button>
      </div>
    )
  } else {
    content = (
      <div className="space-y-3">
        <p>Want to help? Sign up, and the core team will tell you where help is needed.</p>
        <button disabled={busy} onClick={() => act('POST')}
          className="rounded bg-maroon px-6 py-2.5 font-semibold text-ivory disabled:opacity-50">Volunteer</button>
      </div>
    )
  }

  return (
    <section className="mt-8 rounded-lg border-2 border-gold bg-sandal p-6">
      <h2 className="font-display text-2xl text-maroon">Volunteer for {festival.name}</h2>
      <p className="mb-3 text-sm text-ink/70">{data.count} volunteers so far</p>
      {content}
      {err && <p className="mt-3 rounded bg-maroon/10 px-3 py-2 text-maroon">{err}</p>}
      {data.state === 'open' && (
        <p className="mt-4 text-sm text-ink/70">
          {festival.volunteer_override === 'auto' && festival.volunteer_close_at
            && `You can withdraw until signup closes on ${fmtDateTime(festival.volunteer_close_at)}. After that, contact the core team. `}
          We store your name and institute email only so the core team can reach you.
        </p>
      )}
    </section>
  )
}