# Organic discovery: Santa Biblia

Advance only after the previous acceptance check passes. Local checks cover the
build output; remote checks require separate deployment approval. No paid traffic.

| Goal | Acceptance check | State |
| --- | --- | --- |
| 1. SEO | Sitemap contains 51 distinct canonical pages; home links to both indexes, which link to 20 lessons and 28 beliefs; each page has an H1 and unique title. | Local pass |
| 2. GEO | Each lesson identifies its source, course and Bible citation. The citation occurs in the lesson data. | Local pass |
| 3. AEO | Each public preview contains a question and answer matching the structured data. Exercise access still requires progress. | Local pass |
| 4. SMO | Open Graph and Twitter titles, descriptions and shared image match the page metadata. | Local pass |
| 5. First release | Check Vercel routing and public sitemap. | 51 URLs live |
| 6. Measurement | Verify Google Search Console and Bing Webmaster Tools. | Both discovered 51 URLs. Google's indexing report is pending. |
| 7–9. Bible | Library, 66 books, 1,189 chapter indexes and 3 selected NBLA verse URLs. | Local pass |
| 10–13. Navigation | Daily entry points, dated previews, related readings and canonical URLs. | Local pass |
| 14–18. Editorial | 92 thematic reading guides, citations, question and answer markup. | Local pass; prioritize additional writing after query data arrives |
| 19. External links | Prepare a short list of partners, obtain approval before contact. | Pending |
| 20–21. Social | Check 212 generated cards and campaign URL filtering. | Local pass; network previews and attribution pending |
| 22–25. Engagement | Check chapter recommendations and daily return links. Compare two full 28-day periods. | Local navigation passed; outcomes pending |

## Second release candidate

The proposed sitemap contains 1,402 static URLs and three verse URLs handled by
the share endpoint. Chapters provide navigation, section titles and references;
React loads the translation chosen by the reader. Check permissions for NBLA
headings and excerpts before publication. Keep both DNS verification records.
The build caches rendered cards under `.cache/discovery-cards/`. A clean runner
may regenerate all cards. Check Vercel usage and obtain approval before pushing.

For the new routes, test `/biblia/1-juan`, `/biblia/salmos/27`,
`/topics/temor-ansiedad-y-paz/tengo-miedo`, `/reavivados`, `/este-dia-con-dios`
and `/biblia/juan/3/16?v=nbla` on the deployed host. Verify independent titles,
canonical URLs, image responses, and the updated sitemap count.

Run `node scripts/campaign-links.mjs` to print 15 public links for manual
posts. Use the channel matching the actual post. Only known source, medium
and campaign combinations survive query filtering. Check reporting availability
on the current free plan before relying on UTM breakdowns. Keep a dated log of
posts and compare days with and without posts separately.

## Release checks

- Run `npm run build` in a clean checkout. The study generator replaces the generated directory. Keep local copies outside it.
- Verify the bare domain redirects to `https://www.santabiblia.cloud`. Check `/`, `/fe-de-jesus`, `/fe-de-jesus/quien-es-dios`, `/fe-de-jesus/la-santa-biblia` and `/sitemap.xml` without JavaScript. Confirm the sitemap is XML, the HTML matches each canonical, and an unknown lesson does not serve a different lesson.
- Check a fresh browser and a returning PWA installation. Confirm previews, progression, offline fallback and verse cards. Validate a public lesson with social preview tools after approval.
- Check the existing sitemap submissions in both consoles after the next crawl. Inspect Google's selected canonical and rendered page for both example lessons.

## Measurement

Record the deployment date and export the preceding 28 days first. Track indexed
URLs, non-brand impressions, clicks and CTR by landing page in Search Console.
Compare organic visits on days without social posts, and record posting dates
separately. Check referrals from AI assistants when available; missing referrers
cannot establish whether a page was cited. Track first-lesson starts if event
measurement is available. Check indexed pages separately from discovered URLs.

The project owner approved publishing the 28 brief statements with attribution.
Link each one to its official Spanish source. Exclude the expanded 2007 book from generated pages.
