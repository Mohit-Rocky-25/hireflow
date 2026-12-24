// ============================================================
// ATS Resume Roaster V6 — a tool listed under Skills, backed by a line of real work.
// People list SolidWorks, then write "Modelled the bracket after three stands cracked". The line is real and the
// tool is their own claim; only the link between them is ours, so the person is asked to confirm it.
// ============================================================

import { NAMED_BY_CHILD, SHOWN_WITH, WRITTEN_IN } from '../../../config/impliedSkills';
import { saysWhatWasDone } from './lineContext';
import { isNotUsageOf, levelOfSection, type DirectMention } from './levels';

const MIN_DEPTH = 1.5;
type Index = ReadonlyMap<string, DirectMention[]>;

/** Tool -> the wider skills it belongs to, with the other tools that do the same job. */
const FAMILIES: ReadonlyMap<string, Array<{ parent: string; rivals: readonly string[] }>> = (() => {
  const out = new Map<string, Array<{ parent: string; rivals: readonly string[] }>>();
  const add = (parent: string, children: readonly string[]) => {
    for (const c of children) out.set(c, [...(out.get(c) ?? []), { parent, rivals: children.filter((x) => x !== c) }]);
  };
  for (const [parent, children] of Object.entries(NAMED_BY_CHILD)) add(parent, children);
  return out;
})();
/** A language is not a family of tools: Python work does not show that Django was the framework. */
const LANGUAGES = new Set(Object.keys(WRITTEN_IN));

/** "ML engineer, farm start-up, since 2023" names the field; it does not describe work a tool could belong to. */
const saysSomething = (line: string) => saysWhatWasDone(line) || (/\d/.test(line) && line.split(/\s+/).length >= 6 && !/^[^.]{0,120}\b(?:19|20)\d{2}\b[^.]{0,30}$/.test(line));
const isUse = (id: string, m: DirectMention) =>
  !m.bareList && !m.claimOnly && !m.byOthers && levelOfSection(m.section) !== 'listed' && saysSomething(m.line) && !isNotUsageOf(new Set([id]), m.line);

function best(found: DirectMention[]): DirectMention | null {
  return found.reduce<DirectMention | null>((b, m) => {
    if (!b) return m;
    const step = Number(levelOfSection(m.section) === 'work') - Number(levelOfSection(b.section) === 'work');
    return step > 0 || (step === 0 && (m.depth ?? 0) > (b.depth ?? 0)) ? m : b;
  }, null);
}

/** Lines of work and projects, once each. */
const LINES = new WeakMap<Index, DirectMention[]>();
function workLines(index: Index): DirectMention[] {
  let all = LINES.get(index);
  if (!all) {
    const seen = new Map<string, DirectMention>();
    for (const list of index.values()) for (const m of list) if (!seen.has(m.line)) seen.set(m.line, m);
    all = [...seen.values()].filter((m) => !m.bareList && !m.claimOnly && levelOfSection(m.section) !== 'listed');
    LINES.set(index, all);
  }
  return all;
}

export function usedThoughOnlyListed(ids: readonly string[], index: Index): { id: string; mention: DirectMention } | null {
  for (const id of ids) {
    if (!index.has(id)) continue;
    const found: DirectMention[] = [];
    const uses = (skill: string) => (index.get(skill) ?? []).filter((m) => isUse(skill, m));
    const rule = SHOWN_WITH[id];
    if (rule && !(rule.rivals ?? []).some((r) => index.has(r))) {
      for (const by of rule.by ?? []) found.push(...uses(by));
      if (rule.words) found.push(...workLines(index).filter((m) => rule.words!.test(m.line)));
    }
    if (!rule) {
      for (const { parent, rivals } of FAMILIES.get(id) ?? []) {
        if (LANGUAGES.has(parent) || rivals.some((r) => index.has(r))) continue;
        found.push(...uses(parent));
      }
    }
    // The link is ours, not the resume's, so an empty project cannot carry it.
    const mention = best(found.filter((m) => levelOfSection(m.section) === 'work' || (m.depth ?? 0) >= MIN_DEPTH));
    if (mention) return { id, mention };
  }
  return null;
}
