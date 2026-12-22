import { campaignUrl, channels } from '../src/app/campaigns.js'

const links = {
  lectura: '/biblia',
  estudios: '/fe-de-jesus',
  creencias: '/creencias',
  devocional: '/este-dia-con-dios',
  guia: '/topics',
}
for (const [campaign, path] of Object.entries(links)) {
  for (const channel of channels) console.log(campaignUrl(path, channel, campaign))
}
