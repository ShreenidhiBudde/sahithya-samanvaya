export default function Page({ children, narrow = false }) {
  return <div className={`mx-auto px-6 py-12 ${narrow ? 'max-w-3xl' : 'max-w-7xl'}`}>{children}</div>
}

export const SectionTitle = ({ children }) => (
  <h2 className="font-display text-4xl text-maroon">{children}</h2>
)