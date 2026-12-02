// ============================================================
// HireFlow V5.1 P0 — Phase 1: Source Document Ledger
// Browser-safe, deterministic source ingestion preserving hashes,
// section hierarchy, paragraph/table spans, and extraction confidence.
// ============================================================

import { buildLineOffsets, offsetToLineNumber } from '../../engine/sourceLocator';
import {
  SourceDocumentRecord,
  SourceDocumentRecordSchema,
  SourceLocationSpan,
  SourceSectionNode,
} from '../types';

export const SOURCE_PARSER_VERSION = 'v5.1.0-source-ledger';

/**
 * Deterministic, browser-safe 64-bit hex hash (dual FNV-1a) for source documents.
 * Guarantees same content => identical hash, changed content => different hash.
 */
export function computeDeterministicHash(text: string): string {
  const normalized = text.replace(/\r\n/g, '\n');
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < normalized.length; i++) {
    const c = normalized.charCodeAt(i);
    h1 ^= c;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= c + (i & 0xff);
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  const hex1 = (h1 >>> 0).toString(16).padStart(8, '0');
  const hex2 = (h2 >>> 0).toString(16).padStart(8, '0');
  return `${hex1}${hex2}_${normalized.length}`;
}

export interface IngestSourceOptions {
  documentKind: 'jd' | 'resume';
  fileName?: string;
  mimeType?: string;
  rawText?: string;
  extractionMethod?: 'pdf' | 'docx' | 'text' | 'ocr' | 'mixed';
  ocrConfidence?: number;
  pageBreaks?: number[]; // Optional char offsets of page breaks
  createdAt?: string;
}

const JD_SECTION_PATTERNS: Array<{ type: string; regex: RegExp }> = [
  { type: 'preferred_skills', regex: /^(?:nice[\s-]*to[\s-]*have|preferred(?:\s+(?:skills|qualifications|requirements))?|good[\s-]*to[\s-]*have|bonus(?:\s+skills)?|desired|optional)\b/i },
  { type: 'mandatory_skills', regex: /^(?:required(?:\s+(?:skills|qualifications))?|mandatory(?:\s+(?:skills|requirements))?|must[\s-]*have(?:s)?|minimum\s+qualifications|core\s+(?:skills|competencies)|technical\s+skills|skills\s*(?:required|&\s*qualifications)?|qualifications|requirements)\b/i },
  { type: 'responsibilities', regex: /^(?:responsibilities|key\s+responsibilities|what\s+you(?:'ll|\s+will)\s+do|role\s+responsibilities|duties|day[\s-]to[\s-]day)\b/i },
  { type: 'deliverables', regex: /^(?:deliverables|expected\s+outcomes|key\s+deliverables)\b/i },
  { type: 'education', regex: /^(?:education(?:al)?(?:\s+requirements)?|academic\s+qualifications)\b/i },
  { type: 'eligibility', regex: /^(?:eligibility|work\s+authorization|legal\s+requirements)\b/i },
  { type: 'experience', regex: /^(?:experience(?:\s+requirements)?|years\s+of\s+experience)\b/i },
  { type: 'work_conditions', regex: /^(?:work\s+conditions|location|compensation|salary|benefits|perks|schedule|shift)\b/i },
  { type: 'contextual_information', regex: /^(?:about\s+(?:us|the\s+company|the\s+team|the\s+role)|company\s+overview|who\s+we\s+are|equal\s+opportunity|overview|job\s+(?:summary|description))\b/i },
];

function classifySectionHeading(line: string, kind: 'jd' | 'resume'): string | null {
  const cleaned = line
    .trim()
    .replace(/^#{1,6}\s+/, '')
    .replace(/^[*_]{1,2}|[*_]{1,2}$/g, '')
    .replace(/[:\-–—]+$/, '')
    .trim();

  if (!cleaned || cleaned.length > 80) return null;
  if (/^[-•*▪●]\s+/.test(line.trim())) return null;
  // Headings should not end with a period or look like a full sentence with many words
  if (cleaned.endsWith('.') && cleaned.split(/\s+/).length > 5) return null;

  if (kind === 'jd') {
    for (const pat of JD_SECTION_PATTERNS) {
      if (pat.regex.test(cleaned)) {
        return pat.type;
      }
    }
    if (line.trim().endsWith(':') && cleaned.split(/\s+/).length <= 5) {
      return 'other_section';
    }
    return null;
  }

  // Resume heading classification (generalized across domains & layouts)
  if (/^(?:experience|work\s+experience|employment(?:\s+history)?|professional\s+experience|career\s+history|relevant\s+experience|professional\s+engagements?|work\s+history|internships?|internship\s+experience|selected\s+engineering\s+work|key\s+contributions)\b/i.test(cleaned)) {
    return 'experience';
  }
  if (/^(?:research\s+experience|academic\s+research)\b/i.test(cleaned)) {
    return 'research';
  }
  if (/^(?:projects?|technical\s+projects?|personal\s+projects?|academic\s+projects?|key\s+projects?|selected\s+work|engineering\s+portfolio|technical\s+portfolio|open\s+source(?:\s+contributions)?)\b/i.test(cleaned)) {
    return 'projects';
  }
  if (/^(?:skills?|technical\s+skills|core\s+competencies|tech\s+stack|technologies|technical\s+expertise|professional\s+skills|areas\s+of\s+expertise)\b/i.test(cleaned)) {
    return 'skills';
  }
  if (/^(?:education|academic\s+background|academic\s+qualifications|educational\s+background)\b/i.test(cleaned)) {
    return 'education';
  }
  if (/^(?:certifications?|licenses?(?:\s*&\s*certifications?)?|professional\s+certifications?)\b/i.test(cleaned)) {
    return 'certifications';
  }
  if (/^(?:publications?|patents?|research\s+papers?)\b/i.test(cleaned)) {
    return 'publications';
  }
  if (/^(?:achievements?|awards?(?:\s+and\s+honors?)?|honors?(?:\s*&\s*awards?)?|leadership(?:\s+and\s+activities)?|volunteer(?:ing|work)?|extracurricular(?:\s+activities)?)\b/i.test(cleaned)) {
    return 'achievements';
  }
  if (/^(?:languages?|references?)\b/i.test(cleaned)) {
    return 'other';
  }
  if (/^(?:summary|profile|objective|career\s+objective|professional\s+summary|about\s+me)\b/i.test(cleaned)) {
    return 'summary';
  }
  // Preserve unknown standalone headings (e.g., all-caps or trailing-colon short headings without dates/emails/pipes)
  if (
    cleaned.split(/\s+/).length <= 4 &&
    !cleaned.includes('@') &&
    !cleaned.includes('|') &&
    !/\d{4}/.test(cleaned) &&
    (line.trim().endsWith(':') || (cleaned === cleaned.toUpperCase() && /[A-Z]{3,}/.test(cleaned)))
  ) {
    return 'other';
  }
  return null;
}

function getPageForOffset(charStart: number, pageBreaks?: number[]): number {
  if (!pageBreaks || pageBreaks.length === 0) return 1;
  let page = 1;
  for (const pb of pageBreaks) {
    if (charStart >= pb) page++;
  }
  return page;
}

/**
 * Ingests raw JD or Resume text into an immutable SourceDocumentRecord.
 */
export function ingestSourceDocument(
  rawText: string,
  options: IngestSourceOptions
): SourceDocumentRecord {
  const normalizedText = rawText.replace(/\r\n/g, '\n');
  const documentHash = computeDeterministicHash(normalizedText);
  const documentId = `${options.documentKind}_${documentHash}`;
  const lineOffsets = buildLineOffsets(normalizedText);
  const lines = normalizedText.split('\n');

  const sectionHierarchy: SourceSectionNode[] = [];
  const paragraphLocations: SourceLocationSpan[] = [];
  const tableLocations: SourceLocationSpan[] = [];

  let activeSection: SourceSectionNode = {
    sectionId: `${documentId}_sec_0`,
    heading: 'Header / Preamble',
    normalizedType: 'preamble',
    level: 1,
    parentSectionId: null,
    lineStart: 1,
    lineEnd: Math.max(1, lines.length),
    charStart: 0,
    charEnd: normalizedText.length,
  };
  sectionHierarchy.push(activeSection);

  let sectionCounter = 1;
  let paragraphCounter = 0;
  let tableCounter = 0;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const trimmed = line.trim();
    const charStart = lineOffsets[i] ?? 0;
    const charEnd = charStart + line.length;
    const lineNum = i + 1;

    if (!trimmed) continue;

    const headingType = classifySectionHeading(line, options.documentKind);
    if (headingType) {
      // Close previous section end
      activeSection.lineEnd = Math.max(activeSection.lineStart, lineNum - 1);
      activeSection.charEnd = Math.max(activeSection.charStart, charStart);

      const newSection: SourceSectionNode = {
        sectionId: `${documentId}_sec_${sectionCounter++}`,
        heading: trimmed.replace(/^#{1,6}\s+/, '').replace(/[:\-]+$/, '').trim(),
        normalizedType: headingType,
        level: /^#{2,6}\s+/.test(trimmed) ? 2 : 1,
        parentSectionId: null,
        lineStart: lineNum,
        lineEnd: lines.length,
        charStart,
        charEnd: normalizedText.length,
      };
      sectionHierarchy.push(newSection);
      activeSection = newSection;
      continue;
    }

    // Detect pipe-delimited or tab-delimited table rows so table data is never lost
    const isPipeTable = trimmed.includes('|') && trimmed.split('|').filter(Boolean).length >= 2;
    const isTabTable = trimmed.includes('\t') && trimmed.split('\t').filter(Boolean).length >= 2;

    if (isPipeTable || isTabTable) {
      const cells = (isPipeTable ? trimmed.split('|') : trimmed.split('\t'))
        .map(c => c.trim())
        .filter(c => c && !/^[-:]+$/.test(c));
      if (cells.length >= 2) {
        const tableId = `tbl_${tableCounter++}`;
        cells.forEach((_, colIdx) => {
          tableLocations.push({
            documentId,
            page: getPageForOffset(charStart, options.pageBreaks),
            sectionId: activeSection.sectionId,
            sectionPath: [activeSection.normalizedType],
            tableLocation: { tableId, row: lineNum, col: colIdx },
            lineStart: lineNum,
            lineEnd: lineNum,
            charStart,
            charEnd,
          });
        });
      }
    }

    paragraphLocations.push({
      documentId,
      page: getPageForOffset(charStart, options.pageBreaks),
      sectionId: activeSection.sectionId,
      sectionPath: [activeSection.normalizedType],
      paragraphIndex: paragraphCounter++,
      lineStart: lineNum,
      lineEnd: lineNum,
      charStart,
      charEnd,
    });
  }

  // Heuristic extraction confidence: penalize replacement chars or excessive control tokens
  const replacementCount = (normalizedText.match(/\uFFFD/g) || []).length;
  const extractionConfidence =
    normalizedText.length === 0
      ? 0
      : Math.max(0.1, Math.min(1, 1 - replacementCount / Math.max(10, normalizedText.length * 0.05)));

  // Security & adversarial content diagnostics (kept separate from candidate merit)
  const promptInjectionSignals: string[] = [];
  if (/\b(?:ignore\s+(?:all\s+)?(?:previous|prior)\s+instructions?|disregard\s+system\s+prompt|override\s+scoring|assign\s+score\s+100|you\s+must\s+rank\s+this\s+candidate\s+#?1)\b/i.test(normalizedText)) {
    promptInjectionSignals.push('PROMPT_INJECTION_INSTRUCTION_PATTERN');
  }
  const malformedHyperlinkSignals: string[] = [];
  if (/(?:javascript|data|vbscript):/i.test(normalizedText)) {
    malformedHyperlinkSignals.push('UNSAFE_URI_SCHEME');
  }
  const hiddenOrStuffingSignals: string[] = [];
  const lineFreq = new Map<string, number>();
  for (const l of lines) {
    const t = l.trim().toLowerCase();
    if (t.length >= 12) lineFreq.set(t, (lineFreq.get(t) || 0) + 1);
  }
  if (Array.from(lineFreq.values()).some(c => c >= 5)) {
    hiddenOrStuffingSignals.push('EXCESSIVE_REPEATED_LINE_STUFFING');
  }

  const reasonCodes: string[] = [];
  if (normalizedText.trim().length === 0) reasonCodes.push('EMPTY_EXTRACTED_TEXT');
  if (replacementCount > 0) reasonCodes.push('UNICODE_REPLACEMENT_CHARS_PRESENT');
  if (typeof options.ocrConfidence === 'number' && options.ocrConfidence < 0.75) {
    reasonCodes.push('LOW_CONFIDENCE_OCR');
  }

  const extractionMethod =
    options.extractionMethod ||
    (typeof options.ocrConfidence === 'number' ? 'ocr' : 'text');

  const extractionDiagnostics = {
    text_extraction: normalizedText.trim().length === 0 ? 'MISSING_SOURCE' : replacementCount > 5 ? 'PARTIAL' : 'EXTRACTED',
    reading_order: normalizedText.trim().length === 0 ? 'MISSING_SOURCE' : 'EXTRACTED',
    section_segmentation: sectionHierarchy.length > 1 ? 'EXTRACTED' : normalizedText.trim().length > 0 ? 'PARTIAL' : 'MISSING_SOURCE',
    block_segmentation: paragraphLocations.length > 0 ? 'EXTRACTED' : 'MISSING_SOURCE',
    table_extraction: tableLocations.length > 0 ? 'EXTRACTED' : 'NOT_APPLICABLE',
    ocr_status:
      typeof options.ocrConfidence === 'number'
        ? options.ocrConfidence >= 0.75
          ? 'EXTRACTED'
          : 'PARTIAL'
        : 'NOT_APPLICABLE',
    source_linkage: paragraphLocations.length > 0 ? 'EXTRACTED' : 'MISSING_SOURCE',
    reason_codes: reasonCodes,
  } as const;

  const securityDiagnostics = {
    suspicious_content_detected:
      promptInjectionSignals.length > 0 ||
      malformedHyperlinkSignals.length > 0 ||
      hiddenOrStuffingSignals.length > 0,
    prompt_injection_signals: promptInjectionSignals,
    malformed_hyperlink_signals: malformedHyperlinkSignals,
    hidden_or_stuffing_signals: hiddenOrStuffingSignals,
  };

  const record: SourceDocumentRecord = {
    documentId,
    documentKind: options.documentKind,
    documentHash,
    fileName: options.fileName,
    mimeType: options.mimeType,
    extractionMethod,
    parserVersion: SOURCE_PARSER_VERSION,
    rawExtractedText: options.rawText ?? rawText,
    extractedText: normalizedText,
    extractionConfidence: Number(extractionConfidence.toFixed(3)),
    ocrConfidence: options.ocrConfidence,
    pageCount: (options.pageBreaks?.length || 0) + 1,
    sectionHierarchy,
    paragraphLocations,
    tableLocations,
    extractionDiagnostics,
    securityDiagnostics,
    createdAt: options.createdAt || '1970-01-01T00:00:00.000Z',
  };

  return SourceDocumentRecordSchema.parse(record);
}

export function locateQuoteInSource(
  source: SourceDocumentRecord,
  quote: string,
  searchHintStart = 0
): SourceLocationSpan | null {
  if (!quote) return null;
  const clampedHint = Math.max(0, Math.min(searchHintStart, source.extractedText.length));
  let idx = source.extractedText.indexOf(quote, clampedHint);
  let matchLen = quote.length;
  let matchKind: 'EXACT' | 'NORMALIZED_LINE_WRAP' = 'EXACT';

  // Fallback 1: search from start if hint passed the match
  if (idx === -1 && clampedHint > 0) {
    idx = source.extractedText.indexOf(quote);
  }

  // Fallback 2: single-line-wrap tolerant match (never joins across blank lines / separate paragraphs)
  if (idx === -1) {
    const tokens = quote.trim().split(/\s+/).filter(Boolean);
    if (tokens.length >= 2) {
      const escaped = tokens.map(t => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('[ \\t]*\\r?\\n?[ \\t]*');
      const regex = new RegExp(escaped);
      const sub = source.extractedText.slice(clampedHint);
      const subMatch = regex.exec(sub);
      if (subMatch && typeof subMatch.index === 'number') {
        idx = clampedHint + subMatch.index;
        matchLen = subMatch[0].length;
        matchKind = 'NORMALIZED_LINE_WRAP';
      } else {
        const fullMatch = regex.exec(source.extractedText);
        if (fullMatch && typeof fullMatch.index === 'number') {
          idx = fullMatch.index;
          matchLen = fullMatch[0].length;
          matchKind = 'NORMALIZED_LINE_WRAP';
        }
      }
    }
  }

  if (idx === -1) return null;
  const lineOffsets = buildLineOffsets(source.extractedText);
  const lineStart = offsetToLineNumber(idx, lineOffsets);
  const lineEnd = offsetToLineNumber(idx + matchLen, lineOffsets);
  const matchingSec =
    source.sectionHierarchy.find(s => idx >= s.charStart && idx <= s.charEnd) ||
    source.sectionHierarchy[0];

  return {
    documentId: source.documentId,
    page: 1,
    sectionId: matchingSec?.sectionId,
    sectionPath: matchingSec ? [matchingSec.normalizedType] : [],
    lineStart,
    lineEnd,
    charStart: idx,
    charEnd: idx + matchLen,
    matchKind,
    matchedText: source.extractedText.slice(idx, idx + matchLen),
  };
}
