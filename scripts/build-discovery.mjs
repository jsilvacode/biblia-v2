import assert from 'node:assert/strict'
import { buildCard } from './discovery-cards.mjs'
import { bibleBooks, getBookRouteSlug } from '../src/features/bible/catalog.js'
import { loadLocalChapter } from '../api/_lib/shareCorpus.js'
import { resolveThematicReference } from '../src/features/topics/topicReference.js'
import { relatedGuides } from '../src/features/topics/relatedGuides.js'
import topics from '../src/features/topics/data/topics.es.json' with { type: 'json' }
import { previews } from '../src/content/la-fe-de-jesus/previews.js'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { createAppShareMetadata, injectShareMetadata, loadVerseShareMetadata } from '../api/_lib/shareMetadata.js'
import manifest from '../src/content/la-fe-de-jesus/manifest.json' with { type: 'json' }
import catalog from '../src/features/beliefs/beliefs.es.json' with { type: 'json' }

const origin = 'https://www.santabiblia.cloud'
const course = '/fe-de-jesus'
const template = await readFile('dist/index.html', 'utf8')
assert(template.includes('<div id="root"></div>'), 'Run vite build before generating discovery pages')
const esc = text => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;')
const link = (path, title) => `<a href="${esc(path)}">${esc(title)}</a>`
const paths = new Set()
await mkdir('dist/discovery', { recursive: true })
// Vercel serves the physical root index before rewrites. Preserve a neutral
// template for the SPA fallback and the dynamic verse and daily share cards.
await mkdir('dist/app', { recursive: true })
await writeFile('dist/app/index.html', template.replace(/<link rel="canonical"[^>]*>/, ''))

async function publish(path, file, title, description, body, details = {}) {
  assert(!paths.has(path), `Duplicate URL: ${path}`)
  paths.add(path)
  const canonicalUrl = origin + path
  const schema = JSON.stringify({
    '@context': 'https://schema.org', '@type': 'WebPage', url: canonicalUrl,
    name: title, description, inLanguage: 'es', ...details,
  }).replaceAll('<', '\\u003c')
  const html = injectShareMetadata(template, {
    ...createAppShareMetadata(origin), ...await buildCard(file, title), title, description, canonicalUrl,
  }).replace('</head>', () => `<script id="discovery" type="application/ld+json">${schema}</script></head>`)
    .replace('<div id="root"></div>', () => `<div id="root"><main>${body}</main></div>`)
  assert(html.includes('<main>') && html.includes(`rel="canonical" href="${canonicalUrl}"`))
  await writeFile(path === '/' ? 'dist/index.html' : `dist/discovery/${file}.html`, html)
}

const bookPath = book => `/biblia/${getBookRouteSlug(book)}`
const chapterPath = ({ book, chapterStart }) => `${bookPath(bibleBooks[book - 1])}/${chapterStart}`
const guides = topics.categories.flatMap(category => category.situations.map(item => ({
  ...item, path: `/topics/${category.id}/${item.id}`,
  readings: [item.central, ...item.companions].map(label => {
    const reference = resolveThematicReference(label)
    assert(reference, label)
    const chapter = chapterPath(reference)
    return { label, chapter, path: reference.verseStart ? `${chapter}/${reference.verseStart}` : chapter }
  }),
})))
await publish('/biblia', 'bible', 'Los 66 libros de la Biblia | Santa Biblia',
  'Busca un libro del Antiguo o del Nuevo Testamento y elige un capítulo para leerlo en línea.',
  `<h1>Libros de la Biblia</h1>${['OT', 'NT'].map(testament =>
    `<h2>${testament === 'OT' ? 'Antiguo' : 'Nuevo'} Testamento</h2><ul>${bibleBooks
      .filter(book => book.testament === testament)
      .map(book => `<li>${link(bookPath(book), book.name)}</li>`).join('')}</ul>`).join('')}`,
  { '@type': 'CollectionPage' })
for (const book of bibleBooks) {
  const testament = `${book.testament === 'OT' ? 'Antiguo' : 'Nuevo'} Testamento`
  const chapters = Array.from({ length: book.chapters }, (_, index) => index + 1)
  const count = book.chapters === 1 ? '1 capítulo' : `${book.chapters} capítulos`
  await publish(bookPath(book), `book-${getBookRouteSlug(book)}`, `${book.name} | ${count} de la Biblia`,
    `Lee ${book.name} en línea. Consulta el índice de ${count} de este libro del ${testament}.`,
    `<nav>${link('/biblia', 'Libros de la Biblia')}</nav><h1>${esc(book.name)}</h1><p>${testament} · ${count}</p>
    <ol>${chapters.map(n => `<li>${link(`${bookPath(book)}/${n}`, `${book.name} ${n}`)}</li>`).join('')}</ol>`,
    { '@type': 'CollectionPage', isPartOf: origin + '/biblia' })
  for (const chapter of chapters) {
    const path = `${bookPath(book)}/${chapter}`
    const verses = await loadLocalChapter({ book, chapter, version: { id: 'nbla' } })
    const heading = `${book.name} ${chapter}`
    const outline = verses.filter((_, index) => index % 5 === 0)
      .map(row => `<li>${link(`${path}/${row.verse}`, `${heading}:${row.verse}`)}</li>`)
    const recommendations = relatedGuides(book.id, chapter).map(guide => link(guide.path, guide.title))
    const description = `Lee ${heading} en línea. Explora sus ${verses.length} versículos en NBLA y consulta los capítulos de ${book.name}.`
    const neighbors = [chapter - 1, chapter + 1].filter(n => chapters.includes(n))
    await publish(path, `chapter-${getBookRouteSlug(book)}-${chapter}`, `${heading} | Santa Biblia`, description,
      `<nav>${link('/biblia', 'Biblia')} · ${link(bookPath(book), book.name)}</nav><h1>${esc(heading)}</h1>
      <p>Índice de lectura · Nueva Biblia de las Américas (NBLA) · ${verses.length} versículos</p>
      <h2>Ir al versículo</h2><ul>${outline.join('')}</ul>
      ${recommendations.length ? `<h2>Guías de lectura</h2>${recommendations.join(' · ')}` : ''}
      <nav>${neighbors.map(n => link(`${bookPath(book)}/${n}`, `${book.name} ${n}`)).join(' · ')}</nav>`,
      { isPartOf: origin + bookPath(book), position: chapter })
  }
}

const featured = []
for (const [book, chapter, verse] of [['1-juan', 5, 14], ['juan', 3, 16], ['salmos', 119, 105]]) {
  const metadata = await loadVerseShareMetadata({ origin, query: { book, chapter, verse, v: 'nbla' }, loadChapter: loadLocalChapter })
  const path = metadata.canonicalUrl.slice(origin.length)
  paths.add(path)
  featured.push(link(path, metadata.reference))
}
const daily = [
  ['/reavivados', 'reading', 'Reavivados por su Palabra', 'Lee el capítulo bíblico de hoy y escucha la reflexión en audio de Reavivados por su Palabra.'],
  ['/este-dia-con-dios', 'video', 'Este Día con Dios', 'Encuentra la reflexión de hoy en video y comparte la cápsula de Este Día con Dios.'],
]
const dailyLinks = daily.map(([path, , title]) => link(path, title)).join(' · ')
for (const [path, file, title, description] of daily) {
  const other = daily.find(row => row[0] !== path)
  await publish(path, file, `${title} de hoy | Santa Biblia`, description,
    `<h1>${title}</h1><p>${description}</p><nav>${link(other[0], other[2])} · ${link('/biblia', 'Leer la Biblia')}</nav>`)
}
await publish('/topics', 'topics', 'Qué leer en la Biblia según tu situación | Santa Biblia',
  'Encuentra lecturas bíblicas sobre el miedo, la paz, la familia, la fe y otras situaciones cotidianas.',
  `<h1>Qué leer en la Biblia</h1>${topics.categories.map(category =>
    `<h2>${esc(category.title)}</h2><ul>${category.situations.map(item =>
      `<li>${link(`/topics/${category.id}/${item.id}`, item.title)}</li>`).join('')}</ul>`).join('')}`,
  { '@type': 'CollectionPage' })
for (const guide of guides) {
  const question = `¿Qué leer en la Biblia cuando ${guide.title.toLowerCase()}?`
  const answer = `Empieza por ${guide.central}. Otras lecturas: ${guide.companions.join('; ')}.`
  const [first, ...others] = guide.readings
  const filename = guide.path.split('/').slice(2).join('-')
  assert.match(filename, /^[a-z0-9-]+$/)
  await publish(guide.path, `topic-${filename}`, `${guide.title} | Lecturas bíblicas`, `${guide.title}. ${answer}`,
    `<nav>${link('/topics', 'Guía temática')}</nav><h1>${esc(question)}</h1>
    <p>Empieza por ${link(first.path, first.label)}. Otras lecturas: ${others.map(row => link(row.path, row.label)).join('; ')}.</p>
    <p>${dailyLinks}</p>`,
    { citation: guide.readings.map(row => row.label), mainEntity: { '@type': 'Question', name: question,
      acceptedAnswer: { '@type': 'Answer', text: answer } } })
}
const intro = `Estudia la Biblia con ${manifest.length} lecciones de La Fe de Jesús. Explora preguntas, referencias bíblicas y ejercicios para repasar lo aprendido.`
await publish('/', 'home', 'Santa Biblia online | Lectura y estudios bíblicos',
  'Lee la Biblia, consulta pasajes y estudia con el curso La Fe de Jesús en español.',
  `<h1>Santa Biblia</h1>${link('/biblia', 'Leer la Biblia')}<h2>${link(course, 'La Fe de Jesús')}</h2><p>${intro}</p>
  <h2>${link('/creencias', '28 creencias fundamentales de los adventistas')}</h2>
  <h2>Versículos para leer</h2>${featured.join(' · ')}
  <h2>${link('/topics', 'Qué leer en la Biblia')}</h2><nav>${dailyLinks}</nav>`,
  { '@type': 'WebSite', author: { '@type': 'Person', name: 'Julio Silva' } })
const credit = 'Iglesia Adventista del Séptimo Día · División Sudamericana'
const beliefsIntro = 'Explora las 28 creencias fundamentales de la Iglesia Adventista del Séptimo Día con sus referencias bíblicas y declaraciones oficiales en español.'
await publish('/creencias', 'beliefs', '28 creencias fundamentales de los adventistas | Santa Biblia', beliefsIntro,
  `<h1>28 creencias fundamentales de los adventistas</h1><p>${beliefsIntro}</p><ol>${catalog.beliefs.map(item =>
    `<li>${link(`/creencias/${item.slug}`, item.title)}</li>`).join('')}</ol>
    <footer>Fuente: ${link(catalog.sources.find(source => source.id === 'dsa-current-web').url, credit)}</footer>`,
  { '@type': 'CollectionPage' })
for (const belief of catalog.beliefs) {
  assert.match(belief.slug, /^[a-z0-9-]+$/)
  const source = belief.source.officialSpanishWebUrl
  assert.equal(new URL(source).origin, 'https://institucional.adventistas.org')
  const heading = `Creencia adventista ${belief.number}: ${belief.title}`
  await publish(`/creencias/${belief.slug}`, `belief-${belief.slug}`, `${belief.title} | Creencia adventista ${belief.number}`,
    `${heading}. Lee la declaración de la Iglesia Adventista del Séptimo Día y consulta su fundamento bíblico.`,
    `<nav>${link('/creencias', '28 creencias fundamentales')}</nav><h1>${esc(heading)}</h1>
    <blockquote cite="${esc(source)}">${belief.paragraphs.map(text => `<p>${esc(text)}</p>`).join('')}</blockquote>
    <p>Fuente: ${link(source, credit)}</p><h2>Referencias bíblicas</h2><p>${esc(belief.referenceText)}</p>`,
    { '@type': 'Article', headline: heading, citation: source, author: { '@type': 'Organization', name: 'Iglesia Adventista del Séptimo Día' } })
}
await publish(course, 'course', 'La Fe de Jesús | Curso bíblico en español', intro,
  `<h1>La Fe de Jesús</h1><p>${intro}</p><ol>${manifest.map(item =>
    `<li>${link(`${course}/${item.slug}`, item.title)}</li>`).join('')}</ol>`)
for (const item of manifest) {
  assert.match(item.slug, /^[a-z0-9-]+$/)
  const file = `${String(item.id).padStart(2, '0')}-${item.slug}.json`
  const lesson = JSON.parse(await readFile(`src/content/la-fe-de-jesus/generated/${file}`, 'utf8'))
  assert.equal(lesson.slug, item.slug)
  const [question, answer, reference] = previews[item.id]
  assert(lesson.sections.some(section => section.questions.some(q => q.references.includes(reference))), reference)
  await publish(`${course}/${item.slug}`, `lesson-${item.slug}`, `${lesson.title} | La Fe de Jesús`, lesson.summary,
    `${link(course, 'La Fe de Jesús')}<h1>${esc(lesson.title)}</h1><p>${esc(lesson.summary)}</p>
    <h2>${esc(question)}</h2><p>${esc(answer)} <cite>${link(chapterPath(resolveThematicReference(reference)), reference)}</cite></p>
    <p>Las lecciones se desbloquean en orden. ${link(course, 'Ir al curso')}</p>
    <footer>Adaptación de ${link(lesson.sourceUrl, 'La Fe de Jesús')} de Carlos E. Aeschlimann H. · ${link('https://creativecommons.org/licenses/by/4.0/', 'CC BY 4.0')}</footer>`, {
      '@type': 'LearningResource', isPartOf: { '@type': 'Course', name: 'La Fe de Jesús', url: origin + course },
      isBasedOn: lesson.sourceUrl, citation: reference,
      mainEntity: { '@type': 'Question', name: question, acceptedAnswer: { '@type': 'Answer', text: answer } },
    })
}
await writeFile('dist/sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${Array.from(paths, path => `  <url><loc>${origin}${path}</loc></url>`).join('\n')}
</urlset>\n`)
console.log(`Generated ${paths.size} pages and sitemap.xml`)
