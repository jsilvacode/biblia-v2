# Organic discovery: Santa Biblia

Advance only after the previous acceptance check passes. Local checks cover the
build output; remote checks require separate deployment approval. No paid traffic.

| Goal | Acceptance check | State |
| --- | --- | --- |
| 1. SEO | Sitemap contains 51 distinct canonical pages; home links to both indexes, which link to 20 lessons and 28 beliefs; each page has an H1 and unique title. | Local pass |
| 2. GEO | Each lesson identifies its source, course and Bible citation. The citation occurs in the lesson data. | Local pass |
| 3. AEO | Each public preview contains a question and answer matching the structured data. Exercise access still requires progress. | Local pass |
| 4. SMO | Open Graph and Twitter titles, descriptions and shared image match the page metadata. | Local pass |
| 5. Release | Check Vercel routing and real social previews after publication. | Approved |
| 6. Measurement | Compare search performance and engagement across two 28-day periods. | Pending |

## Release checks

- Run `npm run build` in a clean checkout. The study generator replaces the generated directory. Keep local copies outside it.
- Verify the bare domain redirects to `https://www.santabiblia.cloud`. Check `/`, `/fe-de-jesus`, `/fe-de-jesus/quien-es-dios`, `/fe-de-jesus/la-santa-biblia` and `/sitemap.xml` without JavaScript. Confirm the sitemap is XML, the HTML matches each canonical, and an unknown lesson does not serve a different lesson.
- Check a fresh browser and a returning PWA installation. Confirm previews, progression, offline fallback and verse cards. Validate a public lesson with social preview tools after approval.
- Submit the sitemap in Search Console and Bing Webmaster Tools with account authorization. Inspect Google's selected canonical and rendered page for both example lessons.

## Measurement

Record the deployment date and export the preceding 28 days first. Track indexed
URLs, non-brand impressions, clicks and CTR by landing page in Search Console.
Compare organic visits on days without social posts, and record posting dates
separately. Check referrals from AI assistants when available; missing referrers
cannot establish whether a page was cited. Track first-lesson starts if event
measurement is available. Investigate indexing before expanding to new routes.

The project owner approved publishing the 28 brief statements with attribution.
Link each one to its official Spanish source. Exclude the expanded 2007 book from generated pages.
Review translation terms before expanding to Bible chapters or verses.
