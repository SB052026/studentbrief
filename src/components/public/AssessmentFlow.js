import Link from 'next/link'

export function FlowGrid({ items }) {
  return <div className="assessment-flow-grid">{items.map((item) => <Link className="assessment-flow-card" href={item.href} key={item.href}>
    <span className="assessment-flow-icon">{item.icon || '📘'}</span>
    <span className="assessment-flow-copy"><strong>{item.title}</strong>{item.description && <small>{item.description}</small>}</span>
    <span className="assessment-flow-arrow" aria-hidden="true">→</span>
  </Link>)}</div>
}

export function FlowHeading({ title, subtitle, backHref, backLabel = 'Back' }) {
  return <header className="assessment-flow-heading">
    <Link className="assessment-back-link" href={backHref}>← {backLabel}</Link>
    <h1>{title}</h1>
    {subtitle && <p>{subtitle}</p>}
    <span className="assessment-demo-note">DEMO FLOW · Sample practice content</span>
  </header>
}

export function LevelQuestionGrid({ flow, counts = [20,40,100], base = '/test-instructions', backHref = '/mock-test' }) {
  const levels = ['Easy','Moderate','Hard']
  return <section className="assessment-options">
    <h2>Choose Level</h2>
    <div className="assessment-level-grid">{levels.map(level => <div className="assessment-option-group" key={level}>
      <strong>{level}</strong>
      <div className="assessment-count-grid">{counts.map(count => <Link key={count} href={`${base}?flow=${encodeURIComponent(flow)}&level=${encodeURIComponent(level.toLowerCase())}&questions=${count}&back=${encodeURIComponent(backHref)}`}>{count} Questions</Link>)}</div>
    </div>)}</div>
  </section>
}

export function AssessmentFrame({ title, subtitle, backHref, backLabel, children }) {
  return <main className="assessment-content">
    <FlowHeading title={title} subtitle={subtitle} backHref={backHref} backLabel={backLabel} />
    {children}
  </main>
}
