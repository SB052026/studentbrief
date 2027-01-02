'use client'

export default function NewtonCradle({ label = 'Loading' }) {
  return (
    <div className="sb-newtons-cradle" role="status" aria-label={label}>
      <span className="sb-cradle-frame" aria-hidden="true" />
      <span className="sb-cradle-string sb-cradle-string-1" aria-hidden="true" />
      <span className="sb-cradle-string sb-cradle-string-2" aria-hidden="true" />
      <span className="sb-cradle-string sb-cradle-string-3" aria-hidden="true" />
      <span className="sb-cradle-string sb-cradle-string-4" aria-hidden="true" />
      <span className="sb-cradle-string sb-cradle-string-5" aria-hidden="true" />
      <span className="sb-cradle-ball sb-cradle-ball-1" aria-hidden="true" />
      <span className="sb-cradle-ball sb-cradle-ball-2" aria-hidden="true" />
      <span className="sb-cradle-ball sb-cradle-ball-3" aria-hidden="true" />
      <span className="sb-cradle-ball sb-cradle-ball-4" aria-hidden="true" />
      <span className="sb-cradle-ball sb-cradle-ball-5" aria-hidden="true" />
    </div>
  )
}
