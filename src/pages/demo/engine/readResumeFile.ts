// Reads a resume file for TalentLens. A file that cannot be read gives a plain message; its raw bytes
// are never loaded as if they were the resume.
import { parseResumeFile } from '../../../features/ats/fileParser';

export type ResumeFileOutcome = { ok: true; text: string; fileName: string } | { ok: false; message: string };

export const RESUME_FILE_TYPES = '.pdf,.docx,.txt,.md';

export async function readResumeFile(file: File): Promise<ResumeFileOutcome> {
  if (/\.doc$/i.test(file.name)) {
    return { ok: false, message: 'Old Word files (.doc) cannot be read. Save it as PDF or .docx and upload that.' };
  }
  try {
    const res = await parseResumeFile(file);
    if (res.success && !res.isScanned && res.text.trim()) return { ok: true, text: res.text, fileName: res.fileName || file.name };
    if (res.isScanned) {
      return { ok: false, message: 'This PDF is a scan or a photo, so it has no text to read. Upload the original PDF or Word file, or paste the text.' };
    }
    if (/password/i.test(res.error || '')) {
      return { ok: false, message: 'This PDF is locked with a password. Save a copy without the password and upload that.' };
    }
    return { ok: false, message: res.error || 'This file could not be read. Try a PDF or .docx, or paste the text.' };
  } catch {
    return { ok: false, message: 'This file could not be read. Try a PDF or .docx, or paste the text.' };
  }
}
