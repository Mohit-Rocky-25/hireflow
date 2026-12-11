// ============================================================
// Vercel serverless function: POST /api/log-error
// Writes one scrubbed line per browser error to the Vercel function log (Vercel → Logs).
// Accepts only a few short fields; nothing from resumes, job posts or forms.
// ============================================================

const MAX_BYTES = 4096;
const FIELDS = { source: 20, message: 300, name: 60, stack: 1200, path: 200, ua: 160, release: 40 } as const;

function clean(v: unknown, max: number): string {
  return String(v ?? '')
    .replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g, '[email]')
    .replace(/(?:\+?\d[\s-]?){9,14}\d/g, '[number]')
    .replace(/\?[^\s)]*/g, '')
    .slice(0, max);
}

export default async function handler(req: any, res: any): Promise<void> {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') {
    res.statusCode = 405;
    res.end();
    return;
  }
  let body: any = req.body;
  try {
    if (typeof body === 'string') {
      if (body.length > MAX_BYTES) throw new Error('too large');
      body = JSON.parse(body);
    }
  } catch {
    res.statusCode = 400;
    res.end();
    return;
  }
  if (!body || typeof body !== 'object') {
    res.statusCode = 400;
    res.end();
    return;
  }
  const entry: Record<string, string> = {};
  for (const [k, max] of Object.entries(FIELDS)) entry[k] = clean(body[k], max);
  if (!entry.path.startsWith('/')) entry.path = '/';
  console.error(JSON.stringify({ type: 'client_error', at: new Date().toISOString(), ...entry }));
  res.statusCode = 204;
  res.end();
}
