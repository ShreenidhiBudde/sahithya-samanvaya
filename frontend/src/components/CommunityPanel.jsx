import { useState } from 'react'
import { api, useApi } from '../api'
import { useAuth } from '../auth'

export default function CommunityPanel() {
  const { user } = useAuth()
  const { data, reload } = useApi('/api/community')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)

  if (!data) return null

  const act = async method => {
    setBusy(true); setErr('')
    try { await api('/api/community/join', { method }); await reload() }
    catch (e) { setErr(e.message) }
    setBusy(false)
  }

  let content
  if (!user) {
    content = <a href="/api/auth/login" className="inline-block rounded bg-maroon px-5 py-2 font-semibold text-ivory">Login to join</a>
  } else if (!user.is_student) {
    content = <p>Only students can join the community list.</p>
  } else if (data.joined) {
    content = (
      <div className="flex flex-wrap items-center gap-4">
        <p className="font-semibold text-peacock">You are part of the Telugu community. Welcome!</p>
        <button disabled={busy} onClick={() => act('DELETE')}
          className="rounded border border-maroon px-5 py-2 font-semibold text-maroon">Leave</button>
      </div>
    )
  } else {
    content = (
      <button disabled={busy} onClick={() => act('POST')}
        className="rounded bg-maroon px-6 py-2.5 font-semibold text-ivory disabled:opacity-50">Join the community</button>
    )
  }

  return (
    <section className="mb-12 rounded-lg border-2 border-gold bg-sandal p-6">
      <h2 className="font-display text-3xl text-maroon">Join the Telugu community</h2>
      <p className="mb-4 mt-2 text-ink/80">
        Part of the Telugu family at IIT Mandi? Join so the committee can reach you about our events.
        We store your name and institute email for this, and you can leave any time.
      </p>
      {content}
      {err && <p className="mt-3 rounded bg-maroon/10 px-3 py-2 text-maroon">{err}</p>}
    </section>
  )
}