import Link from 'next/link'

const cardStyle = { display: 'flex', alignItems: 'center', gap: '12px', minHeight: '92px', minWidth: 0, boxSizing: 'border-box', padding: '16px', borderRadius: '12px', background: '#fff', border: '1px solid var(--border, #DFE5F2)', textDecoration: 'none', color: 'var(--text, #1e293b)', boxShadow: '0 2px 8px rgba(10,27,77,.05)' }
const iconStyle = { width: '42px', height: '42px', display: 'grid', placeItems: 'center', borderRadius: '10px', background: '#f0f4ff', fontSize: '21px', flexShrink: 0 }

export function PublicCardGrid({ items, getHref, demo = true }) {
  return <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%,230px),1fr))', gap: '12px' }}>
    {items.map((item) => <Link key={item.slug || item.name} href={getHref(item)} style={cardStyle}>
      <span style={iconStyle} aria-hidden="true">{item.name?.trim()?.slice(0, 1)?.toUpperCase() || 'R'}</span>
      <span style={{ minWidth: 0, flex: 1 }}>
        <strong style={{ display: 'block', color: '#26075F', fontSize: '.92rem' }}>{item.name}</strong>
        {item.description && <small style={{ display: 'block', color: '#64748b', lineHeight: 1.45, marginTop: '3px' }}>{item.description}</small>}
        {demo && <small style={{ display: 'inline-block', marginTop: '6px', color: '#C22805', background: '#fff1e6', padding: '2px 7px', borderRadius: '99px', fontWeight: 700 }}>DEMO</small>}
      </span>
    </Link>)}
  </div>
}

export function PublicPageFrame({ title, subtitle, backHref = '/', backLabel = 'Home', children }) {
  return <main className="sb-page-container" style={{ flex: 1, width: '100%', maxWidth: '1100px', margin: '0 auto', padding: '24px 16px 40px' }}>
    <Link href={backHref} style={{ display: 'inline-block', color: '#1a3c8f', fontSize: '.82rem', textDecoration: 'none', marginBottom: '16px' }}>{backLabel}</Link>
    <header style={{ marginBottom: '20px' }}>
      <h1 style={{ color: '#26075F', fontSize: 'clamp(1.35rem,3vw,1.9rem)', fontWeight: 900 }}>{title}</h1>
      {subtitle && <p style={{ color: '#64748b', fontSize: '.9rem', marginTop: '5px' }}>{subtitle}</p>}
    </header>
    {children}
  </main>
}
