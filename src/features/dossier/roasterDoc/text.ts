// The Resume Roaster document (build.ts) as Markdown and as a Word file. Layout only.
import type { Block, RoasterDocument } from './types';

const esc = (v: string) => v.replace(/\|/g, '\\|').replace(/[\r\n]+/g, ' ');

export function roasterMarkdown(d: RoasterDocument): string {
  const out: string[] = [`# ${d.title}: ${d.candidate}`, '', `- **Target**: ${d.target}`, `- **Generated**: ${d.generated}`, `- **Engine**: ${d.engine}`, '', `**${d.cover.score}${d.cover.outOf ? ` ${d.cover.outOf}` : ''}** · ${d.cover.facts.join(' · ')}`, '', `**${d.cover.verdict}**`, '', d.cover.summary, '', `_${d.cover.next}_`, ''];
  d.sections.forEach((s, i) => {
    out.push(`## ${i + 1}. ${s.title}`, '');
    if (s.intro) out.push(`_${s.intro}_`, '');
    for (const b of s.blocks) out.push(...mdBlock(b));
  });
  return out.join('\n');
}

function mdBlock(b: Block): string[] {
  switch (b.k) {
    case 'h':
      return [`### ${b.text}`, ''];
    case 'label':
      return [`**${b.text}**`, ''];
    case 'p':
      return [b.bold ? `**${b.text}**` : b.italic ? `_${b.text}_` : b.text, ''];
    case 'quote':
      return [`> ${b.text}`, ''];
    case 'list':
      return [...b.items.map((x, i) => (b.ordered ? `${i + 1}. ${x}` : `- ${x}`)), ''];
    case 'table':
      return [`| ${b.head.map(esc).join(' | ')} |`, `| ${b.head.map(() => ':---').join(' | ')} |`, ...b.rows.map((r) => `| ${r.map((c) => esc(c.t)).join(' | ')} |`), ''];
    case 'stats':
      return [`| ${b.items.map((x) => esc(x.label)).join(' | ')} |`, `| ${b.items.map(() => ':---').join(' | ')} |`, `| ${b.items.map((x) => esc(`${x.value}${x.sub ? ` (${x.sub})` : ''}`)).join(' | ')} |`, ''];
    case 'rule':
      return ['---', ''];
    case 'card':
      return [...b.blocks.flatMap(mdBlock), '---', ''];
  }
}

const DOCX = { ink: '16181B', body: '2F343B', muted: '6B7280', line: 'E4E6E9', paper: 'F5F6F3', olive: '556000', bar: 'C3CB4C', night: '0E0F0C', volt: 'FAFF69' };
const TONE_HEX: Record<string, string> = { good: '17703A', warn: '9A5800', bad: 'B42318', accent: DOCX.olive, muted: DOCX.muted, body: DOCX.body };
const BODY_FONT = 'Calibri';
const HEAD_FONT = 'Georgia';

export async function roasterDocx(d: RoasterDocument): Promise<Blob> {
  const { Document, Paragraph, TextRun, Table, TableRow, TableCell, WidthType, Packer, BorderStyle, ShadingType, AlignmentType, Footer, PageNumber } = await import('docx');
  const run = (text: string, o: { bold?: boolean; italics?: boolean; color?: string; size?: number; font?: string } = {}) =>
    new TextRun({ text, font: o.font ?? BODY_FONT, size: o.size ?? 19, color: o.color ?? DOCX.body, bold: o.bold, italics: o.italics });
  const para = (text: string, o: Parameters<typeof run>[1] & { after?: number; before?: number; indent?: number } = {}) =>
    new Paragraph({ spacing: { after: o.after ?? 90, before: o.before ?? 0, line: 300 }, indent: o.indent ? { left: o.indent } : undefined, children: [run(text, o)] });
  const none = { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' };
  const hair = { style: BorderStyle.SINGLE, size: 4, color: DOCX.line };
  const tableOf = (head: string[], rows: Array<Array<{ t: string; tone?: string; bold?: boolean }>>, widths?: number[]) =>
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      borders: { top: none, bottom: hair, left: none, right: none, insideHorizontal: hair, insideVertical: none },
      rows: [
        new TableRow({
          tableHeader: true,
          children: head.map((t, i) => new TableCell({ width: widths ? { size: widths[i] * 100, type: WidthType.PERCENTAGE } : undefined, borders: { bottom: { style: BorderStyle.SINGLE, size: 8, color: 'CFD3D8' }, top: none, left: none, right: none }, margins: { top: 60, bottom: 60, left: 80, right: 80 }, children: [para(t, { bold: true, size: 16, color: DOCX.muted, after: 0 })] })),
        }),
        ...rows.map((r) => new TableRow({ children: r.map((c, i) => new TableCell({ width: widths ? { size: widths[i] * 100, type: WidthType.PERCENTAGE } : undefined, margins: { top: 60, bottom: 60, left: 80, right: 80 }, children: [para(c.t, { size: 17, bold: Boolean(c.bold || (c.tone && c.tone !== 'muted' && c.tone !== 'body')), color: c.bold ? DOCX.ink : TONE_HEX[c.tone ?? 'body'], after: 0 })] })) })),
      ],
    });
  const render = (b: Block): Array<InstanceType<typeof Paragraph> | InstanceType<typeof Table>> => {
    switch (b.k) {
      case 'h':
        return [para(b.text, { bold: true, size: 23, color: DOCX.ink, before: 160, after: 80 })];
      case 'label':
        return [para(b.text, { bold: true, size: 17, color: DOCX.olive, before: 60, after: 40 })];
      case 'p':
        return [b.big ? para(b.text, { font: HEAD_FONT, bold: true, size: 25, color: DOCX.ink }) : para(b.text, { bold: b.bold, italics: b.italic, color: b.tone ? TONE_HEX[b.tone] : b.bold ? DOCX.ink : DOCX.body })];
      case 'quote':
        return [new Paragraph({ spacing: { after: 90 }, indent: { left: 220 }, border: { left: { style: BorderStyle.SINGLE, size: 12, color: DOCX.bar, space: 8 } }, children: [run(`“${b.text}”`, { italics: true })] })];
      case 'list':
        return b.items.map((x, n) => new Paragraph({ spacing: { after: 50, line: 290 }, indent: { left: 360, hanging: 240 }, children: [run(`${b.ordered ? `${n + 1}.` : '•'}\t`, { color: DOCX.muted }), run(x)] }));
      case 'table':
        return [tableOf(b.head, b.rows.map((r) => r.map((c) => ({ t: c.t, tone: c.tone, bold: c.bold }))), b.widths), para('', { after: 120 })];
      case 'stats':
        return [
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            borders: { top: none, bottom: none, left: none, right: none, insideHorizontal: none, insideVertical: { style: BorderStyle.SINGLE, size: 24, color: 'FFFFFF' } },
            rows: [new TableRow({ children: b.items.map((x) => new TableCell({ shading: { type: ShadingType.CLEAR, color: 'auto', fill: DOCX.paper }, margins: { top: 120, bottom: 120, left: 140, right: 140 }, children: [para(x.label, { size: 15, color: DOCX.muted, after: 30 }), para(x.value, { bold: true, size: 32, color: x.tone ? TONE_HEX[x.tone] : DOCX.ink, after: 30 }), ...(x.sub ? [para(x.sub, { size: 15, color: DOCX.muted, after: 0 })] : [])] })) })],
          }),
          para('', { after: 120 }),
        ];
      case 'rule':
        return [para('', { after: 60 })];
      case 'card':
        return [
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            borders: { top: none, bottom: none, right: none, left: { style: BorderStyle.SINGLE, size: 18, color: DOCX.bar }, insideHorizontal: none, insideVertical: none },
            rows: [new TableRow({ cantSplit: true, children: [new TableCell({ shading: { type: ShadingType.CLEAR, color: 'auto', fill: DOCX.paper }, margins: { top: 140, bottom: 100, left: 200, right: 200 }, children: b.blocks.flatMap(render) })] })],
          }),
          para('', { after: 120 }),
        ];
    }
  };

  const cover = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders: { top: none, bottom: none, left: none, right: none, insideHorizontal: none, insideVertical: none },
    rows: [
      new TableRow({
        children: [
          new TableCell({
            shading: { type: ShadingType.CLEAR, color: 'auto', fill: DOCX.night },
            margins: { top: 300, bottom: 300, left: 300, right: 200 },
            width: { size: 68, type: WidthType.PERCENTAGE },
            children: [
              new Paragraph({ spacing: { after: 160 }, children: [run('HireFlow  ', { bold: true, color: DOCX.volt, size: 20 }), run(d.title, { color: 'C9CCC3', size: 20 })] }),
              para(d.candidate, { font: HEAD_FONT, bold: true, size: 48, color: 'FFFFFF', after: 60 }),
              para(d.target, { color: 'C9CCC3', size: 22, after: 60 }),
              para(`Generated ${d.generated} · Engine ${d.engine}`, { color: '8B8E86', size: 15, after: 0 }),
            ],
          }),
          new TableCell({
            shading: { type: ShadingType.CLEAR, color: 'auto', fill: DOCX.night },
            margins: { top: 300, bottom: 300, left: 100, right: 300 },
            width: { size: 32, type: WidthType.PERCENTAGE },
            children: [
              new Paragraph({ alignment: AlignmentType.RIGHT, children: [run('Fit score', { color: 'C9CCC3', size: 17 })] }),
              new Paragraph({ alignment: AlignmentType.RIGHT, children: [run(d.cover.score, { bold: true, size: 96, color: DOCX.volt }), run(d.cover.outOf ? ` ${d.cover.outOf}` : '', { color: 'C9CCC3', size: 24 })] }),
              ...d.cover.facts.map((x) => new Paragraph({ alignment: AlignmentType.RIGHT, spacing: { after: 20 }, children: [run(x, { color: 'C9CCC3', size: 16 })] })),
            ],
          }),
        ],
      }),
    ],
  });

  const children: Array<InstanceType<typeof Paragraph> | InstanceType<typeof Table>> = [
    cover,
    para(d.cover.verdict, { font: HEAD_FONT, bold: true, size: 36, color: DOCX.ink, before: 280, after: 60 }),
    para(d.cover.summary, { size: 21 }),
    para(d.cover.next, { bold: true, color: DOCX.olive, after: 200 }),
    para('In this report', { bold: true, size: 23, color: DOCX.ink, after: 80 }),
    ...d.sections.map((s, i) => new Paragraph({ spacing: { after: 40 }, children: [run(`${String(i + 1).padStart(2, '0')}   `, { bold: true, color: DOCX.olive }), run(s.title)] })),
  ];
  d.sections.forEach((s, i) => {
    children.push(new Paragraph({ pageBreakBefore: i === 0, spacing: { before: i === 0 ? 0 : 360, after: 40 }, children: [run(String(i + 1).padStart(2, '0'), { bold: true, size: 17, color: DOCX.olive })] }));
    children.push(para(s.title, { font: HEAD_FONT, bold: true, size: 34, color: DOCX.ink, after: 60 }));
    if (s.intro) children.push(para(s.intro, { color: DOCX.muted, size: 18, after: 120 }));
    for (const b of s.blocks) children.push(...render(b));
  });
  const footer = new Footer({ children: [new Paragraph({ children: [run('Built from your resume and this job post. Check every fact before you use it.   ', { size: 14, color: '9AA0A8' }), new TextRun({ children: [PageNumber.CURRENT], size: 14, color: DOCX.muted, font: BODY_FONT })] })] });
  return Packer.toBlob(new Document({ creator: 'HireFlow', title: `${d.title}: ${d.candidate}`, sections: [{ properties: { page: { margin: { top: 900, bottom: 900, left: 1000, right: 1000 } } }, footers: { default: footer }, children }] }));
}
