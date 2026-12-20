import { Link } from 'react-router-dom'
import { api, useApi } from '../../api'
import { fmtDateTime } from '../../time'
import Page from '../../components/Page'

export default function Community() {
  const { data, error, reload } = useApi('/api/admin/community')

  if (error) return <Page><p className="text-maroon">{error}</p></Page>
  if (!data) return <Page><p>Loading…</p></Page>

  const remove = async m => {
    if (!window.confirm(`Remove ${m.name} from the community list?`)) return
    await api(`/api/admin/community/${m.user_id}`, { method: 'DELETE' })
    reload()
  }

  return (
    <Page>
      <Link to="/" className="text-peacock hover:underline">← Home</Link>
      <h1 className="mt-3 font-display text-4xl text-maroon">Community members</h1>
      <p className="mt-2">{data.members.length} members</p>
      <p className="mt-1 text-sm text-ink/70">
        Any IIT Mandi student can click Join, so remove anyone who is not part of the community.
      </p>
      <a href="/api/admin/community.csv"
        className="mt-4 inline-block rounded bg-maroon px-5 py-2 font-semibold text-ivory">Export CSV</a>

      <div className="mt-6 overflow-x-auto">
        <table className="w-full border-collapse text-left">
          <thead>
            <tr className="border-b-2 border-gold text-sm uppercase tracking-wider text-peacock">
              <th className="py-2 pr-4">Name</th><th className="pr-4">Email</th><th className="pr-4">Roll no.</th>
              <th className="pr-4">Year</th><th className="pr-4">Joined</th><th />
            </tr>
          </thead>
          <tbody>
            {data.members.map(m => (
              <tr key={m.user_id} className="border-b border-gold/30">
                <td className="py-2 pr-4">{m.name}</td><td className="pr-4">{m.email}</td>
                <td className="pr-4">{m.roll_number ?? '-'}</td><td className="pr-4">{m.year_of_study ?? '-'}</td>
                <td className="pr-4">{fmtDateTime(m.joined_at)}</td>
                <td><button onClick={() => remove(m)} className="text-maroon underline">Remove</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Page>
  )
}