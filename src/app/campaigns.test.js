import { describe, expect, it } from 'vitest'
import { campaignUrl, redactAnalyticsQuery } from './campaigns'

describe('campaign attribution', () => {
  it('only sends the known campaign fields to analytics', () => {
    const url = campaignUrl('/fe-de-jesus', 'whatsapp', 'estudios')
    expect(redactAnalyticsQuery({ url: `${url}&q=private#notes` }).url).toBe(url)
    expect(redactAnalyticsQuery({ url: '/search?q=private&utm_source=user#name' }).url).toBe('/search')
    expect(redactAnalyticsQuery({ url: '/saved#private' }).url).toBe('/saved')
  })
  it('rejects external links and arbitrary tracking labels', () => {
    expect(() => campaignUrl('//example.com/', 'facebook', 'lectura')).toThrow()
    expect(() => campaignUrl('/biblia', 'facebook', 'private')).toThrow()
  })
})
