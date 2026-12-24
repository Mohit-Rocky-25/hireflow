// The Resume Roaster download carries what the report screen shows, in the screen's order.
import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { PDFDocument } from 'pdf-lib';
import { runAtsEngine } from '@/features/ats/engine';
import { buildRoasterDocument } from '@/features/dossier/roasterDoc/build';
import { renderRoasterPdf } from '@/features/dossier/roasterDoc/pdf';
import { roasterMarkdown } from '@/features/dossier/roasterDoc/text';
import { suggestFor } from '@/features/suggest/suggest';
import { inputFromReport } from '@/features/suggest/input';
import { DEFAULT_FACTORS } from '@/components/common/realityFactors';
import { FONT_FILES, type PdfFontFiles } from '@/features/dossier/roasterDoc/fonts';

const resume = fs.readFileSync('tests/fixtures/full-report/weak-resume.txt', 'utf8');
const job = fs.readFileSync('tests/fixtures/full-report/backend-post.txt', 'utf8');
const res = runAtsEngine(resume, job, { today: new Date('2026-12-24T00:00:00Z') });
if (!res.success || !res.result.v6) throw new Error('engine failed');
const r = res.result as typeof res.result & { v6: NonNullable<typeof res.result.v6> };
const suggestions = suggestFor(inputFromReport(r.v6, { roleTitle: 'Backend Developer', jobText: job, resumeText: resume }, 2026));
const doc = buildRoasterDocument({ result: r, resumeText: resume, jobText: job, candidate: 'RAHUL SAMPLE', roleTitle: 'Backend Developer', generatedAt: '2026-12-24T00:00:00Z', suggestions, factors: DEFAULT_FACTORS, site: 'https://hireflowco.vercel.app' });
const md = roasterMarkdown(doc);

describe('full Resume Roaster download', () => {
  it('opens with the Fit score and follows the screen', () => {
    expect(doc.sections.map((s) => s.id)).toEqual(['fit', 'summary', 'reality', 'fresher', 'fix_first', 'next', 'reading', 'overview', 'skills', 'audit', 'learning', 'quick', 'about']);
    expect(md).toContain(`${r.v6.fit.value} / 100`);
    expect(md).toContain('Preferred shown');
  });

  it('has every line to improve, every requirement and every learning item', () => {
    for (const rw of r.v6.learning.rewrites ?? []) {
      expect(md).toContain(rw.originalBullet);
      if (rw.question) expect(md).toContain(rw.question);
    }
    for (const row of r.v6.requirements) expect(md).toContain(row.label);
    for (const it of r.learningPath.items) expect(md).toContain(it.exampleBullet.replace(/\|/g, '\\|'));
    for (const c of r.v6.qualityChecks) expect(md).toContain(c.label);
  });

  it('has the projects, certificates and open source the screen suggests', () => {
    for (const p of suggestions.projects) expect(md).toContain(p.brief.title);
    for (const c of suggestions.certificates) expect(md).toContain(c.record.name);
    for (const o of suggestions.openSource) expect(md).toContain(o.project.repo);
  });

  it('leaves out the Yes / No quick check', () => {
    for (const q of r.v6.questions ?? []) expect(md).not.toContain(q.text);
  });

  it('lays out as a PDF in the site fonts, and still works without them', async () => {
    const files = Object.fromEntries(Object.entries(FONT_FILES).map(([k, v]) => [k, new Uint8Array(fs.readFileSync(`node_modules/${v}`))])) as unknown as PdfFontFiles;
    const bytes = await renderRoasterPdf(doc, files);
    const pdf = await PDFDocument.load(bytes);
    expect(pdf.getPageCount()).toBeGreaterThan(5);
    const plain = await renderRoasterPdf(doc, null);
    expect((await PDFDocument.load(plain)).getPageCount()).toBeGreaterThan(5);
    // The embedded typefaces make the file larger than the built-in Helvetica one.
    expect(bytes.length).toBeGreaterThan(plain.length + 30_000);
  }, 60_000);
});
