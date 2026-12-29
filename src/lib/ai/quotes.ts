// A quote is proof only when its words really stand in the text it was read from.

export function normaliseForMatch(value: string): string {
  return (value || '')
    .toLowerCase()
    .replace(/[‘’`´]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[–—]/g, '-')
    .replace(/\s+/g, ' ')
    .trim();
}

/** A quote counts only if it appears verbatim (modulo whitespace, case and quote style) in the source. */
export function quoteAppearsIn(quote: string | null | undefined, source: string): boolean {
  const q = normaliseForMatch(quote || '');
  if (q.length < 3) return false;
  return normaliseForMatch(source).includes(q);
}
