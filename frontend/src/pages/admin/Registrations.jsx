import { Link, useParams } from 'react-router-dom'
import { api, useApi } from '../../api'
import { fmtDateTime } from '../../time'
import Page from '../../components/Page'

export default function Registrations() {
  const { id } = useParams()
  const { data, error, reload } = useApi(`/api/admin/events/${id}/registrations`)

  if (error) return <Page><p className="text-maroon">{error}</p></Page>
  if (!data) return <Page><p>Loading…</p></Page>

  const remove = async p => {
    if (!window.confirm(`Remove ${p.name} from this event?`)) return
    await api(`/api/admin/events/${id}/registrations/${p.user_id}`, { method: 'DELETE' })
    reload()
  }

  return (
    <Page>
      <Link to={`/events/${id}`} className="text-peacock hover:underline">← Back to event</Link>
      <h1 className="mt-3 font-display text-4xl text-maroon">{data.event.title}: registrations</h1>
      <p className="mt-2">
        {data.registrations.length} total
        {Object.entries(data.by_year).map(([y, n]) => ` · Year ${y}: ${n}`)}
      </p>
      <a href={`/api/admin/events/${id}/registrations.csv`}
        className="mt-4 inline-block rounded bg-maroon px-5 py-2 font-semibold text-ivory">Export CSV</a>

      <div className="mt-6 overflow-x-auto">
        <table className="w-full border-collapse text-left">
          <thead>
            <tr className="border-b-2 border-gold text-sm uppercase tracking-wider text-peacock">
              <th className="py-2 pr-4">Name</th><th className="pr-4">Email</th><th className="pr-4">Roll no.</th>
              <th className="pr-4">Year</th><th className="pr-4">Registered</th><th />
            </tr>
          </thead>
          <tbody>
            {data.registrations.map(p => (
              <tr key={p.user_id} className="border-b border-gold/30">
                <td className="py-2 pr-4">{p.name}</td><td className="pr-4">{p.email}</td>
                <td className="pr-4">{p.roll_number ?? '-'}</td><td className="pr-4">{p.year_of_study}</td>
                <td className="pr-4">{fmtDateTime(p.registered_at)}</td>
                <td><button onClick={() => remove(p)} className="text-maroon underline">Remove</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Page>
  )
}