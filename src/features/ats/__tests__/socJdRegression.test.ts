// ============================================================
// Regression: Security Operations Analyst JD (reported case)
// The JD must map to the security role family, read "1-3 years"
// as 1+ years (not a fresher role), and never import DevOps
// requirements that its own scope note rules out.
// ============================================================

import { describe, it, expect } from 'vitest';
import { analyzeJobDescription } from '../engine/jdAnalyzer';

const SOC_JD = `Security Operations Analyst (L1/L2)
NorthBridge Global Services India | Hyderabad, India | Hybrid | Full-time

About NorthBridge
NorthBridge Global Services is the India engineering and operations centre of a multinational technology services group.
Across the wider organisation, teams work with AWS and Azure, Microsoft 365, Kubernetes, Terraform, Snowflake and a mix of enterprise networking products.
The SOC receives telemetry from several of these environments, but this role is focused on security monitoring and first-line investigation rather than infrastructure engineering.

What You'll Do
- Monitor security events from endpoints, identity systems, email gateways and network devices; review alerts and decide what needs investigation.
- Use SIEM searches to connect activity across user accounts, devices and IP addresses.
- Work with infrastructure and application teams to confirm affected assets and track remediation actions.

What We're Looking For
Experience and education
- Around 1-3 years of experience in a SOC, cybersecurity, IT security, infrastructure support or a closely related operations role.
Technical background
- Working knowledge of networking basics - TCP/IP, DNS, HTTP/HTTPS, common ports and firewall traffic.
- Hands-on experience with Microsoft Sentinel or Splunk.
- Ability to search security events using KQL or SPL and explain what the query is checking.
- Comfortable reviewing Windows event logs and basic Linux system or authentication logs.
- Exposure to endpoint detection tools such as Microsoft Defender for Endpoint or CrowdStrike.
- Some familiarity with phishing, malware, suspicious PowerShell activity, brute-force attempts and account compromise indicators.

Good to Have
* Exposure to the MITRE ATT&CK framework or common attacker tactics and techniques.
* Certifications such as CompTIA Security+, Microsoft SC-200, CEH or an equivalent entry-level security credential.
`;

describe('SOC analyst JD regression', () => {
  const analysis = analyzeJobDescription(SOC_JD);
  const requiredIds = (analysis.requiredSkills || []).map((s: { id?: string; skillId?: string }) => s.id ?? s.skillId);

  it('maps the JD to the security operations role, not DevOps/SRE', () => {
    expect(analysis.roleId).toBe('security_operations');
    expect(analysis.roleId).not.toBe('devops_sre');
  });

  it('reads "1-3 years" as a 1+ year requirement, not a fresher role', () => {
    expect(analysis.detectedYears).toBe(1);
    expect(analysis.detectedYearsRange?.min).toBe(1);
  });

  it('does not import infrastructure tools the JD scopes out', () => {
    for (const outOfScope of ['kubernetes', 'terraform', 'ansible', 'snowflake']) {
      expect(requiredIds).not.toContain(outOfScope);
    }
  });

  it('keeps the SOC core skills as requirements', () => {
    for (const core of ['siem_soc', 'kql', 'edr', 'phishing_analysis', 'security_log_analysis']) {
      expect(requiredIds).toContain(core);
    }
  });
});
