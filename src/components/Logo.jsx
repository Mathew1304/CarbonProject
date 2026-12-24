import { Link } from 'react-router-dom'

export default function Logo({ small, to = '/' }) {
  return (
    <Link className={'brand' + (small ? ' small' : '')} to={to}>
      <svg viewBox="0 0 32 32" width={small ? 22 : 30} height={small ? 22 : 30} aria-hidden="true">
        <circle cx="16" cy="16" r="14" fill="none" stroke="currentColor" strokeWidth="2.5" />
        <path d="M7 19c3-5 6-5 9-1s6 4 9-2" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
        <circle cx="16" cy="16" r="3" fill="currentColor" />
      </svg>
      Emitrace
    </Link>
  )
}
