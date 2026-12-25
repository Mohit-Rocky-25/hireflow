import React, { useState, useEffect, useRef } from 'react';
import type { AuditEntry } from '@/domain/types';
import type { AtsEngineResult } from '@/features/ats/engine/types';
// The exporters pull in the report model, the company and project catalogues and the PDF/DOCX libraries,
// so they are loaded on click rather than with every page that shows this button.
import type { DossierFormat } from './exportDossier';
import { Download, FileText, Loader2, ChevronDown, Check, FileCode, FileSpreadsheet, File } from 'lucide-react';

// A page left open while a new version goes live still points at the old download code, which the new
// version no longer serves, so a click then loads nothing in any format (owner report, 25 Dec 2026).
// The download code is fetched quietly once the report is on screen, so a later click does not need the network.
let warmed: Promise<unknown> | null = null;
export function warmExport(): Promise<unknown> {
  warmed ??= Promise.all([
    import('./exportDossier'),
    import('./roasterDoc/build'),
    import('./roasterDoc/text'),
    import('./roasterDoc/pdf'),
    import('./roasterDoc/fonts'),
  ]).catch(() => {
    warmed = null;
  });
  return warmed;
}
const WARM_AFTER_MS = 1500;

/** The browser could not load a piece of the app: the site was updated after this page opened. */
export const isStaleCode = (err: unknown): boolean =>
  /Failed to fetch dynamically imported module|Importing a module script failed|error loading dynamically imported module|Unable to preload|ChunkLoadError|Loading chunk/i.test(
    err instanceof Error ? err.message : String(err)
  );
export const STALE_CODE_MESSAGE = 'HireFlow was updated while this page was open, so the download could not start. Reload the page and download again. Your scan is saved in My Space.';

interface ExportDossierButtonProps {
  audit: AuditEntry;
  resumeText?: string;
  jdText?: string;
  /** The result on the screen, so the download matches it exactly. */
  engineResult?: AtsEngineResult | null;
  highlighted?: boolean;
  label?: string;
  className?: string;
}

export const ExportDossierButton: React.FC<ExportDossierButtonProps> = ({
  audit,
  resumeText,
  jdText,
  engineResult,
  highlighted = false,
  label = 'Download Complete Report',
  className = '',
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [lastFormat, setLastFormat] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [stale, setStale] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const t = window.setTimeout(() => void warmExport(), WARM_AFTER_MS);
    return () => window.clearTimeout(t);
  }, []);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleExport = async (format: DossierFormat) => {
    setIsExporting(true);
    setIsOpen(false);
    setErrorMessage(null);
    try {
      const { exportDossier } = await import('./exportDossier');
      await exportDossier({
        audit,
        resumeText,
        jdText,
        format,
        engineResult,
      });
      setLastFormat(format.toUpperCase());
      setTimeout(() => setLastFormat(null), 3000);
    } catch (err) {
      console.error('Failed to export dossier:', err);
      if (isStaleCode(err)) {
        setStale(true);
        return;
      }
      const msg = err instanceof Error ? err.message : 'Export failed. Please try another format.';
      setErrorMessage(msg);
      setTimeout(() => setErrorMessage(null), 6000);
    } finally {
      setIsExporting(false);
    }
  };

  const primaryBtnStyles = highlighted
    ? 'bg-black !text-white font-bold border border-white/25 hover:border-white/50 shadow-sm'
    : 'border border-[var(--ms-border-strong)] bg-[var(--ms-surface)] text-[var(--ms-accent-text)] hover:bg-[var(--ms-surface-2)]';

  const chevronBtnStyles = highlighted
    ? 'bg-black !text-white border-t border-r border-b border-white/25 border-l border-white/25 hover:border-white/50'
    : 'border-t border-r border-b border-[var(--ms-border-strong)] bg-[var(--ms-surface)] text-[var(--ms-accent-text)] hover:bg-[var(--ms-surface-2)] border-l border-[var(--ms-border)]';

  return (
    <div className={`relative inline-block font-mono text-xs ${className}`} ref={menuRef}>
      <div className="flex items-center">
        <button
          type="button"
          onClick={() => handleExport('pdf')}
          disabled={isExporting}
          title="Download complete report in 1 click (PDF format)"
          className={`flex items-center gap-2 px-4 py-2 rounded-l transition-all cursor-pointer disabled:opacity-50 ${primaryBtnStyles}`}
        >
          {isExporting ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : lastFormat ? (
            <Check className="w-3.5 h-3.5 text-[var(--ms-success)] font-bold" />
          ) : (
            <Download className="w-3.5 h-3.5 shrink-0" />
          )}
          <span className="font-bold tracking-tight">
            {isExporting ? 'Generating Report...' : lastFormat ? `${lastFormat} Downloaded` : label}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setIsOpen(!isOpen)}
          disabled={isExporting}
          aria-expanded={isOpen}
          aria-label="Choose report download format"
          title="Choose report format (.pdf, .md, .docx, .json, .txt)"
          className={`px-2.5 py-2 rounded-r transition-all cursor-pointer disabled:opacity-50 flex items-center justify-center ${chevronBtnStyles}`}
        >
          <ChevronDown className={`w-3.5 h-3.5 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
        </button>
      </div>

      {stale && (
        <div role="alert" className="absolute top-full left-0 mt-1 w-72 px-3 py-2 rounded bg-[var(--ms-surface)] border border-[var(--ms-danger)] text-[var(--ms-text)] text-xs z-50 shadow-lg space-y-2 whitespace-normal">
          <p>{STALE_CODE_MESSAGE}</p>
          <button type="button" onClick={() => window.location.reload()} className="px-3 py-1 rounded bg-black !text-white border border-white/25 font-bold">
            Reload the page
          </button>
        </div>
      )}

      {errorMessage && (
        <div className="absolute top-full left-0 mt-1 px-2.5 py-1 rounded bg-[var(--ms-surface)] border border-[var(--ms-danger)] text-[var(--ms-danger)] text-[10px] z-50 whitespace-nowrap shadow-lg">
          {errorMessage}
        </div>
      )}

      {isOpen && (
        <div className="absolute right-0 mt-1.5 w-60 bg-[var(--ms-surface)] border border-[var(--ms-border)] rounded-xl shadow-2xl py-1.5 z-50 animate-in fade-in zoom-in-95 duration-100">
          <div className="px-3 py-1.5 border-b border-[var(--ms-border)] text-[10px] uppercase font-mono tracking-wider text-[var(--ms-muted)]">
            Select Report Format
          </div>

          <button
            type="button"
            onClick={() => handleExport('pdf')}
            className="w-full text-left px-3.5 py-2 text-[var(--ms-ink)] hover:text-[var(--ms-accent-text)] hover:bg-[var(--ms-surface-2)] transition-colors cursor-pointer flex items-center justify-between"
          >
            <div className="flex items-center gap-2">
              <FileText className="w-3.5 h-3.5 text-[var(--ms-accent-text)]" />
              <span className="font-semibold">Print-Ready PDF</span>
            </div>
            <span className="text-[10px] font-mono text-[var(--ms-muted)] uppercase">.pdf</span>
          </button>

          <button
            type="button"
            onClick={() => handleExport('md')}
            className="w-full text-left px-3.5 py-2 text-[var(--ms-ink)] hover:text-[var(--ms-accent-text)] hover:bg-[var(--ms-surface-2)] transition-colors cursor-pointer flex items-center justify-between"
          >
            <div className="flex items-center gap-2">
              <FileCode className="w-3.5 h-3.5 text-info-text" />
              <span className="font-semibold">Markdown Report</span>
            </div>
            <span className="text-[10px] font-mono text-[var(--ms-muted)] uppercase">.md</span>
          </button>

          <button
            type="button"
            onClick={() => handleExport('docx')}
            className="w-full text-left px-3.5 py-2 text-[var(--ms-ink)] hover:text-[var(--ms-accent-text)] hover:bg-[var(--ms-surface-2)] transition-colors cursor-pointer flex items-center justify-between"
          >
            <div className="flex items-center gap-2">
              <FileSpreadsheet className="w-3.5 h-3.5 text-info-text" />
              <span className="font-semibold">Word Document</span>
            </div>
            <span className="text-[10px] font-mono text-[var(--ms-muted)] uppercase">.docx</span>
          </button>

          <button
            type="button"
            onClick={() => handleExport('json')}
            className="w-full text-left px-3.5 py-2 text-[var(--ms-ink)] hover:text-[var(--ms-accent-text)] hover:bg-[var(--ms-surface-2)] transition-colors cursor-pointer flex items-center justify-between"
          >
            <div className="flex items-center gap-2">
              <File className="w-3.5 h-3.5 text-[var(--ms-warning)]" />
              <span className="font-semibold">Raw Audit Dossier</span>
            </div>
            <span className="text-[10px] font-mono text-[var(--ms-muted)] uppercase">.json</span>
          </button>

          <button
            type="button"
            onClick={() => handleExport('txt')}
            className="w-full text-left px-3.5 py-2 text-[var(--ms-ink)] hover:text-[var(--ms-accent-text)] hover:bg-[var(--ms-surface-2)] transition-colors cursor-pointer flex items-center justify-between"
          >
            <div className="flex items-center gap-2">
              <FileText className="w-3.5 h-3.5 text-[var(--ms-muted)]" />
              <span className="font-semibold">Plain Text Summary</span>
            </div>
            <span className="text-[10px] font-mono text-[var(--ms-muted)] uppercase">.txt</span>
          </button>
        </div>
      )}
    </div>
  );
};
