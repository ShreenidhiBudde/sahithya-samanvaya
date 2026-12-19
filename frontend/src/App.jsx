import { useEffect, useState } from 'react'

export default function App() {
  const [user, setUser] = useState(undefined)

  useEffect(() => {
    fetch('/api/auth/me')
      .then(r => (r.ok ? r.json() : null))
      .then(setUser)
      .catch(() => setUser(null))
  }, [])

  const logout = async () => {
    await fetch('/api/auth/logout', { method: 'POST' })
    setUser(null)
  }

  return (
    <div className="p-10">
      <h1 className="font-display text-5xl text-maroon">Sahithya Samanvaya</h1>
      <p className="mt-2 text-peacock">Telugu Community, IIT Mandi</p>

      {user === undefined && <p className="mt-6">Checking login...</p>}
      {user === null && (
        <a href="/api/auth/login"
           className="mt-6 inline-block rounded bg-maroon px-5 py-2 text-ivory">
          Login with institute email
        </a>
      )}
      {user && (
        <p className="mt-6">
          Logged in as <b>{user.name}</b> ({user.email}), role: <b>{user.role}</b>{' '}
          <button onClick={logout} className="ml-3 underline">Logout</button>
        </p>
      )}
    </div>
  )
}