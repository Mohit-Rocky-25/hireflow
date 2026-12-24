// The site's own typefaces for the downloaded report: Inter for text, Source Serif 4 for headings.
// Loaded only when someone downloads; if they cannot be loaded, the PDF falls back to Helvetica.
import interRegular from '@fontsource/inter/files/inter-latin-400-normal.woff?url';
import interItalic from '@fontsource/inter/files/inter-latin-400-italic.woff?url';
import interMedium from '@fontsource/inter/files/inter-latin-500-normal.woff?url';
import interSemi from '@fontsource/inter/files/inter-latin-600-normal.woff?url';
import interBold from '@fontsource/inter/files/inter-latin-700-normal.woff?url';
import serifSemi from '@fontsource/source-serif-4/files/source-serif-4-latin-600-normal.woff?url';

export interface PdfFontFiles {
  regular: Uint8Array;
  italic: Uint8Array;
  medium: Uint8Array;
  semibold: Uint8Array;
  bold: Uint8Array;
  serif: Uint8Array;
}

export const FONT_FILES: Record<keyof PdfFontFiles, string> = {
  regular: '@fontsource/inter/files/inter-latin-400-normal.woff',
  italic: '@fontsource/inter/files/inter-latin-400-italic.woff',
  medium: '@fontsource/inter/files/inter-latin-500-normal.woff',
  semibold: '@fontsource/inter/files/inter-latin-600-normal.woff',
  bold: '@fontsource/inter/files/inter-latin-700-normal.woff',
  serif: '@fontsource/source-serif-4/files/source-serif-4-latin-600-normal.woff',
};

const URLS: Record<keyof PdfFontFiles, string> = {
  regular: interRegular,
  italic: interItalic,
  medium: interMedium,
  semibold: interSemi,
  bold: interBold,
  serif: serifSemi,
};

export async function loadPdfFonts(): Promise<PdfFontFiles | null> {
  if (typeof fetch === 'undefined' || typeof window === 'undefined') return null;
  try {
    const entries = await Promise.all(
      (Object.keys(URLS) as Array<keyof PdfFontFiles>).map(async (k) => {
        const res = await fetch(URLS[k]);
        if (!res.ok) throw new Error(`font ${k}: ${res.status}`);
        return [k, new Uint8Array(await res.arrayBuffer())] as const;
      })
    );
    return Object.fromEntries(entries) as unknown as PdfFontFiles;
  } catch {
    return null;
  }
}
