import assert from 'node:assert/strict'
import { previews } from '../src/content/la-fe-de-jesus/previews.js'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { createAppShareMetadata, injectShareMetadata } from '../api/_lib/shareMetadata.js'
import manifest from '../src/content/la-fe-de-jesus/manifest.json' with { type: 'json' }
import catalog from '../src/features/beliefs/beliefs.es.json' with { type: 'json' }

const origin = 'https://www.santabiblia.cloud'
const course = '/fe-de-jesus'
const template = await readFile('dist/index.html', 'utf8')
const esc = text => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;')
const link = (path, title) => `<a href="${esc(path)}">${esc(title)}</a>`
const paths = new Set()
await mkdir('dist/discovery', { recursive: true })
// Vercel serves the physical root index before rewrites. Preserve a neutral
// template for the SPA fallback and the dynamic verse and daily share cards.
await mkdir('dist/app', { recursive: true })
await writeFile('dist/app/index.html', template)

async function publish(path, file, title, description, body, details = {}) {
  assert(!paths.has(path), `Duplicate URL: ${path}`)
  paths.add(path)
  const canonicalUrl = origin + path
  const schema = JSON.stringify({
    '@context': 'https://schema.org', '@type': 'WebPage', url: canonicalUrl,
    name: title, description, inLanguage: 'es', ...details,
  }).replaceAll('<', '\\u003c')
  const html = injectShareMetadata(template, {
    ...createAppShareMetadata(origin), title, description, canonicalUrl,
  }).replace('</head>', () => `<script id="discovery" type="application/ld+json">${schema}</script></head>`)
    .replace('<div id="root"></div>', () => `<div id="root"><main>${body}</main></div>`)
  assert(html.includes('<main>') && html.includes(`rel="canonical" href="${canonicalUrl}"`))
  await writeFile(path === '/' ? 'dist/index.html' : `dist/discovery/${file}.html`, html)
}

const intro = `Estudia la Biblia con ${manifest.length} lecciones de La Fe de Jesús. Explora preguntas, referencias bíblicas y ejercicios para repasar lo aprendido.`
await publish('/', 'home', 'Santa Biblia online | Lectura y estudios bíblicos',
  'Lee la Biblia, consulta pasajes y estudia con el curso La Fe de Jesús en español.',
  `<h1>Santa Biblia</h1>${link('/biblia', 'Leer la Biblia')}<h2>${link(course, 'La Fe de Jesús')}</h2><p>${intro}</p>
  <h2>${link('/creencias', '28 creencias fundamentales de los adventistas')}</h2>`)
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
    <h2>${esc(question)}</h2><p>${esc(answer)} <cite>${esc(reference)}</cite></p>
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
