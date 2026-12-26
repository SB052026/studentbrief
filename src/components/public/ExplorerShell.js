import Link from 'next/link'

export function ExplorerHeading({ title, subtitle, backHref, backLabel = 'Back' }) {
  return (
    <div className="sb-explorer-heading">
      {backHref ? <Link className="sb-back-link" href={backHref}>← {backLabel}</Link> : null}
      <div className="sb-heading-title">
        <span className="sb-heading-accent" aria-hidden="true" />
        <div>
          <h1>{title}</h1>
          {subtitle ? <p>{subtitle}</p> : null}
        </div>
      </div>
    </div>
  )
}

export function CategoryGrid({ categories = [], basePath, emptyLabel = 'No categories found' }) {
  if (!categories.length) return <div className="sb-empty-state">{emptyLabel}</div>
  return (
    <div className="sb-category-grid">
      {categories.map((category) => (
        <Link className="sb-category-card" key={category.id} href={`${basePath}/${category.slug}`}>
          <span className="sb-category-card-icon" aria-hidden="true">{category.icon || '📋'}</span>
          <span className="sb-category-card-name">{category.name}</span>
          <span className="sb-category-card-arrow" aria-hidden="true">→</span>
        </Link>
      ))}
    </div>
  )
}

export function ResourceList({ items = [], getHref, getMeta, getDates, emptyLabel = 'No items found' }) {
  if (!items.length) return <div className="sb-empty-state">{emptyLabel}</div>
  return (
    <div className="sb-resource-list">
      {items.map((item) => {
        const dates = getDates?.(item)
        return (
          <Link className="sb-resource-row" key={item.id} href={getHref(item)}>
            <span className="sb-resource-row-copy">
              <strong>{item.title}</strong>
              {getMeta?.(item) ? <small>{getMeta(item)}</small> : null}
              {dates ? (
                <small style={{ display: 'flex', flexWrap: 'wrap', gap: '4px 14px', marginTop: '5px', fontSize: '.72rem', lineHeight: 1.5 }}>
                  <span>Start Date: {dates.startDate}</span>
                  <span style={{ color: '#dc2626', fontWeight: 800 }}>Last Date: {dates.lastDate}</span>
                </small>
              ) : null}
            </span>
            <span className="sb-resource-row-arrow" aria-hidden="true">→</span>
          </Link>
        )
      })}
    </div>
  )
}
