const STYLES = {
  upcoming:    { label: 'Upcoming',   cls: 'bg-peacock text-ivory' },
  live:        { label: 'Going on',   cls: 'bg-marigold text-white', pulse: true },
  completed:   { label: 'Completed',  cls: 'bg-ink/15 text-ink/70' },
  cancelled:   { label: 'Cancelled',  cls: 'bg-maroon text-ivory' },
  rescheduled: { label: 'Rescheduled', cls: 'bg-gold text-ink' },
  delayed:     { label: 'Delayed',    cls: 'bg-gold text-ink' },
}

export default function StatusBadge({ status }) {
  const s = STYLES[status] ?? STYLES.upcoming
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xm font-bold uppercase tracking-wider ${s.cls}`}>
      {s.pulse && <span className="pulse-dot h-2 w-2 rounded-full bg-white" />}
      {s.label}
    </span>
  )
}