import library from './data/topics.es.json' with { type: 'json' }
import { resolveThematicReference } from './topicReference.js'

const byChapter = new Map()
for (const category of library.categories) {
  for (const item of category.situations) {
    const guide = { path: `/topics/${category.id}/${item.id}`, title: item.title }
    for (const label of [item.central, ...item.companions]) {
      const reference = resolveThematicReference(label)
      if (!reference) continue
      for (let n = reference.chapterStart; n <= reference.chapterEnd; n++) {
        const key = `${reference.book}:${n}`
        if (!byChapter.has(key)) byChapter.set(key, new Set())
        byChapter.get(key).add(guide)
      }
    }
  }
}

export function relatedGuides(book, chapter) {
  return [...(byChapter.get(`${book}:${chapter}`) ?? [])].slice(0, 3)
}
