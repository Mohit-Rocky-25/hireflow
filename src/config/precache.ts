// What the service worker downloads on first visit. Only small shell chunks are precached; big data
// chunks (TalentLens catalogue, careers data, briefs, opportunities, PDF/DOCX tooling, charts) are
// cached on first use by the runtime stale-while-revalidate cache in public/sw.js.

/** Largest JS/CSS file precached on install. */
export const PRECACHE_MAX_BYTES = 300 * 1024;

/** Chunk names never precached, whatever their size. */
export const PRECACHE_EXCLUDE: readonly RegExp[] = [
  /talentLens/i,
  /companyCatalog/i,
  /careers/i,
  /levels/i,
  /briefs/i,
  /opportunit/i,
  /timelineEngine/i,
  /pdf/i,
  /docx/i,
  /mammoth/i,
  /recharts|CartesianChart/i,
];

export function selectPrecacheAssets(files: ReadonlyArray<{ name: string; bytes: number }>): string[] {
  return files
    .filter((f) => /\.(js|css)$/.test(f.name))
    .filter((f) => f.bytes <= PRECACHE_MAX_BYTES && !PRECACHE_EXCLUDE.some((re) => re.test(f.name)))
    .map((f) => `/assets/${f.name}`)
    .sort();
}
