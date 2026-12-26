import { describe, expect, it } from 'vitest';
import { suggestFor, type SuggestInput, type SuggestNeed } from '../suggest';
import { ALL_TAXONOMY_SKILLS } from '../../ats/knowledge/taxonomy';
import { ALL_OPPORTUNITIES } from '../../suite/credentials/data/opportunitiesData';
import { BRIEF_LIST } from '../../suite/briefs/briefIndex';
import { BRIEF_TRACKS } from '../../suite/briefs/briefCore';
import steps from '../../../data/suite/project-briefs.steps.json';
import openSource from '../../../data/suite/open-source-projects.json';
import { CERTIFICATE_SKILLS, COMMON_SKILLS, LANGUAGE_IDS, ROLE_FIELDS, SAME_KIND, SAME_SKILL } from '../params';
import { careerStage, industryOf, workText } from '../jobText';

const need = (label: string, skillIds: string[], level: SuggestNeed['level'] = 'missing', tag: SuggestNeed['tag'] = 'required', quote = `Hands-on experience with ${label}`): SuggestNeed => ({ label, skillIds, level, tag, quote });

const JAVA = `Riya\nB.Tech Computer Science, 2026\nSkills: Java, Spring Boot, MySQL, Git\nLibrary Management System\n- Built a REST API in Spring Boot with a MySQL database`;
const MERN = `Arjun\nB.Tech IT, 2026\nSkills: JavaScript, React, Node.js, MongoDB\nTourly\n- Built a travel site with React and Node.js, storing trips in MongoDB`;
const ANALYST = `Sneha\nData Analyst, RetailCo, 2021 - Present\n- Wrote SQL on a 12 million row table and built Power BI dashboards\n- Cleaned survey data in Python with Pandas`;

const backend = (resumeText: string, extra: Partial<SuggestInput> = {}): SuggestInput => ({
  roleTitle: 'Backend Engineer', year: 2026, resumeText,
  jobText: 'Backend Engineer\nYou will build payment services that process orders and refunds.\nRequirements\nKafka event streaming\nRedis caching\nPostgreSQL\nDistributed systems\nKubernetes',
  needs: [need('Kafka', ['kafka'], 'missing', 'required', 'Kafka event streaming'), need('Redis', ['redis']), need('PostgreSQL', ['postgresql']), need('Distributed Systems', ['distributed_systems']), need('Kubernetes', ['kubernetes'], 'missing', 'preferred')],
  ...extra,
});
const dataPost = (resumeText: string): SuggestInput => ({
  roleTitle: 'Data Engineer', year: 2026, resumeText,
  jobText: 'Data Engineer\nBuild batch pipelines and a warehouse for analytics.\nRequirements\ndbt\nAirflow\nData modeling\nSnowflake',
  needs: [need('dbt', ['dbt']), need('Airflow', ['airflow']), need('Data Modeling', ['data_modeling']), need('Snowflake', ['snowflake'])],
});
const ids = (i: SuggestInput) => suggestFor(i).projects.map((p) => p.brief.id);

describe('suggestions follow the job post', () => {
  it('two different posts give one person different projects, courses and open source', () => {
    const a = suggestFor(backend(JAVA));
    const b = suggestFor(dataPost(JAVA));
    // A student gets fewer than three when fewer are within reach (26 Dec 2026).
    for (const s of [a, b]) expect(s.projects.length).toBeGreaterThanOrEqual(2);
    expect(a.projects.map((p) => p.brief.id).filter((x) => b.projects.some((p) => p.brief.id === x))).toEqual([]);
    expect(a.openSource.map((o) => o.project.id)).not.toEqual(b.openSource.map((o) => o.project.id));
    expect(a.certificates.map((c) => c.record.id)).not.toEqual(b.certificates.map((c) => c.record.id));
  });

  it('every project is about something the post asks for, and quotes the post word for word', () => {
    for (const input of [backend(JAVA), backend(MERN), dataPost(ANALYST)]) {
      for (const p of suggestFor(input).projects) {
        expect(p.proves.length + p.builds.length).toBeGreaterThan(0);
        for (const x of [...p.proves, ...p.builds]) expect(input.needs.map((n) => n.label)).toContain(x);
        for (const a of p.answers) expect(input.needs.map((n) => n.quote)).toContain(a.quote);
      }
    }
  });

  it('knows a software job by its skills when the title does not say so, and only then', () => {
    const it_ = { ...backend(MERN), roleTitle: 'Systems Engineer (Fresher)', jobText: 'Systems Engineer (Fresher)\nRequired:\nJava\nDSA\nSQL\nCommunication', needs: [need('Java', ['java']), need('DSA', ['dsa'], 'listed'), need('SQL', ['sql'], 'listed'), need('Communication Skills', ['communication_skills'])] };
    // Only projects a student can finish are shown, so there may be fewer than three (26 Dec 2026).
    const software = suggestFor(it_).projects;
    expect(software.length).toBeGreaterThan(0);
    expect(software.every((p) => p.brief.difficulty !== 'advanced')).toBe(true);
    const sales = { ...it_, roleTitle: 'Licensing Coordinator', jobText: 'Licensing Coordinator\nTrack contracts\nExcel\nSQL reports', needs: [need('SQL', ['sql']), need('Communication Skills', ['communication_skills']), need('Contract Management', ['contract_management']), need('Budgeting', ['budgeting'])] };
    expect(suggestFor(sales).projects).toEqual([]);
  });

  it('does not read the Hypothesis testing library as statistics', () => {
    const post = { ...dataPost(ANALYST), roleTitle: 'Data Analyst', jobText: 'Data Analyst\nRun A/B tests\nRequirements\nPython\nStatistics', needs: [need('A/B Testing', ['ab_testing', 'statistics', 'statistical_analysis', 'hypothesis_testing']), need('Python', ['python'], 'listed')] };
    const all = suggestFor(post);
    expect([...all.projects, ...all.moreProjects].map((p) => p.brief.id)).not.toContain('brief-tar-gzip-decompressor');
  });

  it('asks for the post\'s own tool when the project uses another of the same kind', () => {
    const input = backend(JAVA, { roleTitle: 'Cloud Engineer', jobText: 'Cloud Engineer\nRun our platform on Azure\nRequirements\nAzure\nTerraform', needs: [need('Azure', ['azure']), need('Terraform', ['terraform'])] });
    const all = suggestFor(input);
    expect([...all.projects, ...all.moreProjects].flatMap((p) => p.shape).some((s) => s === 'Use Azure instead of AWS, because this post asks for it.')).toBe(true);
  });
});

describe('suggestions follow the person', () => {
  it('the same post gives people with different resumes different projects', () => {
    const [java, mern] = [ids(backend(JAVA)), ids(backend(MERN))];
    expect(java).not.toEqual(mern);
  });

  it('is stable: the same resume and post always give the same answer', () => {
    expect(suggestFor(backend(JAVA))).toEqual(suggestFor(backend(JAVA)));
  });

  it('two people with the same skills are not all sent to the same project', () => {
    const seen = new Set<string>();
    for (let i = 0; i < 12; i++) ids(backend(`Student ${i}\nstudent${i}@example.com\n${JAVA}`)).forEach((x) => seen.add(x));
    expect(seen.size).toBeGreaterThan(3);
  });

  // Owner decision, 26 Dec 2026: each skill's own card says what to build first, which certificate is worth it and
  // where a beginner can contribute.
  it('starts a student with the project from the card of the biggest gap', () => {
    const s = suggestFor(backend(JAVA, { roleTitle: 'Java Developer', needs: [need('Java', ['java'], 'project'), need('Docker', ['docker'], 'learning', 'preferred'), need('Computer Networks', ['tcp_ip'], 'listed'), need('Kafka', ['kafka'], 'missing', 'preferred')] }));
    expect(s.ownProject?.title).toBe('One command to run your project');
    expect(s.ownProject?.reason).toMatch(/shows Docker/);
  });
  it('gives a beginner no advanced project, no networking exam for a Java job and no huge code base', () => {
    const s = suggestFor(backend(JAVA, { roleTitle: 'Java Developer', needs: [need('Java', ['java'], 'project'), need('Computer Networks', ['tcp_ip'], 'listed'), need('Kafka', ['kafka'], 'missing', 'preferred')] }));
    expect([...s.projects, ...s.moreProjects].map((p) => p.brief.difficulty)).not.toContain('advanced');
    expect(s.certificates.map((c) => c.record.id)).not.toContain('cert-ccna');
    expect(s.openSource.map((o) => o.project.repo)).toContain('TheAlgorithms/Java');
    expect(s.openSource.map((o) => o.project.repo)).not.toContain('apache/kafka');
    expect(s.openSource.map((o) => o.project.repo)).not.toContain('wireshark/wireshark');
  });
  it('never sends a Java job a project written in another language', () => {
    const s = suggestFor(backend(JAVA, { roleTitle: 'Java Developer', needs: [need('Java', ['java']), need('Redis', ['redis']), need('REST APIs', ['rest_apis'])] }));
    for (const p of [...s.projects, ...s.moreProjects]) expect(p.brief.title).not.toMatch(/\b(?:in Go|Flutter|in Rust|in Python|TypeScript)\b/);
  });

  it('does not suggest a certificate the resume already has', () => {
    const input = dataPost(ANALYST);
    const first = suggestFor(input).certificates[0].record;
    const has = suggestFor({ ...input, resumeText: `${ANALYST}\nCertifications: ${first.name}` });
    expect(has.certificates.map((c) => c.record.id)).not.toContain(first.id);
  });

  it('puts a certificate the post names first', () => {
    const s = suggestFor(backend(JAVA, { jobText: `${backend(JAVA).jobText}\nAWS Certified Solutions Architect certification is a plus` }));
    expect(s.certificates[0]).toMatchObject({ namedInPost: true, reason: 'This post asks for it by name' });
    expect(s.certificates[0].record.name).toMatch(/Solutions Architect/);
  });
});

describe('honest limits', () => {
  it('work outside the library gets a sample made from the post, not a software project', () => {
    const s = suggestFor({
      roleTitle: 'Warehouse Supervisor', year: 2026, resumeText: 'Asha\nB.Com 2025', jobText: 'Warehouse Supervisor\nPlan shifts and keep stock records accurate',
      needs: [need('Warehouse Operations', ['warehouse_operations'], 'missing', 'duties', 'Plan shifts and keep stock records accurate'), need('Inventory Management', ['inventory_management'])],
    });
    expect(s.projects).toEqual([]);
    expect(s.ownProject?.steps.join(' ')).toContain('Plan shifts and keep stock records accurate');
  });

  it('a post that names nothing gets nothing', () => {
    const s = suggestFor({ roleTitle: '', year: 2026, resumeText: JAVA, jobText: 'We are hiring!', needs: [] });
    expect([s.projects, s.certificates, s.openSource, s.ownProject]).toEqual([[], [], [], null]);
  });

  it('experienced people are not sent to student programmes', () => {
    expect(suggestFor(backend(ANALYST)).program).toBeNull();
  });
});

describe('reading a post and a resume', () => {
  it('leaves benefits and legal text out', () => {
    const t = workText('Build APIs in Go\nBenefits\nHealth insurance and hotel bookings\n\nRequirements\nKafka\nWe are an equal opportunity employer');
    expect(t).toContain('Build APIs in Go');
    expect(t).toContain('Kafka');
    expect(t).not.toMatch(/hotel|equal opportunity/);
  });
  it('needs more than a passing mention to name an industry', () => {
    expect(industryOf('Our office is near a hospital')).toBeNull();
    expect(industryOf('payments, UPI refunds and merchant settlement')?.id).toBe('payments');
  });
  it('counts paid work, not degrees or internships', () => {
    expect(careerStage('B.Tech, XYZ College, 2020 - 2024\nIntern, Acme, 2023 - 2024', 2026)).toBe('student');
    expect(careerStage('Software Engineer, Acme, Jan 2020 - Present', 2026)).toBe('experienced');
  });
});

describe('the lists behind the suggestions', () => {
  it('name only skills, tracks and certificates that exist', () => {
    const known = new Set(ALL_TAXONOMY_SKILLS.map((x) => x.id));
    const used = [...Object.values(CERTIFICATE_SKILLS).flat(), ...COMMON_SKILLS, ...LANGUAGE_IDS, ...SAME_KIND.flatMap((k) => k.ids), ...Object.entries(SAME_SKILL).flat()];
    expect(used.filter((x) => !known.has(x))).toEqual([]);
    expect(Object.keys(CERTIFICATE_SKILLS).filter((x) => !ALL_OPPORTUNITIES.some((o) => o.id === x))).toEqual([]);
    expect(ROLE_FIELDS.flatMap((r) => r.tracks).filter((t) => !BRIEF_TRACKS.some((b) => b.id === t))).toEqual([]);
  });
  it('have steps for every project, and a guide and a recent change for every open source project', () => {
    expect(Object.keys(steps).sort()).toEqual(BRIEF_LIST.map((b) => b.id).sort());
    for (const p of openSource) {
      expect(p.guideUrl.startsWith(`https://github.com/${p.repo}/`)).toBe(true);
      expect((Date.parse(p.checkedOn) - Date.parse(p.lastCommit)) / 86400000).toBeLessThanOrEqual(183);
    }
  });
});

describe('projects stay on the post\'s stack (evaluation of 25 Dec 2026)', () => {
  it('a post that asks for Java gets no project in a language it does not name, even one the person knows', () => {
    const post = backend(MERN, {
      jobText: 'Backend Engineer\nRequirements\nJava\nSpring Boot\nKafka event streaming\nPostgreSQL',
      needs: [need('Java', ['java']), need('Spring Boot', ['spring_boot']), need('Kafka', ['kafka'], 'missing', 'required', 'Kafka event streaming'), need('PostgreSQL', ['postgresql'])],
    });
    const all = suggestFor(post);
    for (const p of [...all.projects, ...all.moreProjects]) expect(p.brief.title, p.brief.title).not.toMatch(/\b(?:Go|Rust|C\+\+|Python|Node\.js|TypeScript|JavaScript|Express|React)\b/);
  });
});
