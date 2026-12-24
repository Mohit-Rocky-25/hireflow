// Lays out the Resume Roaster document (build.ts) as an A4 PDF. Layout only: every word comes from the document.
import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage, type RGB } from 'pdf-lib';
import { safePdfText } from '../exportPdf';
import type { Block, RoasterDocument, Tone } from './types';

const A4: [number, number] = [595.28, 841.89];
const M = 46;
const W = A4[0] - 2 * M;
const BOTTOM = M + 26;
const INK = rgb(0.1, 0.1, 0.12);
const MUTED = rgb(0.38, 0.4, 0.44);
const RULE = rgb(0.85, 0.86, 0.88);
const ACCENT = rgb(0.05, 0.4, 0.36);
const SOFT = rgb(0.95, 0.97, 0.96);
const HEAD_BG = rgb(0.93, 0.94, 0.95);
const TONE: Record<Tone, RGB> = {
  body: INK,
  muted: MUTED,
  accent: ACCENT,
  good: rgb(0.1, 0.5, 0.25),
  warn: rgb(0.72, 0.45, 0.02),
  bad: rgb(0.75, 0.15, 0.15),
};

interface Ctx {
  doc: PDFDocument;
  page: PDFPage;
  y: number;
  reg: PDFFont;
  bold: PDFFont;
  ital: PDFFont;
}

function wrap(text: string, font: PDFFont, size: number, width: number): string[] {
  const clean = safePdfText(text).trim();
  if (!clean) return [];
  const out: string[] = [];
  let line = '';
  for (let w of clean.split(' ')) {
    while (font.widthOfTextAtSize(w, size) > width) {
      let cut = w.length - 1;
      while (cut > 1 && font.widthOfTextAtSize(w.slice(0, cut), size) > width) cut--;
      if (line) {
        out.push(line);
        line = '';
      }
      out.push(w.slice(0, cut));
      w = w.slice(cut);
    }
    const next = line ? `${line} ${w}` : w;
    if (line && font.widthOfTextAtSize(next, size) > width) {
      out.push(line);
      line = w;
    } else line = next;
  }
  if (line) out.push(line);
  return out;
}

const newPage = (c: Ctx) => {
  c.page = c.doc.addPage(A4);
  c.y = A4[1] - M;
};
const ensure = (c: Ctx, h: number) => {
  if (c.y - h < BOTTOM) newPage(c);
};

function write(c: Ctx, str: string, o: { size?: number; font?: PDFFont; color?: RGB; x?: number; width?: number; gap?: number } = {}) {
  const size = o.size ?? 9.5;
  const font = o.font ?? c.reg;
  const x = o.x ?? M;
  const lh = size * 1.38;
  for (const line of wrap(str, font, size, o.width ?? W - (x - M))) {
    ensure(c, lh);
    c.page.drawText(line, { x, y: c.y - size, size, font, color: o.color ?? INK });
    c.y -= lh;
  }
  c.y -= o.gap ?? 3;
}

function table(c: Ctx, head: string[], widths: number[], rows: Extract<Block, { k: 'table' }>['rows']) {
  const size = 8;
  const lh = size * 1.32;
  const ws = widths.map((w) => w * W);
  const drawHead = () => {
    const lines = head.map((t, i) => wrap(t, c.bold, size, ws[i] - 8));
    const hh = Math.max(...lines.map((l) => l.length)) * lh + 6;
    ensure(c, hh + lh * 2);
    c.page.drawRectangle({ x: M, y: c.y - hh, width: W, height: hh, color: HEAD_BG });
    let x = M;
    lines.forEach((ls, i) => {
      ls.forEach((l, j) => c.page.drawText(l, { x: x + 4, y: c.y - 4 - size - j * lh, size, font: c.bold, color: INK }));
      x += ws[i];
    });
    c.y -= hh;
  };
  drawHead();
  for (const row of rows) {
    const lines = row.map((cell, i) => wrap(cell.t, cell.bold ? c.bold : c.reg, size, ws[i] - 8));
    let rest = lines;
    while (rest.some((l) => l.length)) {
      const room = Math.floor((c.y - BOTTOM - 6) / lh);
      if (room < 2) {
        newPage(c);
        drawHead();
        continue;
      }
      const take = Math.min(room, Math.max(...rest.map((l) => l.length)));
      let x = M;
      rest.forEach((ls, i) => {
        const cell = row[i];
        ls.slice(0, take).forEach((l, j) =>
          c.page.drawText(l, { x: x + 4, y: c.y - 4 - size - j * lh, size, font: cell.bold ? c.bold : c.reg, color: TONE[cell.tone ?? 'body'] })
        );
        x += ws[i];
      });
      c.y -= take * lh + 6;
      c.page.drawLine({ start: { x: M, y: c.y + 1 }, end: { x: M + W, y: c.y + 1 }, thickness: 0.4, color: RULE });
      rest = rest.map((l) => l.slice(take));
      if (rest.some((l) => l.length)) {
        newPage(c);
        drawHead();
      }
    }
  }
  c.y -= 6;
}

function stats(c: Ctx, items: Extract<Block, { k: 'stats' }>['items']) {
  const gap = 8;
  const bw = (W - gap * (items.length - 1)) / items.length;
  const subs = items.map((s) => wrap(s.sub ?? '', c.reg, 7.5, bw - 14));
  const labels = items.map((s) => wrap(s.label, c.reg, 7.5, bw - 14));
  const h = 30 + Math.max(...labels.map((l) => l.length)) * 10 + Math.max(0, ...subs.map((l) => l.length)) * 10;
  ensure(c, h + 6);
  items.forEach((s, i) => {
    const x = M + i * (bw + gap);
    c.page.drawRectangle({ x, y: c.y - h, width: bw, height: h, borderColor: RULE, borderWidth: 0.8, color: SOFT });
    let y = c.y - 12;
    for (const l of labels[i]) {
      c.page.drawText(l, { x: x + 7, y, size: 7.5, font: c.reg, color: MUTED });
      y -= 10;
    }
    c.page.drawText(safePdfText(s.value), { x: x + 7, y: y - 12, size: 16, font: c.bold, color: TONE[s.tone ?? 'body'] });
    y -= 26;
    for (const l of subs[i]) {
      c.page.drawText(l, { x: x + 7, y, size: 7.5, font: c.reg, color: MUTED });
      y -= 10;
    }
  });
  c.y -= h + 10;
}

function block(c: Ctx, b: Block) {
  switch (b.k) {
    case 'h':
      ensure(c, 40);
      c.y -= 4;
      write(c, b.text, { size: 11, font: c.bold, gap: 3 });
      return;
    case 'label':
      ensure(c, 34);
      c.y -= 2;
      write(c, b.text, { size: 8.8, font: c.bold, color: ACCENT, gap: 2 });
      return;
    case 'p':
      write(c, b.text, { size: b.big ? 11 : 9.3, font: b.bold ? c.bold : b.italic ? c.ital : c.reg, color: TONE[b.tone ?? 'body'] });
      return;
    case 'quote': {
      const top = c.y;
      write(c, `"${b.text}"`, { size: 9.3, font: c.ital, color: MUTED, x: M + 10, gap: 3 });
      if (c.y < top) c.page.drawLine({ start: { x: M + 3, y: top - 1 }, end: { x: M + 3, y: c.y + 3 }, thickness: 1.4, color: ACCENT });
      return;
    }
    case 'list':
      b.items.forEach((it, i) => {
        const mark = b.ordered ? `${i + 1}.` : '-';
        ensure(c, 13);
        c.page.drawText(mark, { x: M + 4, y: c.y - 9, size: 9, font: c.reg, color: MUTED });
        write(c, it, { size: 9, x: M + 18, gap: 1.5, color: TONE[b.tone ?? 'body'] });
      });
      c.y -= 3;
      return;
    case 'table':
      table(c, b.head, b.widths, b.rows);
      return;
    case 'stats':
      stats(c, b.items);
      return;
    case 'rule':
      c.y -= 3;
      c.page.drawLine({ start: { x: M, y: c.y }, end: { x: M + W, y: c.y }, thickness: 0.4, color: RULE });
      c.y -= 7;
      return;
  }
}

export async function renderRoasterPdf(d: RoasterDocument): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.setTitle(safePdfText(`${d.title} - ${d.target}`));
  doc.setProducer('HireFlow');
  const c: Ctx = {
    doc,
    page: doc.addPage(A4),
    y: A4[1] - M,
    reg: await doc.embedFont(StandardFonts.Helvetica),
    bold: await doc.embedFont(StandardFonts.HelveticaBold),
    ital: await doc.embedFont(StandardFonts.HelveticaOblique),
  };
  write(c, d.title.toUpperCase(), { size: 9, font: c.bold, color: ACCENT, gap: 4 });
  write(c, d.candidate, { size: 20, font: c.bold, gap: 2 });
  write(c, `Target: ${d.target}`, { size: 11, color: MUTED, gap: 1 });
  write(c, `Generated ${d.generated} - Engine ${d.engine}`, { size: 8.5, color: MUTED, gap: 8 });

  d.sections.forEach((s, i) => {
    ensure(c, 70);
    c.y -= 8;
    write(c, `${i + 1}. ${s.title}`, { size: 14, font: c.bold, color: ACCENT, gap: 2 });
    c.page.drawLine({ start: { x: M, y: c.y }, end: { x: M + W, y: c.y }, thickness: 0.8, color: ACCENT });
    c.y -= 7;
    if (s.intro) write(c, s.intro, { size: 8.8, color: MUTED, gap: 5 });
    s.blocks.forEach((b) => block(c, b));
  });

  const pages = doc.getPages();
  pages.forEach((pg, i) => {
    pg.drawLine({ start: { x: M, y: M - 6 }, end: { x: A4[0] - M, y: M - 6 }, thickness: 0.4, color: RULE });
    pg.drawText(safePdfText(`HireFlow ATS Resume Report - ${d.candidate} - ${d.target}`).slice(0, 110), { x: M, y: M - 18, size: 7.5, font: c.reg, color: MUTED });
    const pn = `Page ${i + 1} of ${pages.length}`;
    pg.drawText(pn, { x: A4[0] - M - c.reg.widthOfTextAtSize(pn, 7.5), y: M - 18, size: 7.5, font: c.reg, color: MUTED });
  });
  return doc.save();
}
