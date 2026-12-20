import { Link, Outlet, useSearchParams } from 'react-router-dom'
import { SITE } from '../config'
import { useAuth } from '../auth'
import { useApi } from '../api'
import { SareeBorder } from './Ornaments'

const LOGIN_ERRORS = {
  domain: 'Please log in with your IIT Mandi institute email.',
  failed: 'Login failed. Please try again.',
  disabled: 'This account has been disabled. Contact the core team.',
}

function ComplaintsLink() {
  const { data } = useApi('/api/admin/complaints/unread-count', { poll: 60000 })
  const n = data?.unread ?? 0
  return (
    <Link to="/admin/complaints" className="hover:text-gold">
      Complaints
      {n > 0 && <span className="ml-1.5 rounded-full bg-marigold px-2 py-0.5 text-sm font-bold text-white">{n}</span>}
    </Link>
  )
}

export default function Layout() {
  const { user, loading, logout } = useAuth()
  const [params] = useSearchParams()
  const loginError = LOGIN_ERRORS[params.get('login_error')]

  return (
    <div className="flex min-h-screen flex-col">
      <header className="bg-maroon-deep text-ivory">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-6 py-8">
          <Link to="/" className="flex items-center gap-4">
            <span className="text-4xl text-gold" aria-hidden="true">❖</span>
            <span className="leading-tight">
              <span className="block font-display text-4xl text-gold sm:text-5xl">{SITE.name}</span>
              <span className="mt-1 block text-sm uppercase tracking-[0.25em] text-ivory/75">{SITE.tagline}</span>
            </span>
          </Link>
          <nav className="flex flex-wrap items-center gap-6 text-lg font-medium">
            <Link to="/" className="hover:text-gold">Home</Link>
            <Link to="/about" className="hover:text-gold">About</Link>
            <Link to="/faq" className="hover:text-gold">FAQ</Link>
            <Link to="/complaints" className="hover:text-gold">Complaint box</Link>
            {user?.role === 'admin' && (
              <>
                <ComplaintsLink />
                <Link to="/admin/committee" className="hover:text-gold">Committee</Link>
              </>
            )}
            {!loading && (user ? (
              <>
                <span className="hidden text-ivory/75 sm:inline">{user.name}{user.role !== 'student' && ` · ${user.role}`}</span>
                <button onClick={logout} className="rounded border border-gold px-4 py-1.5 hover:bg-gold hover:text-ink">Logout</button>
              </>
            ) : (
              <a href="/api/auth/login" className="rounded bg-gold px-5 py-2 font-semibold text-ink hover:bg-ivory">Login</a>
            ))}
          </nav>
        </div>
        <SareeBorder />
      </header>

      {loginError && (
        <div className="bg-maroon px-4 py-2 text-center text-base text-ivory">{loginError}</div>
      )}

      <main className="flex-1"><Outlet /></main>

      <footer className="mt-16 bg-maroon-deep text-ivory">
        <SareeBorder />
        <div className="mx-auto grid max-w-7xl gap-8 px-6 py-14 md:grid-cols-3">
          <div>
            <p className="font-display text-xl text-gold">{SITE.name}</p>
            <p className="mt-1 text-base text-ivory/70">{SITE.tagline}</p>
          </div>
          <div className="text-base">
            <p className="font-bold text-gold">Contact us</p>
            <a className="mt-1 block hover:underline" href={`mailto:${SITE.contactEmail}`}>{SITE.contactEmail}</a>
            <a className="mt-1 block hover:underline" href={SITE.instagramUrl} target="_blank" rel="noreferrer">
              Instagram {SITE.instagramHandle}
            </a>
            <Link className="mt-1 block hover:underline" to="/faq">FAQ</Link>
            <Link className="mt-1 block hover:underline" to="/complaints">Complaint box</Link>
          </div>
          <p className="text-sm text-ivory/60">
            This site stores only your institute name and email to run registrations and events.
            It is run by students of the committee, not by the institute.
          </p>
        </div>
      </footer>
    </div>
  )
}