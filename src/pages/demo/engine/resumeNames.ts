// A quick, light check for the company grid: does the resume name this skill? The real evaluation,
// with evidence levels and quotes, runs when a role is evaluated.

const OTHER_NAMES: Record<string, string[]> = {
  dsa: ['data structures', 'algorithms', 'dsa', 'leetcode', 'competitive programming'],
  systemdesign: ['system design', 'distributed systems', 'microservices', 'scalable'],
  web: ['react', 'angular', 'vue', 'html', 'javascript', 'typescript', 'next.js', 'nextjs'],
  devops: ['devops', 'docker', 'kubernetes', 'k8s', 'ci/cd', 'jenkins', 'terraform'],
  databases: ['sql', 'mysql', 'postgresql', 'postgres', 'mongodb', 'database', 'databases', 'dbms'],
  ml: ['machine learning', 'deep learning', 'pytorch', 'tensorflow', 'scikit-learn'],
  cloud: ['aws', 'azure', 'gcp', 'google cloud'],
};

const has = (text: string, term: string) =>
  new RegExp(`(?<![a-z0-9+#])${term.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![a-z0-9+#])`).test(text);

export function resumeNames(resume: string, skill: string, label: string): boolean {
  const text = resume.toLowerCase();
  return [skill, label, ...label.split(/\s*[/&]\s*/), ...(OTHER_NAMES[skill] ?? [])].some((t) => t.length > 0 && has(text, t));
}
