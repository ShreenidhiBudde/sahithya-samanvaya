export const inputCls =
  'w-full rounded border border-gold/70 bg-white/70 px-3 py-2 focus:outline-none focus:ring-2 focus:ring-maroon/40'

export const Field = ({ label, hint, children }) => (
  <label className="block">
    <span className="mb-1 block text-base font-bold text-maroon">{label}</span>
    {children}
    {hint && <span className="mt-1 block text-xm text-ink/60">{hint}</span>}
  </label>
)

export const Select = ({ options, ...props }) => (
  <select className={inputCls} {...props}>
    {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
  </select>
)

export const SubmitRow = ({ saving, error, label }) => (
  <div>
    {error && <p className="mb-3 rounded bg-maroon/10 px-3 py-2 text-base text-maroon">{error}</p>}
    <button disabled={saving} className="rounded bg-maroon px-6 py-2.5 font-bold text-ivory disabled:opacity-50">
      {saving ? 'Saving…' : label}
    </button>
  </div>
)