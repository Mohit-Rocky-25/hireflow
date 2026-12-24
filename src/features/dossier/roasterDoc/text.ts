// The Resume Roaster document (build.ts) as Markdown and as a Word file. Layout only.
import type { Block, RoasterDocument } from './types';

const esc = (v: string) => v.replace(/\|/g, '\\|').replace(/[\r\n]+/g, ' ');

export function roasterMarkdown(d: RoasterDocument): string {
  const out: string[] = [`# ${d.title}: ${d.candidate}`, '', `- **Target**: ${d.target}`, `- **Generated**: ${d.generated}`, `- **Engine**: ${d.engine}`, ''];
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
  }
}

export async function roasterDocx(d: RoasterDocument): Promise<Blob> {
  const { Document, Paragraph, TextRun, HeadingLevel, Table, TableRow, TableCell, WidthType, Packer } = await import('docx');
  const para = (text: string, o: { bold?: boolean; italics?: boolean; color?: string; size?: number } = {}) =>
    new Paragraph({ spacing: { after: 80 }, children: [new TextRun({ text, ...o })] });
  const tableOf = (head: string[], rows: string[][]) =>
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      rows: [
        new TableRow({ tableHeader: true, children: head.map((t) => new TableCell({ children: [para(t, { bold: true, size: 18 })] })) }),
        ...rows.map((r) => new TableRow({ children: r.map((t) => new TableCell({ children: [para(t, { size: 18 })] })) })),
      ],
    });
  const children: Array<InstanceType<typeof Paragraph> | InstanceType<typeof Table>> = [
    new Paragraph({ text: `${d.title}: ${d.candidate}`, heading: HeadingLevel.TITLE }),
    para(`Target: ${d.target}`),
    para(`Generated ${d.generated} · Engine ${d.engine}`, { color: '666666' }),
  ];
  d.sections.forEach((s, i) => {
    children.push(new Paragraph({ text: `${i + 1}. ${s.title}`, heading: HeadingLevel.HEADING_1 }));
    if (s.intro) children.push(para(s.intro, { italics: true, color: '666666' }));
    for (const b of s.blocks) {
      if (b.k === 'h') children.push(new Paragraph({ text: b.text, heading: HeadingLevel.HEADING_2 }));
      else if (b.k === 'label') children.push(para(b.text, { bold: true, color: '0D665C' }));
      else if (b.k === 'p') children.push(para(b.text, { bold: b.bold, italics: b.italic, color: b.tone === 'muted' ? '666666' : undefined, size: b.big ? 24 : undefined }));
      else if (b.k === 'quote') children.push(new Paragraph({ indent: { left: 360 }, children: [new TextRun({ text: `"${b.text}"`, italics: true })] }));
      else if (b.k === 'list') b.items.forEach((x, n) => children.push(new Paragraph({ indent: { left: 360 }, children: [new TextRun(`${b.ordered ? `${n + 1}.` : '•'} ${x}`)] })));
      else if (b.k === 'table') children.push(tableOf(b.head, b.rows.map((r) => r.map((c) => c.t))), para(''));
      else if (b.k === 'stats') children.push(tableOf(b.items.map((x) => x.label), [b.items.map((x) => `${x.value}${x.sub ? `\n${x.sub}` : ''}`)]), para(''));
      else if (b.k === 'rule') children.push(para(''));
    }
  });
  return Packer.toBlob(new Document({ sections: [{ children }] }));
}
