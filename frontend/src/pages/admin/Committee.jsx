import { useState } from 'react'
import { Link } from 'react-router-dom'
import { api, useApi } from '../../api'
import { inputCls } from '../../components/Form'
import Page from '../../components/Page'

export default function Committee() {
  const { data, error, reload } = useApi('/api/admin/committee')
  const [email, setEmail] = useState('')
  const [role, setRole] = useState('admin')
  const [msg, setMsg] = useState('')

  if (error) return <Page><p className="text-maroon">{error}</p></Page>
  if (!data) return <Page><p>Loading…</p></Page>

  const set = async (em, r) => {
    setMsg('')
    try {
      await api('/api/admin/committee/role', { method: 'POST', body: { email: em, role: r } })
      setEmail(''); reload()
    } catch (e) { setMsg(e.message) }
  }

  return (
    <Page>
      <Link to="/" className="text-peacock hover:underline">← Home</Link>
      <h1 className="mt-3 font-display text-4xl text-maroon">Manage committee</h1>
      <p className="mt-2 text-sm text-ink/70">At least 2 admins must always remain. Changes are logged.</p>

      <div className="mt-6 flex flex-wrap items-end gap-3">
        <input className={`${inputCls} max-w-sm`} placeholder="Institute email" value={email} onChange={e => setEmail(e.target.value)} />
        <select className={`${inputCls} w-40`} value={role} onChange={e => setRole(e.target.value)}>
          <option value="admin">Admin</option><option value="advisor">Advisor</option>
        </select>
        <button onClick={() => set(email, role)} className="rounded bg-maroon px-5 py-2.5 font-semibold text-ivory">Add</button>
      </div>
      {msg && <p className="mt-3 rounded bg-maroon/10 px-3 py-2 text-maroon">{msg}</p>}

      <ul className="mt-6 space-y-3">
        {data.members.map(m => (
          <li key={m.id} className="flex flex-wrap items-center justify-between gap-3 border-b border-gold/30 pb-3">
            <span><b>{m.name}</b> · {m.email} · <span className="uppercase text-peacock">{m.role}</span></span>
            <button onClick={() => window.confirm(`Remove ${m.name} from the committee?`) && set(m.email, 'student')}
              className="text-maroon underline">Demote to student</button>
          </li>
        ))}
      </ul>
    </Page>
  )
}