// The "Report an error" email. Nothing is sent by HireFlow itself: the link opens the person's own
// email app with this text, so they read it before they send it. Resume and job text are never put in it.

export interface ReportEmailInput {
  /** What the report is about, e.g. a company name or "Resume check for Backend Engineer". */
  about: string;
  category: string;
  details: string;
  /** Plain facts that help us find the problem, e.g. "Fit score: 62". */
  facts?: string[];
  /** Page address without the part after "?" or "#". */
  page?: string;
}

/** Longer mailto links are cut off by some email apps. */
export const MAX_REPORT_CHARS = 600;

export function reportEmail(x: ReportEmailInput): { subject: string; body: string } {
  const oneLine = (s: string) => s.replace(/\s+/g, ' ').trim();
  return {
    subject: `HireFlow report: ${oneLine(x.about)}`.slice(0, 120),
    body: [
      oneLine(x.category),
      '',
      x.details.trim().slice(0, MAX_REPORT_CHARS),
      '',
      `About: ${oneLine(x.about)}`,
      ...(x.facts ?? []).map(oneLine),
      ...(x.page ? [`Page: ${x.page}`] : []),
    ].join('\n'),
  };
}

export function mailtoHref(to: string, mail: { subject: string; body: string }): string {
  const body = mail.body.replace(/\n/g, '\r\n');
  return `mailto:${to}?subject=${encodeURIComponent(mail.subject)}&body=${encodeURIComponent(body)}`;
}
