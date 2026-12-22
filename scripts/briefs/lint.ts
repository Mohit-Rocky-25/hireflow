// ============================================================
// HireFlow Brief Linter (v3)
// Automated checks against HireFlow Brief Method v3 (docs/briefs/STANDARD.md)
// ============================================================

import fs from 'node:fs';
import path from 'node:path';
import { BRIEF_TRACKS, architectureAsText } from '../../src/features/suite/briefs/briefCore';
import { briefRelevanceIssues, overusedTopLevelPages } from './relevance';

export interface LintFinding {
  briefId: string;
  ruleId: string;
  defectClass: string;
  severity: 'S0' | 'S1' | 'S2' | 'S3';
  field: string;
  quote: string;
  message: string;
  falsePositiveRisk: 'low' | 'medium' | 'high';
}

export interface LintRule {
  id: string;
  defectClass: string;
  severity: 'S0' | 'S1' | 'S2' | 'S3';
  rationale: string;
  falsePositiveRisk: 'low' | 'medium' | 'high';
  v3Only?: boolean;
  check: (brief: any, ctx: LintContext) => LintFinding[];
}

export interface LintContext {
  allBriefs: any[];
  briefIds: Set<string>;
  taxonomyCanonicals: Set<string>;
  validTrackIds: Set<string>;
  today: Date;
}

const DISALLOWED_PRIMARY_HOSTS = /(^|\.)(medium\.com|youtube\.com|youtu\.be|geeksforgeeks\.org|w3schools\.com|javatpoint\.com|tutorialspoint\.com|towardsdatascience\.com|dev\.to|substack\.com|stackoverflow\.com|reddit\.com|quora\.com|freecodecamp\.org|baeldung\.com)$/i;
const OFFICIAL_TYPES = new Set(['official-docs', 'project-repo', 'paper', 'spec-rfc', 'engineering-blog', 'course']);
const ABSOLUTE_CLAIM_RE = /(100%|\bzero[- ]downtime\b|\bzero[- ]data[- ]loss\b|\bnever fails\b|\bzero[- ]bug\b|\bbug[- ]free\b|\bzero latency\b|\b0ms\b|\b100 percent\b)/i;
const COMPANY_INTERVIEW_CLAIM_RE = /\b(asked at|commonly asked by|favorite question at|frequently asked at)\s+(google|amazon|meta|facebook|microsoft|apple|netflix|uber|stripe|goldman)\b/i;
const LEGACY_DUPLICATE_FIELDS = ['useCases', 'recruiterSignal', 'problemItSolves', 'architecture', 'scaleTargets', 'verificationRubric'];
const PREFILLED_RESULT_RE = /\b\d+(?:\.\d+)?%|\b\d+x\b|\b\d+\s*(?:ms|rps|req\/s|ops\/s|qps|events\/s|orders\/s|mb\/s|gb\/s|k\+|million|billion)\b/i;

/** Reader-facing prose of a brief as [field, text] pairs (links, safety notes and short labels are left out). */
function briefProse(b: any): Array<[string, string]> {
  const out: Array<[string, string]> = [];
  const visit = (field: string, v: unknown) => {
    if (typeof v === 'string') out.push([field, v]);
    else if (Array.isArray(v)) v.forEach((x) => visit(field, x));
    else if (v && typeof v === 'object') for (const x of Object.values(v)) visit(field, x);
  };
  for (const f of ['summary', 'plainIntro', 'whoItsFor', 'problemStatement', 'useCaseList', 'hardParts', 'architectureDetail', 'selfChecks', 'suggestedTargets', 'stretchGoals', 'interviewTalkingPoints', 'recruiterSignalList', 'portfolioBulletFormula', 'milestones']) visit(f, b[f]);
  for (const f of ['conceptReferences', 'interviewConcepts']) for (const c of b[f] ?? []) visit(f, c?.concept);
  return out;
}

const sharedProseCache = new WeakMap<any[], Map<string, number>>();
/** How many briefs contain each sentence of 45+ characters. */
function sharedProse(all: any[]): Map<string, number> {
  const cached = sharedProseCache.get(all);
  if (cached) return cached;
  const counts = new Map<string, number>();
  for (const b of all) {
    const own = new Set(briefProse(b).map(([, t]) => t.trim()).filter((t) => t.length >= 45));
    for (const t of own) counts.set(t, (counts.get(t) ?? 0) + 1);
  }
  sharedProseCache.set(all, counts);
  return counts;
}

function isValidHttpSource(s: any): string | null {
  if (!s || typeof s !== 'object') return 'Source entry is not an object';
  if (!s.title || !s.publisher || !s.url) return 'Source missing title, publisher, or url';
  if (!OFFICIAL_TYPES.has(s.type)) return `Unsupported source type "${s.type}"`;
  let parsed: URL;
  try {
    parsed = new URL(s.url);
  } catch {
    return `Invalid URL "${s.url}"`;
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return `Non-HTTP URL "${s.url}"`;
  if (/^(localhost|127\.0\.0\.1|0\.0\.0\.0|example\.com)$/i.test(parsed.hostname)) {
    return `Placeholder/localhost URL "${s.url}"`;
  }
  if (DISALLOWED_PRIMARY_HOSTS.test(parsed.hostname)) {
    return `Non-official primary source host "${parsed.hostname}"`;
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s.checkedAt || '')) return `Missing ISO checkedAt for "${s.url}"`;
  if (typeof s.httpStatus !== 'number' || s.httpStatus < 200 || s.httpStatus >= 400) {
    return `Unverified or non-live httpStatus (${s.httpStatus}) for "${s.url}"`;
  }
  return null;
}

export const LINT_RULES: LintRule[] = [
  {
    id: 'RULE-LEGACY-DUPLICATE-FIELDS',
    defectClass: 'C-LEGACY-DUPLICATE-FIELDS',
    severity: 'S1',
    rationale: 'Deprecated duplicate fields must not coexist with canonical v3 fields',
    falsePositiveRisk: 'low',
    check: (b) => {
      const present = LEGACY_DUPLICATE_FIELDS.filter((k) => b[k] !== undefined);
      if (present.length === 0) return [];
      return [{
        briefId: b.id,
        ruleId: 'RULE-LEGACY-DUPLICATE-FIELDS',
        defectClass: 'C-LEGACY-DUPLICATE-FIELDS',
        severity: 'S1',
        field: present.join(', '),
        quote: present.join(', '),
        message: `Legacy duplicate field(s) present: ${present.join(', ')}`,
        falsePositiveRisk: 'low',
      }];
    },
  },
  {
    id: 'RULE-UNPINNED-VERSIONS',
    defectClass: 'C-UNPINNED-VERSIONS',
    severity: 'S2',
    rationale: 'Core runtimes/tools without pinned versions drift and break on student machines',
    falsePositiveRisk: 'low',
    check: (b) => {
      const unpinned = (b.techStack || []).filter((t: string) => !/\d/.test(t));
      if (unpinned.length === 0) return [];
      return [{
        briefId: b.id,
        ruleId: 'RULE-UNPINNED-VERSIONS',
        defectClass: 'C-UNPINNED-VERSIONS',
        severity: 'S2',
        field: 'techStack',
        quote: unpinned.join(', '),
        message: `Tools in techStack lack version pinning: ${unpinned.join(', ')}`,
        falsePositiveRisk: 'low',
      }];
    },
  },
  {
    id: 'RULE-ABSOLUTE-CLAIMS',
    defectClass: 'C-ABSOLUTE-UNFALSIFIABLE-CLAIMS',
    severity: 'S1',
    rationale: 'Resume bullets must not make absolute or unfalsifiable claims (P-1 honesty)',
    falsePositiveRisk: 'low',
    check: (b) => {
      const m = (b.portfolioBulletFormula || '').match(ABSOLUTE_CLAIM_RE);
      if (!m) return [];
      return [{
        briefId: b.id,
        ruleId: 'RULE-ABSOLUTE-CLAIMS',
        defectClass: 'C-ABSOLUTE-UNFALSIFIABLE-CLAIMS',
        severity: 'S1',
        field: 'portfolioBulletFormula',
        quote: m[0],
        message: `Resume bullet formula contains disallowed absolute claim "${m[0]}"`,
        falsePositiveRisk: 'low',
      }];
    },
  },
  {
    id: 'RULE-PREFILLED-RESUME-NUMBERS',
    defectClass: 'C-PREFILLED-RESUME-NUMBERS',
    severity: 'S1',
    rationale: 'Resume bullets must use blanks ([N], [X]) for student-measured numbers',
    falsePositiveRisk: 'medium',
    v3Only: true,
    check: (b) => {
      const stripped = (b.portfolioBulletFormula || '').replace(/\[[^\]]*\]/g, '');
      const m = stripped.match(PREFILLED_RESULT_RE);
      if (!m) return [];
      return [{
        briefId: b.id,
        ruleId: 'RULE-PREFILLED-RESUME-NUMBERS',
        defectClass: 'C-PREFILLED-RESUME-NUMBERS',
        severity: 'S1',
        field: 'portfolioBulletFormula',
        quote: m[0],
        message: `Resume bullet has pre-filled metric "${m[0]}" outside [...] placeholder brackets`,
        falsePositiveRisk: 'medium',
      }];
    },
  },
  {
    id: 'RULE-COMPANY-INTERVIEW-CLAIM',
    defectClass: 'C-COMPANY-INTERVIEW-CLAIM',
    severity: 'S1',
    rationale: 'Do not make "asked at Google/Amazon" claims; frame interview topics as concepts',
    falsePositiveRisk: 'low',
    check: (b) => {
      const text = JSON.stringify({
        interviewTalkingPoints: b.interviewTalkingPoints,
        interviewConcepts: b.interviewConcepts,
        recruiterSignalList: b.recruiterSignalList,
      });
      const m = text.match(COMPANY_INTERVIEW_CLAIM_RE);
      if (!m) return [];
      return [{
        briefId: b.id,
        ruleId: 'RULE-COMPANY-INTERVIEW-CLAIM',
        defectClass: 'C-COMPANY-INTERVIEW-CLAIM',
        severity: 'S1',
        field: 'interviewConcepts',
        quote: m[0],
        message: `Disallowed company-specific interview claim: "${m[0]}"`,
        falsePositiveRisk: 'low',
      }];
    },
  },
  {
    id: 'RULE-MISSING-WSL2-NOTE',
    defectClass: 'C-LINUX-SYSCALL-PORTABILITY',
    severity: 'S1',
    rationale: 'Linux kernel primitives fail on Windows hosts without WSL2/Docker guidance',
    falsePositiveRisk: 'medium',
    check: (b) => {
      const body = [b.title, b.problemStatement, architectureAsText(b)].join(' ').toLowerCase();
      const usesLinuxOnly = /\b(epoll|io_uring|cgroups|linux namespaces|pid namespace|mount namespace|libfuse|fuse filesystem|seccomp|ebpf)\b/.test(body);
      if (!usesLinuxOnly) return [];
      const hasGuidance = [...(b.prerequisites || []), b.problemStatement || '', ...(b.techStack || []), b.summary || '', b.safetyNote || '']
        .join(' ')
        .toLowerCase()
        .match(/\b(wsl2?|docker|linux vm|container)\b/);
      if (hasGuidance) return [];
      return [{
        briefId: b.id,
        ruleId: 'RULE-MISSING-WSL2-NOTE',
        defectClass: 'C-LINUX-SYSCALL-PORTABILITY',
        severity: 'S1',
        field: 'prerequisites',
        quote: 'Linux-only primitive',
        message: 'Uses Linux kernel primitive without mentioning WSL2/Docker/Linux prerequisite',
        falsePositiveRisk: 'medium',
      }];
    },
  },
  {
    id: 'RULE-BRIEF-STALENESS',
    defectClass: 'C-STALE-BRIEF-CURRENCY',
    severity: 'S2',
    rationale: 'Briefs whose reviewBy date has passed require currency re-checking',
    falsePositiveRisk: 'low',
    check: (b, ctx) => {
      if (!b.reviewBy) {
        return [{
          briefId: b.id,
          ruleId: 'RULE-BRIEF-STALENESS',
          defectClass: 'C-STALE-BRIEF-CURRENCY',
          severity: 'S2',
          field: 'reviewBy',
          quote: 'undefined',
          message: 'Brief lacks reviewBy currency date',
          falsePositiveRisk: 'low',
        }];
      }
      if (new Date(b.reviewBy) < ctx.today) {
        return [{
          briefId: b.id,
          ruleId: 'RULE-BRIEF-STALENESS',
          defectClass: 'C-STALE-BRIEF-CURRENCY',
          severity: 'S2',
          field: 'reviewBy',
          quote: b.reviewBy,
          message: `Brief reviewBy date expired on ${b.reviewBy}`,
          falsePositiveRisk: 'low',
        }];
      }
      return [];
    },
  },
  // ── v3 Strict Gates (G1–G6) ──────────────────────────────────
  {
    id: 'RULE-V3-TRACK-TIER',
    defectClass: 'C-V3-TRACK-TIER',
    severity: 'S1',
    rationale: 'Every v3 brief must have a valid canonical track and tier (foundation|core|signature)',
    falsePositiveRisk: 'low',
    v3Only: true,
    check: (b, ctx) => {
      const out: LintFinding[] = [];
      if (!b.track || !ctx.validTrackIds.has(b.track)) {
        out.push({
          briefId: b.id,
          ruleId: 'RULE-V3-TRACK-TIER',
          defectClass: 'C-V3-TRACK-TIER',
          severity: 'S1',
          field: 'track',
          quote: String(b.track ?? ''),
          message: `Missing or unknown track "${b.track}"`,
          falsePositiveRisk: 'low',
        });
      }
      if (!['foundation', 'core', 'signature'].includes(b.tier)) {
        out.push({
          briefId: b.id,
          ruleId: 'RULE-V3-TRACK-TIER',
          defectClass: 'C-V3-TRACK-TIER',
          severity: 'S1',
          field: 'tier',
          quote: String(b.tier ?? ''),
          message: `Missing or invalid tier "${b.tier}"`,
          falsePositiveRisk: 'low',
        });
      }
      return out;
    },
  },
  {
    id: 'RULE-V3-REAL-WORLD-ANCHOR',
    defectClass: 'C-V3-ANCHOR-G1',
    severity: 'S0',
    rationale: 'G1 requires a named real-world anchor with 2–4 checked official source links',
    falsePositiveRisk: 'low',
    v3Only: true,
    check: (b) => {
      const out: LintFinding[] = [];
      const a = b.realWorldAnchor;
      if (!a || !a.system || !a.howThisMirrorsIt || !Array.isArray(a.sources)) {
        return [{
          briefId: b.id,
          ruleId: 'RULE-V3-REAL-WORLD-ANCHOR',
          defectClass: 'C-V3-ANCHOR-G1',
          severity: 'S0',
          field: 'realWorldAnchor',
          quote: 'missing',
          message: 'Missing realWorldAnchor (system, howThisMirrorsIt, sources)',
          falsePositiveRisk: 'low',
        }];
      }
      if (a.sources.length < 2 || a.sources.length > 4) {
        out.push({
          briefId: b.id,
          ruleId: 'RULE-V3-REAL-WORLD-ANCHOR',
          defectClass: 'C-V3-ANCHOR-G1',
          severity: 'S0',
          field: 'realWorldAnchor.sources',
          quote: String(a.sources.length),
          message: `realWorldAnchor.sources must have 2–4 official links (got ${a.sources.length})`,
          falsePositiveRisk: 'low',
        });
      }
      for (const s of a.sources) {
        const err = isValidHttpSource(s);
        if (err) {
          out.push({
            briefId: b.id,
            ruleId: 'RULE-V3-REAL-WORLD-ANCHOR',
            defectClass: 'C-V3-ANCHOR-G1',
            severity: 'S0',
            field: 'realWorldAnchor.sources',
            quote: s?.url || 'missing',
            message: err,
            falsePositiveRisk: 'low',
          });
        }
      }
      return out;
    },
  },
  {
    id: 'RULE-V3-PLAIN-INTRO',
    defectClass: 'C-V3-PLAIN-INTRO',
    severity: 'S1',
    rationale: 'Every brief opens with a 30–90 word explanation a student new to the topic can follow',
    falsePositiveRisk: 'low',
    v3Only: true,
    check: (b) => {
      const words = String(b.plainIntro || '').trim().split(/\s+/).filter(Boolean).length;
      if (words >= 30 && words <= 90) return [];
      return [{
        briefId: b.id,
        ruleId: 'RULE-V3-PLAIN-INTRO',
        defectClass: 'C-V3-PLAIN-INTRO',
        severity: 'S1',
        field: 'plainIntro',
        quote: String(b.plainIntro || 'missing').slice(0, 60),
        message: `plainIntro must be 30–90 words (got ${words})`,
        falsePositiveRisk: 'low',
      }];
    },
  },
  {
    id: 'RULE-V3-MILESTONE-GUIDE',
    defectClass: 'C-V3-MILESTONE-GUIDE',
    severity: 'S1',
    rationale: 'Every milestone has an hour estimate and a guide (where to start, 2–3 key ideas, what to do if stuck, how to check it works); hours add up to estimatedHours',
    falsePositiveRisk: 'low',
    v3Only: true,
    check: (b) => {
      const out: LintFinding[] = [];
      const words = (s: unknown) => String(s || '').trim().split(/\s+/).filter(Boolean).length;
      const fail = (field: string, quote: string, message: string) =>
        out.push({ briefId: b.id, ruleId: 'RULE-V3-MILESTONE-GUIDE', defectClass: 'C-V3-MILESTONE-GUIDE', severity: 'S1', field, quote, message, falsePositiveRisk: 'low' });
      const ms = Array.isArray(b.milestones) ? b.milestones : [];
      let sum = 0;
      for (const m of ms) {
        const where = `milestones.${m?.id || m?.stepNumber}`;
        if (typeof m?.hours !== 'number' || m.hours <= 0) fail(where, String(m?.hours), 'Milestone needs a positive hours estimate');
        else sum += m.hours;
        const g = m?.guide;
        if (!g) { fail(where, m?.title || 'missing', 'Milestone has no guide'); continue; }
        if (words(g.startHere) < 10) fail(where, String(g.startHere).slice(0, 60), 'guide.startHere must be at least 10 words');
        if (words(g.ifStuck) < 10) fail(where, String(g.ifStuck).slice(0, 60), 'guide.ifStuck must be at least 10 words');
        if (words(g.howToCheck) < 10) fail(where, String(g.howToCheck).slice(0, 60), 'guide.howToCheck must be at least 10 words');
        const ideas = Array.isArray(g.keyIdeas) ? g.keyIdeas : [];
        if (ideas.length < 2 || ideas.length > 3) fail(where, String(ideas.length), 'guide.keyIdeas must have 2–3 entries');
        for (const k of ideas) if (!k?.term || words(k?.meaning) < 5) fail(where, String(k?.term || 'missing'), 'Each key idea needs a term and a meaning of at least 5 words');
      }
      if (ms.length && sum !== b.estimatedHours) fail('milestones', String(sum), `Milestone hours add up to ${sum}, not estimatedHours ${b.estimatedHours}`);
      return out;
    },
  },
  {
    id: 'RULE-V3-TARGETS-PRECISE',
    defectClass: 'C-V3-TARGETS-PRECISE',
    severity: 'S1',
    rationale: 'Every suggested target names a number (or says there is no fixed number) and says how to measure it',
    falsePositiveRisk: 'low',
    v3Only: true,
    check: (b) => {
      const list = Array.isArray(b.suggestedTargets) ? b.suggestedTargets : [];
      const out: LintFinding[] = [];
      const fail = (quote: string, message: string) =>
        out.push({ briefId: b.id, ruleId: 'RULE-V3-TARGETS-PRECISE', defectClass: 'C-V3-TARGETS-PRECISE', severity: 'S1', field: 'suggestedTargets', quote, message, falsePositiveRisk: 'low' });
      if (list.length < 2) fail(String(list.length), 'Brief needs at least 2 suggested targets');
      for (const t of list) {
        const s = String(t);
        if (!/\d/.test(s) && !/no fixed/i.test(s)) fail(s.slice(0, 60), 'Target needs a number, or must say there is no fixed number');
        if (!/Measure:\s*\S/.test(s)) fail(s.slice(0, 60), 'Target must end with "Measure: <how to measure it>"');
      }
      return out;
    },
  },
  {
    id: 'RULE-V3-TEXT-HYGIENE',
    defectClass: 'C-V3-TEXT-HYGIENE',
    severity: 'S1',
    rationale: 'No cut-off sentences, no tool listed twice, and no paragraph copied into three or more briefs',
    falsePositiveRisk: 'low',
    v3Only: true,
    check: (b, ctx) => {
      const out: LintFinding[] = [];
      const fail = (field: string, quote: string, message: string) =>
        out.push({ briefId: b.id, ruleId: 'RULE-V3-TEXT-HYGIENE', defectClass: 'C-V3-TEXT-HYGIENE', severity: 'S1', field, quote: quote.slice(0, 80), message, falsePositiveRisk: 'low' });
      const shared = sharedProse(ctx.allBriefs);
      for (const [field, text] of briefProse(b)) {
        if (/\u2026\s*$/.test(text)) fail(field, text.slice(-80), 'Text is cut off (ends with an ellipsis)');
        const count = shared.get(text.trim()) ?? 0;
        if (count > 2) fail(field, text, `Same text appears in ${count} briefs; write it for this project`);
      }
      const stack: string[] = (Array.isArray(b.techStack) ? b.techStack : []).map((t: unknown) => String(t).trim().toLowerCase());
      const twice = stack.find((t, i) => stack.indexOf(t) !== i);
      if (twice) fail('techStack', twice, 'Tool is listed twice');
      return out;
    },
  },
  {
    id: 'RULE-V3-SIMILAR-PROJECTS',
    defectClass: 'C-V3-SIMILAR-PROJECTS',
    severity: 'S1',
    rationale: 'Every brief points to 2–3 real projects people have already built, each with a checked live link',
    falsePositiveRisk: 'low',
    v3Only: true,
    check: (b) => {
      const list = Array.isArray(b.similarProjects) ? b.similarProjects : [];
      const out: LintFinding[] = [];
      const fail = (quote: string, message: string) =>
        out.push({ briefId: b.id, ruleId: 'RULE-V3-SIMILAR-PROJECTS', defectClass: 'C-V3-SIMILAR-PROJECTS', severity: 'S1', field: 'similarProjects', quote, message, falsePositiveRisk: 'low' });
      if (list.length < 2 || list.length > 3) fail(String(list.length), `similarProjects must list 2–3 real projects (got ${list.length})`);
      for (const p of list) {
        if (!p?.name || !p?.description || !p?.url) { fail(p?.url || 'missing', 'Similar project needs name, description and url'); continue; }
        let host = '';
        try { host = new URL(p.url).hostname; } catch { fail(p.url, 'Invalid URL'); continue; }
        if (DISALLOWED_PRIMARY_HOSTS.test(host)) fail(p.url, `Not an official project page: ${host}`);
        if (!/^\d{4}-\d{2}-\d{2}$/.test(p.checkedAt || '')) fail(p.url, 'Similar project link has no checkedAt from a real link check');
        if (typeof p.httpStatus !== 'number' || p.httpStatus < 200 || p.httpStatus >= 400) fail(p.url, `Similar project link not verified live (httpStatus ${p.httpStatus})`);
      }
      return out;
    },
  },
  {
    id: 'RULE-V3-RELEVANCE',
    defectClass: 'C-V3-OFF-TOPIC-EVIDENCE',
    severity: 'S1',
    rationale: 'A source that loads is not enough: the anchor must match the brief, and each anchor source must be about that anchor (G1, G3)',
    falsePositiveRisk: 'medium',
    v3Only: true,
    check: (b) =>
      briefRelevanceIssues(b).map((i) => ({
        briefId: b.id,
        ruleId: 'RULE-V3-RELEVANCE',
        defectClass: 'C-V3-OFF-TOPIC-EVIDENCE',
        severity: 'S1' as const,
        field: i.field,
        quote: i.quote,
        message: `${i.kind}: ${i.message}`,
        falsePositiveRisk: 'medium' as const,
      })),
  },
  {
    id: 'RULE-V3-FILLER-LINKS',
    defectClass: 'C-V3-FILLER-LINKS',
    severity: 'S1',
    rationale: 'The same top-level page cited across many briefs is filler, not evidence',
    falsePositiveRisk: 'low',
    v3Only: true,
    check: (b, ctx) => {
      const cache = ctx as LintContext & { _overused?: Map<string, string[]> };
      cache._overused ??= overusedTopLevelPages(ctx.allBriefs);
      const out: LintFinding[] = [];
      for (const [url, ids] of cache._overused) {
        if (ids[0] !== b.id) continue; // report each overused page once
        out.push({
          briefId: b.id,
          ruleId: 'RULE-V3-FILLER-LINKS',
          defectClass: 'C-V3-FILLER-LINKS',
          severity: 'S1',
          field: 'sources',
          quote: url,
          message: `Top-level page cited by ${ids.length} briefs (max 8); link the specific page instead`,
          falsePositiveRisk: 'low',
        });
      }
      return out;
    },
  },
  {
    id: 'RULE-V3-CONCEPT-REFS',
    defectClass: 'C-V3-CONCEPT-REFS-G3',
    severity: 'S1',
    rationale: 'G3 requires official concept references for the hard parts',
    falsePositiveRisk: 'low',
    v3Only: true,
    check: (b) => {
      const refs = b.conceptReferences;
      if (!Array.isArray(refs) || refs.length === 0) {
        return [{
          briefId: b.id,
          ruleId: 'RULE-V3-CONCEPT-REFS',
          defectClass: 'C-V3-CONCEPT-REFS-G3',
          severity: 'S1',
          field: 'conceptReferences',
          quote: 'missing',
          message: 'Missing conceptReferences (G3)',
          falsePositiveRisk: 'low',
        }];
      }
      const out: LintFinding[] = [];
      for (const ref of refs) {
        if (!ref.concept || !Array.isArray(ref.sources) || ref.sources.length === 0) {
          out.push({
            briefId: b.id,
            ruleId: 'RULE-V3-CONCEPT-REFS',
            defectClass: 'C-V3-CONCEPT-REFS-G3',
            severity: 'S1',
            field: 'conceptReferences',
            quote: ref?.concept || 'empty',
            message: 'Concept reference missing concept name or sources',
            falsePositiveRisk: 'low',
          });
          continue;
        }
        for (const s of ref.sources) {
          const err = isValidHttpSource(s);
          if (err) {
            out.push({
              briefId: b.id,
              ruleId: 'RULE-V3-CONCEPT-REFS',
              defectClass: 'C-V3-CONCEPT-REFS-G3',
              severity: 'S1',
              field: 'conceptReferences.sources',
              quote: s?.url || 'missing',
              message: err,
              falsePositiveRisk: 'low',
            });
          }
        }
      }
      return out;
    },
  },
  {
    id: 'RULE-V3-CANONICAL-SKILLS',
    defectClass: 'C-V3-CANONICAL-SKILLS-G2',
    severity: 'S1',
    rationale: 'G2 requires 3–8 core skills mapped exactly to src/data/ats/skills-taxonomy.json',
    falsePositiveRisk: 'low',
    v3Only: true,
    check: (b, ctx) => {
      const skills: string[] = b.canonicalSkills || [];
      if (skills.length < 3 || skills.length > 8) {
        return [{
          briefId: b.id,
          ruleId: 'RULE-V3-CANONICAL-SKILLS',
          defectClass: 'C-V3-CANONICAL-SKILLS-G2',
          severity: 'S1',
          field: 'canonicalSkills',
          quote: String(skills.length),
          message: `canonicalSkills must contain 3–8 taxonomy skills (got ${skills.length})`,
          falsePositiveRisk: 'low',
        }];
      }
      const unmapped = skills.filter((s) => !ctx.taxonomyCanonicals.has(s));
      if (unmapped.length === 0) return [];
      return [{
        briefId: b.id,
        ruleId: 'RULE-V3-CANONICAL-SKILLS',
        defectClass: 'C-V3-CANONICAL-SKILLS-G2',
        severity: 'S1',
        field: 'canonicalSkills',
        quote: unmapped.join(', '),
        message: `Unmapped canonicalSkills not in skills-taxonomy.json: ${unmapped.join(', ')}`,
        falsePositiveRisk: 'low',
      }];
    },
  },
  {
    id: 'RULE-V3-INTERVIEW-CONCEPTS',
    defectClass: 'C-V3-INTERVIEW-CONCEPTS-G4',
    severity: 'S1',
    rationale: 'G4 requires 4–6 concrete interview concepts linked to valid milestone IDs',
    falsePositiveRisk: 'low',
    v3Only: true,
    check: (b) => {
      const concepts: Array<{ concept: string; whereYouMeetIt: string }> = b.interviewConcepts || [];
      if (concepts.length < 4 || concepts.length > 6) {
        return [{
          briefId: b.id,
          ruleId: 'RULE-V3-INTERVIEW-CONCEPTS',
          defectClass: 'C-V3-INTERVIEW-CONCEPTS-G4',
          severity: 'S1',
          field: 'interviewConcepts',
          quote: String(concepts.length),
          message: `interviewConcepts must contain 4–6 items (got ${concepts.length})`,
          falsePositiveRisk: 'low',
        }];
      }
      const validIds = new Set((b.milestones || []).map((m: any, i: number) => m.id || `m${m.stepNumber || i + 1}`));
      const bad = concepts.filter((c) => !c.concept || !validIds.has(c.whereYouMeetIt));
      if (bad.length === 0) return [];
      return [{
        briefId: b.id,
        ruleId: 'RULE-V3-INTERVIEW-CONCEPTS',
        defectClass: 'C-V3-INTERVIEW-CONCEPTS-G4',
        severity: 'S1',
        field: 'interviewConcepts',
        quote: bad[0].whereYouMeetIt || 'missing',
        message: `Interview concept references unknown milestone id "${bad[0].whereYouMeetIt}"`,
        falsePositiveRisk: 'low',
      }];
    },
  },
  {
    id: 'RULE-V3-PROVENANCE',
    defectClass: 'C-V3-PROVENANCE',
    severity: 'S1',
    rationale: 'Every v3 brief must carry honest provenance metadata with all 6 gate results',
    falsePositiveRisk: 'low',
    v3Only: true,
    check: (b) => {
      const p = b.provenance;
      if (!p || p.method !== 'HireFlow Brief Method v3' || !/^\d{4}-\d{2}-\d{2}$/.test(p.lastChecked || '')) {
        return [{
          briefId: b.id,
          ruleId: 'RULE-V3-PROVENANCE',
          defectClass: 'C-V3-PROVENANCE',
          severity: 'S1',
          field: 'provenance',
          quote: String(p?.method ?? 'missing'),
          message: 'Missing or invalid provenance (requires method v3 and ISO lastChecked)',
          falsePositiveRisk: 'low',
        }];
      }
      const gates: Array<'G1' | 'G2' | 'G3' | 'G4' | 'G5' | 'G6'> = ['G1', 'G2', 'G3', 'G4', 'G5', 'G6'];
      const failing = gates.filter((g) => p.gateResults?.[g] !== 'pass');
      if (failing.length > 0) {
        return [{
          briefId: b.id,
          ruleId: 'RULE-V3-PROVENANCE',
          defectClass: 'C-V3-PROVENANCE',
          severity: 'S1',
          field: 'provenance.gateResults',
          quote: failing.join(','),
          message: `Published brief has non-passing gate(s): ${failing.join(', ')}`,
          falsePositiveRisk: 'low',
        }];
      }
      return [];
    },
  },
  {
    id: 'RULE-V3-PREREQ-IDS',
    defectClass: 'C-V3-PREREQ-IDS',
    severity: 'S1',
    rationale: 'prerequisiteBriefIds must point to existing briefs without self-references',
    falsePositiveRisk: 'low',
    v3Only: true,
    check: (b, ctx) => {
      const prereqs: string[] = b.prerequisiteBriefIds || [];
      const bad = prereqs.filter((id) => id === b.id || !ctx.briefIds.has(id));
      if (bad.length === 0) return [];
      return [{
        briefId: b.id,
        ruleId: 'RULE-V3-PREREQ-IDS',
        defectClass: 'C-V3-PREREQ-IDS',
        severity: 'S1',
        field: 'prerequisiteBriefIds',
        quote: bad.join(', '),
        message: `Invalid prerequisiteBriefIds: ${bad.join(', ')}`,
        falsePositiveRisk: 'low',
      }];
    },
  },
];

function loadTaxonomyCanonicals(root: string): Set<string> {
  const taxPath = path.join(root, 'src/data/ats/skills-taxonomy.json');
  const tax = JSON.parse(fs.readFileSync(taxPath, 'utf8')) as Array<{ canonical: string }>;
  return new Set(tax.map((t) => t.canonical));
}

export function lintBriefs(briefs: any[], options?: { v3Strict?: boolean; root?: string }): LintFinding[] {
  const root = options?.root ?? process.cwd();
  const ctx: LintContext = {
    allBriefs: briefs,
    briefIds: new Set(briefs.map((b) => b.id)),
    taxonomyCanonicals: loadTaxonomyCanonicals(root),
    validTrackIds: new Set(BRIEF_TRACKS.map((t) => t.id)),
    today: new Date(),
  };
  const v3Strict = Boolean(options?.v3Strict);
  const allFindings: LintFinding[] = [];
  for (const b of briefs) {
    for (const rule of LINT_RULES) {
      if (rule.v3Only && !v3Strict) continue;
      allFindings.push(...rule.check(b, ctx));
    }
  }
  return allFindings;
}

if (process.argv[1] && process.argv[1].endsWith('lint.ts')) {
  const root = process.cwd();
  const v3Strict = process.argv.includes('--v3-strict');
  const datasetPath = path.join(root, 'src/data/suite/project-briefs.json');
  const briefs = JSON.parse(fs.readFileSync(datasetPath, 'utf8'));

  console.log(`Running HireFlow Brief Linter (${v3Strict ? 'v3-strict' : 'baseline'}) across ${briefs.length} briefs...`);
  const findings = lintBriefs(briefs, { v3Strict, root });

  const severityCounts = { S0: 0, S1: 0, S2: 0, S3: 0 };
  const classCounts: Record<string, number> = {};
  findings.forEach((f) => {
    severityCounts[f.severity]++;
    classCounts[f.defectClass] = (classCounts[f.defectClass] || 0) + 1;
  });

  console.log(`\n--- LINT SUMMARY ---`);
  console.log(`Total Findings: ${findings.length}`);
  console.log(`Severity Breakdown:`, severityCounts);
  console.log(`Defect Class Breakdown:`, classCounts);

  const baselineJsonPath = path.join(root, 'docs/briefs/LINT_BASELINE.json');
  const baselineMdPath = path.join(root, 'docs/briefs/LINT_BASELINE.md');
  fs.writeFileSync(baselineJsonPath, JSON.stringify({ mode: v3Strict ? 'v3-strict' : 'baseline', summary: severityCounts, defectClasses: classCounts, findings }, null, 2), 'utf8');

  let md = `# HireFlow Brief Linter Report (${v3Strict ? 'v3-strict' : 'baseline'})\n\n`;
  md += `> **Audit Scope**: All ${briefs.length} project briefs in catalog\n`;
  md += `> **Total Findings**: ${findings.length}\n\n`;
  md += `## Severity Distribution\n`;
  md += `- **S0 (Critical)**: ${severityCounts.S0}\n`;
  md += `- **S1 (Major)**: ${severityCounts.S1}\n`;
  md += `- **S2 (Minor)**: ${severityCounts.S2}\n`;
  md += `- **S3 (Cosmetic)**: ${severityCounts.S3}\n\n`;
  md += `## Defect Class Breakdown\n`;
  md += `| Defect Class | Count | Severity | Rationale |\n|---|:---:|:---:|---|\n`;
  Object.entries(classCounts).forEach(([cls, count]) => {
    const rule = LINT_RULES.find((r) => r.defectClass === cls);
    md += `| \`${cls}\` | ${count} | \`${rule?.severity || 'S2'}\` | ${rule?.rationale || '—'} |\n`;
  });
  fs.writeFileSync(baselineMdPath, md, 'utf8');
  console.log(`\n✓ Saved ${baselineJsonPath} and ${baselineMdPath}`);
}
