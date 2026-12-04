// Generic bullet-rewrite, stuffing-penalty and fix-ranking rules.
import { describe, it, expect } from 'vitest';
import { buildStructuredRewrite, isActionVerbToken, pastTense } from '@/features/ats/engine/bulletRewriter';
import { runAtsEngine } from '@/features/ats/engine';

const NUMBER = /\b\d+(?:\.\d+)?%?/g;
const BRACKETED = /\[[^\]]*(?:\[[^\]]*\][^\]]*)*\]/g;

describe('Bullet rewriter', () => {
  it.each(['Investigate', 'Use', 'Review', 'Reviews', 'Tune', 'Build', 'Investigated', 'Built'])('%s is an action verb', (w) => {
    expect(isActionVerbToken(w)).toBe(true);
  });
  it.each(['Device', 'Crash', 'Play', 'Microsoft'])('%s is not an action verb', (w) => {
    expect(isActionVerbToken(w)).toBe(false);
  });
  it('conjugates the past tense', () => {
    expect(['tune', 'deploy', 'build', 'run', 'apply', 'plan'].map(pastTense)).toEqual(['tuned', 'deployed', 'built', 'ran', 'applied', 'planned']);
  });

  it('keeps a present-tense bullet from a current role as the candidate wrote it', () => {
    const r = buildStructuredRewrite('Use KQL to correlate identity, endpoint and firewall events', { hasMetric: false });
    expect(r.structuredRewrite.startsWith('Use KQL to correlate')).toBe(true);
    expect(r.issues.join(' ')).not.toMatch(/outcome instead of your action|no action verb/i);
  });

  it.each([
    ['Worked with a senior analyst to tune 8 Sentinel analytic rules; false positives fell by 18%', 'Tuned 8 Sentinel analytic rules with a senior analyst; false positives fell by 18%'],
    ['Collaborated with the data team to build a churn dashboard', 'Built a churn dashboard with the data team'],
    ['Partnered with design to ship the onboarding flow', 'Shipped the onboarding flow with design'],
  ])('puts the candidate’s action first and keeps shared credit: %s', (input, expected) => {
    expect(buildStructuredRewrite(input, { hasMetric: /\d/.test(input) }).structuredRewrite.startsWith(expected)).toBe(true);
  });

  it('treats "Supported X" as assisted work, offering the stronger verb only "if true"', () => {
    const r = buildStructuredRewrite('Supported phishing investigations by checking sender domains', { hasMetric: false });
    expect(r.structuredRewrite.startsWith('Contributed to phishing investigations')).toBe(true);
    expect(r.rewriteIfTrue?.startsWith('Investigated phishing by checking sender domains')).toBe(true);
  });

  it('gives an active version of a passive bullet only as "if true"', () => {
    const r = buildStructuredRewrite('Device isolation is performed with approval from the incident lead.', { hasMetric: false });
    expect(r.structuredRewrite.startsWith('Device isolation is performed')).toBe(true);
    expect(r.rewriteIfTrue?.startsWith('Performed device isolation with approval from the incident lead')).toBe(true);
  });

  it('never invents a verb such as "Delivered" for a vague bullet', () => {
    for (const b of ['Responsible for quarterly vendor reconciliation', 'Worked on the payroll migration', 'Involved in the annual audit']) {
      const r = buildStructuredRewrite(b, { hasMetric: false });
      expect(`${r.structuredRewrite} ${r.rewriteIfTrue || ''}`).not.toMatch(/\bDelivered\b|\bOwned\b/);
    }
  });

  it('asks for a result that fits the kind of work', () => {
    expect(buildStructuredRewrite('Triaged phishing reports and escalated incidents', { hasMetric: false }).resultPrompt).toMatch(/alerts or cases/);
    expect(buildStructuredRewrite('Built the checkout page in React', { hasMetric: false }).resultPrompt).toMatch(/users|load time/);
  });

  it('adds no number outside [brackets] that the bullet does not contain', () => {
    for (const b of [
      'Worked with a senior analyst to tune 8 Sentinel analytic rules; false positives fell by 18%',
      'Supported phishing investigations by checking sender domains',
      'Device isolation is performed with approval from the incident lead.',
      'Helped migrate 12 services to Kubernetes',
    ]) {
      const r = buildStructuredRewrite(b, { hasMetric: /\d/.test(b) });
      for (const out of [r.structuredRewrite, r.rewriteIfTrue || '']) {
        for (const n of out.replace(BRACKETED, '').match(NUMBER) || []) expect(b).toContain(n);
      }
    }
  });
});

describe('Keyword-stuffing penalty counts skills shown in other word forms', () => {
  const header = 'Asha Rao\nasha@example.com | +91 90000 00000\n';
  const jd = 'Security Analyst\nRequirements\n- SIEM alert triage\n- Phishing investigation';

  it('does not fire when listed skills are used in bullets with different wording', () => {
    const cv = `${header}Experience\nSOC Analyst | Acme | Jan 2023 - Present\n- Reviewed Windows Server events and Linux authentication logs for suspicious activity.\n- Escalated incident cases and documented each investigation for handover.\n- Triaged alerts from phishing investigations and malware alert reviews.\n- Reviewed VPN activity and firewall events during shifts.\nSkills\nSecurity operations: Alert triage, phishing investigation, malware alert review, incident escalation, case documentation\nLogs: Windows event logs (hands-on); Linux authentication logs (practical)\nNetworking: VPN and firewall event review, TCP/IP, DNS, HTTP, HTTPS, common ports, Wireshark, Nmap, Nessus, Burp Suite, Metasploit, Kali Linux, SIEM\nEducation\nB.Sc. Computer Science | 2022`;
    const res = runAtsEngine(cv, jd, { today: new Date('2026-12-04') });
    expect(res.success).toBe(true);
    if (res.success) expect(res.result.penalties.map((p) => p.id)).not.toContain('keyword_stuffing');
  });

  it('still fires for a long list of tools the bullets never use', () => {
    const tools = 'Java, Go, Rust, Scala, Kotlin, Swift, Ruby, PHP, Perl, Haskell, Elixir, Clojure, Erlang, Julia, Dart, Lua, R, MATLAB, COBOL, Fortran, Kafka, Flink, Spark, Hadoop, Hive, Cassandra, Redis, Neo4j';
    const cv = `${header}Experience\nIntern | Acme | Jan 2025 - Jun 2025\n- Answered support emails for customers.\n- Updated the team wiki.\nSkills\n${tools}\nEducation\nB.Tech | 2025`;
    const res = runAtsEngine(cv, 'Backend Engineer\nRequirements\n- Java', { today: new Date('2026-12-04') });
    expect(res.success).toBe(true);
    if (res.success) expect(res.result.penalties.map((p) => p.id)).toContain('keyword_stuffing');
  });
});

describe('Fix ranking', () => {
  it('puts a listed-only must-have before any preferred gap', () => {
    const cv = 'Ravi Kumar\nravi@example.com\nExperience\nBackend Developer | Acme | Jan 2023 - Present\n- Built REST APIs in Java and Spring Boot serving 2,000 users.\nSkills\nJava, Spring Boot, Docker\nEducation\nB.Tech | 2022';
    const jd = 'Backend Engineer\nRequirements\n- Java\n- Spring Boot\n- Docker\nNice to have\n- Kubernetes\n- AWS';
    const res = runAtsEngine(cv, jd, { today: new Date('2026-12-04') });
    expect(res.success).toBe(true);
    if (!res.success) return;
    const first = res.result.fixFirst[0];
    expect(first?.skillId).toBe('docker');
    expect(first?.type).toBe('weak_evidence');
  });
});
