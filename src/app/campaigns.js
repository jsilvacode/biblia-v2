export const channels = ['facebook', 'whatsapp', 'instagram']
export const campaigns = ['lectura', 'estudios', 'creencias', 'devocional', 'guia']

export function campaignUrl(path, channel, campaign) {
  if (!channels.includes(channel) || !campaigns.includes(campaign)) throw new Error('Invalid campaign')
  const origin = 'https://www.santabiblia.cloud'
  const url = new URL(path, origin)
  if (url.origin !== origin || url.username || url.password || url.search || url.hash) throw new Error('Expected a public path')
  url.search = new URLSearchParams({ utm_source: channel, utm_medium: 'social', utm_campaign: campaign })
  return url.href
}

export function redactAnalyticsQuery(event) {
  if (typeof event.url !== 'string') return event
  const [base, query] = event.url.split('#')[0].split('?')
  const params = new URLSearchParams(query)
  const channel = params.get('utm_source')
  const campaign = params.get('utm_campaign')
  const valid = channels.includes(channel) && campaigns.includes(campaign) && params.get('utm_medium') === 'social'
  const url = valid ? base + new URL(campaignUrl('/', channel, campaign)).search : base
  return { ...event, url }
}
