// Ensure Promise.withResolvers is polyfilled for runtimes < Node 22 (e.g. Node 20.x, older browsers)
if (typeof (Promise as any).withResolvers === 'undefined') {
  (Promise as any).withResolvers = function <T>() {
    let resolve!: (value: T | PromiseLike<T>) => void;
    let reject!: (reason?: any) => void;
    const promise = new Promise<T>((res, rej) => {
      resolve = res;
      reject = rej;
    });
    return { promise, resolve, reject };
  };
}

async function getPdfJs() {
  const pdfjsLib = await import('pdfjs-dist/legacy/build/pdf.mjs');
  if (typeof window !== 'undefined' && !pdfjsLib.GlobalWorkerOptions.workerSrc) {
    try {
      pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
        'pdfjs-dist/legacy/build/pdf.worker.min.mjs',
        import.meta.url
      ).toString();
    } catch {
      // fallback in non-standard environments
    }
  }
  return pdfjsLib;
}

export interface FileParseResult {
  success: boolean;
  text: string;
  rawText?: string;
  v5CompatibleText?: string;
  extractionMethod?: 'pdf' | 'docx' | 'text';
  removedHeadersFooters?: Array<{ page: number; text: string; position: 'header' | 'footer' }>;
  wordCount: number;
  pageCount?: number;
  fileName: string;
  error?: string;
  isScanned?: boolean;
}

/**
 * Deterministic P2.0.2.1 V5/V5.1 compatibility adapter:
 * - Returns null for failed, scanned, or empty parses (never turns unreadable docs into V5 evaluations).
 * - Routes pre-P2.0-compatible representation to V5 and improved P2.0 normalized text to V5.1.
 */
export function resolveV5CompatibleResumeText(
  parsed: FileParseResult
): { v5Text: string; v51Text: string; rawText: string } | null {
  if (!parsed.success || parsed.isScanned) return null;
  const v51Text = (parsed.text || '').trim();
  const rawText = parsed.rawText ?? parsed.text ?? '';
  const candidateV5 =
    parsed.v5CompatibleText && parsed.v5CompatibleText.trim().length > 0
      ? parsed.v5CompatibleText
      : rawText.trim().length > 0
        ? normalizeExtractedText(rawText)
        : v51Text;

  if (!candidateV5.trim() || !v51Text) return null;
  return {
    v5Text: candidateV5,
    v51Text,
    rawText,
  };
}

import { countWords } from '../../lib/wordCount';
import {
  MAX_EXTRACTED_TEXT_CHARS,
  MAX_FILE_SIZE_BYTES,
  MAX_PARSER_TIMEOUT_MS,
  MAX_PDF_PAGES,
  validateDocxArchive,
  verifyMagicBytes,
  withParserTimeout,
} from '../../lib/secureFileValidator';
export { countWords };

/**
 * Garbage guard: Discards text if > 15% non-printable characters
 * or if raw binary/PDF tokens are detected.
 */
export function isGarbageOrBinary(text: string): boolean {
  if (!text) return false;

  // Check for raw PDF structure tokens that indicate failed stream/font extraction
  const binaryTokensRegex = /\b\d+\s+\d+\s+obj\b|\b(?:endobj|endstream)\b|\/FontDescriptor|\/Type\s*\/Page/i;
  if (binaryTokensRegex.test(text)) {
    return true;
  }

  // Count non-printable characters (control chars except tab, newline, carriage return)
  let nonPrintableCount = 0;
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    // Allow tab (9), newline (10), carriage return (13)
    if (code === 9 || code === 10 || code === 13) continue;
    // Disallow control characters 0-31, DEL (127), and replacement char (65533)
    if (code < 32 || code === 127 || code === 0xfffd) {
      nonPrintableCount++;
    }
  }

  const ratio = nonPrintableCount / Math.max(1, text.length);
  return ratio > 0.15; // spec-exempt: binary text corruption threshold
}

/**
 * Normalizes extracted text:
 * - Strips zero-width characters
 * - Repairs typographic ligatures (fi, fl, ffi, ffl, etc.)
 * - Converts bullet glyphs to "- "
 * - Fixes hyphenated line breaks (e.g. "engi-\nneer" -> "engineer")
 * - Collapses repeated spaces while preserving intentional newlines
 */
export function normalizeExtractedText(raw: string): string {
  if (!raw) return '';

  return (
    raw
      // Strip zero-width spaces, joiners, BOM
      .replace(/[\u200B-\u200D\uFEFF]/g, '')
      // Repair typographic ligatures
      .replace(/\uFB00/g, 'ff')
      .replace(/\uFB01/g, 'fi')
      .replace(/\uFB02/g, 'fl')
      .replace(/\uFB03/g, 'ffi')
      .replace(/\uFB04/g, 'ffl')
      .replace(/\uFB05/g, 'ft')
      .replace(/\uFB06/g, 'st')
      // Fix hyphenated line breaks (word split across lines)
      .replace(/(\b[A-Za-z]+)-\s*\r?\n\s*([A-Za-z]+\b)/g, '$1$2')
      // Convert standard and exotic bullet glyphs at line start or after space to "- "
      // (preserve en/em dashes when followed by digits/years to avoid corrupting date ranges or negative numbers)
      .replace(/(?:^|[\r\n])\s*[•▪●◦*→►›\u2022\u25E6\u25AA\u25AB\u2043\u2219]\s+/gm, '\n- ')
      .replace(/(?:^|[\r\n])\s*[–—]\s+(?!\d)/gm, '\n- ')
      .replace(/\s+[•▪●◦→►›\u2022\u25E6\u25AA\u25AB]\s+/g, ' - ')
      // Normalize line breaks
      .replace(/\r\n|\r/g, '\n')
      // Collapse multiple horizontal spaces/tabs to a single space
      .replace(/[^\S\n]+/g, ' ')
      // Collapse more than two consecutive empty lines
      .replace(/\n{3,}/g, '\n\n')
      .trim()
  );
}

interface TextItemWithPos {
  str: string;
  x: number;
  y: number;
  width?: number;
}

/**
 * Groups positioned text items into sequential lines based on vertical Y coordinates.
 */
function assembleLinesFromItems(items: TextItemWithPos[]): string[] {
  // Sort items by Y descending (top to bottom), then X ascending (left to right)
  const sorted = [...items].sort((a, b) => {
    if (Math.abs(b.y - a.y) > 3.5) {
      return b.y - a.y;
    }
    return a.x - b.x;
  });

  const lines: string[] = [];
  let currentLine: string[] = [];
  let currentY: number | null = null;

  for (const item of sorted) {
    if (currentY === null || Math.abs(item.y - currentY) <= 3.5) {
      currentLine.push(item.str);
      currentY = item.y;
    } else {
      if (currentLine.length > 0) {
        lines.push(currentLine.join(' '));
      }
      currentLine = [item.str];
      currentY = item.y;
    }
  }
  if (currentLine.length > 0) {
    lines.push(currentLine.join(' '));
  }

  return lines;
}

function assemblePdfPageLines(items: TextItemWithPos[], pageWidth: number, pageHeight: number): string[] {
  if (items.length === 0) return [];
  const midX = pageWidth * 0.5;
  const leftMargin = pageWidth * 0.46; // spec-exempt: PDF column geometry
  const rightMargin = pageWidth * 0.54; // spec-exempt: PDF column geometry

  const leftColItems = items.filter(it => it.x < leftMargin);
  const rightColItems = items.filter(it => it.x > rightMargin);
  const bridgingItems = items.filter(it => it.x >= leftMargin && it.x <= rightMargin);

  const isTwoColumn =
    items.length >= 10 &&
    leftColItems.length >= items.length * 0.25 &&
    rightColItems.length >= items.length * 0.25 &&
    bridgingItems.length <= items.length * 0.15;

  if (isTwoColumn) {
    const columnItems = items.filter(it => (it.x < leftMargin || it.x > rightMargin) && (it.width || 0) < pageWidth * 0.55);
    const topColY = columnItems.length > 0 ? Math.max(...columnItems.map(it => it.y)) : pageHeight;

    const headerItems = items.filter(it => it.y > topColY + 4 || (it.width || 0) >= pageWidth * 0.55);
    const remainingItems = items.filter(it => !headerItems.includes(it));

    const headerLines = assembleLinesFromItems(headerItems);
    const col1Lines = assembleLinesFromItems(remainingItems.filter(it => it.x < midX));
    const col2Lines = assembleLinesFromItems(remainingItems.filter(it => it.x >= midX));

    return headerLines.length > 0
      ? [...headerLines, '', ...col1Lines, '', ...col2Lines]
      : [...col1Lines, '', ...col2Lines];
  }
  return assembleLinesFromItems(items);
}

/**
 * Extracts clean text from PDF using PDF.js with two-column detection and header/footer filtering.
 */
async function extractTextFromPdf(buffer: ArrayBuffer): Promise<{
  text: string;
  rawText: string;
  pageCount: number;
  removedHeadersFooters: Array<{ page: number; text: string; position: 'header' | 'footer' }>;
}> {
  const pdfjsLib = await getPdfJs();
  const loadingTask = pdfjsLib.getDocument({
    data: new Uint8Array(buffer),
    useSystemFonts: true,
    isEvalSupported: false,
  } as any);

  const pdf = await loadingTask.promise;
  const pageCount = Math.min(pdf.numPages, MAX_PDF_PAGES);
  const pageTexts: string[] = [];
  const rawPageTexts: string[] = [];
  const removedHeadersFooters: Array<{ page: number; text: string; position: 'header' | 'footer' }> = [];
  const rawPageItems: Array<{ pageNum: number; items: TextItemWithPos[]; pageWidth: number; pageHeight: number }> = [];
  let totalExtractedChars = 0;

  for (let pageNum = 1; pageNum <= pageCount; pageNum++) {
    const page = await pdf.getPage(pageNum);
    const viewport = page.getViewport({ scale: 1.0 });
    const textContent = await page.getTextContent();
    const pageWidth = viewport.width || 612;
    const pageHeight = viewport.height || 792;

    const items: TextItemWithPos[] = [];
    for (const item of textContent.items) {
      if ('str' in item && item.str) {
        totalExtractedChars += item.str.length;
        if (totalExtractedChars > MAX_EXTRACTED_TEXT_CHARS) {
          throw new Error('PDF extracted text exceeds safe character limit.');
        }
        const trimmedStr = item.str.trim();
        const y = item.transform[5];

        // Strip headers & footers (top 5% or bottom 5% matching page numbers or boilerplate)
        if (trimmedStr && pageCount > 1) {
          const isHeaderOrFooterY = y > pageHeight * 0.95 || y < pageHeight * 0.05; // spec-exempt: PDF margin geometry
          const isPageNumberPattern = /^(?:page\s*\d+(?:\s*(?:of|\/)\s*\d+)?|\d+\s*(?:of|\/)\s*\d+|\d+)$/i.test(trimmedStr);
          if (isHeaderOrFooterY && isPageNumberPattern) {
            removedHeadersFooters.push({
              page: pageNum,
              text: trimmedStr,
              position: y > pageHeight * 0.95 ? 'header' : 'footer',
            });
            continue;
          }
        }

        items.push({
          str: item.str,
          x: item.transform[4],
          y,
          width: 'width' in item ? (item.width as number) : undefined,
        });
      }
    }
    rawPageItems.push({ pageNum, items, pageWidth, pageHeight });
    rawPageTexts.push(assemblePdfPageLines(items, pageWidth, pageHeight).join('\n'));
  }

  // Detect repeated running headers/footers across multiple pages (top 7% or bottom 7% appearing on >= 2 pages)
  // Guard: never strip lines that contain employment date ranges or standard section headings
  const repeatedMarginTexts = new Set<string>();
  if (pageCount > 1) {
    const marginFreq = new Map<string, number>();
    for (const p of rawPageItems) {
      const seenOnPage = new Set<string>();
      for (const it of p.items) {
        if (it.y > p.pageHeight * 0.93 || it.y < p.pageHeight * 0.07) {
          const trimmed = it.str.trim();
          const key = trimmed.toLowerCase();
          const isSectionOrDate =
            /\b(?:19|20)\d{2}\b/.test(trimmed) ||
            /^(?:experience|education|projects|skills|summary)\b/i.test(trimmed);
          if (key.length >= 3 && !isSectionOrDate && !seenOnPage.has(key)) {
            seenOnPage.add(key);
            marginFreq.set(key, (marginFreq.get(key) || 0) + 1);
          }
        }
      }
    }
    for (const [k, count] of marginFreq.entries()) {
      if (count >= 2) repeatedMarginTexts.add(k);
    }
  }

  for (const p of rawPageItems) {
    const items = repeatedMarginTexts.size > 0
      ? p.items.filter(it => {
          const inMargin = it.y > p.pageHeight * 0.93 || it.y < p.pageHeight * 0.07;
          const isRepeated = inMargin && repeatedMarginTexts.has(it.str.trim().toLowerCase());
          if (isRepeated) {
            removedHeadersFooters.push({
              page: p.pageNum,
              text: it.str.trim(),
              position: it.y > p.pageHeight * 0.93 ? 'header' : 'footer',
            });
          }
          return !isRepeated;
        })
      : p.items;
    const { pageWidth, pageHeight } = p;

    const pageLines = assemblePdfPageLines(items, pageWidth, pageHeight);
    pageTexts.push(pageLines.join('\n'));
  }

  return {
    text: pageTexts.join('\n\n'),
    rawText: rawPageTexts.join('\n\n'),
    pageCount,
    removedHeadersFooters,
  };
}

/**
 * Extracts clean text from DOCX using mammoth extractRawText with JSZip fallback.
 */
async function extractTextFromDocx(buffer: ArrayBuffer): Promise<string> {
  // Pre-validate archive structure (zip bombs, traversal, macros/OLE, XXE, unsafe .rels)
  // BEFORE mammoth or JSZip fallback unpacks any content.
  const archiveCheck = await validateDocxArchive(buffer);
  if (!archiveCheck.valid) {
    throw new Error(archiveCheck.error || 'Unsafe or invalid DOCX archive.');
  }

  // Strategy 1: Mammoth
  try {
    const mammothModule = (await import('mammoth')) as any;
    const mammoth = mammothModule.default || mammothModule;
    const globalBuf = (globalThis as { Buffer?: { from: (buf: ArrayBuffer) => unknown } }).Buffer;
    const nodeBuffer = typeof globalBuf !== 'undefined' ? globalBuf.from(buffer) : undefined;
    const options = nodeBuffer
      ? { buffer: nodeBuffer, arrayBuffer: buffer }
      : { arrayBuffer: buffer };
    const result = await mammoth.extractRawText(options as any);
    if (result && result.value && result.value.trim().length > 0) {
      return result.value;
    }
  } catch (mammothErr) {
    console.warn('Mammoth extraction failed or incomplete, using JSZip XML fallback:', mammothErr);
  }

  // Strategy 2: Direct OpenXML extraction via JSZip
  try {
    const jszipModule = (await import('jszip')) as any;
    const JSZip = jszipModule.default || jszipModule;
    const zip = await JSZip.loadAsync(buffer);
    const docXmlFile = zip.file('word/document.xml');
    if (docXmlFile) {
      const xml = await docXmlFile.async('text');
      const text = xml
        .replace(/<w:p(?: [^>]*)?>/g, '\n')
        .replace(/<w:br(?: [^>]*)?>/g, '\n')
        .replace(/<w:tab(?: [^>]*)?>/g, '\t')
        .replace(/<[^>]+>/g, '')
        .replace(/&amp;/g, '&')
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/&quot;/g, '"')
        .replace(/&apos;/g, "'")
        .replace(/\n{3,}/g, '\n\n')
        .trim();

      if (text.length > 0) {
        return text;
      }
    }
  } catch (zipErr) {
    console.error('JSZip direct XML extraction failed:', zipErr);
  }

  return '';
}

/**
 * Primary file parsing entry point for ATS Resume Roaster.
 */
export async function parseResumeFile(file: File): Promise<FileParseResult> {
  const fileName = file.name || 'document';
  const ext = fileName.toLowerCase().slice(fileName.lastIndexOf('.'));

  // 1. File size validation (Max 5 MB)
  if (file.size > MAX_FILE_SIZE_BYTES) {
    return {
      success: false,
      text: '',
      wordCount: 0,
      fileName,
      error: `File exceeds 5 MB limit (${(file.size / (1024 * 1024)).toFixed(1)} MB). Please upload a smaller file.`,
    };
  }

  // 2. File type validation
  const allowedExtensions = ['.pdf', '.docx', '.txt', '.md'];
  if (!allowedExtensions.includes(ext)) {
    return {
      success: false,
      text: '',
      wordCount: 0,
      fileName,
      error: 'Unsupported file type. Please upload a PDF, DOCX, TXT, or MD file.',
    };
  }

  try {
    const buffer = await file.arrayBuffer();
    if (buffer.byteLength > MAX_FILE_SIZE_BYTES) {
      return {
        success: false,
        text: '',
        wordCount: 0,
        fileName,
        error: `File exceeds 5 MB limit (${(buffer.byteLength / (1024 * 1024)).toFixed(1)} MB). Please upload a smaller file.`,
      };
    }

    // 2b. Magic bytes validation (Rule 4.2)
    const magicCheck = verifyMagicBytes(buffer, ext);
    if (!magicCheck.valid) {
      return {
        success: false,
        text: '',
        wordCount: 0,
        fileName,
        error: magicCheck.error || 'Invalid or corrupted file signature detected.',
      };
    }

    let rawExtracted = '';
    let rawOriginalText: string | undefined;
    let removedHeadersFooters: FileParseResult['removedHeadersFooters'];
    let pageCount: number | undefined;

    if (ext === '.pdf') {
      const pdfResult = await withParserTimeout(
        extractTextFromPdf(buffer),
        MAX_PARSER_TIMEOUT_MS,
        'PDF extraction timed out. The file may be password-protected or contain complex structures.'
      );
      rawExtracted = pdfResult.text;
      rawOriginalText = pdfResult.rawText;
      removedHeadersFooters = pdfResult.removedHeadersFooters.length > 0 ? pdfResult.removedHeadersFooters : undefined;
      pageCount = pdfResult.pageCount;

      // Scanned PDF detection: Under 200 characters
      if (rawExtracted.trim().length < 200) {
        return {
          success: false,
          text: '',
          wordCount: 0,
          pageCount,
          fileName,
          isScanned: true,
          error: 'This PDF looks scanned (image-only). Paste your text instead.',
        };
      }
    } else if (ext === '.docx') {
      rawExtracted = await withParserTimeout(
        extractTextFromDocx(buffer),
        MAX_PARSER_TIMEOUT_MS,
        'DOCX extraction timed out. The file may be corrupted or excessively complex.'
      );
    } else {
      // .txt or .md
      rawExtracted = new TextDecoder('utf-8', { fatal: false }).decode(new Uint8Array(buffer));
    }

    // 3. Garbage guard check
    if (isGarbageOrBinary(rawExtracted)) {
      return {
        success: false,
        text: '',
        wordCount: 0,
        pageCount,
        fileName,
        error: 'Corrupted or unreadable binary file detected. Raw binary data was safely discarded.',
      };
    }

    // 4. Normalization
    const normalizedText = normalizeExtractedText(rawExtracted);
    const wordCount = countWords(normalizedText);

    if (!pageCount) {
      pageCount = Math.max(1, Math.ceil(wordCount / 400));
    }

    return {
      success: true,
      text: normalizedText,
      rawText: rawOriginalText ?? rawExtracted,
      v5CompatibleText: removedHeadersFooters ? normalizeExtractedText(rawOriginalText ?? rawExtracted) : normalizedText,
      extractionMethod: ext === '.pdf' ? 'pdf' : ext === '.docx' ? 'docx' : 'text',
      removedHeadersFooters,
      wordCount,
      pageCount,
      fileName,
    };
  } catch (err: any) {
    return {
      success: false,
      text: '',
      wordCount: 0,
      fileName,
      error: err?.message || 'Failed to read file. Please try another file or paste text directly.',
    };
  }
}
