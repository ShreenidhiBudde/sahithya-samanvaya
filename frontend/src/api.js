import { useCallback, useEffect, useState } from 'react'

export async function api(path, { method = 'GET', body } = {}) {
  const res = await fetch(path, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  })
  if (!res.ok) {
    let msg = res.statusText
    try {
      const j = await res.json()
      msg = typeof j.detail === 'string'
        ? j.detail
        : j.detail.map(d => `${d.loc.slice(1).join('.')}: ${d.msg}`).join('; ')
    } catch { /* keep statusText */ }
    const err = new Error(msg)
    err.status = res.status
    throw err
  }
  return res.json()
}

// Fetches a path, and re-fetches every `poll` ms (no websockets)
export function useApi(path, { poll = 0 } = {}) {
  const [data, setData] = useState(null)
  const [error, setError] = useState(null)
  const load = useCallback(
    () => api(path).then(d => { setData(d); setError(null) }).catch(e => setError(e.message)),
    [path]
  )
  useEffect(() => {
    load()
    if (!poll) return
    const t = setInterval(load, poll)
    return () => clearInterval(t)
  }, [load, poll])
  return { data, error, reload: load }
}