// ============================================================
// The Resume Roaster document (build.ts) as an A4 PDF. Layout only: every word comes from the document.
// Look: the site's type (Inter for text, Source Serif 4 for headings), a dark cover band with the score in
// HireFlow volt, then quiet white pages: soft cards for things that belong together, hairline tables,
// colour only where it carries meaning (green shown, amber partial, red missing).
// ============================================================

import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage, type RGB } from 'pdf-lib';
import { safePdfText } from '../exportPdf';
import type { PdfFontFiles } from './fonts';
import type { Block, Cell, RoasterDocument, Tone } from './types';

const A4: [number, number] = [595.28, 841.89];
const M = 50;
const TOP = A4[1] - 62;
const BOTTOM = 62;
const W = A4[0] - 2 * M;

const hex = (h: string): RGB => rgb(parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255);
const C = {
  ink: hex('#16181b'),
  body: hex('#2f343b'),
  muted: hex('#6b7280'),
  faint: hex('#9aa0a8'),
  line: hex('#e4e6e9'),
  rule: hex('#cfd3d8'),
  paper: hex('#f5f6f3'),
  night: hex('#0e0f0c'),
  nightText: hex('#c9ccc3'),
  nightFaint: hex('#8b8e86'),
  volt: hex('#faff69'),
  olive: hex('#556000'),
  bar: hex('#c3cb4c'),
};
const TONE: Record<Tone, RGB> = {
  body: C.body,
  muted: C.muted,
  accent: C.olive,
  good: hex('#17703a'),
  warn: hex('#9a5800'),
  bad: hex('#b42318'),
};
const TINT: Partial<Record<Tone, RGB>> = { good: hex('#e6f4ea'), warn: hex('#fcf1de'), bad: hex('#fce8e6'), accent: hex('#eef1cf') };
/** How far the score's own colour is used on the dark cover. */
const SCORE_ON_NIGHT: Record<Tone, RGB> = { ...TONE, good: hex('#7be39b'), warn: C.volt, bad: hex('#ff8a7a'), muted: C.nightText, body: C.volt, accent: C.volt };

interface Fonts {
  reg: PDFFont;
  ital: PDFFont;
  med: PDFFont;
  semi: PDFFont;
  bold: PDFFont;
  serif: PDFFont;
  clean: (s: string) => string;
}

interface Ctx {
  doc: PDFDocument;
  page: PDFPage;
  y: number;
  x: number;
  w: number;
  f: Fonts;
  /** Measuring only: nothing is drawn and pages never break. */
  dry: boolean;
}

// Text the embedded latin fonts can draw; anything else becomes a plain equivalent.
function cleanForInter(str: unknown): string {
  return String(str ?? '')
    .replace(/₹/g, 'INR ')
    .replace(/€/g, 'EUR ')
    .replace(/[→⇒]/g, '->')
    .replace(/[←⇐]/g, '<-')
    .replace(/[↔⇔]/g, '')
    .replace(/[✓✔]/g, '')
    .replace(/[✕✖✗✘]/g, '')
    .replace(/[•◦▪▫‣⁃●○■□]/g, '·')
    .replace(/[^\x20-\x7E\xA0-\xFF\u2013\u2014\u2018\u2019\u201C\u201D\u2026\u00B7]/g, ' ')
    .replace(/\s+/g, ' ');
}

// Embedded fonts measure slowly, and the layout measures the same words many times: remember each width.
const WIDTHS = new WeakMap<PDFFont, Map<string, number>>();
function widthOf(font: PDFFont, text: string, size: number): number {
  let m = WIDTHS.get(font);
  if (!m) WIDTHS.set(font, (m = new Map()));
  let w = m.get(text);
  if (w === undefined) {
    w = font.widthOfTextAtSize(text, 1000);
    m.set(text, w);
  }
  return (w * size) / 1000;
}

const NOOP = new Proxy({}, { get: () => () => undefined }) as unknown as PDFPage;

function wrap(f: Fonts, text: string, font: PDFFont, size: number, width: number): string[] {
  const clean = f.clean(text).trim();
  if (!clean) return [];
  const space = widthOf(font, ' ', size);
  const out: string[] = [];
  let line = '';
  let lineW = 0;
  for (let w of clean.split(' ')) {
    while (widthOf(font, w, size) > width) {
      let cut = w.length - 1;
      while (cut > 1 && widthOf(font, w.slice(0, cut), size) > width) cut--;
      if (line) {
        out.push(line);
        line = '';
        lineW = 0;
      }
      out.push(w.slice(0, cut));
      w = w.slice(cut);
    }
    const ww = widthOf(font, w, size);
    if (line && lineW + space + ww > width) {
      out.push(line);
      line = w;
      lineW = ww;
    } else {
      line = line ? `${line} ${w}` : w;
      lineW = line === w ? ww : lineW + space + ww;
    }
  }
  if (line) out.push(line);
  return out;
}

function roundRect(page: PDFPage, x: number, y: number, w: number, h: number, r: number, color: RGB) {
  const rr = Math.min(r, h / 2, w / 2);
  const path = `M ${rr} 0 H ${w - rr} Q ${w} 0 ${w} ${rr} V ${h - rr} Q ${w} ${h} ${w - rr} ${h} H ${rr} Q 0 ${h} 0 ${h - rr} V ${rr} Q 0 0 ${rr} 0 Z`;
  // drawSvgPath's origin is the top-left corner, with y growing downwards.
  page.drawSvgPath(path, { x, y: y + h, color, borderWidth: 0 });
}

const newPage = (c: Ctx) => {
  if (c.dry) return;
  c.page = c.doc.addPage(A4);
  c.y = TOP;
};
const ensure = (c: Ctx, h: number) => {
  if (!c.dry && c.y - h < BOTTOM) newPage(c);
};
const room = (c: Ctx) => c.y - BOTTOM;

interface TextOpts { size?: number; font?: PDFFont; color?: RGB; x?: number; width?: number; after?: number; lead?: number }

function write(c: Ctx, str: string, o: TextOpts = {}) {
  const size = o.size ?? 9.4;
  const font = o.font ?? c.f.reg;
  const x = o.x ?? c.x;
  const lh = size * (o.lead ?? 1.5);
  for (const line of wrap(c.f, str, font, size, o.width ?? c.w - (x - c.x))) {
    ensure(c, lh);
    c.page.drawText(line, { x, y: c.y - size, size, font, color: o.color ?? C.body });
    c.y -= lh;
  }
  c.y -= o.after ?? 4;
}

function pill(c: Ctx, text: string, x: number, yTop: number, tone: Tone, size = 7.6) {
  const t = c.f.clean(text);
  const w = widthOf(c.f.semi, t, size) + 10;
  roundRect(c.page, x, yTop - size - 6, w, size + 6, (size + 6) / 2, TINT[tone] ?? C.paper);
  c.page.drawText(t, { x: x + 5, y: yTop - size - 2.2, size, font: c.f.semi, color: TONE[tone] });
  return w;
}

function table(c: Ctx, head: string[], widths: number[], rows: Cell[][]) {
  const size = 8.2;
  const lh = size * 1.42;
  const pad = 5;
  const ws = widths.map((x) => x * c.w);
  const asPill = (cell: Cell, i: number) => cell.tone && cell.tone !== 'body' && cell.tone !== 'muted' && widthOf(c.f.semi, c.f.clean(cell.t), 7.6) + 12 < ws[i] - 2 * pad && cell.t.length <= 28;
  const drawHead = () => {
    const lines = head.map((t, i) => wrap(c.f, t, c.f.semi, 7.6, ws[i] - 2 * pad));
    const hh = Math.max(...lines.map((l) => l.length)) * 7.6 * 1.4 + 8;
    ensure(c, hh + lh * 3);
    let x = c.x;
    lines.forEach((ls, i) => {
      ls.forEach((l, j) => c.page.drawText(l, { x: x + pad, y: c.y - 4 - 7.6 - j * 7.6 * 1.4, size: 7.6, font: c.f.semi, color: C.muted }));
      x += ws[i];
    });
    c.y -= hh;
    c.page.drawLine({ start: { x: c.x, y: c.y }, end: { x: c.x + c.w, y: c.y }, thickness: 0.9, color: C.rule });
  };
  drawHead();
  for (const row of rows) {
    let rest = row.map((cell, i) => (asPill(cell, i) ? [cell.t] : wrap(c.f, cell.t, cell.bold ? c.f.semi : c.f.reg, size, ws[i] - 2 * pad)));
    while (rest.some((l) => l.length)) {
      const fit = Math.floor((room(c) - 2 * pad) / lh);
      if (fit < 2 && !c.dry) {
        newPage(c);
        drawHead();
        continue;
      }
      const take = c.dry ? Math.max(...rest.map((l) => l.length)) : Math.min(fit, Math.max(...rest.map((l) => l.length)));
      let x = c.x;
      rest.forEach((ls, i) => {
        const cell = row[i];
        if (asPill(cell, i) && ls.length) pill(c, cell.t, x + pad, c.y - pad + 1, cell.tone!);
        else
          ls.slice(0, take).forEach((l, j) =>
            c.page.drawText(l, { x: x + pad, y: c.y - pad - size - j * lh, size, font: cell.bold ? c.f.semi : c.f.reg, color: cell.bold ? C.ink : TONE[cell.tone ?? 'body'] })
          );
        x += ws[i];
      });
      c.y -= take * lh + 2 * pad;
      rest = rest.map((l) => l.slice(take));
      c.page.drawLine({ start: { x: c.x, y: c.y }, end: { x: c.x + c.w, y: c.y }, thickness: 0.5, color: C.line });
      if (rest.some((l) => l.length) && !c.dry) {
        newPage(c);
        drawHead();
      }
    }
  }
  c.y -= 10;
}

function stats(c: Ctx, items: Extract<Block, { k: 'stats' }>['items']) {
  const gap = 8;
  const bw = (c.w - gap * (items.length - 1)) / items.length;
  const labels = items.map((s) => wrap(c.f, s.label, c.f.med, 7.8, bw - 20));
  const subs = items.map((s) => wrap(c.f, s.sub ?? '', c.f.reg, 7.5, bw - 20));
  const h = 22 + Math.max(...labels.map((l) => l.length)) * 10.5 + 24 + Math.max(0, ...subs.map((l) => l.length)) * 10;
  ensure(c, h + 8);
  items.forEach((s, i) => {
    const x = c.x + i * (bw + gap);
    roundRect(c.page, x, c.y - h, bw, h, 7, C.paper);
    let y = c.y - 18;
    labels[i].forEach((l) => {
      c.page.drawText(l, { x: x + 10, y, size: 7.8, font: c.f.med, color: C.muted });
      y -= 10.5;
    });
    c.page.drawText(c.f.clean(s.value), { x: x + 10, y: y - 14, size: 17, font: c.f.bold, color: s.tone ? TONE[s.tone] : C.ink });
    y -= 30;
    subs[i].forEach((l) => {
      c.page.drawText(l, { x: x + 10, y, size: 7.5, font: c.f.reg, color: C.muted });
      y -= 10;
    });
  });
  c.y -= h + 12;
}

function measure(c: Ctx, list: Block[], x: number, w: number): number {
  const d: Ctx = { ...c, page: NOOP, dry: true, y: 10_000, x, w };
  list.forEach((b) => block(d, b));
  return 10_000 - d.y;
}

function cardBlock(c: Ctx, inside: Block[]) {
  const pad = 12;
  const inner = { x: c.x + pad + 3, w: c.w - 2 * pad - 3 };
  const h = measure(c, inside, inner.x, inner.w) + 2 * pad - 4;
  const fullPage = TOP - BOTTOM;
  if (!c.dry && h > room(c) && h <= fullPage) newPage(c);
  const fits = c.dry || h <= room(c);
  const top = c.y;
  if (fits) {
    roundRect(c.page, c.x, c.y - h, c.w, h, 8, C.paper);
    c.page.drawRectangle({ x: c.x, y: c.y - h + 8, width: 3, height: h - 16, color: C.bar });
  }
  const saved = { x: c.x, w: c.w };
  c.x = inner.x;
  c.w = inner.w;
  c.y -= pad;
  blocks(c, inside);
  c.x = saved.x;
  c.w = saved.w;
  if (fits) c.y = top - h;
  c.y -= 10;
}

/** Draws blocks in order; a heading never sits alone at the foot of a page. */
function blocks(c: Ctx, list: Block[]) {
  list.forEach((b, i) => {
    const next = list[i + 1];
    if (!c.dry && (b.k === 'h' || b.k === 'label') && next) {
      const need = measure(c, [b], c.x, c.w) + Math.min(measure(c, [next], c.x, c.w), 110);
      if (need > room(c) && need < TOP - BOTTOM) newPage(c);
    }
    block(c, b);
  });
}

function block(c: Ctx, b: Block) {
  switch (b.k) {
    case 'h':
      ensure(c, 46);
      c.y -= 8;
      write(c, b.text, { size: 11.5, font: c.f.semi, color: C.ink, after: 4, lead: 1.35 });
      return;
    case 'label':
      ensure(c, 30);
      write(c, b.text, { size: 8.3, font: c.f.semi, color: C.olive, after: 2.5, lead: 1.4 });
      return;
    case 'p':
      if (b.big) write(c, b.text, { size: 12.5, font: c.f.serif, color: C.ink, after: 4, lead: 1.32 });
      else write(c, b.text, { size: 9.4, font: b.bold ? c.f.semi : b.italic ? c.f.ital : c.f.reg, color: b.tone ? TONE[b.tone] : b.bold ? C.ink : C.body });
      return;
    case 'quote': {
      const top = c.y;
      const page = c.page;
      write(c, `“${b.text}”`, { size: 9.4, font: c.f.ital, color: C.body, x: c.x + 11, after: 5 });
      if (page === c.page) c.page.drawRectangle({ x: c.x + 1, y: c.y + 5, width: 2, height: top - c.y - 6, color: C.bar });
      return;
    }
    case 'list':
      b.items.forEach((it, i) => {
        ensure(c, 14);
        if (b.ordered) c.page.drawText(`${i + 1}.`, { x: c.x + 2, y: c.y - 9.2, size: 8.6, font: c.f.med, color: C.muted });
        else c.page.drawCircle({ x: c.x + 5, y: c.y - 6.4, size: 1.5, color: C.faint });
        write(c, it, { size: 9.2, x: c.x + 15, after: 2, color: TONE[b.tone ?? 'body'] });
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
      c.y -= 4;
      c.page.drawLine({ start: { x: c.x, y: c.y }, end: { x: c.x + c.w, y: c.y }, thickness: 0.5, color: C.line });
      c.y -= 8;
      return;
    case 'card':
      cardBlock(c, b.blocks);
      return;
  }
}

async function embedFonts(doc: PDFDocument, files?: PdfFontFiles | null): Promise<Fonts> {
  if (files) {
    try {
      const { default: fontkit } = await import('@pdf-lib/fontkit');
      doc.registerFontkit(fontkit);
      const e = (b: Uint8Array) => doc.embedFont(b, { subset: true });
      const [reg, ital, med, semi, bold, serif] = await Promise.all([e(files.regular), e(files.italic), e(files.medium), e(files.semibold), e(files.bold), e(files.serif)]);
      return { reg, ital, med, semi, bold, serif, clean: cleanForInter };
    } catch {
      /* fall back to the standard fonts */
    }
  }
  const [reg, ital, bold, serif] = await Promise.all([
    doc.embedFont(StandardFonts.Helvetica),
    doc.embedFont(StandardFonts.HelveticaOblique),
    doc.embedFont(StandardFonts.HelveticaBold),
    doc.embedFont(StandardFonts.TimesRomanBold),
  ]);
  return { reg, ital, med: reg, semi: bold, bold, serif, clean: safePdfText };
}

function cover(c: Ctx, d: RoasterDocument): { x: number; y: number } {
  const band = 232;
  c.page.drawRectangle({ x: 0, y: A4[1] - band, width: A4[0], height: band, color: C.night });
  const f = c.f;
  let y = A4[1] - 54;
  c.page.drawText('HireFlow', { x: M, y, size: 10, font: f.bold, color: C.volt });
  c.page.drawText(f.clean(d.title), { x: M + f.bold.widthOfTextAtSize('HireFlow', 10) + 8, y, size: 10, font: f.med, color: C.nightText });

  // The score, right-aligned, in the same place people look on the screen.
  const sw = f.bold.widthOfTextAtSize(f.clean(d.cover.score), 58);
  const ow = f.med.widthOfTextAtSize(d.cover.outOf, 13);
  const right = A4[0] - M;
  c.page.drawText('Fit score', { x: right - f.med.widthOfTextAtSize('Fit score', 8.5), y: y - 28, size: 8.5, font: f.med, color: C.nightText });
  c.page.drawText(f.clean(d.cover.score), { x: right - sw - (ow ? ow + 6 : 0), y: y - 92, size: 58, font: f.bold, color: SCORE_ON_NIGHT[d.cover.tone] });
  if (ow) c.page.drawText(d.cover.outOf, { x: right - ow, y: y - 92, size: 13, font: f.med, color: C.nightText });
  let fy = y - 112;
  for (const fact of d.cover.facts) {
    const t = f.clean(fact);
    c.page.drawText(t, { x: right - f.reg.widthOfTextAtSize(t, 8.5), y: fy, size: 8.5, font: f.reg, color: C.nightText });
    fy -= 12.5;
  }

  const leftW = W - 190;
  y -= 44;
  for (const line of wrap(f, d.candidate, f.serif, 26, leftW)) {
    c.page.drawText(line, { x: M, y: y - 24, size: 26, font: f.serif, color: hex('#ffffff') });
    y -= 32;
  }
  for (const line of wrap(f, d.target, f.med, 11.5, leftW)) {
    c.page.drawText(line, { x: M, y: y - 14, size: 11.5, font: f.med, color: C.nightText });
    y -= 16;
  }
  c.page.drawText(f.clean(`Generated ${d.generated} · Engine ${d.engine}`), { x: M, y: y - 16, size: 8, font: f.reg, color: C.nightFaint });

  c.y = A4[1] - band - 30;
  c.x = M;
  c.w = W;
  write(c, d.cover.verdict, { size: 20, font: f.serif, color: C.ink, after: 2, lead: 1.25 });
  write(c, d.cover.summary, { size: 10.5, color: C.body, after: 6 });
  const t = f.clean(d.cover.next);
  pill(c, t, M, c.y, d.cover.tone === 'good' ? 'good' : d.cover.tone === 'bad' ? 'bad' : 'warn', 8.4);
  c.y -= 34;
  write(c, 'In this report', { size: 11.5, font: f.semi, color: C.ink, after: 6 });
  const at = { x: M, y: c.y };
  c.y -= Math.ceil(d.sections.length / 2) * 20 + 8;
  return at;
}

export async function renderRoasterPdf(d: RoasterDocument, files?: PdfFontFiles | null): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const f = await embedFonts(doc, files);
  doc.setTitle(f.clean(`${d.title}: ${d.candidate}, ${d.target}`));
  doc.setAuthor('HireFlow');
  doc.setProducer('HireFlow');
  const c: Ctx = { doc, page: doc.addPage(A4), y: TOP, x: M, w: W, f, dry: false };
  const contents = cover(c, d);

  const startPage: number[] = [];
  d.sections.forEach((s, i) => {
    // A section title starts a page unless its title and the start of its content fit here.
    const head = 70 + (s.intro ? 24 : 0) + Math.min(measure(c, s.blocks.slice(0, 2), M, W), 170);
    if (i === 0 || head > room(c)) newPage(c);
    else c.y -= 22;
    startPage.push(doc.getPageCount());
    const num = String(i + 1).padStart(2, '0');
    const nw = f.semi.widthOfTextAtSize(num, 8) + 12;
    roundRect(c.page, M, c.y - 15, nw, 15, 7.5, C.night);
    c.page.drawText(num, { x: M + 6, y: c.y - 10.8, size: 8, font: f.semi, color: C.volt });
    c.y -= 24;
    write(c, s.title, { size: 18, font: f.serif, color: C.ink, after: 3, lead: 1.25 });
    if (s.intro) write(c, s.intro, { size: 9, color: C.muted, after: 6 });
    c.y -= 4;
    blocks(c, s.blocks);
  });

  // Contents on the cover, now that every section's page is known.
  const first = doc.getPage(0);
  const colW = (W - 24) / 2;
  d.sections.forEach((s, i) => {
    const col = i < Math.ceil(d.sections.length / 2) ? 0 : 1;
    const row = col ? i - Math.ceil(d.sections.length / 2) : i;
    const x = contents.x + col * (colW + 24);
    const y = contents.y - row * 20 - 10;
    const num = String(i + 1).padStart(2, '0');
    first.drawText(num, { x, y, size: 8.5, font: f.semi, color: C.olive });
    const lines = wrap(f, s.title, f.reg, 9.2, colW - 60);
    const title = lines.length > 1 ? `${lines[0].replace(/\s+\S*$/, '')}…` : lines[0] ?? '';
    first.drawText(title, { x: x + 20, y, size: 9.2, font: f.reg, color: C.body });
    const pg = String(startPage[i]);
    first.drawText(pg, { x: x + colW - f.med.widthOfTextAtSize(pg, 9), y, size: 9, font: f.med, color: C.muted });
    first.drawLine({ start: { x, y: y - 6 }, end: { x: x + colW, y: y - 6 }, thickness: 0.4, color: C.line });
  });

  const pages = doc.getPages();
  pages.forEach((pg, i) => {
    if (i > 0) {
      pg.drawText('HireFlow', { x: M, y: A4[1] - 34, size: 7.8, font: f.bold, color: C.olive });
      pg.drawText(f.clean(d.title), { x: M + f.bold.widthOfTextAtSize('HireFlow', 7.8) + 5, y: A4[1] - 34, size: 7.8, font: f.reg, color: C.muted });
      const who = wrap(f, `${d.candidate} · ${d.target}`, f.reg, 7.8, W / 2)[0] ?? '';
      pg.drawText(who, { x: A4[0] - M - f.reg.widthOfTextAtSize(who, 7.8), y: A4[1] - 34, size: 7.8, font: f.reg, color: C.muted });
      pg.drawLine({ start: { x: M, y: A4[1] - 42 }, end: { x: A4[0] - M, y: A4[1] - 42 }, thickness: 0.5, color: C.line });
    }
    const note = 'Built from your resume and this job post. Check every fact before you use it.';
    pg.drawText(f.clean(note), { x: M, y: 34, size: 7.3, font: f.reg, color: C.faint });
    const pn = `${i + 1} / ${pages.length}`;
    pg.drawText(pn, { x: A4[0] - M - f.med.widthOfTextAtSize(pn, 7.8), y: 34, size: 7.8, font: f.med, color: C.muted });
  });
  return doc.save();
}
