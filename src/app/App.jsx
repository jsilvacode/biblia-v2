import { useEffect } from 'react'
import { BrowserRouter, useLocation } from 'react-router-dom'
import { useI18n } from '../i18n'
import manifest from '../content/la-fe-de-jesus/manifest.json'
import { Analytics } from '@vercel/analytics/react'
import { SpeedInsights } from '@vercel/speed-insights/react'
import { AppProviders } from './AppProviders'
import { AppRoutes } from './routes'

const initialPath = window.location.pathname
const initialTitle = document.title
const originalCanonical = document.querySelector('link[rel="canonical"]')
const initialUrl = originalCanonical?.href
const schema = document.getElementById('discovery')

function PageTitle() {
  const { pathname } = useLocation()
  const { t } = useI18n()
  useEffect(() => {
    const path = pathname.replace(/\/$/, '') || '/'
    const lesson = manifest.find(item => path === `/fe-de-jesus/${item.slug}`)
    const title = lesson ? `${lesson.title} | La Fe de Jesús`
      : path === '/fe-de-jesus' ? 'La Fe de Jesús | Curso bíblico en español'
        : null
    document.title = title || (pathname === initialPath && initialTitle !== 'Santa Biblia' && initialTitle) || t('app.name')
    if (schema) {
      if (pathname === initialPath) document.head.append(schema)
      else schema.remove()
    }
    const publicRoute = title || path === '/' || /^\/creencias(?:\/[a-z0-9-]+)?$/.test(path)
    const url = publicRoute ? `https://www.santabiblia.cloud${path}` : pathname === initialPath ? initialUrl : null
    if (originalCanonical && url) {
      originalCanonical.href = url
      document.head.append(originalCanonical)
    } else originalCanonical?.remove()
  }, [pathname, t])
  return null
}

function redactAnalyticsQuery(event) {
  return {
    ...event,
    url: typeof event.url === 'string' ? event.url.split('?')[0] : event.url,
  }
}

export default function App() {
  return (
    <>
      <AppProviders>
        <BrowserRouter future={{ v7_relativeSplatPath: true, v7_startTransition: true }}>
          <PageTitle />
          <AppRoutes />
        </BrowserRouter>
      </AppProviders>
      <Analytics beforeSend={redactAnalyticsQuery} />
      <SpeedInsights />
    </>
  )
}
