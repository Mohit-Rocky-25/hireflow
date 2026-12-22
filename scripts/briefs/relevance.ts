// ============================================================
// Brief relevance checks (HireFlow Brief Method v3, gates G1 and G3)
// A link that loads is not enough: it must be about the thing it is cited for.
// These checks are deliberately simple word-overlap tests, so a reviewer can see why one failed.
// ============================================================

const STOP = new Set(
  (
    'the and for with from into your that this then than when what which while using used uses use small single node ' +
    'learning version inspired real world implementations implementation systems system based style like build built ' +
    'rebuild you leave out its their them they are was were have has also more most each other over under about across ' +
    'between within without only just such very same core part parts work works working official documentation docs ' +
    'guide reference introduction overview page pages project projects engineering blog paper what how why where can ' +
    'will would should could does done make makes made new data code tool tools library libraries open source app apps ' +
    'service services server servers'
  ).split(' '),
);

/** Lower-case content words: split on punctuation, light plural stemming, no stop words. */
export function contentWords(text: string): Set<string> {
  const words = String(text || '')
    .toLowerCase()
    .replace(/https?:\/\/(www\.)?/g, ' ')
    .split(/[^a-z0-9+#]+/)
    .filter(Boolean)
    .map((t) => (t.length > 4 && t.endsWith('s') && !t.endsWith('ss') ? t.slice(0, -1) : t))
    .filter((t) => t.length >= 3 && !STOP.has(t));
  return new Set(words);
}

/** True when the two word sets share a word, or one long word is a prefix of the other (calibrate/calibration). */
export function sharesWord(a: Set<string>, b: Set<string>): boolean {
  for (const t of a) {
    if (b.has(t)) return true;
    for (const u of b) {
      if ((t.length >= 5 && u.startsWith(t)) || (u.length >= 5 && t.startsWith(u))) return true;
    }
  }
  return false;
}

export interface RelevanceIssue {
  kind: 'TEMPLATE' | 'ANCHOR-OFF-TOPIC' | 'SOURCE-OFF-TOPIC' | 'CONCEPT-NOT-A-HARD-PART';
  field: string;
  quote: string;
  message: string;
}

const TEMPLATE_MIRROR = /^A small, single-node learning version inspired by/i;
const TEMPLATE_SYSTEM = /^Real-world .* implementations using/i;

export function briefRelevanceIssues(b: any): RelevanceIssue[] {
  const out: RelevanceIssue[] = [];
  const a = b.realWorldAnchor || {};
  if (TEMPLATE_MIRROR.test(a.howThisMirrorsIt || '')) {
    out.push({ kind: 'TEMPLATE', field: 'realWorldAnchor.howThisMirrorsIt', quote: String(a.howThisMirrorsIt).slice(0, 80), message: 'howThisMirrorsIt is the generic template sentence; say what this project rebuilds and leaves out' });
  }
  if (TEMPLATE_SYSTEM.test(a.system || '')) {
    out.push({ kind: 'TEMPLATE', field: 'realWorldAnchor.system', quote: String(a.system).slice(0, 80), message: 'Anchor system is a template sentence, not a named real system' });
  }
  const briefWords = contentWords([b.title, b.summary, (b.techStack || []).join(' '), (b.coveredSkills || []).join(' ')].join(' '));
  const anchorWords = contentWords(`${a.system || ''} ${a.howThisMirrorsIt || ''}`);
  if (a.system && !sharesWord(anchorWords, briefWords)) {
    out.push({ kind: 'ANCHOR-OFF-TOPIC', field: 'realWorldAnchor.system', quote: a.system, message: `Anchor "${a.system}" shares no terms with the brief's title, summary or stack` });
  }
  for (const s of a.sources || []) {
    if (!sharesWord(contentWords(`${s.title || ''} ${s.url || ''}`), anchorWords)) {
      out.push({ kind: 'SOURCE-OFF-TOPIC', field: 'realWorldAnchor.sources', quote: s.url, message: `Anchor source "${s.title}" is not about "${a.system}"` });
    }
  }
  for (const c of b.conceptReferences || []) {
    const lead = String(c.concept || '').replace(/…$/, '');
    if (!(b.hardParts || []).some((h: string) => h.startsWith(lead))) {
      out.push({ kind: 'CONCEPT-NOT-A-HARD-PART', field: 'conceptReferences', quote: String(c.concept).slice(0, 80), message: 'Concept reference is not one of the brief\'s hard parts (or was cut off mid-word)' });
    }
  }
  return out;
}

/** Top-level pages (a site root or a one-segment path) cited by more than `max` briefs: a sign of filler links. */
export function overusedTopLevelPages(briefs: any[], max = 8): Map<string, string[]> {
  const use = new Map<string, Set<string>>();
  for (const b of briefs) {
    const sources = [...(b.realWorldAnchor?.sources || []), ...(b.conceptReferences || []).flatMap((c: any) => c.sources || [])];
    for (const s of sources) {
      let pathName: string;
      try {
        pathName = new URL(s.url).pathname.replace(/\/+$/, '');
      } catch {
        continue;
      }
      if (/github\.com/.test(s.url) || pathName.split('/').filter(Boolean).length > 1) continue;
      if (!use.has(s.url)) use.set(s.url, new Set());
      use.get(s.url)!.add(b.id);
    }
  }
  const out = new Map<string, string[]>();
  for (const [url, ids] of use) if (ids.size > max) out.set(url, [...ids]);
  return out;
}
