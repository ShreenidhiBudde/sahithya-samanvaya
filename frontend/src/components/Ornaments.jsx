export const SareeBorder = () => <div className="saree-border" aria-hidden="true" />

// Mango-leaf toranam hanging from a gold rope
export function Toranam() {
  return (
    <svg width="100%" height="44" aria-hidden="true" className="block">
      <defs>
        <pattern id="leaf" width="36" height="44" patternUnits="userSpaceOnUse">
          <path d="M18 6 C31 14 31 32 18 41 C5 32 5 14 18 6Z" fill="#1F5F54" />
          <path d="M18 9 L18 38" stroke="#FBF3E2" strokeOpacity=".5" strokeWidth="1" />
          <circle cx="18" cy="4" r="2.5" fill="#D9A23A" />
        </pattern>
      </defs>
      <rect width="100%" height="44" fill="url(#leaf)" />
      <rect width="100%" height="3" fill="#D9A23A" />
    </svg>
  )
}

export const Diamond = ({ className = '' }) => (
  <span aria-hidden="true" className={`text-gold ${className}`}>❖</span>
)