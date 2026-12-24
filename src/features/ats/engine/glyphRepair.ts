// ============================================================
// Repairs text a PDF, a scanner or a copy-paste broke inside the words: "S o l i d W o r k s", "ﬁre ﬁghting",
// "finite ele-\nment", "Solid Works", "AN5YS", "Auto?AD". A word is only put back together when the result is
// a tool or skill name HireFlow knows, so ordinary text is never rewritten. Running it twice changes nothing.
// ============================================================

import { ALL_TAXONOMY_SKILLS } from '../knowledge/taxonomy';
import { EVERYDAY_NAMES } from '../../../config/everydayNames';
import { RISKY_NAMES } from '../../../config/riskyNames';

const LIGATURES: Record<string, string> = { '\uFB00': 'ff', '\uFB01': 'fi', '\uFB02': 'fl', '\uFB03': 'ffi', '\uFB04': 'ffl', '\uFB05': 'st', '\uFB06': 'st' };

/** Brand names of one word ("SolidWorks", "ETABS"), by small letters. Names that are also everyday words stay out. */
const BRANDS: ReadonlyMap<string, string> = (() => {
  const out = new Map<string, string>();
  for (const s of ALL_TAXONOMY_SKILLS) {
    for (const a of [s.canonical, ...(s.aliases || [])]) {
      if (!/^[A-Z][A-Za-z0-9]{3,}$/.test(a)) continue;
      const low = a.toLowerCase();
      // A name with capitals inside, or all capitals, is a product; "Drainage" is a word.
      if (!/[A-Z]/.test(a.slice(1)) && low.length < 5) continue;
      if (EVERYDAY_NAMES[low] || RISKY_NAMES.has(low)) continue;
      const had = out.get(low);
      if (!had || (/[a-z][A-Z]/.test(a) && !/[a-z][A-Z]/.test(had))) out.set(low, a);
    }
  }
  return out;
})();
/** Only names that cannot be ordinary words: capitals inside or throughout. */
const PRODUCTS: ReadonlyMap<string, string> = new Map([...BRANDS].filter(([, a]) => /[A-Z]/.test(a.slice(1))));
const LONGEST_FIRST = [...PRODUCTS.values()].filter((a) => a.length >= 4).sort((a, b) => b.length - a.length);
/** Every word of every skill name, for hyphens at a line end. */
const SKILL_WORDS: ReadonlySet<string> = new Set(ALL_TAXONOMY_SKILLS.flatMap((s) => [s.canonical, ...(s.aliases || [])].flatMap((a) => a.toLowerCase().split(/[^a-z]+/))).filter((w) => w.length > 3));

/** "S o l i d W o r k s": four or more single characters, each one space apart. Wider gaps are word gaps. */
function closeSpacedLetters(line: string): string {
  if (!/(?:^|\s)\S \S \S(?:\s|$)/.test(line)) return line;
  return line.replace(/(?<=^|[\s|])((?:[A-Za-z0-9+#&.:,/-] ){2,}[A-Za-z0-9+#&.:,/-])(?=\s|$)/g, (run) => {
    const joined = run.replace(/ /g, '');
    const letters = joined.replace(/[^A-Za-z0-9]/g, '').length;
    const isName = BRANDS.has(joined.toLowerCase()) || /^(?:SQL|PLC|AWS|SPI|I2C|CAN|CAD|CAM|FEA|CFD|UART|HTML|CSS|PHP|API|GIS|BIM|RTL|DCS)$/i.test(joined);
    return letters >= 4 || isName ? joined : run;
  });
}

/** Names written with a space on purpose: "Power BI", "Solid Edge". */
const SPACED_NAMES: ReadonlySet<string> = new Set(ALL_TAXONOMY_SKILLS.flatMap((s) => [s.canonical, ...(s.aliases || [])]).filter((a) => a.includes(' ')).map((a) => a.toLowerCase()));

const SHORT_WORDS = new Set('a an in of to is it on or at by we my no so up us do go he me be as am if i the and for'.split(' '));

/** "Solid Works", "An sys", "E tabs", "Revi t": two pieces of one product name. */
function joinSplitNames(line: string): string {
  return line.replace(/\b([A-Za-z]{1,9}) ([A-Za-z]{1,9})\b/g, (pair, a: string, b: string, at: number) => {
    const name = BRANDS.get((a + b).toLowerCase());
    if (!name || SPACED_NAMES.has(pair.toLowerCase()) || BRANDS.has(a.toLowerCase()) || BRANDS.has(b.toLowerCase())) return pair;
    // "Auto CAD" and "Solid Works" keep the name's own capitals; "An sys" starts with a capital mid-line.
    const product = PRODUCTS.has((a + b).toLowerCase());
    const broken = !SHORT_WORDS.has(a.toLowerCase()) && !SHORT_WORDS.has(b.toLowerCase()) ? a.length <= 2 || b.length <= 2 || product : product && /^[A-Z]/.test(a) && at > 0;
    return broken && /^[A-Z]/.test(a) ? name : pair;
  });
}

/** "SkillsAutoCADSolidWorksCATIA": names run together keep their capitals, so they can be found inside. */
function splitJoinedNames(line: string): string {
  return line.replace(/(?<![\w@./-])[A-Za-z][A-Za-z0-9]{11,}(?![\w@./-])/g, (word) => {
    if (BRANDS.has(word.toLowerCase())) return word;
    let out = word;
    let names = 0;
    for (const name of LONGEST_FIRST) {
      const i = out.indexOf(name);
      if (i < 0) continue;
      const before = out[i - 1];
      const after = out[i + name.length];
      // "MATLABs" is one word; "ETABSand" is two.
      if (before === ' ' && after === ' ') continue;
      out = `${out.slice(0, i)} ${name} ${out.slice(i + name.length)}`;
      names++;
    }
    // "STM32CubeIDE" is one product; "ModelledinETABSand" has small words glued to the name.
    if (names < 2 && !/^(?:skills|tools|software)|(?:in|by|with|using|and|for)(?: |$)| (?:and|for|in|to|by)/i.test(out)) return word;
    if (names === 0) return word;
    return out.replace(/\b(modelled|designed|drawn|made|used|checked|done|analysed)(in|by|with|using)\b/gi, '$1 $2').replace(/([a-z])(IS\d{3,5})\b/g, '$1 $2').replace(/\s+/g, ' ').trim();
  });
}

const LOOKALIKE: Record<string, string> = { '0': 'O', '1': 'I', '5': 'S', '8': 'B' };

/** "AN5YS", "Aut0CAD": a scanner read a letter as a digit. */
function fixScannedNames(line: string): string {
  return line.replace(/(?<![\w.-])(?=[A-Za-z0-9]*\d)(?=[A-Za-z0-9]*[A-Za-z])[A-Za-z0-9]{4,}(?![\w.-])/g, (word) => {
    if (BRANDS.has(word.toLowerCase())) return word;
    const read = word.replace(/[0158]/g, (d) => LOOKALIKE[d]);
    return /\d/.test(read) ? word : PRODUCTS.get(read.toLowerCase()) ?? word;
  });
}

/** "Solid\uFFFDorks": one letter was lost; only one product fits. */
function fillLostLetters(line: string): string {
  if (!line.includes('\uFFFD')) return line;
  return line.replace(/[A-Za-z\uFFFD]{4,}/g, (word) => {
    if (!word.includes('\uFFFD') || word.replace(/\uFFFD/g, '').length < 4) return word;
    const re = new RegExp(`^${word.replace(/\uFFFD/g, '.')}$`, 'i');
    const fits = [...PRODUCTS].filter(([low]) => re.test(low));
    return fits.length === 1 ? fits[0][1] : word;
  });
}

const spacedSymbols = (line: string): string =>
  line
    .replace(/\bC \+ ?\+/g, 'C++').replace(/\bC\+ \+/g, 'C++').replace(/\bC #/g, 'C#')
    .replace(/\b(Node|React|Vue|Next|Express|Nest|Three|D3) ?\. ?js\b/gi, '$1.js')
    .replace(/\b(STAAD) ?\. ?Pro\b/gi, '$1.Pro').replace(/(^|[\s,]) ?\. NET\b/g, '$1.NET')
    .replace(/\bP ?& ?I ?D\b/g, 'P&ID').replace(/\bGD ?& ?T\b/g, 'GD&T')
    .replace(/\bIS ?[:.-] ?(\d{3,5})\b/g, 'IS $1')
    .replace(/\bEmbedded ?- ?C\b/g, 'Embedded C').replace(/\bEmbeddedC\b/g, 'Embedded C').replace(/\bCANbus\b/g, 'CAN bus')
    .replace(/\bI 2 C\b/g, 'I2C');

const KEEPS_HYPHEN = /(?:^|[\s(])(?:real|high|low|end|well|full|self|multi|non|two|three|four|long|short|cross|open|on|off|state|time|semi|co|pre|post|re|in|out|hands|part|half|low|large|small|user|data|cloud|day|year|month|team|front|back|third|first|second|object|event|role|rule|test|cost|risk|price|energy|water|air|fine|heavy|light)$/i;

/** "a finite ele-\nment analysis": the hyphen only marks where the line ended. */
function joinHyphenated(text: string): string {
  return text.replace(/([A-Za-z]{2,})-[^\S\n]*\n[^\S\n]*([A-Za-z]{2,})/g, (all, a: string, b: string, at: number) => {
    const joined = (a + b).toLowerCase();
    const product = PRODUCTS.get(joined);
    if (product) return product;
    if (!/^[a-z]/.test(b)) return all;
    if (SKILL_WORDS.has(joined)) return a + b;
    return KEEPS_HYPHEN.test(text.slice(Math.max(0, at - 1), at) + a) ? all : a.length <= 6 && !SKILL_WORDS.has(a.toLowerCase()) ? a + b : all;
  });
}

export function repairGlyphs(text: string): string {
  let out = text
    .replace(/[\uFB00-\uFB06]/g, (c) => LIGATURES[c])
    .replace(/[\u200B-\u200D\u2060\uFEFF\u00AD]/g, '')
    // Two in a row are a lost line break, which pastedText.ts gives back.
    .replace(/(?<![\u00A0 ])[\u00A0\u2007\u202F](?![\u00A0 ])/g, ' ')
    // Skill bars: "AutoCAD ●●●●○".
    .replace(/[^\S\n]*[\u25CF\u25CB\u2605\u2606\u25A0\u25A1\u2B24\u25D0]{3,}[^\S\n]*/g, ' , ');
  if (out.includes('-')) out = joinHyphenated(out);
  return out
    .split('\n')
    .map((line) => {
      if (line.trim().length < 4) return line;
      return splitJoinedNames(joinSplitNames(fixScannedNames(fillLostLetters(spacedSymbols(closeSpacedLetters(line))))));
    })
    .join('\n');
}
