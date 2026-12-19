import { useEffect, useState } from 'react'

export default function App() {
  const [status, setStatus] = useState('checking...')

  useEffect(() => {
    fetch('/api/health')
      .then(r => r.json())
      .then(d => setStatus(d.status))
      .catch(() => setStatus('backend not reachable'))
  }, [])

  return (
    <div className="p-10">
      <h1 className="font-display text-5xl text-maroon">
        Sahithya Samanvaya
      </h1>

      <p className="mt-2 text-peacock">
        Telugu Community, IIT Mandi
      </p>

      <p className="mt-6">
        API status: <b>{status}</b>
      </p>
    </div>
  )
}