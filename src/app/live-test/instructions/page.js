import Navbar from '@/components/layout/Navbar'
import Footer from '@/components/layout/Footer'

export default function LiveTestInstructionsPage() {
  return (
    <div className="page-wrapper">
      <Navbar />
      <main style={{ flex: 1, maxWidth: 560, width: '100%', margin: '0 auto', padding: '32px 16px' }}>
        <form action="/practice-demo" method="get" style={{ display: 'grid', gap: 16 }}>
          <label htmlFor="language" style={{ color: '#1e293b', fontWeight: 700 }}>Choose Language</label>
          <select
            id="language"
            name="language"
            defaultValue="en"
            style={{ width: '100%', minHeight: 48, padding: '10px 12px', border: '1px solid #cbd5e1', borderRadius: 8, background: '#fff', color: '#1e293b' }}
          >
            <option value="en">English</option>
            <option value="hi">Hindi</option>
          </select>
          <button
            type="submit"
            className="btn-primary"
            style={{ minHeight: 48, padding: '10px 18px' }}
          >
            Start Test
          </button>
        </form>
      </main>
      <Footer />
    </div>
  )
}
