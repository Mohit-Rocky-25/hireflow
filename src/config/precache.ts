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

/** Needed to draw the first screen, so the installed app opens with no internet. */
export const PRECACHE_ALWAYS: readonly RegExp[] = [
  /^vendor-react-/,
  /^useTalentLensStore-/,
  /^(inter|source-serif-4)-latin-wght-normal-.*\.woff2$/,
];

export function selectPrecacheAssets(files: ReadonlyArray<{ name: string; bytes: number }>): string[] {
  return files
    .filter((f) => /\.(js|css|woff2)$/.test(f.name))
    .filter(
      (f) =>
        PRECACHE_ALWAYS.some((re) => re.test(f.name)) ||
        (!f.name.endsWith('.woff2') && f.bytes <= PRECACHE_MAX_BYTES && !PRECACHE_EXCLUDE.some((re) => re.test(f.name)))
    )
    .map((f) => `/assets/${f.name}`)
    .sort();
}
