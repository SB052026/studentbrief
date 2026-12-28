import './globals.css'
import localFont from 'next/font/local'
import { UserProvider } from '@/components/UserProvider'
import FeedbackPopup from '@/components/FeedbackPopup'
import LogicalBackLink from '@/components/layout/LogicalBackLink'
import { Analytics } from '@vercel/analytics/next'
import { SpeedInsights } from '@vercel/speed-insights/next'
import { createClient } from '@/lib/supabase/server'
import { headers } from 'next/headers'

const poppins = localFont({
  src: [
    { path: './fonts/Poppins-Regular.ttf', weight: '400', style: 'normal' },
    { path: './fonts/Poppins-SemiBold.ttf', weight: '600', style: 'normal' },
    { path: './fonts/Poppins-Bold.ttf', weight: '700', style: 'normal' },
    { path: './fonts/Poppins-ExtraBold.ttf', weight: '800', style: 'normal' },
    { path: './fonts/Poppins-Black.ttf', weight: '900', style: 'normal' },
  ],
  variable: '--font-poppins',
  display: 'swap',
})

export async function generateMetadata() {
  try {
    const supabase = await createClient()
    const { data } = await supabase.from('site_settings').select('key, value').in('key', ['meta_title', 'meta_description', 'meta_keywords', 'site_name'])
    const settings = {}
    data?.forEach(s => { settings[s.key] = s.value })
    return {
      title: settings.meta_title || 'StudentBrief - Latest Govt Jobs, Results & Mock Tests',
      description: settings.meta_description || 'Latest Govt Jobs, Results, Mock Tests, Previous Year Papers for students.',
      keywords: settings.meta_keywords || 'govt jobs, ssc, railway, bank jobs, results, mock test',
      icons: {
        icon: [{ url: '/favicon.png', type: 'image/png' }],
        apple: '/favicon.png',
        shortcut: '/favicon.png',
      },
      openGraph: {
        title: settings.meta_title || 'StudentBrief - Latest Govt Jobs, Results & Mock Tests',
        description: settings.meta_description || 'Latest Govt Jobs, Results, Mock Tests, Previous Year Papers for students.',
        url: 'https://www.studentbrief.in',
        siteName: 'StudentBrief',
        images: [{ url: 'https://www.studentbrief.in/og-image.png', width: 1200, height: 630, alt: 'StudentBrief' }],
        type: 'website',
      },
      twitter: {
        card: 'summary_large_image',
        title: settings.meta_title || 'StudentBrief',
        description: settings.meta_description || 'Latest Govt Jobs, Results & Mock Tests',
        images: ['https://www.studentbrief.in/og-image.png'],
      },
    }
  } catch {
    return {
      title: 'StudentBrief - Latest Govt Jobs, Results & Mock Tests',
      description: 'Latest Govt Jobs, Results, Mock Tests, Previous Year Papers for students.',
      icons: { icon: '/favicon.png', apple: '/favicon.png' },
    }
  }
}

export default async function RootLayout({ children }) {
  const requestHeaders = await headers()
  const nonce = requestHeaders.get('x-nonce') || undefined
  const pathname = requestHeaders.get('x-sb-path') || '/'
  const search = requestHeaders.get('x-sb-search') || ''
  const query = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search)
  const htmlLanguage = pathname.startsWith('/practice-demo')
    ? (query.get('language') === 'hi' ? 'hi' : 'en')
    : (pathname.startsWith('/dashboard/mock-test/') || pathname.startsWith('/dashboard/pyp/'))
      ? 'en'
      : 'hi'

  return (
    <html lang={htmlLanguage}>
      <head>
        <link rel="preconnect" href="https://baccijzgsxiuyuyiqdgm.supabase.co" />
        <link rel="icon" type="image/png" href="/favicon.png" />
        <link rel="shortcut icon" href="/favicon.png" />
        <link rel="apple-touch-icon" href="/favicon.png" />
        <link rel="manifest" href="/manifest.json" />
        <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=5.0" />
        <meta name="theme-color" content="#1a3c8f" />
        <meta name="google-site-verification" content="TQe_MyZe7zp3Ipq3ybuzUO2avSP_N5fm-fvTxZW-gQM" />
        <meta name="mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-title" content="StudentBrief" />
        <script nonce={nonce} dangerouslySetInnerHTML={{ __html: `
          if ('serviceWorker' in navigator) {
            window.addEventListener('load', function() {
              navigator.serviceWorker.register('/sw.js').then(function(reg) {
                // Check for updates every 60 seconds
                setInterval(function() { reg.update(); }, 60000);
                
                reg.addEventListener('updatefound', function() {
                  var newWorker = reg.installing;
                  newWorker.addEventListener('statechange', function() {
                    if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
                      // New update available - auto activate
                      newWorker.postMessage('skipWaiting');
                    }
                  });
                });

                // Reload when new SW takes control
                navigator.serviceWorker.addEventListener('controllerchange', function() {
                  window.location.reload();
                });
              });
            });
          }
        `}} />
      </head>
      <body className={poppins.variable}>
        <UserProvider>
          <LogicalBackLink />
          {children}
          <FeedbackPopup />
          <Analytics />
          <SpeedInsights />
        </UserProvider>
      </body>
    </html>
  )
}
