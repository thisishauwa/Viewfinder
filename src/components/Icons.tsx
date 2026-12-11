type P = { size?: number }
const base = (size = 22) => ({
  width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor',
  strokeWidth: 1.8, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, 'aria-hidden': true,
})

export const ArrowLeft = ({ size }: P) => (
  <svg {...base(size)}><path d="M19 12H5M11 6l-6 6 6 6" /></svg>
)
export const Play = ({ size }: P) => (
  <svg {...base(size)}><rect x="3" y="5" width="18" height="14" rx="3" /><path d="M10 9.5v5l4.5-2.5z" fill="currentColor" /></svg>
)
export const Reel = ({ size }: P) => (
  <svg {...base(size)}><circle cx="9" cy="9" r="5" /><circle cx="9" cy="9" r="1" /><circle cx="17" cy="11" r="3" /><path d="M5 18h11l3 2v-6l-3 2" /></svg>
)
export const Check = ({ size }: P) => (
  <svg {...base(size)}><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
)
export const Close = ({ size }: P) => (
  <svg {...base(size)}><path d="M6 6l12 12M18 6L6 18" /></svg>
)
export const Search = ({ size }: P) => (
  <svg {...base(size)}><circle cx="11" cy="11" r="6.5" /><path d="M20 20l-4.2-4.2" /></svg>
)
export const Ticket = ({ size }: P) => (
  <svg {...base(size)}><path d="M4 7a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v2a2 2 0 0 0 0 4v2a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-2a2 2 0 0 0 0-4z" /><path d="M14 5v12" strokeDasharray="2 2" /></svg>
)
export const Bookmark = ({ size }: P) => (
  <svg {...base(size)}><path d="M6 4h12v16l-6-4-6 4z" /></svg>
)
export const Sliders = ({ size }: P) => (
  <svg {...base(size)}><path d="M4 7h10M18 7h2M4 17h4M12 17h8" /><circle cx="16" cy="7" r="2" /><circle cx="10" cy="17" r="2" /></svg>
)
export const Shuffle = ({ size }: P) => (
  <svg {...base(size)}><path d="M16 4h4v4M20 4l-6 6M4 20l6-6M16 20h4v-4M20 20L4 4" /></svg>
)
export const Undo = ({ size }: P) => (
  <svg {...base(size)}><path d="M9 14L4 9l5-5" /><path d="M4 9h10a6 6 0 0 1 0 12h-3" /></svg>
)
export const ArrowRight = ({ size }: P) => (
  <svg {...base(size)}><path d="M5 12h14M13 6l6 6-6 6" /></svg>
)
export const Menu = ({ size }: P) => (
  <svg {...base(size)}><path d="M4 8h16M4 16h16" /></svg>
)
