import { useApi } from '../api'
import { Diamond } from './Ornaments'

const RANK = { 1: 'Winner', 2: 'Runner-up', 3: 'Third place' }

export default function TeamsAndResults({ event }) {
  const res = useApi(`/api/events/${event.id}/results`)
  const teams = useApi(`/api/events/${event.id}/teams`)
  const results = res.data?.results ?? []
  const visible = teams.data?.visible

  if (!results.length && !visible) return null

  return (
    <>
      {results.length > 0 && (
        <section className="mt-10 rounded-lg border-2 border-gold bg-sandal p-6">
          <h2 className="font-display text-3xl text-maroon">Results</h2>
          <ol className="mt-4 space-y-3">
            {results.map((r, i) => (
              <li key={i} className={`flex flex-wrap items-baseline justify-between gap-2 rounded px-4 py-3 ${
                r.rank === 1 ? 'bg-gold/40' : 'bg-white/60'}`}>
                <span>
                  <span className="mr-3 text-sm font-bold uppercase tracking-wider text-peacock">{RANK[r.rank] ?? `Rank ${r.rank}`}</span>
                  <span className="text-lg font-semibold text-maroon">{r.name}</span>
                </span>
                {r.score_text && <span className="text-ink/80">{r.score_text}</span>}
              </li>
            ))}
          </ol>
        </section>
      )}

      {visible && (
        <section className="mt-10">
          <h2 className="font-display text-3xl text-maroon">Teams</h2>
          <div className="mt-4 grid gap-5 sm:grid-cols-2">
            {teams.data.teams.map(t => (
              <div key={t.id} className="rounded-lg border-l-4 border-gold bg-white/60 p-5 shadow-sm">
                <h3 className="flex items-center gap-2 font-display text-2xl text-maroon"><Diamond /> {t.name}</h3>
                <ul className="mt-3 space-y-1">
                  {t.members.map((m, i) => <li key={i}>{m.name}</li>)}
                </ul>
              </div>
            ))}
          </div>
        </section>
      )}
    </>
  )
}