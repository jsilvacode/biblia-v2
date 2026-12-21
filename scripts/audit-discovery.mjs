import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { JSDOM } from 'jsdom'
import manifest from '../src/content/la-fe-de-jesus/manifest.json' with { type: 'json' }
import catalog from '../src/features/beliefs/beliefs.es.json' with { type: 'json' }
import { createAppShareMetadata } from '../api/_lib/shareMetadata.js'

const read = path => readFile(`dist/${path}`, 'utf8')
const origin = 'https://www.santabiblia.cloud'
const xml = new JSDOM(await read('sitemap.xml'), { contentType: 'text/xml' }).window.document
const locations = [...xml.querySelectorAll('url > loc')].map(node => node.textContent)
assert.equal(locations.length, manifest.length + catalog.beliefs.length + 3)
assert.equal(new Set(locations).size, locations.length)
assert((await read('robots.txt')).includes(`Sitemap: ${origin}/sitemap.xml`))
const titles = new Set()
for (const url of locations) {
  const path = new URL(url).pathname
  const slug = path.split('/').pop()
  const indexes = { '/': 'home', '/fe-de-jesus': 'course', '/creencias': 'beliefs' }
  const file = indexes[path] ?? (path.startsWith('/creencias/') ? `belief-${slug}` : `lesson-${slug}`)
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
  for (const [key, value] of Object.entries({ title: doc.title, description: data.description, image: createAppShareMetadata(origin).imageUrl })) {
    assert.equal(doc.querySelector(`[property="og:${key}"]`).content, value)
    assert.equal(doc.querySelector(`[name="twitter:${key}"]`).content, value)
  }
  assert.equal(new URL(doc.querySelector('[property="og:url"]').content).pathname, path)
  if (file === 'beliefs') {
    for (const item of catalog.beliefs) assert(doc.querySelector(`a[href="/creencias/${item.slug}"]`))
  } else if (file.startsWith('belief-')) {
    const item = catalog.beliefs.find(entry => entry.slug === slug)
    assert.equal(data.citation, item.source.officialSpanishWebUrl)
    assert(doc.querySelector(`a[href="${data.citation}"]`).textContent.includes('División Sudamericana'))
    assert.deepEqual([...doc.querySelectorAll('blockquote p')].map(p => p.textContent), item.paragraphs)
  } else if (file === 'course') {
    for (const item of manifest) assert(doc.querySelector(`a[href="/fe-de-jesus/${item.slug}"]`))
  } else if (file !== 'home') {
    assert(manifest.some(item => item.slug === slug))
    assert.equal(doc.querySelector('h2').textContent, data.mainEntity.name)
    assert(doc.body.textContent.includes(data.mainEntity.acceptedAnswer.text))
    assert.equal(doc.querySelector('cite').textContent, data.citation)
    assert(!doc.body.textContent.includes('correctOptionId'))
  }
  dom.window.close()
}
console.log(`Verified discovery and social metadata for ${titles.size} pages.`)
