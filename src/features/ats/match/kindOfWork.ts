// ============================================================
// Question 1 without AI: is it the same kind of work? Read from job titles, because a title is what both sides use to say
// what somebody does. The technology is not part of it ("Java Developer" and ".NET Developer" are both developers): a
// different main technology is the second question.
// ============================================================

export type WorkKind =
  | 'development' | 'mobile' | 'testing' | 'database' | 'data' | 'data_science' | 'systems' | 'network' | 'devops'
  | 'analysis' | 'management' | 'sap' | 'design' | 'hardware' | 'training' | 'business';

/** First match wins, so the narrower kind stands before the wider one. */
const TITLES: ReadonlyArray<[WorkKind, RegExp]> = [
  ['training', /\b(?:trainer|instructor|faculty|lecturer|professor|teacher)\b/i],
  ['sap', /\b(?:sap|abap)\b(?=.{0,60}\b(?:consultant|developer|architect|analyst|lead|specialist|expert|programmer|administrator|manager|engineer|professional)s?\b)|\b(?:consultant|developer|architect|analyst|lead|specialist|expert|programmer)s?\b.{0,20}\b(?:sap|abap)\b/i],
  ['testing', /\b(?:test(?:er|ing)?|qa|sqa|quality\s+(?:assurance|analyst|engineer))\b.{0,30}\b(?:engineer|analyst|lead|manager|specialist|consultant|architect|developer|professional)s?\b|\b(?:software\s+|manual\s+|automation\s+|etl\s+)?testers?\b|\b(?:engineer|analyst|lead|developer)s?\b\s*(?:-|in|\/)?\s*(?:software\s+)?(?:test(?:ing)?|qa)\b/i],
  ['database', /\b(?:dba|database\s+(?:administrator|admin|engineer|consultant|specialist|lead))s?\b/i],
  ['data_science', /\b(?:data\s+scien\w+|machine\s+learning|deep\s+learning|nlp|computer\s+vision|ai)\b.{0,30}\b(?:engineer|scientist|researcher|developer|consultant|expert|analyst|intern|associate|lead)s?\b|\bdata\s+scien(?:tist|ce)s?\b/i],
  ['data', /\b(?:etl|bi|business\s+intelligence|business\s+objects?|data\s*(?:warehous\w+|engineer\w*|analy\w+|architect|stage)|big\s*data|hadoop|informatica|tableau|talend|cognos|msbi|power\s*bi)\b.{0,40}\b(?:engineer|developer|analyst|architect|consultant|administrator|admin|lead|specialist|professional|expert)s?\b|\bdata\s+(?:engineer|analyst|architect)s?\b/i],
  ['devops', /\b(?:devops|dev\s+ops|sre|site\s+reliability|cloud|build\s+(?:and|&)\s+release|release)\b.{0,30}\b(?:engineer|architect|consultant|lead|administrator|specialist|manager|professional)s?\b|\bdevops\b/i],
  ['network', /\b(?:network(?:ing)?|firewall|security|noc|ccna|cisco|voip)\b.{0,40}\b(?:engineer|administrator|admin|analyst|architect|consultant|specialist|support|lead)s?\b/i],
  ['systems', /\b(?:system|systems|linux|unix|windows|server|desktop|it|technical|infrastructure|helpdesk|help\s+desk|service\s+desk|production|application|escalation|storage|vmware|middleware|weblogic|jboss)\b.{0,30}\b(?:administrator|admin|support|engineer(?=\s*(?:-|,|$|\bat\b))|executive|technician)s?\b|\bsupport\s+(?:engineer|executive|analyst|specialist)s?\b/i],
  ['mobile', /\b(?:android|ios|iphone|mobile(?:\s+app(?:lication)?s?)?|swift|flutter|react\s+native)\b.{0,30}\b(?:developer|engineer|programmer|lead|architect)s?\b/i],
  ['management', /\b(?:project|program(?:me)?|delivery|engineering|product|it|service)\s+(?:manager|head|director)s?\b|\b(?:scrum\s+master|pmo)\b/i],
  ['analysis', /\b(?:business|functional|system|process)\s+(?:analyst|consultant)s?\b/i],
  ['hardware', /\b(?:electrical|electronics?|mechanical|vlsi|embedded|hardware|physical\s+design|rtl|pcb|panel|civil)\b.{0,30}\b(?:engineer|developer|technician|designer|lead)s?\b/i],
  ['design', /\b(?:graphic|ui|ux|ui\/ux|web|visual)\s+designers?\b/i],
  ['development', /\b(?:developer|programmer|sde|software\s+(?:development\s+)?engineer|development\s+engineer|(?:java|dot\s*net|\.net|php|python|web|front[\s-]*end|back[\s-]*end|full[\s-]*stack|sales\s*force|c\+\+|as\s*\/?\s*400|mainframe|sharepoint|node|angular)\b.{0,25}\b(?:lead|architect|consultant|engineer|specialist|professional)|tech(?:nical)?\s+(?:lead|architect)|member\s+of\s+technical\s+staff|programmer\s+analyst)s?\b/i],
  ['business', /\b(?:sales|marketing|hr|human\s+resources?|recruit\w+|account(?:s|ant|ing)?|finance|bpo|customer)\b.{0,25}\b(?:executive|manager|officer|associate|specialist|lead|analyst|administration)s?\b/i],
];

/** Kinds that share much of the daily work, so a move between them is a stretch and not a change of field. */
const CLOSE: ReadonlyArray<ReadonlySet<WorkKind>> = [
  new Set(['development', 'mobile']), new Set(['development', 'devops']), new Set(['development', 'data']), new Set(['development', 'testing']), new Set(['development', 'design']), new Set(['development', 'management']),
  new Set(['development', 'data_science']), new Set(['development', 'database']), new Set(['development', 'sap']), new Set(['development', 'analysis']),
  new Set(['database', 'data']), new Set(['database', 'systems']), new Set(['data', 'data_science']), new Set(['data', 'analysis']), new Set(['data', 'testing']), new Set(['data', 'sap']),
  new Set(['systems', 'network']), new Set(['systems', 'devops']), new Set(['network', 'devops']), new Set(['testing', 'analysis']), new Set(['testing', 'management']), new Set(['analysis', 'management']), new Set(['sap', 'analysis']),
  new Set(['devops', 'management']), new Set(['systems', 'management']), new Set(['systems', 'analysis']),
];

/** Testing of machines and circuits carries the same title as testing of software. */
const SOFTWARE_TEST = /\b(?:software|selenium|test\s*cases?|sdlc|stlc|regression|bugs?|defects?|jira|automation\s+test\w*|web\s*sites?|web\s+applications?|uat|sql)\b/i;

export function kindOfTitle(title: string): WorkKind | null {
  const t = title.replace(/_+/g, ' ');
  return TITLES.find(([, re]) => re.test(t))?.[0] ?? (/^\s*(?:sap|abap)\b/i.test(t) ? 'sap' : null);
}

export type KindAnswer = { answer: 'same' | 'close' | 'different' | 'unknown'; post: WorkKind | null; person: WorkKind[]; line: string | null };

/** `titles`: the titles the resume gives its jobs, latest first where it does. */
export function compareKinds(postTitle: string, titles: readonly string[], resumeText: string): KindAnswer {
  const post = kindOfTitle(postTitle);
  const read = titles.flatMap((line) => {
    const kind = kindOfTitle(line);
    return kind ? [{ line, kind: kind === 'testing' && !SOFTWARE_TEST.test(resumeText) ? ('hardware' as const) : kind }] : [];
  });
  const person = [...new Set(read.map((r) => r.kind))];
  if (!post || person.length === 0) return { answer: 'unknown', post, person, line: null };
  const same = read.find((r) => r.kind === post);
  if (same) return { answer: 'same', post, person, line: same.line };
  const near = read.find((r) => CLOSE.some((c) => c.has(post) && c.has(r.kind)));
  return { answer: near ? 'close' : 'different', post, person, line: (near ?? read[0]).line };
}
