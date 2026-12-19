const IST = 'Asia/Kolkata'

export const fmtDateTime = iso =>
  new Intl.DateTimeFormat('en-IN', {
    timeZone: IST, weekday: 'short', day: 'numeric', month: 'short',
    hour: 'numeric', minute: '2-digit', hour12: true,
  }).format(new Date(iso))

export const fmtTime = iso =>
  new Intl.DateTimeFormat('en-IN', { timeZone: IST, hour: 'numeric', minute: '2-digit', hour12: true })
    .format(new Date(iso))

export const fmtDay = iso =>
  new Intl.DateTimeFormat('en-IN', { timeZone: IST, weekday: 'long', day: 'numeric', month: 'long' })
    .format(new Date(iso))

export const dayKey = iso => new Date(iso).toLocaleDateString('en-CA', { timeZone: IST }) // YYYY-MM-DD

export const fmtDateOnly = d =>
  new Intl.DateTimeFormat('en-IN', { timeZone: IST, day: 'numeric', month: 'short', year: 'numeric' })
    .format(new Date(d + 'T00:00:00+05:30'))

// <input type="datetime-local"> <-> ISO with an explicit IST offset
export const toInputValue = iso =>
  iso ? new Date(new Date(iso).getTime() + 330 * 60000).toISOString().slice(0, 16) : ''
export const fromInputValue = v => (v ? `${v}:00+05:30` : null)