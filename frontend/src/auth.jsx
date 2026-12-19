import { createContext, useCallback, useContext, useEffect, useState } from 'react'

const AuthCtx = createContext({ user: null, loading: true, logout: () => {}, refresh: () => {} })
export const useAuth = () => useContext(AuthCtx)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)

  const refresh = useCallback(
    () => fetch('/api/auth/me')
      .then(r => (r.ok ? r.json() : null))
      .then(setUser)
      .catch(() => setUser(null))
      .finally(() => setLoading(false)),
    []
  )
  useEffect(() => { refresh() }, [refresh])

  const logout = async () => {
    await fetch('/api/auth/logout', { method: 'POST' })
    setUser(null)
  }

  return <AuthCtx.Provider value={{ user, loading, logout, refresh }}>{children}</AuthCtx.Provider>
}