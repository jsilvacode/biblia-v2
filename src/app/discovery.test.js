import { describe, expect, it } from 'vitest'
import { getPageIdentity } from './discovery'

describe('public page identity', () => {
  it.each([
    ['/biblia/1juan', '', '/biblia/1-juan'],
    ['/biblia/juan/3/', '?v=kjv', '/biblia/juan/3'],
    ['/biblia/juan/3/16', '?share=12&end=17&lang=en&v=kjv&utm_source=facebook', '/biblia/juan/3/16?v=kjv&end=17&lang=en'],
    ['/biblia/juan/3/16', '', '/biblia/juan/3/16?v=nbla'],
    ['/topics', '?category=temor-ansiedad-y-paz&situation=tengo-miedo', '/topics/temor-ansiedad-y-paz/tengo-miedo'],
    ['/creencias/el-sabado', '', '/creencias/el-sabado'],
    ['/este-dia-con-dios/2026-12-19', '', '/este-dia-con-dios/2026-12-19'],
  ])('%s has a stable canonical path', async (path, query, expected) => {
    expect(await getPageIdentity(path, query)).toMatchObject({ path: expected, title: expect.any(String) })
  })
  it.each(['/search', '/saved', '/biblia/juan/22', '/creencias/no-existe', '/reavivados/2026-02-30'])('does not canonicalize %s to home', async path => {
    expect(await getPageIdentity(path, '')).toBeFalsy()
  })
})
