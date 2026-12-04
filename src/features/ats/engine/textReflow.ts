// ============================================================
// ATS Resume Roaster — wrapped-line repair for list-style resume sections (skills, certifications)
// A PDF wraps a long skills line onto the next line ("..., incident escalation, case" +
// "documentation"). A line that starts in lower case, or follows a line ending in a comma or
// connector, continues the previous one. Only joins line breaks; never changes words.
// ============================================================

const CONTINUES_AFTER = /(?:,|\b(?:and|or|of|to|the|with|for|in|on|as|by|from|using|including|such\s+as))\s*$/i;
const NEW_ITEM_START = /^(?:[-*•▪●◦‣·]|\d+[.)])\s+|^[A-Z][A-Za-z &/+.-]{1,30}:\s/;

export function joinWrappedLines(text: string): string {
  const out: string[] = [];
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    const prev = out.length > 0 ? out[out.length - 1] : '';
    const continues = !!prev && !NEW_ITEM_START.test(line) && !/[.!?:]$/.test(prev) &&
      (/^[a-z(]/.test(line) || CONTINUES_AFTER.test(prev));
    if (continues) out[out.length - 1] = `${prev} ${line}`;
    else out.push(line);
  }
  return out.join('\n');
}
