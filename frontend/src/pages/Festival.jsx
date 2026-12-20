import { Link, useNavigate, useParams } from 'react-router-dom'
import { api, useApi } from '../api'
import { useAuth } from '../auth'
import { dayKey, fmtDateOnly, fmtDay, fmtTime } from '../time'
import StatusBadge from '../components/StatusBadge'
import VolunteerPanel from '../components/VolunteerPanel'
import Page from '../components/Page'
import { Diamond } from '../components/Ornaments'

const CATEGORY = { game: 'Game', competition: 'Competition', cultural: 'Cultural', food: 'Food', puja: 'Puja', other: 'Other' }

function EventCard({ e }) {
  const dim = e.status === 'cancelled' || e.status === 'completed'
  return (
    <Link to={`/events/${e.id}`}
      className={`block rounded-lg border-l-4 bg-white/60 p-4 shadow-sm transition hover:shadow-md ${
        e.status === 'cancelled' ? 'border-maroon' : e.status === 'live' ? 'border-marigold' : 'border-gold'
      } ${dim ? 'opacity-75' : ''}`}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="text-sm font-bold uppercase tracking-widest text-peacock">{CATEGORY[e.category]}</p>
          <h3 className={`font-display text-2xl text-maroon ${e.status === 'cancelled' ? 'line-through' : ''}`}>{e.title}</h3>
        </div>
        <StatusBadge status={e.status} />
      </div>
      <p className="mt-2 text-base text-ink/80">
        {fmtTime(e.start_time)} – {fmtTime(e.end_time)} · {e.venue}
      </p>
      {e.status_note && e.manual_status !== 'normal' && (
        <p className="mt-2 rounded bg-gold/25 px-3 py-1.5 text-base font-medium text-maroon-deep">{e.status_note}</p>
      )}
    </Link>
  )
}

export default function Festival() {
  const { id } = useParams()
  const nav = useNavigate()
  const { user } = useAuth()
  const isAdmin = user?.role === 'admin'
  const { data, error } = useApi(`/api/festivals/${id}`, { poll: 60000 })

  if (error) return <Page><p className="text-maroon">{error}</p></Page>
  if (!data) return <Page><p>Loading…</p></Page>

  const { festival: f, events } = data
  const days = new Map()
  events.forEach(e => {
    const k = dayKey(e.start_time)
    if (!days.has(k)) days.set(k, [])
    days.get(k).push(e)
  })
  const live = events.filter(e => e.status === 'live')

  const remove = async () => {
    if (!window.confirm(`Delete ${f.name}? Its events will be hidden too.`)) return
    await api(`/api/festivals/${f.id}`, { method: 'DELETE' })
    nav('/')
  }

  return (
    <Page>
      <div className="text-center">
        <Diamond className="text-2xl" />
        <p className="mt-1 text-sm font-bold uppercase tracking-widest text-peacock">
          {f.semester} semester · {f.academic_year}
        </p>
        <h1 className="font-display text-5xl text-maroon">{f.name}</h1>
        <p className="mt-2 text-ink/70">{fmtDateOnly(f.start_date)} – {fmtDateOnly(f.end_date)}</p>
      </div>

      {isAdmin && (
        <div className="mt-6 flex flex-wrap justify-center gap-3 text-base font-bold">
          <Link to={`/admin/festivals/${f.id}/events/new`} className="rounded bg-maroon px-4 py-2 text-ivory">+ Add event</Link>
          <Link to={`/admin/festivals/${f.id}/volunteers`} className="rounded border border-maroon px-4 py-2 text-maroon">Volunteers</Link>
          <Link to={`/admin/festivals/${f.id}/edit`} className="rounded border border-maroon px-4 py-2 text-maroon">Edit festival</Link>
          <button onClick={remove} className="rounded border border-maroon/40 px-4 py-2 text-maroon/70">Delete</button>
        </div>
      )}

      {live.length > 0 && (
        <div className="mt-8 rounded-lg border-2 border-marigold bg-marigold/10 p-4">
          <p className="flex items-center gap-2 font-bold text-marigold">
            <span className="pulse-dot h-2.5 w-2.5 rounded-full bg-marigold" /> Going on now
          </p>
          <p className="mt-1 text-ink">{live.map(e => `${e.title} (${e.venue})`).join(' · ')}</p>
        </div>
      )}

      <VolunteerPanel festival={f} />

      {events.length === 0 && <p className="mt-10 text-center text-ink/70">Events will be announced soon.</p>}

      {[...days.entries()].map(([k, list]) => (
        <section key={k} className="mt-10">
          <h2 className="mb-4 flex items-center gap-3 font-display text-2xl text-maroon">
            <Diamond /> {fmtDay(list[0].start_time)}
          </h2>
          <div className="grid gap-5 lg:grid-cols-2">{list.map(e => <EventCard key={e.id} e={e} />)}</div>
        </section>
      ))}
    </Page>
  )
}