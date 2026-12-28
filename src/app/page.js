'use client'
import { createClient } from '@/lib/supabase/client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import Footer from '@/components/layout/Footer'
import Navbar from '@/components/layout/Navbar'

function formatHomeCountdown(milliseconds) {
  const totalSeconds = Math.max(0, Math.ceil(milliseconds / 1000))
  const hours = Math.floor(totalSeconds / 3600)
  const minutes = Math.floor((totalSeconds % 3600) / 60)
  const seconds = totalSeconds % 60
  return [hours, minutes, seconds].map(value => String(value).padStart(2, '0')).join(':')
}

export default function Home() {
  const [pageLoading, setPageLoading] = useState(true)
  const [installPrompt, setInstallPrompt] = useState(null)
  const [showInstall, setShowInstall] = useState(false)
  const [articles, setArticles] = useState([])
  const [slideIndex, setSlideIndex] = useState(0)
  const [liveTestSchedule, setLiveTestSchedule] = useState({ startAt: null, durationMinutes: null, serverNow: null, receivedAt: null, isScheduled: false })
  const [liveTestNow, setLiveTestNow] = useState(Date.now())

  useEffect(() => {
    async function fetchArticles() {
      const supabase = createClient()
      const { data } = await supabase.from('articles').select('*').eq('is_active', true).order('order_no')
      setArticles(data || [])
    }
    fetchArticles()
  }, [])

  useEffect(() => {
    let active = true
    const fetchSchedule = async () => {
      try {
        const response = await fetch('/api/live-test/register', { cache: 'no-store' })
        const data = await response.json().catch(() => ({}))
        if (!active || !response.ok || !data.ok) return
        setLiveTestSchedule({
          startAt: data.startAt || null,
          durationMinutes: data.durationMinutes ?? null,
          serverNow: Number(data.serverNow) || null,
          receivedAt: Date.now(),
          isScheduled: Boolean(data.isScheduled),
        })
      } catch {
        // Keep the last successfully loaded schedule if the network is temporarily unavailable.
      }
    }
    fetchSchedule()
    const refreshTimer = setInterval(fetchSchedule, 15000)
    const clockTimer = setInterval(() => setLiveTestNow(Date.now()), 1000)
    return () => {
      active = false
      clearInterval(refreshTimer)
      clearInterval(clockTimer)
    }
  }, [])

  const startMs = liveTestSchedule.startAt ? new Date(liveTestSchedule.startAt).getTime() : NaN
  const durationMinutes = Number(liveTestSchedule.durationMinutes)
  const hasValidLiveTest = liveTestSchedule.isScheduled &&
    Number.isFinite(startMs) &&
    Number.isInteger(durationMinutes) &&
    durationMinutes >= 1 &&
    durationMinutes <= 600
  const effectiveLiveTestNow = liveTestSchedule.serverNow && liveTestSchedule.receivedAt
    ? liveTestSchedule.serverNow + (liveTestNow - liveTestSchedule.receivedAt)
    : liveTestNow
  const liveTestEndMs = hasValidLiveTest ? startMs + durationMinutes * 60000 : NaN
  const liveTestStatus = !hasValidLiveTest
    ? 'unavailable'
    : effectiveLiveTestNow < startMs
      ? 'upcoming'
      : effectiveLiveTestNow < liveTestEndMs
        ? 'running'
        : 'unavailable'

  useEffect(() => {
    if (articles.length <= 1) return
    const timer = setInterval(() => {
      setSlideIndex(prev => (prev + 1) % articles.length)
    }, 4000)
    return () => clearInterval(timer)
  }, [articles])

  useEffect(() => {
    const isAdminRoute = () => {
      const path = window.location.pathname
      return path === '/admin' || path.startsWith('/admin/') ||
        path === '/sb-control-7f3c9a2e' || path.startsWith('/sb-control-7f3c9a2e/')
    }
    const isStandalone = () =>
      window.matchMedia?.('(display-mode: standalone)').matches === true ||
      window.matchMedia?.('(display-mode: fullscreen)').matches === true ||
      navigator.standalone === true
    const markInstalled = () => {
      try {
        localStorage.setItem('sb_app_installed', '1')
      } catch {
        // Installed mode is still detected for the current session.
      }
      setInstallPrompt(null)
      setShowInstall(false)
    }

    if (isAdminRoute()) {
      setShowInstall(false)
      return
    }

    let alreadyInstalled = false
    try {
      alreadyInstalled = localStorage.getItem('sb_app_installed') === '1'
    } catch {
      // Continue with runtime standalone detection when storage is unavailable.
    }
    if (alreadyInstalled || isStandalone()) {
      markInstalled()
      return
    }

    function handleBeforeInstallPrompt(event) {
      event.preventDefault()
      if (isAdminRoute() || isStandalone()) {
        markInstalled()
        return
      }
      try {
        if (localStorage.getItem('sb_app_installed') === '1') return
      } catch {
        // The install prompt can still be offered for this session.
      }
      setInstallPrompt(event)
      setShowInstall(true)
    }

    function handleAppInstalled() {
      markInstalled()
    }

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt)
    window.addEventListener('appinstalled', handleAppInstalled)
    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt)
      window.removeEventListener('appinstalled', handleAppInstalled)
    }
  }, [])

  async function handleInstall() {
    const promptEvent = installPrompt
    setShowInstall(false)
    setInstallPrompt(null)
    if (!promptEvent) return

    try {
      await promptEvent.prompt()
      await promptEvent.userChoice
      // Only appinstalled or standalone detection marks the device as installed.
    } catch {
      // The prompt may no longer be available; do not mark the app as installed.
    }
  }

  useEffect(() => {
    const timer = setTimeout(() => setPageLoading(false), 1500)
    return () => clearTimeout(timer)
  }, [])

  return (
    <div className="page-wrapper home-page">
      <Navbar />

      {/* HERO SECTION */}
      <section style={{
        background: 'linear-gradient(135deg, #26075F 0%, #26075F 50%, #590981 100%)',
        minHeight: 'auto',
        display: 'flex',
        alignItems: 'center',
        position: 'relative',
        overflow: 'hidden',
        padding: '2.5rem 1rem 1.5rem',
      }}>
        <div style={{
          position: 'absolute', top: '10%', right: '10%',
          width: '350px', height: '350px',
          background: 'radial-gradient(circle, rgba(249,115,22,0.2) 0%, transparent 70%)',
          borderRadius: '50%', filter: 'blur(40px)',
        }}/>
        <div style={{
          position: 'absolute', bottom: '10%', left: '5%',
          width: '250px', height: '250px',
          background: 'radial-gradient(circle, rgba(89,9,129,0.16) 0%, transparent 70%)',
          borderRadius: '50%', filter: 'blur(40px)',
        }}/>

        <div style={{ maxWidth: '900px', margin: '0 auto', textAlign: 'center', position: 'relative', zIndex: 10, width: '100%' }}>
          <div style={{
            display: 'inline-flex', alignItems: 'center', gap: '8px',
            background: 'rgba(255,255,255,0.1)', backdropFilter: 'blur(10px)',
            border: '1px solid rgba(255,255,255,0.2)', borderRadius: '9999px',
            padding: '6px 16px', marginBottom: '1.5rem',
          }}>
            <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: '#22c55e', display: 'inline-block' }}/>
            <span style={{ color: 'white', fontSize: '0.75rem', fontWeight: 600 }}>
              Latest exam updates and practice resources
            </span>
          </div>

          <h1 style={{
            fontSize: 'clamp(1.6rem, 6vw, 4.5rem)',
            fontWeight: 900, color: 'white',
            lineHeight: 1.1, marginBottom: '1rem',
          }}>
            Government Exam <span style={{ color: '#F4640B' }}>Updates</span><br/>
            Made Easier to Find
          </h1>

          <p style={{
            color: 'rgba(191,219,254,0.9)', fontSize: 'clamp(0.9rem, 2.5vw, 1.1rem)',
            marginBottom: '1.2rem', maxWidth: '600px', margin: '0 auto 2rem',
          }}>
            Jobs, results, admit cards, answer keys and exam practice, organized in one place.
          </p>


        </div>

        <div style={{ position: 'absolute', bottom: 0, left: 0, right: 0 }}>
          <svg viewBox="0 0 1440 60" fill="none" xmlns="http://www.w3.org/2000/svg">
            <path d="M0 60L60 50C120 40 240 20 360 15C480 10 600 20 720 25C840 30 960 30 1080 25C1200 20 1320 10 1380 5L1440 0V60H0Z" fill="#f0f4ff"/>
          </svg>
        </div>
      </section>

      {/* JOBS RESULTS ANSWERKEY ADMITCARD CARDS */}
      <section style={{ padding: '2.5rem 1rem', background: '#f0f4ff' }}>
        <div style={{ maxWidth: '900px', margin: '0 auto' }}>
          <h2 style={{ fontSize: '1.5rem', fontWeight: 800, color: '#26075F', textAlign: 'center', marginBottom: '0.5rem' }}>
            Find What You Need
          </h2>
          <p style={{ color: '#64748b', textAlign: 'center', fontSize: '0.85rem', marginBottom: '1.5rem' }}>
            Browse jobs, exam updates and practice resources.
          </p>
          <style>{`
            .home-cards-grid { grid-template-columns: repeat(2, minmax(0, 1fr)) !important; }
            .home-cards-grid > .home-live-test-link { grid-column: auto !important; }
            .home-cards-grid .home-card {
              aspect-ratio: auto !important;
              height: 132px !important;
              min-height: 132px !important;
              padding: 12px 8px !important;
            }
          `}</style>
          <div className="home-cards-grid">
            <Link href="/live-test" className="home-live-test-link" style={{ textDecoration: 'none' }}>
              <div style={{ background: '#142b49' }} className="home-card home-live-test-card">
                <h3 style={{ fontWeight: 800, color: 'white', fontSize: '0.85rem', marginBottom: '4px' }}>Live Test Examination</h3>
                {liveTestStatus === 'upcoming' ? (
                  <>
                    <p style={{ color: 'rgba(191,219,254,0.9)', fontSize: '0.72rem', marginBottom: '3px' }}>Test starts in</p>
                    <p role="timer" aria-label="Test starts in" aria-live="off" style={{ color: '#fff', fontSize: '0.9rem', fontWeight: 900, fontVariantNumeric: 'tabular-nums', lineHeight: 1.2 }}>
                      {formatHomeCountdown(startMs - effectiveLiveTestNow)}
                    </p>
                  </>
                ) : (
                  <p style={{ color: 'rgba(191,219,254,0.9)', fontSize: '0.76rem', fontWeight: 700, marginBottom: 0 }}>
                    {liveTestStatus === 'running' ? 'Test is running' : 'No test available'}
                  </p>
                )}
              </div>
            </Link>

            <Link href="/jobs-explorer" style={{ textDecoration: 'none' }}>
              <div style={{ background: 'linear-gradient(135deg, #26075F, #590981)' }} className="home-card">
                <div className="home-card-icon">💼</div>
                <h3 style={{ fontWeight: 800, color: 'white', fontSize: '0.85rem', marginBottom: '4px' }}>Latest Jobs</h3>
                <p style={{ color: 'rgba(191,219,254,0.8)', fontSize: '0.65rem', marginBottom: '0.6rem' }}>Govt, Bank, Railway Jobs</p>
                <span className="badge">View →</span>
              </div>
            </Link>

            <Link href="/results-explorer" style={{ textDecoration: 'none' }}>
              <div style={{ background: 'linear-gradient(135deg, #16a34a, #22c55e)' }} className="home-card">
                <div className="home-card-icon">📊</div>
                <h3 style={{ fontWeight: 800, color: 'white', fontSize: '0.85rem', marginBottom: '4px' }}>Latest Results</h3>
                <p style={{ color: 'rgba(220,252,231,0.8)', fontSize: '0.65rem', marginBottom: '0.6rem' }}>SSC, Railway, Bank Results</p>
                <span className="badge">View →</span>
              </div>
            </Link>

            <Link href="/admitcard-explorer" style={{ textDecoration: 'none' }}>
              <div style={{ background: 'linear-gradient(135deg, #C22805, #f59e0b)' }} className="home-card">
                <div className="home-card-icon">🎫</div>
                <h3 style={{ fontWeight: 800, color: 'white', fontSize: '0.85rem', marginBottom: '4px' }}>Admit Cards</h3>
                <p style={{ color: 'rgba(254,243,199,0.8)', fontSize: '0.65rem', marginBottom: '0.6rem' }}>View Latest Admit Cards</p>
                <span className="badge">View →</span>
              </div>
            </Link>

            <Link href="/answerkey-explorer" style={{ textDecoration: 'none' }}>
              <div style={{ background: 'linear-gradient(135deg, #C22805, #ec4899)' }} className="home-card">
                <div className="home-card-icon">📝</div>
                <h3 style={{ fontWeight: 800, color: 'white', fontSize: '0.85rem', marginBottom: '4px' }}>Answer Keys</h3>
                <p style={{ color: 'rgba(252,231,243,0.8)', fontSize: '0.65rem', marginBottom: '0.6rem' }}>View Latest Answer Keys</p>
                <span className="badge">View →</span>
              </div>
            </Link>

            <Link href="/pyqs" style={{ textDecoration: 'none' }}>
              <div style={{ background: 'linear-gradient(135deg, #0891b2, #06b6d4)' }} className="home-card">
                <div className="home-card-icon">📄</div>
                <h3 style={{ fontWeight: 800, color: 'white', fontSize: '0.85rem', marginBottom: '2px' }}>PYQs</h3>
                <span style={{ background: '#F4640B', color: 'white', fontSize: '0.55rem', fontWeight: 800, padding: '2px 7px', borderRadius: '9999px', letterSpacing: '0.5px' }}>FREE</span>
                <p style={{ color: 'rgba(207,250,254,0.8)', fontSize: '0.65rem', marginBottom: '0.6rem' }}>Previous Year Papers</p>
                <span className="badge">View Papers →</span>
              </div>
            </Link>

            <Link href="/mock-test" style={{ textDecoration: 'none' }}>
              <div style={{ background: 'linear-gradient(135deg, #7c3aed, #9c5cf0)' }} className="home-card">
                <div className="home-card-icon">📝</div>
                <h3 style={{ fontWeight: 800, color: 'white', fontSize: '0.85rem', marginBottom: '2px' }}>Mock Test</h3>
                <span style={{ background: '#F4640B', color: 'white', fontSize: '0.55rem', fontWeight: 800, padding: '2px 7px', borderRadius: '9999px', letterSpacing: '0.5px' }}>FREE</span>
                <p style={{ color: 'rgba(237,233,254,0.8)', fontSize: '0.65rem', marginBottom: '0.6rem' }}>Practice with Mock Tests</p>
                <span className="badge">Start Now →</span>
              </div>
            </Link>

            <Link href="/syllabus-explorer" style={{ textDecoration: 'none' }}>
              <div style={{ background: 'linear-gradient(135deg, #0f766e, #14b8a6)' }} className="home-card">
                <div className="home-card-icon">📚</div>
                <h3 style={{ fontWeight: 800, color: 'white', fontSize: '0.85rem', marginBottom: '4px' }}>Syllabus</h3>
                <p style={{ color: 'rgba(204,251,241,0.8)', fontSize: '0.65rem', marginBottom: '0.6rem' }}>Exam wise syllabus</p>
                <span className="badge">View →</span>
              </div>
            </Link>

            <Link href="/exam-categories" style={{ textDecoration: 'none' }}>
              <div style={{ background: 'linear-gradient(135deg, #590981, #26075F)' }} className="home-card">
                <div className="home-card-icon">🎓</div>
                <h3 style={{ fontWeight: 800, color: 'white', fontSize: '0.85rem', marginBottom: '4px' }}>Exam Categories</h3>
                <p style={{ color: 'rgba(237,233,254,0.8)', fontSize: '0.65rem', marginBottom: '0.6rem' }}>Browse exams by category</p>
                <span className="badge">Explore →</span>
              </div>
            </Link>

          </div>
        </div>
      </section>



      {showInstall && (
        <div style={{ position: 'fixed', bottom: '1rem', left: '50%', transform: 'translateX(-50%)', zIndex: 9999, background: 'white', borderRadius: '14px', padding: '0.75rem 1.25rem', boxShadow: '0 8px 30px rgba(0,0,0,0.15)', display: 'flex', alignItems: 'center', gap: '12px', maxWidth: '320px', width: '90%' }}>
          <img loading="lazy" decoding="async" src="/logo.png" alt="logo" style={{ width: '40px', height: '40px', borderRadius: '8px' }} />
          <div style={{ flex: 1 }}>
            <p style={{ fontWeight: 700, fontSize: '0.85rem', color: '#1e293b', marginBottom: '2px' }}>Install StudentBrief</p>
            <p style={{ fontSize: '0.7rem', color: '#64748b' }}>Add to Home Screen</p>
          </div>
          <div style={{ display: 'flex', gap: '6px' }}>
            <button onClick={handleInstall} style={{ background: '#26075F', color: 'white', border: 'none', padding: '6px 12px', borderRadius: '8px', cursor: 'pointer', fontSize: '0.75rem', fontWeight: 700, fontFamily: 'Poppins, sans-serif' }}>Install</button>
            <button onClick={() => setShowInstall(false)} style={{ background: '#f1f5f9', color: '#64748b', border: 'none', padding: '6px 10px', borderRadius: '8px', cursor: 'pointer', fontSize: '0.75rem', fontFamily: 'Poppins, sans-serif' }}>✕</button>
          </div>
        </div>
      )}
      {/* Article Slider Section */}
      {articles.length > 0 && (
        <section style={{ padding: '2rem 1rem', background: '#0f172a', overflow: 'hidden' }}>
          <style>{`
            .article-slider-track { display: flex; transition: transform 0.5s cubic-bezier(0.25, 0.46, 0.45, 0.94); }
            .article-slide { position: relative; cursor: pointer; flex-shrink: 0; }
            @media (max-width: 640px) {
              .article-slide { min-width: 100%; }
              .article-img { height: 220px !important; }
            }
            @media (min-width: 641px) {
              .article-slide { min-width: 50%; padding: 0 6px; }
              .article-img { height: 260px !important; }
              .article-slider-track { transform: translateX(calc(-${slideIndex * 50}%)) !important; }
            }
          `}</style>
          <div style={{ maxWidth: '900px', margin: '0 auto' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1.25rem' }}>
              <div>
                <h2 style={{ fontSize: '1.2rem', fontWeight: 900, color: 'white', marginBottom: '2px' }}>Latest Updates</h2>
                <p style={{ fontSize: '0.72rem', color: 'rgba(255,255,255,0.5)' }}>News, Tips & Exam Updates</p>
              </div>
              <div style={{ display: 'flex', gap: '6px' }}>
                {articles.map((_, i) => (
                  <button key={i} onClick={() => setSlideIndex(i)} style={{ width: i === slideIndex ? '20px' : '8px', height: '8px', borderRadius: '9999px', border: 'none', cursor: 'pointer', background: i === slideIndex ? '#F4640B' : 'rgba(255,255,255,0.3)', transition: 'all 0.3s ease', padding: 0 }} />
                ))}
              </div>
            </div>

            <div style={{ position: 'relative', overflow: 'hidden', borderRadius: '16px' }}>
              <div className="article-slider-track" style={{ transform: `translateX(-${slideIndex * 100}%)` }}>
                {articles.map((article, i) => (
                  <div key={article.id} className="article-slide" onClick={() => article.link && window.open(article.link, '_blank')}>
                    <div style={{ borderRadius: '12px', overflow: 'hidden', position: 'relative' }}>
                      {article.video_url ? (
                        <video src={article.video_url} autoPlay muted loop playsInline className="article-img" style={{ width: '100%', height: '220px', objectFit: 'cover', display: 'block' }} />
                      ) : article.image_url ? (
                        <img loading="lazy" decoding="async" src={article.image_url} alt={article.title} className="article-img" style={{ width: '100%', height: '220px', objectFit: 'cover', display: 'block' }} />
                      ) : (
                        <div className="article-img" style={{ width: '100%', height: '220px', background: 'linear-gradient(135deg, #26075F, #590981)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                          <span style={{ fontSize: '3rem' }}>📰</span>
                        </div>
                      )}
                      <div style={{ position: 'absolute', bottom: 0, left: 0, right: 0, background: 'linear-gradient(to top, rgba(0,0,0,0.9) 0%, rgba(0,0,0,0.5) 50%, transparent 100%)', padding: '1.5rem 1rem 1rem' }}>
                        {article.title && <h3 style={{ fontWeight: 800, color: 'white', fontSize: '0.9rem', marginBottom: '3px', lineHeight: 1.3 }}>{article.title}</h3>}
                        {article.description && <p style={{ fontSize: '0.68rem', color: 'rgba(255,255,255,0.8)', lineHeight: 1.4, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{article.description}</p>}
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              <button onClick={() => setSlideIndex(prev => (prev - 1 + articles.length) % articles.length)} style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', background: 'rgba(0,0,0,0.6)', border: 'none', color: 'white', width: '36px', height: '36px', borderRadius: '50%', cursor: 'pointer', fontSize: '1.2rem', display: 'flex', alignItems: 'center', justifyContent: 'center', backdropFilter: 'blur(4px)', zIndex: 2 }}>‹</button>
              <button onClick={() => setSlideIndex(prev => (prev + 1) % articles.length)} style={{ position: 'absolute', right: '10px', top: '50%', transform: 'translateY(-50%)', background: 'rgba(0,0,0,0.6)', border: 'none', color: 'white', width: '36px', height: '36px', borderRadius: '50%', cursor: 'pointer', fontSize: '1.2rem', display: 'flex', alignItems: 'center', justifyContent: 'center', backdropFilter: 'blur(4px)', zIndex: 2 }}>›</button>
            </div>
          </div>
        </section>
      )}

      <Footer />
    </div>
  )
}