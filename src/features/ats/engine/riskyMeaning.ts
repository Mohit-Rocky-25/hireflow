// Decides what a short name with several meanings stands for in one line (see src/config/riskyNames.ts).
import { RISKY_NAMES, RISKY_WRITTEN, type RiskyName } from '../../../config/riskyNames';
import { ENGINEERING_BRANCHES, isPhysicalEngineering } from '../knowledge/taxonomy/engineeringPack';

interface Mention {
  skill: { id: string };
  start: number;
  end: number;
  uncertain?: boolean;
}

/** Short names that are also everyday words: small letters never mean the skill. */
const ORDINARY = new Set('doors cameo can lin fat sat halt ran dip reach most ups facts som rapid doors feed ate soap san creo wind relay blast glue hart ems lean stride tara cad pam cts sis'.split(' '));

const ruleFor = (skillId: string, written: string): RiskyName | undefined =>
  RISKY_NAMES.get(written.toLowerCase())?.find((r) => r.skill === skillId);

export const hasRiskyRule = (skillId: string, written: string): boolean => ruleFor(skillId, written) !== undefined;

const SPELLINGS = (written: string) => new Set([RISKY_WRITTEN.get(written.toLowerCase()) ?? '', written.toUpperCase(), ...(written.toLowerCase() === 'lora' ? ['LoRa', 'LoRA'] : [])]);

const count = (re: RegExp | undefined, text: string): number => (re ? new Set([...text.matchAll(new RegExp(re.source, 'gi'))].map((m) => m[0].toLowerCase())).size : 0);

const sameField = (a: string, b: string): boolean => {
  const x = ENGINEERING_BRANCHES.get(a);
  const y = ENGINEERING_BRANCHES.get(b);
  return Boolean(x && y && x.some((branch) => branch !== 'COMMON' && y.includes(branch)));
};

/**
 * Drops names the line shows to mean something else. A name the line says nothing about is kept and marked
 * `uncertain`: the rest of the resume settles it (settleUncertain).
 */
export function dropRiskyNames<T extends Mention>(raw: T[], clause: string): T[] {
  const rule = (m: T) => ruleFor(m.skill.id, clause.slice(m.start, m.end));
  if (!raw.some(rule)) return raw;
  const plain = raw.filter((m) => !rule(m));
  return raw.flatMap((m) => {
    const r = rule(m);
    if (!r) return [m];
    const written = clause.slice(m.start, m.end);
    // The rest of the line, without the name itself.
    const rest = `${clause.slice(0, m.start)} \u00a7 ${clause.slice(m.end)}`;
    const for_ = count(r.own, rest);
    // "Reach out", "can be": the other meaning may be told by the name and the word after it.
    const against = count(r.never, rest) + (count(r.never, clause) > count(r.never, rest) ? 1 : 0);
    if (!r.any) {
      const small = written === written.toLowerCase();
      if (small && (ORDINARY.has(written) || for_ === 0)) return [];
      if (!small && !SPELLINGS(written).has(written)) return [];
    }
    if (against > 0) return for_ > against ? [m] : [];
    if (for_ > 0) return [m];
    // A skill entry on its own, or beside a skill of the same branch.
    const alone = rest.replace(/^[\s\-*\u2022\u25aa\u25cf\u25e6]+/, '').replace(/[\s.,;:]+$/, '') === '\u00a7';
    const beside = plain.some((o) => sameField(o.skill.id, m.skill.id) && !(o.start < m.end && m.start < o.end));
    return [beside || (alone && (RISKY_NAMES.get(written.toLowerCase())?.length ?? 0) < 2) ? m : { ...m, uncertain: true }];
  });
}

/** Skills of the same branch the resume must name elsewhere before an unclear short name counts. */
export const FIELD_SKILLS_NEEDED = 2;

/** Skill ids whose unclear names count, given every skill the document names clearly. */
export function settleUncertain(uncertain: Iterable<string>, certain: Iterable<string>): Set<string> {
  const known = [...new Set(certain)];
  const out = new Set<string>();
  for (const id of uncertain) if (known.filter((k) => k !== id && sameField(k, id)).length >= FIELD_SKILLS_NEEDED) out.add(id);
  return out;
}

/** Words that only software, data and web lines use. */
const SOFTWARE_LINE =
  /\b(?:apis?|https?|json|css|html|dom|react|angular|vue|node(?:\.?js)?|javascript|typescript|npm|webpack|browser|frontend|backend|full[\s-]?stack|microservices?|endpoints?|webhooks?|docker|kubernetes|k8s|helm|terraform|postgres\w*|mysql|mongodb|redis|kafka|sql|databases?|schema|queries|query|cach(?:e|ed|ing)|repository|github|gitlab|pull\s+requests?|pytest|jest|vitest|junit|playwright|cypress|test\s+suite|mock(?:s|ed)?|django|flask|fastapi|spring\s?boot|resilience4j|graphql|grpc|oauth|jwt|tokens?|tokeni[sz]\w*|ci\/cd|deploy(?:s|ed|ment)?|serverless|lambda|s3|aws|gcp|azure|cloudfront|ec2|sre|slo|latency|requests?\s+per|backtest\w*|dataset|pandas|numpy|scikit\w*|sklearn|pytorch|tensorflow|xgboost|lightgbm|isotonic|classifier|probabilit(?:y|ies)|precision|recall|embeddings?|llms?|gpt|rag|prompts?|inference|adapters?|fine[\s-]?tun\w*|smart\s+contracts?|solidity|erc-?20|blockchain|malloc|allocator|syscalls?|linux\s+kernel|namespaces?|stdin|stdout|markdown|parsers?|static\s+site|saas|devops|software\s+engineer\w*|web\s+app\w*|frameworks?)\b/i;
/** Two-word names that code uses too. */
const SHARED_PAIRS = /^(?:circuit\s+breakers?|crash\s+tests?|static\s+analysis|access\s+control|size\s+checks?|cycle\s+times?|scale-?up|control\s+systems?|cold\s+start|power\s+systems?|fault\s+detection)$/i;
/** Names that are only right in these capitals: "Users can log in" is not a CAN log, "LoRA adapters" are not LoRa radio. */
const WRITTEN_AS: Readonly<Record<string, string>> = { can: 'CAN', lora: 'LoRa', lin: 'LIN', scope: 'scope', hart: 'HART' };

/**
 * "pytest fixtures", "circuit breakers per upstream service", "a static site generator": ordinary words that
 * are also shop-floor words. In a line about software they count only beside something clearly physical.
 */
export function dropSoftwareSense<T extends Mention>(raw: T[], clause: string): T[] {
  const written = (m: T) => clause.slice(m.start, m.end);
  const kept = raw.filter((m) => {
    const first = /^[A-Za-z]+/.exec(written(m))?.[0] ?? '';
    const right = WRITTEN_AS[first.toLowerCase()];
    return !right || right === first || !/^(?:can|lora|lin|hart)$/i.test(first);
  });
  if (!SOFTWARE_LINE.test(clause)) return kept;
  const ordinary = (m: T) => {
    const w = written(m);
    if (!/^[A-Za-z][a-z]*(?:[\s-][a-z]+)*$/.test(w) || (/\s/.test(w) && !SHARED_PAIRS.test(w))) return false;
    // "with Arduino", "in Simulink": a capital in the middle of a sentence is a name.
    return /^[a-z]/.test(w) || /(?:^|[.:;|(]\s*|^[\s\-*\u2022]+)$/.test(clause.slice(0, m.start));
  };
  const physical = kept.filter((m) => isPhysicalEngineering(m.skill.id));
  const plain = physical.filter((m) => !ordinary(m));
  return plain.length > 0 ? kept : kept.filter((m) => !physical.includes(m));
}
