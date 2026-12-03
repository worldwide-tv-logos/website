// The countries with a TV guide: their days and the address templates of the files (epg index.json without the list
// of channels).
export default defineEventHandler(async () => {
  const index = await guideIndex()
  return { generated: index.generated, files: index.files, countries: index.countries }
})
