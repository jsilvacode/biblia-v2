import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { ImageResponse } from '@vercel/og'
import sharp from 'sharp'
import { createCard } from '../api/og-card.js'

const background = await readFile('public/assets/social/verse-card-background.jpg')
const image = background.buffer.slice(background.byteOffset, background.byteOffset + background.byteLength)
const cards = new Map()
const cache = '.cache/discovery-cards'
await mkdir(cache, { recursive: true })
const renderer = createHash('sha256').update(background).update(await readFile('api/og-card.js'))
  .update(await readFile('package-lock.json')).update(await readFile(new URL(import.meta.url))).digest('hex')

async function render(title) {
  const key = createHash('sha256').update(renderer).update(title).digest('hex')
  const filename = `${cache}/${key}.jpg`
  try {
    return await readFile(filename)
  } catch (error) {
    if (error.code !== 'ENOENT') throw error
  }
  const [text, citation = 'Santa Biblia'] = title.split(' | ')
  const card = createCard({ type: 'guide', text, citation }, image)
  const response = new ImageResponse(card, { width: 1200, height: 630 })
  const bytes = await sharp(Buffer.from(await response.arrayBuffer())).jpeg({ quality: 80 }).toBuffer()
  await writeFile(filename, bytes)
  return bytes
}

export async function buildCard(file, title) {
  if (file === 'home') return {}
  if (file.startsWith('chapter-')) return cards.get(file.replace(/^chapter-/, 'book-').replace(/-\d+$/, ''))
  const bytes = await render(title)
  const revision = createHash('sha256').update(bytes).digest('hex').slice(0, 12)
  const path = `/discovery/${file}-${revision}.jpg`
  await writeFile(`dist${path}`, bytes)
  const metadata = { imageUrl: `https://www.santabiblia.cloud${path}`, imageAlt: title }
  cards.set(file, metadata)
  return metadata
}
