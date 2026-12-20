import { Link } from 'react-router-dom'
import { useApi } from '../api'
import { useAuth } from '../auth'
import { fmtDateOnly } from '../time'
import { SITE } from '../config'
import { Diamond, Toranam } from '../components/Ornaments'
import CommunityPanel from '../components/CommunityPanel'
import Page, { SectionTitle } from '../components/Page'

function FestivalCard({ f }) {
  return (
    <Link to={`/festivals/${f.id}`}
      className="block rounded-t-[150px] rounded-b-xl border-2 border-gold bg-sandal px-6 pb-7 pt-20 text-center transition hover:-translate-y-1 hover:shadow-lg">
      <Diamond className="text-2xl" />
      <p className="mt-2 text-sm font-bold uppercase tracking-widest text-peacock">
        {f.semester} semester · {f.academic_year}
      </p>
      <h3 className="mt-2 font-display text-3xl text-maroon">{f.name}</h3>
      <p className="mt-3 text-base text-ink/70">
        {fmtDateOnly(f.start_date)} – {fmtDateOnly(f.end_date)}
      </p>
    </Link>
  )
}

export default function Home() {
  const { user } = useAuth()
  const { data, error } = useApi('/api/festivals')
  const isAdmin = user?.role === 'admin'

  return (
    <>
      <section className="kolam border-b border-gold/40">
        <div className="mx-auto max-w-7xl px-6 py-24 text-center">
          <Diamond className="text-4xl" />
          <h1 className="mt-3 font-display text-6xl text-maroon sm:text-7xl">{SITE.name}</h1>
          <p className="mt-4 text-2xl text-peacock">{SITE.tagline}</p>
          <p className="mx-auto mt-6 max-w-2xl text-lg leading-relaxed text-ink/80">
            Festivals, games and celebrations of our Telugu family on campus. Find what is happening, where and when.
          </p>
        </div>
        <Toranam />
      </section>

      <Page>
        <CommunityPanel />

        {error && <p className="text-maroon">{error}</p>}
        {!data && !error && <p>Loading…</p>}

        {data && (
          <>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <SectionTitle>This semester</SectionTitle>
              {isAdmin && (
                <div className="flex flex-wrap gap-3 text-base font-bold">
                  <Link to="/admin/community" className="rounded border border-maroon px-4 py-2 text-maroon">Community list</Link>
                  <Link to="/admin/festivals/new" className="rounded bg-maroon px-4 py-2 text-ivory">+ New festival</Link>
                </div>
              )}
            </div>

            {data.current.length === 0 ? (
              <p className="mt-6 text-ink/70">No festivals scheduled right now. Please check back soon.</p>
            ) : (
              <div className="mt-8 grid gap-8 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {data.current.map(f => <FestivalCard key={f.id} f={f} />)}
              </div>
            )}

            {data.archive.length > 0 && (
              <>
                <div className="mt-16"><SectionTitle>Archive</SectionTitle></div>
                <div className="mt-8 grid gap-8 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                  {data.archive.map(f => <FestivalCard key={f.id} f={f} />)}
                </div>
              </>
            )}
          </>
        )}
      </Page>
    </>
  )
}