/** Shortens a quote at the end of a word: "tests run on every pull..." and never "every pull re". */
export function clip(text: string, max: number): string {
  if (text.length <= max) return text;
  const cut = text.slice(0, max - 2);
  const end = cut.lastIndexOf(' ');
  return `${(end > max / 2 ? cut.slice(0, end) : cut.slice(0, max - 3)).replace(/[\s,;:.(-]+$/, '')}...`;
}
