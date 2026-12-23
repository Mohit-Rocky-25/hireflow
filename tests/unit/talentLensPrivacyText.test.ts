import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import { PRIVACY_STAT, reportPrivacyText } from '../../src/pages/demo/privacyText';

// The old lines said no resume data ever leaves the device. That is untrue once AI reads a match,
// and for signed-in visitors, whose results are saved in their account.
describe('what TalentLens says about privacy', () => {
  it('says when text goes to an AI service, and what is removed first', () => {
    for (const text of [PRIVACY_STAT.sub, reportPrivacyText(true, false), reportPrivacyText(false, false)]) {
      expect(text).toContain('AI');
      expect(text).toContain('name, email, phone and links');
    }
    expect(reportPrivacyText(true, false)).toContain('were sent to a free AI service');
    expect(reportPrivacyText(false, false)).toContain('only if you press');
  });

  it('says when the result is saved in the account', () => {
    expect(reportPrivacyText(false, true)).toContain('saved in your account');
    expect(reportPrivacyText(false, false)).not.toContain('saved in your account');
  });

  it('no screen promises that nothing ever leaves the device', () => {
    const files = fs.readdirSync('src', { recursive: true, encoding: 'utf8' }).filter((f) => /\.tsx?$/.test(f) && !f.includes('__tests__'));
    const banned = /no resume data leaves|zero remote data egress|no personal resume data or audit results are sent|privacy guaranteed|do not transmit your documents to[^.]*cloud models/i;
    expect(files.filter((f) => banned.test(fs.readFileSync(`src/${f}`, 'utf8')))).toEqual([]);
  });
});
