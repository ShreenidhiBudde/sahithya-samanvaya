import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { api } from '../../api'
import { fromInputValue, toInputValue } from '../../time'
import { Field, Select, SubmitRow, inputCls } from '../../components/Form'
import Page from '../../components/Page'

const EMPTY = {
  name: '', academic_year: '', semester: 'even', start_date: '', end_date: '',
  volunteer_open_at: '', volunteer_close_at: '', volunteer_override: 'auto',
}

export default function FestivalForm() {
  const { id } = useParams()
  const nav = useNavigate()
  const [f, setF] = useState(EMPTY)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const set = k => e => setF({ ...f, [k]: e.target.value })

  useEffect(() => {
    if (!id) return
    api(`/api/festivals/${id}`).then(({ festival: x }) =>
      setF({
        ...x,
        volunteer_open_at: toInputValue(x.volunteer_open_at),
        volunteer_close_at: toInputValue(x.volunteer_close_at),
      })
    ).catch(e => setError(e.message))
  }, [id])

  const submit = async ev => {
    ev.preventDefault()
    setSaving(true); setError('')
    const body = {
      name: f.name.trim(), academic_year: f.academic_year, semester: f.semester,
      start_date: f.start_date, end_date: f.end_date,
      volunteer_open_at: fromInputValue(f.volunteer_open_at),
      volunteer_close_at: fromInputValue(f.volunteer_close_at),
      volunteer_override: f.volunteer_override,
    }
    try {
      const saved = id
        ? await api(`/api/festivals/${id}`, { method: 'PATCH', body })
        : await api('/api/festivals', { method: 'POST', body })
      nav(`/festivals/${saved.id}`)
    } catch (e) { setError(e.message); setSaving(false) }
  }

  return (
    <Page narrow>
      <h1 className="font-display text-4xl text-maroon">{id ? 'Edit festival' : 'New festival'}</h1>
      <form onSubmit={submit} className="mt-6 space-y-5">
        <Field label="Festival name"><input required className={inputCls} value={f.name} onChange={set('name')} placeholder="Ugadi" /></Field>
        <div className="grid grid-cols-2 gap-4">
          <Field label="Academic year" hint="Format 2026-27">
            <input required pattern="\d{4}-\d{2}" className={inputCls} value={f.academic_year} onChange={set('academic_year')} placeholder="2026-27" />
          </Field>
          <Field label="Semester">
            <Select value={f.semester} onChange={set('semester')} options={[['odd', 'Odd'], ['even', 'Even']]} />
          </Field>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <Field label="Starts"><input required type="date" className={inputCls} value={f.start_date} onChange={set('start_date')} /></Field>
          <Field label="Ends"><input required type="date" className={inputCls} value={f.end_date} onChange={set('end_date')} /></Field>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <Field label="Volunteer signup opens (IST)" hint="Leave both blank on a new festival to use the default: opens 10 days before, closes 2 days before">
            <input type="datetime-local" className={inputCls} value={f.volunteer_open_at} onChange={set('volunteer_open_at')} />
          </Field>
          <Field label="Volunteer signup closes (IST)">
            <input type="datetime-local" className={inputCls} value={f.volunteer_close_at} onChange={set('volunteer_close_at')} />
          </Field>
        </div>
        <Field label="Volunteer signup control" hint="Auto follows the dates above. Open or Closed forces it.">
          <Select value={f.volunteer_override} onChange={set('volunteer_override')}
            options={[['auto', 'Auto (use dates)'], ['open', 'Force open'], ['closed', 'Force closed']]} />
        </Field>
        <SubmitRow saving={saving} error={error} label={id ? 'Save changes' : 'Create festival'} />
      </form>
    </Page>
  )
}