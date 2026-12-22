import assert from 'node:assert/strict'
import { bibleBooks, getBookRouteSlug } from '../src/features/bible/catalog.js'
import { readFile } from 'node:fs/promises'
import { JSDOM } from 'jsdom'
import sharp from 'sharp'
import manifest from '../src/content/la-fe-de-jesus/manifest.json' with { type: 'json' }
import catalog from '../src/features/beliefs/beliefs.es.json' with { type: 'json' }
import topics from '../src/features/topics/data/topics.es.json' with { type: 'json' }
import { createAppShareMetadata } from '../api/_lib/shareMetadata.js'

const read = path => readFile(`dist/${path}`, 'utf8')
const origin = 'https://www.santabiblia.cloud'
const xml = new JSDOM(await read('sitemap.xml'), { contentType: 'text/xml' }).window.document
const locations = [...xml.querySelectorAll('url > loc')].map(node => node.textContent)
const chapters = bibleBooks.reduce((total, book) => total + book.chapters, 0)
assert.equal(chapters, 1189)
const featured = ['/biblia/1-juan/5/14?v=nbla', '/biblia/juan/3/16?v=nbla', '/biblia/salmos/119/105?v=nbla']
assert.equal(locations.length, manifest.length + catalog.beliefs.length + 7 + bibleBooks.length + chapters + featured.length + topics.totalSituations)
assert.equal(new Set(locations).size, locations.length)
assert((await read('robots.txt')).includes(`Sitemap: ${origin}/sitemap.xml`))
const titles = new Set()
const images = new Map()
for (const url of locations) {
  const path = new URL(url).pathname
  if (featured.includes(url.slice(origin.length))) {
    assert(locations.includes(origin + path.slice(0, path.lastIndexOf('/'))))
    continue
  }
  const slug = path.split('/').pop()
  const chapter = path.match(/^\/biblia\/([^/]+)\/(\d+)$/)
  if (chapter) {
    const [, bookSlug, number] = chapter
    const book = bibleBooks.find(item => getBookRouteSlug(item) === bookSlug)
    assert(book && Number(number) >= 1 && Number(number) <= book.chapters)
    const html = await read(`discovery/chapter-${bookSlug}-${number}.html`)
    assert(html.includes(`<h1>${book.name} ${number}</h1>`), path)
    assert(html.includes(`rel="canonical" href="${url}"`))
    assert(html.includes(`href="/biblia/${bookSlug}"`))
    assert(html.includes(`property="og:title" content="${book.name} ${number} | Santa Biblia"`))
    assert(html.includes(`property="og:image" content="${images.get(`book-${bookSlug}`)}"`))
    titles.add(`${book.name} ${number} | Santa Biblia`)
    continue
  }
  const indexes = { '/': 'home', '/fe-de-jesus': 'course', '/creencias': 'beliefs', '/biblia': 'bible',
    '/topics': 'topics', '/reavivados': 'reading', '/este-dia-con-dios': 'video' }
  const prefix = { biblia: 'book', creencias: 'belief', 'fe-de-jesus': 'lesson' }
  const file = path.startsWith('/topics/') ? `topic-${path.split('/').slice(2).join('-')}` : indexes[path] ?? `${prefix[path.split('/')[1]]}-${slug}`
  const dom = new JSDOM(await read(path === '/' ? 'index.html' : `discovery/${file}.html`), { url })
  const doc = dom.window.document
  assert.equal(doc.querySelectorAll('link[rel=canonical]').length, 1)
  assert.equal(doc.querySelector('link[rel=canonical]').href, url)
  assert.equal(doc.querySelectorAll('h1').length, 1)
  assert(doc.title && !titles.has(doc.title))
  titles.add(doc.title)
  const data = JSON.parse(doc.querySelector('#discovery').textContent)
  assert.equal(data.url, url)
  assert.equal(data.name, doc.title)
  const image = doc.querySelector('[property="og:image"]').content
  if (file === 'home') assert.equal(image, createAppShareMetadata(origin).imageUrl)
  else {
    assert(image.startsWith(`${origin}/discovery/${file}-`))
    const info = await sharp(`dist${new URL(image).pathname}`).metadata()
    assert.deepEqual([info.format, info.width, info.height], ['jpeg', 1200, 630])
    images.set(file, image)
  }
  for (const [key, value] of Object.entries({ title: doc.title, description: data.description, image })) {
    assert.equal(doc.querySelector(`[property="og:${key}"]`).content, value)
    assert.equal(doc.querySelector(`[name="twitter:${key}"]`).content, value)
  }
  assert.equal(new URL(doc.querySelector('[property="og:url"]').content).pathname, path)
  if (file === 'topics') {
    assert.equal(doc.querySelectorAll('li a').length, topics.totalSituations)
    for (const a of doc.querySelectorAll('li a')) assert(locations.includes(a.href))
  } else if (file.startsWith('topic-')) {
    assert.equal(doc.querySelector('h1').textContent, data.mainEntity.name)
    assert.equal(doc.querySelector('p').textContent, data.mainEntity.acceptedAnswer.text)
    assert.equal(doc.querySelectorAll('p:first-of-type a').length, data.citation.length)
  } else if (file === 'bible') {
    for (const book of bibleBooks) assert(doc.querySelector(`a[href="/biblia/${getBookRouteSlug(book)}"]`))
  } else if (file.startsWith('book-')) {
    const book = bibleBooks.find(item => getBookRouteSlug(item) === slug)
    assert.equal(doc.querySelectorAll('ol a').length, book.chapters)
    for (const a of doc.querySelectorAll('ol a')) assert(locations.includes(a.href))
  } else if (file === 'beliefs') {
    for (const item of catalog.beliefs) assert(doc.querySelector(`a[href="/creencias/${item.slug}"]`))
  } else if (file.startsWith('belief-')) {
    const item = catalog.beliefs.find(entry => entry.slug === slug)
    assert.equal(data.citation, item.source.officialSpanishWebUrl)
    assert(doc.querySelector(`a[href="${data.citation}"]`).textContent.includes('División Sudamericana'))
    assert.deepEqual([...doc.querySelectorAll('blockquote p')].map(p => p.textContent), item.paragraphs)
  } else if (file === 'course') {
    for (const item of manifest) assert(doc.querySelector(`a[href="/fe-de-jesus/${item.slug}"]`))
  } else if (file.startsWith('lesson-')) {
    assert(manifest.some(item => item.slug === slug))
    assert.equal(doc.querySelector('h2').textContent, data.mainEntity.name)
    assert(doc.body.textContent.includes(data.mainEntity.acceptedAnswer.text))
    assert.equal(doc.querySelector('cite').textContent, data.citation)
    assert(!doc.body.textContent.includes('correctOptionId'))
  }
  dom.window.close()
}
assert.equal(titles.size + featured.length, locations.length)
console.log(`Verified ${titles.size} static pages and ${featured.length} verse URLs.`)
