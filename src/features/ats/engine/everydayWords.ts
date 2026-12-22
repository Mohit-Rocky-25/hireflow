// Skill names that are also ordinary words or parts of company names. Used wherever a line is read as
// evidence, so "React quickly to issues" never shows React and "Apex Auto Parts" never shows Apex.

/** Everyday English or a company name that happens to spell a skill: "React quickly to issues", "Apex Auto Parts". */
export function isEverydayUse(skillId: string, clause: string, start: number, end: number): boolean {
  const after = clause.slice(end);
  if (skillId === 'react') {
    return /^\s+(?:to|quickly|fast|calmly|swiftly|promptly|well|positively|immediately|appropriately|under\s+pressure)\b/i.test(after);
  }
  if (/^(?:salesforce_)?apex(?:_|$)/.test(skillId)) {
    const isName = /^\s+(?!(?:Triggers?|Class(?:es)?|Code|Developer|Programming|Lightning|Salesforce|Test)\b)[A-Z][a-z]+/.test(after);
    return isName && !/\b(?:salesforce|soql|lightning|lwc|visualforce|triggers?)\b/i.test(clause);
  }
  // The island, not the language: "annual trip to Java and Bali".
  if (skillId === 'java') {
    return /\b(?:trip|travel(?:led)?|tour|visit(?:ed)?|holiday)\s+(?:to|in|of)\s+$/i.test(clause.slice(0, start)) || /^\s*(?:,|and|&)\s*(?:bali|sumatra|jakarta|indonesia)\b/i.test(after);
  }
  // "Tally" the accounting tool is always written with a capital; "keep a tally" is not it.
  if (skillId === 'tally_accounting') return /^tally$/.test(clause.slice(start, end));
  // "SIEM monitoring", "security monitoring": watching for attacks, not observability of systems.
  if (skillId === 'monitoring_observability') return /\b(?:siem|soc|security|threat|fraud|patient)\s+$/i.test(clause.slice(0, start));
  // "Express Avenue", "American Express", "express delivery" are not the Node.js framework.
  if (skillId === 'express' && /^express$/i.test(clause.slice(start, end))) {
    return /\b(?:american|indian|federal|orient|blue\s*dart)\s+$/i.test(clause.slice(0, start)) ||
      /^\s+(?:avenue|mall|delivery|shipping|highway|train|interest|lane|entry|mart|logistics|cargo|courier|checkout|newspaper|news|store)s?\b/i.test(after);
  }
  return false;
}

const NAME: Record<string, RegExp> = { react: /\breact\b/gi, java: /\bjava\b(?!script)/gi, express: /\bexpress\b(?!\.?js)/gi, apex: /\bapex\b/gi };

/** True when the line contains the skill's name, but only ever in an everyday sense. */
export function isOnlyEverydayUse(skillId: string, line: string): boolean {
  const re = NAME[skillId];
  if (!re) return false;
  const uses = [...line.matchAll(re)];
  return uses.length > 0 && uses.every((m) => isEverydayUse(skillId, line, m.index!, m.index! + m[0].length));
}
