import Link from 'next/link'
import Navbar from '@/components/layout/Navbar'
import Footer from '@/components/layout/Footer'

export default function LiveTestPage() {
  return (
    <div className="page-wrapper">
      <Navbar />
      <main style={{ flex: 1, maxWidth: 760, width: '100%', margin: '0 auto', padding: '32px 16px' }}>
        <h1 style={{ color: '#26075F', fontSize: '1.5rem', fontWeight: 900, marginBottom: 20 }}>Live Test</h1>
        <Link
          href="/live-test/instructions"
          className="btn-primary"
          style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', minHeight: 44, padding: '10px 18px', textDecoration: 'none' }}
        >
          View Instructions
        </Link>
      </main>
      <Footer />
    </div>
  )
}
