import { describe, it, expect, vi, afterEach } from 'vitest';
import { EventEmitter } from 'node:events';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import viteConfig, {
  applyProductionCspToHtml,
  createAtsExtractMiddleware,
  getProductionCspPolicy,
  injectSwBuildMetadata,
  selectPrecacheAssets,
} from '../../../vite.config';
import { ATS_EXTRACT_MAX_BODY_BYTES } from '../../server/atsExtractHandler';

interface MockRes {
  statusCode: number;
  headers: Record<string, string>;
  body: string;
  writableEnded: boolean;
  writeHead: (code: number, headers?: Record<string, string>) => void;
  end: (chunk?: string) => void;
  json: () => any;
}

function createMockRes(): MockRes {
  const res: MockRes = {
    statusCode: 0,
    headers: {},
    body: '',
    writableEnded: false,
    writeHead(code, headers = {}) {
      this.statusCode = code;
      for (const [k, v] of Object.entries(headers)) {
        this.headers[k.toLowerCase()] = v;
      }
    },
    end(chunk = '') {
      this.body += chunk;
      this.writableEnded = true;
    },
    json() {
      return JSON.parse(this.body || '{}');
    },
  };
  return res;
}

function createMockReq(opts: {
  method?: string;
  url?: string;
  headers?: Record<string, string>;
}) {
  const req = new EventEmitter() as EventEmitter & {
    method: string;
    url: string;
    headers: Record<string, string>;
    destroyed: boolean;
    paused: boolean;
    destroy: () => void;
    pause: () => void;
  };
  req.method = opts.method ?? 'POST';
  req.url = opts.url ?? '/api/ats/extract';
  req.headers = opts.headers ?? {};
  req.destroyed = false;
  req.paused = false;
  req.destroy = () => {
    req.destroyed = true;
  };
  req.pause = () => {
    req.paused = true;
  };
  return req;
}

async function dispatchToMiddleware(
  middleware: ReturnType<typeof createAtsExtractMiddleware>,
  opts: {
    method?: string;
    url?: string;
    headers?: Record<string, string>;
    chunks?: Array<string | Buffer>;
  }
): Promise<{ res: MockRes; nextCalled: boolean; req: ReturnType<typeof createMockReq> }> {
  const req = createMockReq(opts);
  const res = createMockRes();
  let nextCalled = false;

  middleware(req, res, () => {
    nextCalled = true;
  });

  if (opts.chunks) {
    for (const chunk of opts.chunks) {
      if (req.destroyed || res.writableEnded) break;
      req.emit('data', chunk);
    }
    if (!req.destroyed && !res.writableEnded) {
      req.emit('end');
    }
  }

  // Allow async `end` handler microtasks/promises to settle
  await new Promise((resolve) => setTimeout(resolve, 15));
  return { res, nextCalled, req };
}

describe('Phase 10.6 Workstream A: CSP, Theme Init, SW Build Hash & Dev API Hardening', () => {
  const originalGeminiKey = process.env.GEMINI_API_KEY;
  const originalGeminiModel = process.env.GEMINI_MODEL;

  afterEach(() => {
    if (originalGeminiKey === undefined) {
      delete process.env.GEMINI_API_KEY;
    } else {
      process.env.GEMINI_API_KEY = originalGeminiKey;
    }
    if (originalGeminiModel === undefined) {
      delete process.env.GEMINI_MODEL;
    } else {
      process.env.GEMINI_MODEL = originalGeminiModel;
    }
  });

  describe('1. External theme-init.js & index.html script/CSP invariants', () => {
    it('removes all inline <script> tags from index.html and loads /theme-init.js', () => {
      const indexHtml = fs.readFileSync(path.resolve(process.cwd(), 'index.html'), 'utf8');

      // Zero http:// CDN links
      expect(indexHtml).not.toMatch(/http:\/\//i);

      // Must include /theme-init.js external script
      expect(indexHtml).toContain('<script src="/theme-init.js"></script>');

      // Every <script> tag must have a src attribute and empty inner content
      const scriptTags = [...indexHtml.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)];
      expect(scriptTags.length).toBeGreaterThanOrEqual(2);
      for (const [, attrs, inner] of scriptTags) {
        expect(attrs).toMatch(/\bsrc\s*=\s*["'][^"']+["']/i);
        expect(inner.trim()).toBe('');
      }
    });

    it('preserves hireflow:v4:design and hireflow:v4:theme-mode behavior in public/theme-init.js', () => {
      const themeInitPath = path.resolve(process.cwd(), 'public', 'theme-init.js');
      expect(fs.existsSync(themeInitPath)).toBe(true);
      const scriptCode = fs.readFileSync(themeInitPath, 'utf8');
      expect(scriptCode).not.toMatch(/http:\/\//i);

      const runWithStorage = (initial: Record<string, string>) => {
        const store = { ...initial };
        const attrs: Record<string, string> = {};
        const style: Record<string, string> = {};
        const sandbox = {
          localStorage: {
            getItem: (k: string) => (k in store ? store[k] : null),
            setItem: (k: string, v: string) => {
              store[k] = String(v);
            },
          },
          document: {
            documentElement: {
              setAttribute: (k: string, v: string) => {
                attrs[k] = v;
              },
              style,
            },
          },
        };
        vm.runInNewContext(scriptCode, sandbox);
        return { store, attrs, style };
      };

      // Default -> neon-volt dark
      const def = runWithStorage({});
      expect(def.attrs['data-design']).toBe('neon-volt');
      expect(def.attrs['data-theme']).toBe('dark');
      expect(def.style.colorScheme).toBe('dark');

      // A design saved before Spruce was removed still opens Neon Volt, dark
      const oldSpruce = runWithStorage({
        'hireflow:v4:design': 'spruce',
        'hireflow:v4:theme-mode': 'light',
      });
      expect(oldSpruce.attrs['data-design']).toBe('neon-volt');
      expect(oldSpruce.attrs['data-theme']).toBe('dark');
      expect(oldSpruce.style.colorScheme).toBe('dark');

      // Neon-volt forces dark if theme-mode was light
      const neonLight = runWithStorage({
        'hireflow:v4:design': 'neon-volt',
        'hireflow:v4:theme-mode': 'light',
      });
      expect(neonLight.attrs['data-design']).toBe('neon-volt');
      expect(neonLight.attrs['data-theme']).toBe('dark');
      expect(neonLight.store['hireflow:v4:theme-mode']).toBe('dark');
    });

    it('enforces exactly 1 unified CSP meta tag with no unsafe-inline/unsafe-eval in script-src', () => {
      const indexHtml = fs.readFileSync(path.resolve(process.cwd(), 'index.html'), 'utf8');
      const cspMatches = [...indexHtml.matchAll(/<meta\b[^>]*http-equiv\s*=\s*["']Content-Security-Policy["'][^>]*>/gi)];
      expect(cspMatches.length).toBe(1);

      const canonical = getProductionCspPolicy();
      expect(cspMatches[0][0]).toContain(canonical);

      // Verify script-src directive strictly forbids unsafe-inline and unsafe-eval
      const scriptSrcMatch = canonical.match(/script-src\s+([^;]+)/i);
      expect(scriptSrcMatch).not.toBeNull();
      expect(scriptSrcMatch![1].trim()).toBe("'self'");
      expect(scriptSrcMatch![1]).not.toContain('unsafe-inline');
      expect(scriptSrcMatch![1]).not.toContain('unsafe-eval');

      expect(canonical).toContain("default-src 'self'");
      expect(canonical).toContain("style-src 'self' 'unsafe-inline'");
      expect(canonical).toContain("img-src 'self' data: blob:");
      expect(canonical).toContain("font-src 'self' data:");
      expect(canonical).toContain("connect-src 'self' https://*.supabase.co wss://*.supabase.co");
      expect(canonical).toContain("object-src 'none'");
      expect(canonical).toContain("base-uri 'self'");
      expect(canonical).toContain("form-action 'self'");
      expect(canonical).not.toContain('generativelanguage.googleapis.com');
    });
  });

  describe('2. CSP Build Deduplication, Preview Headers & SW Build Hash', () => {
    it('applyProductionCspToHtml deduplicates multiple CSP tags into exactly 1 canonical tag', () => {
      const dirtyHtml = `<!DOCTYPE html>
<html>
  <head>
    <meta http-equiv="Content-Security-Policy" content="default-src *; script-src 'unsafe-inline'" />
    <title>Test</title>
    <meta http-equiv="Content-Security-Policy" content="connect-src 'self'">
  </head>
  <body></body>
</html>`;
      const result = applyProductionCspToHtml(dirtyHtml);
      const matches = [...result.matchAll(/<meta\b[^>]*http-equiv\s*=\s*["']Content-Security-Policy["'][^>]*>/gi)];
      expect(matches.length).toBe(1);
      expect(matches[0][0]).toContain(getProductionCspPolicy());
      expect(result).not.toContain("script-src 'unsafe-inline'");
    });

    it('configures preview.headers without generativelanguage.googleapis.com and uses canonical CSP', () => {
      const previewCsp = String((viteConfig as any).preview?.headers?.['Content-Security-Policy'] || '');
      expect(previewCsp).toBe(getProductionCspPolicy({ includeFrameAncestors: true }));
      expect(previewCsp).not.toContain('generativelanguage.googleapis.com');
      expect(previewCsp).toContain('https://*.supabase.co');
      expect(previewCsp).toContain('wss://*.supabase.co');
      expect(previewCsp).toContain("frame-ancestors 'none'");
    });

    it('atsApiPlugin is serve-only and never attaches to preview', () => {
      const plugins = ((viteConfig as any).plugins || []) as any[];
      const atsPlugin = plugins.find((p) => p && p.name === 'ats-api-server');
      expect(atsPlugin).toBeDefined();
      expect(atsPlugin.apply).toBe('serve');
      expect(atsPlugin.configurePreviewServer).toBeUndefined();
    });

    it('injectSwBuildMetadata computes deterministic 12-char SHA-256 hash and replaces __HIREFLOW_SW_CACHE_VERSION__', () => {
      const template = `const CACHE_VERSION = '__HIREFLOW_SW_CACHE_VERSION__';\nconst PRECACHE_ASSETS = [\n  '/'\n];`;
      const assetsA = ['/assets/vendor.js', '/assets/index.css', '/assets/app.js'];
      const assetsB = ['/assets/app.js', '/assets/index.css', '/assets/vendor.js'];

      const resA = injectSwBuildMetadata(template, assetsA);
      const resB = injectSwBuildMetadata(template, assetsB);

      expect(resA.buildHash).toMatch(/^[a-f0-9]{12}$/);
      expect(resA.cacheVersion).toBe(`hireflow-v5-${resA.buildHash}`);
      expect(resA.cacheVersion).toBe(resB.cacheVersion);
      expect(resA.content).not.toContain('__HIREFLOW_SW_CACHE_VERSION__');
      expect(resA.content).toContain(`const CACHE_VERSION = '${resA.cacheVersion}';`);
      expect(resA.content).toContain('/assets/app.js');

      const resDifferent = injectSwBuildMetadata(template, ['/assets/other.js']);
      expect(resDifferent.cacheVersion).not.toBe(resA.cacheVersion);
    });

    it('precaches only small shell chunks, never the big data chunks', () => {
      const files = [
        { name: 'index-abc.js', bytes: 15_000 },
        { name: 'index-abc.css', bytes: 270_000 },
        { name: 'talentLensData-x.js', bytes: 9_890_308 },
        { name: 'companyCatalog-y.js', bytes: 120_000 },
        { name: 'project-briefs-z.js', bytes: 1_779_401 },
        { name: 'pdf-q.js', bytes: 200_000 },
        { name: 'ResumeChecker-r.js', bytes: 266_000 },
        { name: 'api-big.js', bytes: 3_414_159 },
      ];
      expect(selectPrecacheAssets(files)).toEqual(['/assets/ResumeChecker-r.js', '/assets/index-abc.css', '/assets/index-abc.js']);
    });

    it('always precaches what draws the first screen, so the installed app opens offline', () => {
      const files = [
        { name: 'vendor-react-a.js', bytes: 421_000 },
        { name: 'useTalentLensStore-b.js', bytes: 6_000 },
        { name: 'inter-latin-wght-normal-c.woff2', bytes: 48_000 },
        { name: 'inter-cyrillic-wght-normal-d.woff2', bytes: 20_000 },
      ];
      expect(selectPrecacheAssets(files)).toEqual([
        '/assets/inter-latin-wght-normal-c.woff2',
        '/assets/useTalentLensStore-b.js',
        '/assets/vendor-react-a.js',
      ]);
    });

    it('changes the cache version when a chunk that is not precached changes', () => {
      const template = `const CACHE_VERSION = '__HIREFLOW_SW_CACHE_VERSION__';\nconst PRECACHE_ASSETS = [\n  '/'\n];`;
      const a = injectSwBuildMetadata(template, ['/assets/app.js'], ['app.js', 'talentLensData-1.js']);
      const b = injectSwBuildMetadata(template, ['/assets/app.js'], ['app.js', 'talentLensData-2.js']);
      expect(a.cacheVersion).not.toBe(b.cacheVersion);
      expect(a.content).not.toContain('talentLensData');
    });
  });

  // The old /api/ats/analyze dev route (retired hybrid analyzer) is gone. The one remaining dev AI
  // route, /api/ats/extract, carries the same loopback transport guards. Handler-level checks
  // (client keys refused, prompt fencing, sanitized upstream errors) live in aiExtraction.test.ts.
  describe('3. /api/ats/extract Dev Middleware Hardening', () => {
    const LOCAL = { host: 'localhost:5173', origin: 'http://localhost:5173' };
    const RESUME = 'Backend engineer with four years of Go, PostgreSQL and Docker in production.';
    const JD = 'Backend Go engineer: Go, PostgreSQL, Docker and Kubernetes, three or more years.';
    const JSON_CT = { 'content-type': 'application/json' };

    it('passes through other paths via next(), including the retired /api/ats/analyze', async () => {
      const mw = createAtsExtractMiddleware();
      for (const url of ['/src/main.tsx', '/api/ats/analyze']) {
        const { nextCalled, res } = await dispatchToMiddleware(mw, { method: 'GET', url });
        expect(nextCalled).toBe(true);
        expect(res.writableEnded).toBe(false);
      }
    });

    it('enforces POST only (405 with Allow: POST otherwise)', async () => {
      const mw = createAtsExtractMiddleware();
      for (const method of ['GET', 'PUT', 'DELETE', 'PATCH']) {
        const { res, nextCalled } = await dispatchToMiddleware(mw, { method, headers: LOCAL });
        expect(nextCalled).toBe(false);
        expect(res.statusCode).toBe(405);
        expect(res.headers['allow']).toBe('POST');
      }
    });

    it('enforces local loopback Host and same-host Origin (403 otherwise)', async () => {
      const mw = createAtsExtractMiddleware();
      const badCases = [
        { host: 'evil.com', origin: 'https://evil.com' },
        { host: 'localhost.evil.com:5173', origin: 'http://localhost.evil.com:5173' },
        { host: 'localhost:5173', origin: 'https://evil.com' },
        { host: 'localhost:5173', origin: 'http://localhost:3000' },
        { host: 'localhost:5173', origin: 'null' },
        { host: '192.168.1.50:5173', origin: 'http://192.168.1.50:5173' },
      ];
      for (const headers of badCases) {
        const { res } = await dispatchToMiddleware(mw, { headers: { ...headers, ...JSON_CT }, chunks: ['{}'] });
        expect(res.statusCode).toBe(403);
      }

      const fetchSpy = vi.fn();
      const mwNoKey = createAtsExtractMiddleware({ fetchImpl: fetchSpy as any });
      const saved = process.env.GEMINI_API_KEY;
      delete process.env.GEMINI_API_KEY;
      try {
        for (const headers of [
          { host: 'localhost:5173', origin: 'http://localhost:5173' },
          { host: '127.0.0.1:5173', origin: 'http://127.0.0.1:5173' },
          { host: '[::1]:5173', origin: 'http://[::1]:5173' },
        ]) {
          const { res } = await dispatchToMiddleware(mwNoKey, {
            headers: { ...headers, ...JSON_CT },
            chunks: [JSON.stringify({ resumeText: RESUME, jdText: JD })],
          });
          expect(res.statusCode).toBe(200);
          expect(res.json().available).toBe(false);
        }
        expect(fetchSpy).not.toHaveBeenCalled();
      } finally {
        if (saved !== undefined) process.env.GEMINI_API_KEY = saved;
      }
    });

    it('requires Content-Type: application/json (415 otherwise)', async () => {
      const mw = createAtsExtractMiddleware();
      for (const ct of ['', 'text/plain', 'application/x-www-form-urlencoded', 'multipart/form-data']) {
        const headers: Record<string, string> = { host: 'localhost:5173' };
        if (ct) headers['content-type'] = ct;
        const { res } = await dispatchToMiddleware(mw, { headers, chunks: ['{}'] });
        expect(res.statusCode).toBe(415);
      }
    });

    it('enforces the streaming and declared body byte caps and destroys the stream (413)', async () => {
      const mw = createAtsExtractMiddleware();
      const oversized = 'A'.repeat(ATS_EXTRACT_MAX_BODY_BYTES + 1024);
      const streamed = await dispatchToMiddleware(mw, {
        headers: { host: 'localhost:5173', ...JSON_CT },
        chunks: ['{"resumeText":"', oversized, '"}'],
      });
      expect(streamed.res.statusCode).toBe(413);
      expect(streamed.req.destroyed).toBe(true);

      const declared = await dispatchToMiddleware(mw, {
        headers: { host: 'localhost:5173', ...JSON_CT, 'content-length': String(ATS_EXTRACT_MAX_BODY_BYTES + 1) },
        chunks: ['{}'],
      });
      expect(declared.res.statusCode).toBe(413);
      expect(declared.req.destroyed).toBe(true);
    });

    it('refuses a client-supplied apiKey and strips prototype-pollution keys', async () => {
      const fetchSpy = vi.fn();
      const mw = createAtsExtractMiddleware({ fetchImpl: fetchSpy as any });
      const keyField = ['api', 'Key'].join('');
      const clientKey = await dispatchToMiddleware(mw, {
        headers: { host: 'localhost:5173', ...JSON_CT },
        chunks: [JSON.stringify({ resumeText: RESUME, jdText: JD, [keyField]: 'client-val' })],
      });
      expect(clientKey.res.statusCode).toBe(400);
      expect(fetchSpy).not.toHaveBeenCalled();

      const saved = process.env.GEMINI_API_KEY;
      delete process.env.GEMINI_API_KEY;
      try {
        const proto = await dispatchToMiddleware(mw, {
          headers: { host: 'localhost:5173', ...JSON_CT },
          chunks: [`{"resumeText":"${RESUME}","jdText":"${JD}","__proto__":{"polluted":true},"x":{"constructor":{"prototype":{"polluted":true}}}}`],
        });
        expect(proto.res.statusCode).toBe(200);
        expect(({} as any).polluted).toBeUndefined();
      } finally {
        if (saved !== undefined) process.env.GEMINI_API_KEY = saved;
      }
    });
  });

  describe('4. Built dist/index.html verification (if dist exists)', () => {
    it('confirms dist/index.html has 1 CSP meta tag, zero inline scripts, and /theme-init.js', () => {
      const distIndexPath = path.resolve(process.cwd(), 'dist', 'index.html');
      if (!fs.existsSync(distIndexPath)) {
        return;
      }
      const distHtml = fs.readFileSync(distIndexPath, 'utf8');
      const cspMatches = [...distHtml.matchAll(/<meta\b[^>]*http-equiv\s*=\s*["']Content-Security-Policy["'][^>]*>/gi)];
      expect(cspMatches.length).toBe(1);
      expect(cspMatches[0][0]).toContain(getProductionCspPolicy());
      expect(distHtml).toContain('<script src="/theme-init.js"></script>');
      expect(distHtml).not.toMatch(/http:\/\//i);

      const scriptTags = [...distHtml.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)];
      expect(scriptTags.length).toBeGreaterThanOrEqual(1);
      for (const [, attrs, inner] of scriptTags) {
        expect(attrs).toMatch(/\bsrc\s*=\s*["'][^"']+["']/i);
        expect(inner.trim()).toBe('');
      }
    });
  });
});

import { visitorSalt } from '../../../api/ats/extract';

describe('AI visitor salt', () => {
  it('uses AI_VISITOR_SALT when set', () => {
    expect(visitorSalt({ AI_VISITOR_SALT: 's3cret', VERCEL_ENV: 'production' })).toBe('s3cret');
  });
  it('has no constant fallback in production', () => {
    expect(visitorSalt({ VERCEL_ENV: 'production', VERCEL_PROJECT_ID: 'prj_x' })).toBeNull();
    expect(visitorSalt({ NODE_ENV: 'production' })).toBeNull();
  });
  it('uses a dev-only salt outside production', () => {
    expect(visitorSalt({ NODE_ENV: 'development' })).toBe('hireflow-dev-only-salt');
  });
});
