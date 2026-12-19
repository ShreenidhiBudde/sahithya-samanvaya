import { useAuth } from '../auth'
import Page from './Page'

export default function AdminOnly({ children }) {
  const { user, loading } = useAuth()
  if (loading) return <Page><p>Loading…</p></Page>
  if (user?.role !== 'admin') return <Page><p className="text-maroon">This page is for the core team only.</p></Page>
  return children
}