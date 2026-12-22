const DAY_IN_MS = 86_400_000

export const RPSP_2026_TOTAL_DAYS = 365

// Reavivados por su Palabra continues canonically from 1 Samuel 24 on
// 1 January 2026 through Psalm 146 on 31 December 2026.
const sequence2026 = Object.freeze([
  { book: 9, from: 24, to: 31 },
  { book: 10, from: 1, to: 24 },
  { book: 11, from: 1, to: 22 },
  { book: 12, from: 1, to: 25 },
  { book: 13, from: 1, to: 29 },
  { book: 14, from: 1, to: 36 },
  { book: 15, from: 1, to: 10 },
  { book: 16, from: 1, to: 13 },
  { book: 17, from: 1, to: 10 },
  { book: 18, from: 1, to: 42 },
  { book: 19, from: 1, to: 146 },
])

// 2027 starts with Psalm 147 on Jan 1. The canonical continuation is
// cross-checked with the organizer's Jan 5 (Prov 1), May 2 (Jer 1)
// and Oct 15 (Zech 1) readings. Ends Dec 31 with Luke 16.
// https://www.revivalandreformation.org/?id=871
// https://www.revivalandreformation.org/bhp/en/bible/jer/1
// https://www.revivalandreformation.org/bhp/en/bible/zec/1
const sequence2027 = Object.freeze([
  { book: 19, from: 147, to: 150 },
  ...[
    [20, 31], [21, 12], [22, 8], [23, 66], [24, 52], [25, 5],
    [26, 48], [27, 12], [28, 14], [29, 3], [30, 9], [31, 1],
    [32, 4], [33, 7], [34, 3], [35, 3], [36, 3], [37, 2],
    [38, 14], [39, 4], [40, 28], [41, 16], [42, 16],
  ].map(([book, to]) => ({ book, from: 1, to })),
])

const sequences = Object.freeze({ 2026: sequence2026, 2027: sequence2027 })
export const RPSP_FIRST_YEAR = 2026
export const RPSP_LAST_YEAR = 2027

function daysInYear(year) {
  return (Date.UTC(year + 1, 0, 1) - Date.UTC(year, 0, 1)) / DAY_IN_MS
}

function calendarStamp(date) {
  return Date.UTC(date.getFullYear(), date.getMonth(), date.getDate())
}

const planStartStamp = Date.UTC(RPSP_FIRST_YEAR, 0, 1)
const planEndStamp = Date.UTC(RPSP_LAST_YEAR, 11, 31)

export function getRpspReadingByDay(day, year = RPSP_FIRST_YEAR) {
  const sequence = sequences[year]
  if (!Number.isInteger(year) || !sequence || !Number.isInteger(day) || day < 1 || day > daysInYear(year)) return null

  let remaining = day - 1
  for (const block of sequence) {
    const chapters = block.to - block.from + 1
    if (remaining < chapters) {
      const chapter = block.from + remaining
      return {
        book: block.book,
        chapter,
        day,
        total: daysInYear(year),
        date: new Date(year, 0, day, 12),
      }
    }
    remaining -= chapters
  }

  return null
}

export function getRpspReading(date = new Date()) {
  if (!(date instanceof Date) || Number.isNaN(date.getTime())) return null
  const stamp = calendarStamp(date)
  if (stamp < planStartStamp || stamp > planEndStamp) return null
  const year = date.getFullYear()
  const day = Math.floor((stamp - Date.UTC(year, 0, 1)) / DAY_IN_MS) + 1
  return getRpspReadingByDay(day, year)
}

export function getRpspPlanState(date = new Date()) {
  const reading = getRpspReading(date)
  if (reading) return { status: 'active', reading }

  if (calendarStamp(date) < planStartStamp) {
    return { status: 'upcoming', reading: getRpspReadingByDay(1) }
  }

  return { status: 'completed', reading: getRpspReadingByDay(daysInYear(RPSP_LAST_YEAR), RPSP_LAST_YEAR) }
}

export function getRpspReadingWindow(day, count = 7, year = RPSP_FIRST_YEAR) {
  if (!Number.isInteger(year) || !sequences[year] || !Number.isInteger(day) || !Number.isInteger(count) || count < 1) return []
  const firstDay = Math.min(Math.max(day, 1), daysInYear(year))
  const last = Math.min(count, (planEndStamp - Date.UTC(year, 0, firstDay)) / DAY_IN_MS + 1)
  return Array.from({ length: last }, (_, index) => getRpspReading(new Date(year, 0, firstDay + index, 12))).filter(Boolean)
}
