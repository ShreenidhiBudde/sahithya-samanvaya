import { useState } from 'react'
import { api } from '../api'
import { useAuth } from '../auth'
import { SITE } from '../config'
import { Field, Select, inputCls } from '../components/Form'
import Page from '../components/Page'

const TARGETS = [
  ['event', 'An event or competition'], ['volunteering', 'Volunteering'],
  ['general', 'General suggestion or issue'], ['core_member', 'A core team member'], ['other', 'Something else'],
]

export default function Complaint() {
  const { user, loading } = useAuth()
  const [anon, setAnon] = useState(false)
  const [target, setTarget] = useState('general')
  const [text, setText] = useState('')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState(false)

  if (loading) return <Page narrow><p>Loading…</p></Page>
  if (done) {
    return (
      <Page narrow>
        <h1 className="font-display text-4xl text-maroon">Thank you</h1>
        <p className="mt-4">Your complaint has been sent to the core team.</p>
      </Page>
    )
  }

  const canSend = anon || (user && user.is_student)

  const submit = async ev => {
    ev.preventDefault(); setBusy(true); setErr('')
    try {
      await api(anon ? '/api/complaints/anonymous' : '/api/complaints',
        { method: 'POST', body: { text: text.trim(), target } })
      setDone(true); setText('')
    } catch (e) { setErr(e.message) }
    setBusy(false)
  }

  return (
    <Page narrow>
      <h1 className="font-display text-4xl text-maroon">Complaint box</h1>
      <p className="mt-3">Tell the committee about a problem or a suggestion. We read every message.</p>

      <form onSubmit={submit} className="mt-6 space-y-5">
        <Field label="What is it about?">
          <Select value={target} onChange={e => setTarget(e.target.value)} options={TARGETS} />
        </Field>
        <Field label="Your message" hint="At least 20 characters.">
          <textarea required minLength={20} maxLength={3000} rows={7} className={inputCls}
            value={text} onChange={e => setText(e.target.value)} />
        </Field>

        <label className="flex items-start gap-3">
          <input type="checkbox" className="mt-1.5 h-5 w-5" checked={anon} onChange={e => setAnon(e.target.checked)} />
          <span className="font-semibold text-maroon">Send anonymously</span>
        </label>

        <div className="rounded-lg border-2 border-gold bg-sandal p-4">
          {anon ? (
            <p>
              <b>Anonymous:</b> no login is needed. We do not save your name, email, IP address or the time,
              only the date. Because we cannot know who you are, we <b>cannot reply</b> to you.
            </p>
          ) : (
            <p>
              <b>Confidential:</b> you must be logged in, and your name is saved with the complaint.
              It is visible to <b>all 5 core team members</b>, including a member you may be complaining about.
            </p>
          )}
          {target === 'core_member' && (
            <p className="mt-3">
              If you are not comfortable with that, you can write directly to the faculty advisor at{' '}
              <a className="font-semibold text-peacock underline" href={`mailto:${SITE.advisorEmail}`}>{SITE.advisorEmail}</a>.
            </p>
          )}
        </div>

        {err && <p className="rounded bg-maroon/10 px-3 py-2 text-maroon">{err}</p>}

        {canSend ? (
          <button disabled={busy} className="rounded bg-maroon px-6 py-2.5 font-semibold text-ivory disabled:opacity-50">
            {busy ? 'Sending…' : 'Send complaint'}
          </button>
        ) : user ? (
          <p>Only students can send confidential complaints.</p>
        ) : (
          <a href="/api/auth/login" className="inline-block rounded bg-maroon px-6 py-2.5 font-semibold text-ivory">
            Login to send a confidential complaint
          </a>
        )}
      </form>
    </Page>
  )
}