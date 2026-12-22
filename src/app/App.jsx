import { useEffect } from 'react'
import { BrowserRouter, useLocation } from 'react-router-dom'
import { useI18n } from '../i18n'
import { getPageIdentity } from './discovery'
import { redactAnalyticsQuery } from './campaigns'
import { Analytics } from '@vercel/analytics/react'
import { SpeedInsights } from '@vercel/speed-insights/react'
import { AppProviders } from './AppProviders'
import { AppRoutes } from './routes'

const initialPath = window.location.pathname + window.location.search
const initialTitle = document.title
const originalCanonical = document.querySelector('link[rel="canonical"]') ?? document.createElement('link')
originalCanonical.rel = 'canonical'
const schema = document.getElementById('discovery')

function PageTitle() {
  const { pathname, search } = useLocation()
  const { t } = useI18n()
  useEffect(() => {
    let active = true
    const original = pathname + search === initialPath
    if (schema && original && !search.includes('situation=')) document.head.append(schema)
    else schema?.remove()
    function apply(page) {
      if (!active) return
      document.title = original && initialTitle !== 'Santa Biblia' && !search.includes('situation=')
        ? initialTitle : page?.title || t('app.name')
      if (originalCanonical && page) {
        originalCanonical.href = `https://www.santabiblia.cloud${page.path}`
        document.head.append(originalCanonical)
      } else originalCanonical?.remove()
    }
    getPageIdentity(pathname, search).then(apply, () => apply(null))
    return () => { active = false }
  }, [pathname, search, t])
  return null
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
