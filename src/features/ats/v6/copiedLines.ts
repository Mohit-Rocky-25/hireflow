// ============================================================
// Resume lines copied out of the job post. A resume with the post pasted in would otherwise match
// every requirement. A work or project line that repeats the post's own word runs is not evidence;
// skills lists are left alone, because two lists of the same tools look alike honestly.
// ============================================================

import { AI_PIPELINE } from '../../../config/aiPipeline';
import type { ParsedSection, SkillResult } from '../engine/types';

const words = (t: string): string[] => t.toLowerCase().replace(/[’']/g, '').split(/[^a-z0-9+#]+/).filter(Boolean);
const norm = (t: string): string => words(t).join(' ');

function runs(ws: string[], n: number): string[] {
  const out: string[] = [];
  for (let i = 0; i + n <= ws.length; i++) out.push(ws.slice(i, i + n).join(' '));
  return out;
}

const LIST_SECTIONS = /skill|certif|education|contact|header|language|interest|hobb/i;

/** A list of names ("Python, SQL, AWS, Docker"): two honest lists of the same tools look alike. */
const isList = (line: string): boolean => {
  const parts = line.split(/[,;|/•]/).filter((p) => p.trim());
  return parts.length >= 4 && words(line).length / parts.length <= 2.5;
};

/** Work, project and summary lines that repeat the post almost word for word. */
export function copiedResumeLines(sections: ParsedSection[], jdText: string): string[] {
  const { copyMinWords, copyRunWords, copyShare } = AI_PIPELINE;
  const post = new Set((jdText || '').split(/\r?\n/).flatMap((l) => runs(words(l), copyRunWords)));
  if (post.size === 0) return [];
  const out: string[] = [];
  for (const s of sections) {
    if (LIST_SECTIONS.test(s.type)) continue;
    for (const raw of (s.content || '').split(/\r?\n/)) {
      const line = raw.replace(/^[\s\-*•▪●◦]+/, '').trim();
      const ws = words(line);
      if (ws.length < copyMinWords || isList(line)) continue;
      const own = runs(ws, copyRunWords);
      if (own.filter((r) => post.has(r)).length / own.length >= copyShare && !out.includes(line)) out.push(line);
    }
  }
  return out;
}

/** The same resume without the copied lines, for evidence only. */
export function withoutCopiedEvidence(
  sections: ParsedSection[],
  skillResults: SkillResult[],
  copied: string[]
): { sections: ParsedSection[]; skillResults: SkillResult[] } {
  const gone = copied.map(norm);
  const isCopied = (text: string): boolean => {
    const t = norm(text);
    return t.length > 0 && gone.some((g) => g.includes(t) || t.includes(g));
  };
  return {
    sections: sections.map((s) => ({
      ...s,
      content: (s.content || '').split(/\r?\n/).filter((l) => !gone.includes(norm(l))).join('\n'),
    })),
    skillResults: skillResults.map((r) => {
      const evidence = r.evidence.filter((q) => !isCopied(q.quote));
      if (evidence.length === r.evidence.length) return r;
      return { ...r, evidence, ...(evidence.length === 0 ? { status: 'missing' as const, found: false } : {}) };
    }),
  };
}
