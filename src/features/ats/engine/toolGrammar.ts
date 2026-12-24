// "Built a page in Angular to show marks" names a tool by the way the sentence is built, whatever other
// words the line holds. "Fixed the angular alignment" does not. This is the one place that reads such
// wording, so every skill whose name is also an ordinary word is treated the same way.

const MAKING =
  /\b(?:built|build(?:ing|s)?|made|mak(?:e|es|ing)|created?|creat(?:es|ing)|develop(?:ed|s|ing)?|wrote|writ(?:e|es|ing|ten)|cod(?:e|ed|es|ing)|program(?:med|ming)?|implement(?:ed|s|ing)?|design(?:ed|s|ing)?|deploy(?:ed|s|ing)?|automat(?:ed|es|ing)|train(?:ed|ing)|migrat(?:ed|ing)|ported|rewrote|rewritten|set\s+up|processed|analy[sz](?:ed|ing)|tested|scripted|engineered|maintained|refactored|optimi[sz](?:ed|ing))\b/i;
const MADE_WITH = /\b(?:in|on|with|using|via|through|to)\s+(?:the\s+)?$/i;
const MADE_IN = /\b(?:in|using)\s+$/i;
const USED = /\b(?:us(?:e|es|ed|ing)|utili[sz](?:e|es|ed|ing)|leverag(?:e|es|ed|ing)|learn(?:ed|t|ing)?|appl(?:ied|ying)|adopt(?:ed|ing)|chose|choosing|integrat(?:ed|ing)|configur(?:ed|ing))\s+$/i;
const WORKED_ON = /\bwork(?:s|ed|ing)?\s+(?:on|with|in)\s+$/i;
const KNOWS =
  /\b(?:experience|experienced|knowledge|proficien\w*|expertise|expert|familiar\w*|skilled|skills?|exposure|hands-on|competen\w*|understanding|command|comfortable|certified|trained|fundamentals|basics|working\s+knowledge|years?)\s+(?:of|in|with|on|to|using)\s+$|\b(?:know(?:s|ing)?|master(?:ed)?)\s+$/i;
/** What may follow the name when it stands alone: the end, punctuation, or a word that starts a new phrase. */
const STANDS_ALONE =
  /^\s*(?:$|[,.;:)|/&+]|[-\u2013\u2014]\s|\((?!\d{4}))|^\s+(?:to|for|and|or|with|in|on|at|by|that|which|during|as|from|so|where|while|when|over|is|was|are|well|preferred|required|mandatory|essential|desir(?:able|ed)|needed|a\s+plus|v?\d+(?:\.\d+)*\b)(?![\w-])/i;
const TOOL_NOUN =
  /^\s+(?:js\s+)?(?:apps?|applications?|pages?|web\s?(?:site|app|page)s?|websites?|sites?|dashboards?|components?|forms?|front-?\s?ends?|back-?\s?ends?|apis?|servers?|services?|micro-?services?|scripts?|programs?|projects?|modules?|librar(?:y|ies)|frameworks?|bots?|plugins?|packages?|pipelines?|jobs?|clusters?|models?|tests?|test\s+(?:suite|cases?)s?|queries|tables?|code(?:base)?|cli|ui|sdk|developers?|engineers?|programmers?|programming|language|experience|skills?|certification|course|portal|games?|tool|blog|store|widgets?|routes?|endpoints?|functions?|charts?)\b/i;
const SOFTWARE_WORD =
  /\b(?:apis?|apps?|web\s?(?:site|page|app)?s?|site|websites?|portal|software|code|server|back-?end|front-?end|database|login|dashboard|data|dataset|script|bot|model|endpoint|quiz|deploy\w*|automat\w*|tests?|testing|program\w*)\b/i;

export interface ToolGrammarOptions {
  /** Also a person's name: "worked with Julia" says nothing about the language. */
  person?: boolean;
}

export function namedAsTool(clause: string, start: number, end: number, opts: ToolGrammarOptions = {}): boolean {
  const name = clause.slice(start, end);
  const before = clause.slice(0, start);
  const after = clause.slice(end);
  const alone = STANDS_ALONE.test(after);
  // "Experience with flask", "knowledge of Angular": small letters are fine here.
  if (alone && KNOWS.test(before)) return true;
  const capital = /[A-Z]/.test(name);
  if (!capital && !SOFTWARE_WORD.test(before + ' ' + after)) return false;
  if (alone && USED.test(before)) return true;
  if (alone && MAKING.test(before) && (opts.person ? MADE_IN : MADE_WITH).test(before)) return true;
  if (!capital) return false;
  if (alone && !opts.person && WORKED_ON.test(before)) return true;
  return TOOL_NOUN.test(after);
}
