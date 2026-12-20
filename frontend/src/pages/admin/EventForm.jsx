import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { api } from '../../api'
import { fromInputValue, toInputValue } from '../../time'
import { Field, Select, SubmitRow, inputCls } from '../../components/Form'
import Page from '../../components/Page'

const EMPTY = {
  title: '', category: 'game', start_time: '', end_time: '', venue: '',
  description: '', rules: '', eligibility: 'open', registration_mode: 'none',
  registration_open_at: '', registration_close_at: '', manual_status: 'normal', status_note: '',
  team_size_min: '', team_size_max: '',
}

export default function EventForm() {
  const { fid, id } = useParams() // fid when creating, id when editing
  const nav = useNavigate()
  const [f, setF] = useState(EMPTY)
  const [festivalId, setFestivalId] = useState(fid)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const set = k => e => setF({ ...f, [k]: e.target.value })

  useEffect(() => {
    if (!id) return
    api(`/api/events/${id}`).then(({ event: x }) => {
      setFestivalId(x.festival_id)
      setF({
        ...EMPTY, ...x,
        start_time: toInputValue(x.start_time),
        end_time: toInputValue(x.end_time),
        registration_open_at: toInputValue(x.registration_open_at),
        registration_close_at: toInputValue(x.registration_close_at),
        status_note: x.status_note ?? '',
        team_size_min: x.team_size_min ?? '',
        team_size_max: x.team_size_max ?? '',
      })
    }).catch(e => setError(e.message))
  }, [id])

  const submit = async ev => {
    ev.preventDefault()
    setSaving(true); setError('')
    const body = {
      title: f.title.trim(), category: f.category,
      start_time: fromInputValue(f.start_time), end_time: fromInputValue(f.end_time),
      venue: f.venue.trim(), description: f.description, rules: f.rules,
      eligibility: f.eligibility, registration_mode: f.registration_mode,
      registration_open_at: fromInputValue(f.registration_open_at),
      registration_close_at: fromInputValue(f.registration_close_at),
      manual_status: f.manual_status, status_note: f.status_note.trim() || null,
      team_size_min: f.registration_mode === 'self_teams' && f.team_size_min !== '' ? Number(f.team_size_min) : null,
      team_size_max: f.registration_mode === 'self_teams' && f.team_size_max !== '' ? Number(f.team_size_max) : null,
    }
    try {
      if (id) await api(`/api/events/${id}`, { method: 'PATCH', body })
      else await api(`/api/festivals/${fid}/events`, { method: 'POST', body })
      nav(`/festivals/${festivalId}`)
    } catch (e) { setError(e.message); setSaving(false) }
  }

  const needsReg = f.registration_mode !== 'none'

  return (
    <Page narrow>
      <h1 className="font-display text-4xl text-maroon">{id ? 'Edit event' : 'New event'}</h1>
      <form onSubmit={submit} className="mt-6 space-y-5">
        <Field label="Title"><input required className={inputCls} value={f.title} onChange={set('title')} placeholder="Cricket" /></Field>
        <div className="grid grid-cols-2 gap-4">
          <Field label="Category">
            <Select value={f.category} onChange={set('category')}
              options={[['game', 'Game'], ['competition', 'Competition'], ['cultural', 'Cultural'], ['food', 'Food'], ['puja', 'Puja'], ['other', 'Other']]} />
          </Field>
          <Field label="Who can join">
            <Select value={f.eligibility} onChange={set('eligibility')} options={[['open', 'Everyone'], ['freshers_only', 'Freshers only']]} />
          </Field>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <Field label="Starts (IST)"><input required type="datetime-local" className={inputCls} value={f.start_time} onChange={set('start_time')} /></Field>
          <Field label="Ends (IST)"><input required type="datetime-local" className={inputCls} value={f.end_time} onChange={set('end_time')} /></Field>
        </div>
        <Field label="Venue"><input required className={inputCls} value={f.venue} onChange={set('venue')} placeholder="Main Ground" /></Field>
        <Field label="Description"><textarea rows={3} className={inputCls} value={f.description} onChange={set('description')} /></Field>
        <Field label="Rules"><textarea rows={4} className={inputCls} value={f.rules} onChange={set('rules')} /></Field>

        <fieldset className="space-y-4 rounded border border-gold/60 p-4">
          <legend className="px-2 text-base font-bold text-maroon">Registration</legend>
          <Field label="Mode" hint="Cricket: teams formed by core team. Badminton, rangoli etc.: teams as they wish. Culturals and puja: no registration.">
            <Select value={f.registration_mode} onChange={set('registration_mode')}
              options={[['none', 'No registration (culturals, puja, food)'], ['individual', 'Individual'],
                        ['core_teams', 'Teams formed by core team'], ['self_teams', 'Teams as they wish']]} />
          </Field>
          {f.registration_mode === 'self_teams' && (
            <div className="grid grid-cols-2 gap-4">
              <Field label="Min team size" hint="Including the captain">
                <input required type="number" min="2" max="30" className={inputCls} value={f.team_size_min} onChange={set('team_size_min')} />
              </Field>
              <Field label="Max team size">
                <input required type="number" min="2" max="30" className={inputCls} value={f.team_size_max} onChange={set('team_size_max')} />
              </Field>
            </div>
          )}
          {needsReg && (
            <div className="grid grid-cols-2 gap-4">
              <Field label="Opens (IST)"><input required type="datetime-local" className={inputCls} value={f.registration_open_at} onChange={set('registration_open_at')} /></Field>
              <Field label="Closes (IST)"><input required type="datetime-local" className={inputCls} value={f.registration_close_at} onChange={set('registration_close_at')} /></Field>
            </div>
          )}
        </fieldset>

        <fieldset className="space-y-4 rounded border border-gold/60 p-4">
          <legend className="px-2 text-base font-bold text-maroon">Status override</legend>
          <Field label="Manual status" hint="Anything except Normal replaces the time-based status.">
            <Select value={f.manual_status} onChange={set('manual_status')}
              options={[['normal', 'Normal (use time)'], ['cancelled', 'Cancelled'], ['rescheduled', 'Rescheduled'], ['delayed', 'Delayed']]} />
          </Field>
          <Field label="Note shown to everyone" hint='e.g. "Moved to 7 PM, Main Ground"'>
            <input className={inputCls} maxLength={300} value={f.status_note} onChange={set('status_note')} />
          </Field>
        </fieldset>

        <SubmitRow saving={saving} error={error} label={id ? 'Save changes' : 'Create event'} />
      </form>
    </Page>
  )
}