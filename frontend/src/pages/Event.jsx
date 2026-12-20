import { Link, useNavigate, useParams } from 'react-router-dom'
import { api, useApi } from '../api'
import { useAuth } from '../auth'
import { fmtDateTime } from '../time'
import StatusBadge from '../components/StatusBadge'
import Page from '../components/Page'
import RegistrationPanel from '../components/RegistrationPanel'
import TeamsAndResults from '../components/TeamsAndResults'

const Row = ({ label, children }) => (
  <div className="grid grid-cols-3 gap-2 border-b border-gold/30 py-3">
    <dt className="text-base font-bold uppercase tracking-wider text-peacock">{label}</dt>
    <dd className="col-span-2">{children}</dd>
  </div>
)

export default function Event() {
  const { id } = useParams()
  const nav = useNavigate()
  const { user } = useAuth()
  const { data, error } = useApi(`/api/events/${id}`, { poll: 60000 })

  if (error) return <Page narrow><p className="text-maroon">{error}</p></Page>
  if (!data) return <Page narrow><p>Loading…</p></Page>
  const e = data.event

  const remove = async () => {
    if (!window.confirm(`Delete "${e.title}"?`)) return
    await api(`/api/events/${e.id}`, { method: 'DELETE' })
    nav(`/festivals/${e.festival_id}`)
  }

  return (
    <Page narrow>
      <Link to={`/festivals/${e.festival_id}`} className="text-base text-peacock hover:underline">← Back to festival</Link>

      <div className="mt-4 rounded-t-[80px] rounded-b-xl border-2 border-gold bg-sandal px-6 pb-8 pt-14 text-center">
        <StatusBadge status={e.status} />
        <h1 className={`mt-3 font-display text-4xl text-maroon ${e.status === 'cancelled' ? 'line-through' : ''}`}>{e.title}</h1>
        {e.status_note && e.manual_status !== 'normal' && (
          <p className="mx-auto mt-4 max-w-md rounded bg-gold/30 px-3 py-2 font-medium text-maroon-deep">{e.status_note}</p>
        )}
      </div>

      <dl className="mt-6">
        <Row label="When">{fmtDateTime(e.start_time)} to {fmtDateTime(e.end_time)}</Row>
        <Row label="Venue">{e.venue}</Row>
        <Row label="Who can join">{e.eligibility === 'freshers_only' ? 'Freshers only' : 'Everyone'}</Row>
        {e.registration_mode !== 'none' && (
          <Row label="Registration">
            {{ individual: 'Individual',
               core_teams: 'Register individually. The core team forms mixed-year teams.',
               self_teams: `Form your own team of ${e.team_size_min} to ${e.team_size_max}. The captain registers everyone.`
            }[e.registration_mode]}
            <br />
            <span className="text-base text-ink/70">
              Opens {fmtDateTime(e.registration_open_at)} · closes {fmtDateTime(e.registration_close_at)}
            </span>
          </Row>
        )}
      </dl>

      <RegistrationPanel event={e} />
      <TeamsAndResults event={e} />

      {e.description && <p className="mt-6 whitespace-pre-line">{e.description}</p>}
      {e.rules && (
        <>
          <h2 className="mt-8 font-display text-2xl text-maroon">Rules</h2>
          <p className="mt-2 whitespace-pre-line">{e.rules}</p>
        </>
      )}

      <p className="mt-8 text-sm text-ink/60">
        Last updated {fmtDateTime(e.updated_at)}{e.updated_by && ` by ${e.updated_by}`}
      </p>

      {user?.role === 'admin' && (
        <div className="mt-6 flex flex-wrap gap-3 text-base font-bold">
          <Link to={`/admin/events/${e.id}/edit`} className="rounded bg-maroon px-4 py-2 text-ivory">Edit event</Link>
          {e.registration_mode !== 'none' && (
            <Link to={`/admin/events/${e.id}/registrations`} className="rounded border border-maroon px-4 py-2 text-maroon">Registrations</Link>
          )}
          {e.registration_mode !== 'none' && (
            <Link to={`/admin/events/${e.id}/teams`} className="rounded border border-maroon px-4 py-2 text-maroon">Teams & results</Link>
          )}
          <button onClick={remove} className="rounded border border-maroon/40 px-4 py-2 text-maroon/70">Delete</button>
        </div>
      )}
    </Page>
  )
}