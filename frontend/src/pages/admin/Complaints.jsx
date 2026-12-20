import { Link } from 'react-router-dom'
import { api, useApi } from '../../api'
import { fmtDateOnly } from '../../time'
import Page from '../../components/Page'

const TARGET = { event: 'Event', volunteering: 'Volunteering', general: 'General', core_member: 'Core team member', other: 'Other' }
const STATUSES = [['new', 'New'], ['reviewing', 'Reviewing'], ['resolved', 'Resolved'], ['dismissed', 'Dismissed']]

export default function Complaints() {
  const { data, error, reload } = useApi('/api/admin/complaints')

  if (error) return <Page><p className="text-maroon">{error}</p></Page>
  if (!data) return <Page><p>Loading…</p></Page>

  const patch = async (id, body) => {
    await api(`/api/admin/complaints/${id}`, { method: 'PATCH', body })
    reload()
  }
  const unread = data.complaints.filter(c => !c.is_read).length

  return (
    <Page>
      <Link to="/" className="text-peacock hover:underline">← Home</Link>
      <h1 className="mt-3 font-display text-4xl text-maroon">Complaints</h1>
      <p className="mt-2">{data.complaints.length} total · {unread} unread</p>
      <p className="mt-1 text-sm text-ink/70">
        Visible to all admins. Anonymous complaints can be false, so treat them as tips and look for details you can verify.
      </p>

      <div className="mt-6 space-y-4">
        {data.complaints.length === 0 && <p>No complaints yet.</p>}
        {data.complaints.map(c => (
          <details key={c.id}
            className={`rounded-lg border-l-4 bg-white/60 p-4 ${c.is_read ? 'border-gold' : 'border-marigold'}`}
            onToggle={e => { if (e.currentTarget.open && !c.is_read) patch(c.id, { is_read: true }) }}>
            <summary className="cursor-pointer">
              {!c.is_read && <span className="mr-2 rounded-full bg-marigold px-2 py-0.5 text-sm font-bold text-white">New</span>}
              <b>{TARGET[c.target]}</b> · {fmtDateOnly(c.created_on)} · {c.anonymous ? 'Anonymous' : `${c.name} (${c.email})`}
              <span className="ml-2 text-sm uppercase tracking-wider text-peacock">{c.status}</span>
            </summary>
            <p className="mt-4 whitespace-pre-line">{c.text}</p>
            <label className="mt-4 flex items-center gap-3">
              <span className="text-sm font-bold text-maroon">Status</span>
              <select className="rounded border border-gold/70 bg-white/70 px-3 py-1.5" value={c.status}
                onChange={e => patch(c.id, { status: e.target.value })}>
                {STATUSES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>
            </label>
          </details>
        ))}
      </div>
    </Page>
  )
}