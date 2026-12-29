import { describe, expect, it } from 'vitest';
import { isReallyNamed, namedSkills } from '../../scripts/market/namedSkills';

describe('a skill counts only when the posting says it', () => {
  it('does not turn monitoring into a named tool', () => {
    expect(namedSkills('Backend Engineer', 'You will own monitoring, alerting and observability.')).toEqual([]);
    expect(isReallyNamed('Prometheus', 'monitoring and alerting')).toBe(false);
    expect(isReallyNamed('Prometheus', 'Prometheus and Grafana')).toBe(true);
  });
  it.each([
    ['our go to market team', 'Go', false], ['before we go live, and Java', 'Go', false], ['Java, Go or Python', 'Go', true], ['services in Go, Rust', 'Go', true], ['Golang', 'Go', true],
    ['our R&D team', 'R', false], ['Python or R for analysis', 'R', true],
    ['people who excel at this', 'Excel', false], ['Center of Excellence', 'Excel', false], ['Word, Excel, Outlook', 'Excel', true],
    ['JavaScript', 'Java', false], ['C++ and Java', 'C', false], ['C/C++', 'C', true], ['SOC 2 compliance', 'SIEM', false],
  ])('%s: %s is %s', (text, skill, named) => expect(namedSkills('', text).includes(skill)).toBe(named));
});
