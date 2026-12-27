// "HTML/CSS/JavaScript" asks for all three; "React/Angular/Vue" asks for one. A slash is read as "any of these" unless the
// two names beside it are used together on one job. Only such pairs are listed; anything else stays a choice.

const STACKS: readonly string[][] = [
  ['html', 'css', 'javascript', 'jquery', 'bootstrap', 'ajax'],
  ['java', 'java_ee', 'jsp', 'servlets', 'ejb', 'jdbc', 'spring_framework', 'spring_boot', 'hibernate'],
  ['csharp', 'aspnet_core', 'ado_net', 'wcf', 'linq', 'mvc', 'dotnet', 'sql_server', 'entity_framework'],
  ['php', 'mysql', 'laravel', 'wordpress_cms'],
  ['python', 'django', 'flask', 'fastapi', 'pandas_numpy'],
  ['docker', 'kubernetes'],
  ['visual_basic', 'classic_asp'],
];
/** Names of the wide list, by the entry they stand for here. */
const SAME_AS: Readonly<Record<string, string>> = { spring: 'spring_framework', j2ee: 'java_ee', oracle: 'oracle_db', html5: 'html', css3: 'css', dhtml: 'html', asp_net: 'aspnet_core', net: 'dotnet', postgres: 'postgresql', visual_basic_net: 'csharp' };
const plain = (id: string): string => {
  const n = id.replace(/^name:/, '');
  return SAME_AS[n] ?? n;
};
/** Same stack, still one or the other: web frameworks of one language. */
const EITHER: ReadonlySet<string> = new Set(['django|flask', 'fastapi|flask', 'django|fastapi', 'laravel|wordpress_cms', 'spring_boot|spring_framework']);
/** Markup and style are never a choice against anything. */
const ALWAYS_BESIDE: ReadonlySet<string> = new Set(['html', 'css']);
const LANGUAGES: ReadonlySet<string> = new Set(['java', 'python', 'csharp', 'php', 'javascript', 'go', 'ruby', 'kotlin', 'nodejs', 'node_js', 'java_ee', 'aspnet_core', 'classic_asp', 'visual_basic', 'vb_net']);
const DATABASES: ReadonlySet<string> = new Set(['sql', 'mysql', 'postgresql', 'oracle_db', 'sql_server', 'mongodb', 'dbms_fundamentals']);

export function usedTogether(x: string, y: string): boolean {
  const [a, b] = [plain(x), plain(y)];
  if (a === b) return false;
  if (ALWAYS_BESIDE.has(a) || ALWAYS_BESIDE.has(b)) return true;
  if ((LANGUAGES.has(a) && DATABASES.has(b)) || (LANGUAGES.has(b) && DATABASES.has(a))) return true;
  return !EITHER.has([a, b].sort().join('|')) && STACKS.some((s) => s.includes(a) && s.includes(b));
}
