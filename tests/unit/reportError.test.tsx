import { describe, expect, it } from 'vitest';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MAX_REPORT_CHARS, mailtoHref, reportEmail } from '@/lib/reportEmail';
import { ReportErrorModal, ReportForm } from '@/components/common/ReportErrorModal';
import { LEGAL } from '@/config/legal';

describe('Report an error', () => {
  it('goes to the public HireFlow address', () => {
    expect(LEGAL.contactEmail).toBe('hireflowco@gmail.com');
    expect(renderToStaticMarkup(<ReportErrorModal about="Sample Labs" />)).toContain('Report an error');
  });

  it('is not offered while there is no address that would receive it', () => {
    expect(renderToStaticMarkup(<ReportErrorModal about="Sample Labs" email={null} />)).toBe('');
    expect(renderToStaticMarkup(<ReportErrorModal about="Sample Labs" email="help@example.com" />)).toContain('Report an error');
  });

  it('writes an email whose text survives the link, symbols and line breaks included', () => {
    const mail = reportEmail({ about: 'Resume check for C++ & C# Developer', category: 'The score looks wrong', details: 'Row 1: 50% off?\nI know "C#" & C++', facts: ['Result: 40 / 100'], page: 'https://example.com/tools/ats' });
    const url = new URL(mailtoHref('help@example.com', mail));
    expect(url.pathname).toBe('help@example.com');
    const body = decodeURIComponent(/body=(.*)$/.exec(url.search)![1]).replace(/\r\n/g, '\n');
    expect(body).toBe(mail.body);
    expect(decodeURIComponent(/subject=([^&]*)/.exec(url.search)![1])).toBe('HireFlow report: Resume check for C++ & C# Developer');
    expect(body).toContain('Row 1: 50% off?\nI know "C#" & C++');
    expect(body).toContain('Result: 40 / 100');
  });

  it('keeps a line break in a title out of the subject, and cuts very long text', () => {
    const mail = reportEmail({ about: 'Sample\r\nBcc: someone@example.com', category: 'Something else', details: 'x'.repeat(MAX_REPORT_CHARS + 50) });
    expect(mail.subject).not.toMatch(/[\r\n]/);
    expect(mail.body.match(/x+/)![0]).toHaveLength(MAX_REPORT_CHARS);
  });

  it('says what happens in plain words, and that the resume stays out', () => {
    const html = renderToStaticMarkup(<ReportForm about="Resume check" kind="result" email="help@example.com" onClose={() => undefined} />);
    expect(html).toContain('This opens your email app');
    expect(html).toContain('Your resume and the job post are not added to it.');
    expect(html).not.toMatch(/discrepancy|egress|audit storage|payload/i);
  });
});
