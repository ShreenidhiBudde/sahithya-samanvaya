import { Link, useParams } from 'react-router-dom'
import { api, useApi } from '../../api'
import { fmtDateTime } from '../../time'
import Page from '../../components/Page'

const OVERRIDES = [['auto', 'Auto (use dates)'], ['open', 'Force open'], ['closed', 'Force closed']]

export default function Volunteers() {
  const { id } = useParams()
  const { data, error, reload } = useApi(`/api/admin/festivals/${id}/volunteers`)

  if (error) return <Page><p className="text-maroon">{error}</p></Page>
  if (!data) return <Page><p>Loading…</p></Page>
  const f = data.festival

  const setOverride = async v => {
    await api(`/api/festivals/${id}`, { method: 'PATCH', body: { volunteer_override: v } })
    reload()
  }
  const remove = async p => {
    if (!window.confirm(`Remove ${p.name} from the volunteer list?`)) return
    await api(`/api/admin/festivals/${id}/volunteers/${p.user_id}`, { method: 'DELETE' })
    reload()
  }

  return (
    <Page>
      <Link to={`/festivals/${id}`} className="text-peacock hover:underline">← Back to festival</Link>
      <h1 className="mt-3 font-display text-4xl text-maroon">{f.name} {f.academic_year}: volunteers</h1>

      <p className="mt-3">
        Signup is currently <b>{f.state.replace('_', ' ')}</b>
        {f.open_at && f.close_at && <> · window {fmtDateTime(f.open_at)} to {fmtDateTime(f.close_at)}</>}
      </p>
      <div className="mt-3 flex flex-wrap gap-3">
        {OVERRIDES.map(([v, l]) => (
          <button key={v} onClick={() => setOverride(v)}
            className={`rounded px-4 py-2 font-semibold ${f.override === v ? 'bg-maroon text-ivory' : 'border border-maroon text-maroon'}`}>
            {l}
          </button>
        ))}
      </div>

      <p className="mt-6">{data.volunteers.length} volunteers</p>
      <a href={`/api/admin/festivals/${id}/volunteers.csv`}
        className="mt-4 inline-block rounded bg-maroon px-5 py-2 font-semibold text-ivory">Export CSV</a>

      <div className="mt-6 overflow-x-auto">
        <table className="w-full border-collapse text-left">
          <thead>
            <tr className="border-b-2 border-gold text-sm uppercase tracking-wider text-peacock">
              <th className="py-2 pr-4">Name</th><th className="pr-4">Email</th><th className="pr-4">Roll no.</th>
              <th className="pr-4">Year</th><th className="pr-4">Signed up</th><th />
            </tr>
          </thead>
          <tbody>
            {data.volunteers.map(p => (
              <tr key={p.user_id} className="border-b border-gold/30">
                <td className="py-2 pr-4">{p.name}</td><td className="pr-4">{p.email}</td>
                <td className="pr-4">{p.roll_number ?? '-'}</td><td className="pr-4">{p.year_of_study ?? '-'}</td>
                <td className="pr-4">{fmtDateTime(p.signed_up_at)}</td>
                <td><button onClick={() => remove(p)} className="text-maroon underline">Remove</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Page>
  )
}