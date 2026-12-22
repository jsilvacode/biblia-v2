import { getBookBySlug, getBookRouteSlug, getVersion } from '../features/bible/catalog.js'
import { normalizeVideoDate } from '../features/daily-video/dailyVideoModel.js'
import manifest from '../content/la-fe-de-jesus/manifest.json' with { type: 'json' }

const titles = {
  '/': 'Santa Biblia online | Lectura y estudios bíblicos',
  '/biblia': 'Los 66 libros de la Biblia | Santa Biblia',
  '/creencias': '28 creencias fundamentales de los adventistas | Santa Biblia',
  '/fe-de-jesus': 'La Fe de Jesús | Curso bíblico en español',
  '/reavivados': 'Reavivados por su Palabra de hoy | Santa Biblia',
  '/este-dia-con-dios': 'Este Día con Dios de hoy | Santa Biblia',
  '/topics': 'Qué leer en la Biblia según tu situación | Santa Biblia',
}

export async function getPageIdentity(pathname, search) {
  const path = pathname.replace(/\/$/, '') || '/'
  const params = new URLSearchParams(search)
  if (path === '/topics' || path.startsWith('/topics/')) {
    const category = params.get('category') || path.split('/')[2]
    const situation = params.get('situation') || path.split('/')[3]
    if (situation) {
      const { default: topics } = await import('../features/topics/data/topics.es.json')
      const item = topics.categories.find(entry => entry.id === category)?.situations.find(row => row.id === situation)
      return item && { path: `/topics/${category}/${item.id}`, title: `${item.title} | Lecturas bíblicas` }
    }
  }
  if (titles[path]) return { path, title: titles[path] }
  const [, section, slug, chapter, verse] = path.split('/')
  if (section === 'fe-de-jesus') {
    const item = manifest.find(row => row.slug === slug)
    return item && { path, title: `${item.title} | La Fe de Jesús` }
  }
  if (section === 'creencias') {
    const { default: catalog } = await import('../features/beliefs/beliefs.es.json')
    const item = catalog.beliefs.find(row => row.slug === slug)
    return item && { path, title: `${item.title} | Creencia adventista ${item.number}` }
  }
  if (['reavivados', 'este-dia-con-dios'].includes(section) && normalizeVideoDate(slug)) {
    return { path, title: `${section === 'reavivados' ? 'Reavivados por su Palabra' : 'Este Día con Dios'} · ${slug}` }
  }
  if (section !== 'biblia') return null
  const book = getBookBySlug(slug)
  if (!book) return null
  const base = `/biblia/${getBookRouteSlug(book)}`
  if (!chapter) return { path: base, title: `${book.name} | ${book.chapters === 1 ? '1 capítulo' : `${book.chapters} capítulos`} de la Biblia` }
  if (!/^[1-9]\d*$/.test(chapter) || Number(chapter) > book.chapters) return null
  if (!verse) return { path: `${base}/${chapter}`, title: `${book.name} ${chapter} | Santa Biblia` }
  if (!/^[1-9]\d{0,2}$/.test(verse)) return null
  const query = new URLSearchParams({ v: getVersion(params.get('v')).id })
  const end = Number(params.get('end'))
  if (Number.isInteger(end) && end > Number(verse) && end - Number(verse) < 12) query.set('end', String(end))
  if (['en', 'pt-BR'].includes(params.get('lang'))) query.set('lang', params.get('lang'))
  const range = query.has('end') ? `-${end}` : ''
  return { path: `${base}/${chapter}/${verse}?${query}`, title: `${book.name} ${chapter}:${verse}${range} | Santa Biblia` }
}
