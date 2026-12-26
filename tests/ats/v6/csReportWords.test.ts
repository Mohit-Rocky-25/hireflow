// What a computer science student reads in the report (read end to end on 26 Dec 2026).
import { describe, expect, it } from 'vitest';
import { runAtsEngine } from '@/features/ats/engine';
import { requiredShown, requiredShownNote } from '@/features/ats/v6/labels';
import { postName } from '@/features/ats/v6/postNames';
import { buildRoasterDocument } from '@/features/dossier/roasterDoc/build';
import { roasterMarkdown } from '@/features/dossier/roasterDoc/text';
import { skillsOf } from '@/features/suggest/jobText';
import { inputFromReport } from '@/features/suggest/input';
import { suggestFor } from '@/features/suggest/suggest';
import { DEFAULT_FACTORS } from '@/components/common/realityFactors';

const POST = `Backend Developer - Fresher
Requirements:
- Java and Spring Boot
- MySQL
- Kafka
- JWT authentication
- Unit testing
- Docker`;
const RESUME = `Asha Rao
asha@example.com | 9876543210
SKILLS
Java, Spring Boot, MySQL, Git
PROJECTS
Hostel mess app
- Java and Spring Boot; students book meals, cook sees the count
- Built the login with JWT and wrote unit tests for it, used by 60 students
- Used by the NSS unit of my college in one camp, 212 donors added
LEARNING
Learning Kafka from YouTube
EDUCATION
B.Tech CSE, 2026`;
const run = (resume: string, post: string) => {
  const res = runAtsEngine(resume, post, { today: new Date('2026-12-26T00:00:00Z') });
  if (!res.success || !res.result.v6) throw new Error('engine failed');
  return res.result as typeof res.result & { v6: NonNullable<typeof res.result.v6> };
};
const r = run(RESUME, POST);
const suggestions = suggestFor(inputFromReport(r.v6, { roleTitle: 'Backend Developer', jobText: POST, resumeText: RESUME }, 2026));
const md = roasterMarkdown(buildRoasterDocument({ result: r, resumeText: RESUME, jobText: POST, candidate: 'Asha Rao', roleTitle: 'Backend Developer', generatedAt: '2026-12-26T00:00:00Z', suggestions, factors: DEFAULT_FACTORS, site: 'https://hireflowco.vercel.app' }));

describe('the report a computer science student reads', () => {
  it('counts a skill being learned beside the ones shown, never among them', () => {
    const req = r.v6.requirements.filter((x) => x.tag === 'required');
    expect(requiredShown(r.v6).shown).toBe(req.filter((x) => ['work', 'project', 'listed'].includes(x.level)).length);
    expect(requiredShownNote(r.v6)).toContain('1 more being learned');
    expect(r.learningPath.items.find((i) => i.skillId === 'kafka')?.inProgress).toBe(true);
    expect(md).toMatch(/Kafka · Must-Have · Learning/);
  });

  it("calls a skill what the post calls it, once", () => {
    const labels = r.v6.requirements.map((x) => x.label);
    expect(labels).toContain('Unit testing');
    expect(labels.filter((l) => l === 'JWT')).toHaveLength(1);
    expect(postName('security_tools', 'Security Assessment Tools', '- Burp Suite, Nmap and Metasploit')).toBe('Burp Suite, Nmap, Metasploit');
    expect(postName('ci_cd', 'CI/CD Pipelines', 'CI/CD for mobile')).toBe('CI/CD Pipelines');
  });

  it('gives examples from software work only, and asks questions that make sense', () => {
    expect(md).not.toMatch(/street play|a drawing or a senior|Checked, Drew/);
    expect(md).not.toMatch(/yourself in (?:Java|Kotlin)|the NSS unit was right/);
  });

  it('starts with the beginner project and never calls a skill being learned known', () => {
    expect(suggestions.ownProject?.reason).toMatch(/^Start here: it shows Kafka/);
    const at = (t: string) => md.indexOf(t);
    for (const p of suggestions.projects) expect(at(suggestions.ownProject!.title)).toBeLessThan(md.lastIndexOf(p.brief.title));
    expect(suggestions.projects.map((p) => p.reason).join(' ')).not.toMatch(/Builds on your [^.]*Kafka/);
  });

  it('suggests only projects in the language the post asks for, and no exam labs to a student', () => {
    for (const p of suggestions.projects) {
      expect(p.brief.techStack[0]).not.toMatch(/^(?:Go|Python|Rust)\b/);
      expect(p.brief.id).not.toMatch(/^cert-/);
    }
  });

  it('names what a role usually wants only when the post names the role', () => {
    const vapt = run(RESUME, 'Security Intern (VAPT)\nRequirements:\n- Python or Bash scripting\n- Linux\n- Nmap, Burp Suite\n- Networking basics');
    expect(vapt.jobAnalysis.inferredRecommendations ?? []).toEqual([]);
  });
});

describe('short language names with a version', () => {
  it.each([['Go 1.26+', 'go'], ['Languages: Go 1.22, Python 3.12', 'go'], ['Rust (stable)', 'rust'], ['Swift 6', 'swift'], ['R 4.3', 'r'], ['C17, C++20', 'c']])('%s', (text, id) => {
    expect([...skillsOf([text])]).toContain(id);
  });
  it.each(['Go 24x7 support', 'ready to go 24 hours', 'Drove a Swift 5-door for deliveries', 'Go 2 market plan'])('%s is not a language', (text) => {
    expect([...skillsOf([text])].filter((x) => ['go', 'swift'].includes(x))).toEqual([]);
  });
});
