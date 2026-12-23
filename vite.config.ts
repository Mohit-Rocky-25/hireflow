import { defineConfig, loadEnv, Plugin } from 'vite'
import { PLATFORM_DATA_META } from './src/data/meta'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import crypto from 'node:crypto'
import path from 'node:path'
import fs from 'node:fs'
import { fileURLToPath } from 'node:url'
import { handleAtsExtract, ATS_EXTRACT_MAX_BODY_BYTES } from './src/server/atsExtractHandler'
import { pickAiEnv } from './src/server/ai/env'
import { selectPrecacheAssets } from './src/config/precache';
export { selectPrecacheAssets };

const SW_CACHE_VERSION_PLACEHOLDER = '__HIREFLOW_SW_CACHE_VERSION__';
const ALLOWED_LOOPBACK_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]', '::1']);
const DANGEROUS_JSON_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

export function getProductionCspPolicy(options: { includeFrameAncestors?: boolean } = {}): string {
  const directives = [
    "default-src 'self'",
    "script-src 'self'",
    "worker-src 'self' blob:",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self' data:",
    "connect-src 'self' https://*.supabase.co wss://*.supabase.co",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
  ];
  if (options.includeFrameAncestors) {
    directives.push("frame-ancestors 'none'");
  }
  return `${directives.join('; ')};`;
}

export function applyProductionCspToHtml(html: string): string {
  const cspPolicy = getProductionCspPolicy();
  const metaTag = `<meta http-equiv="Content-Security-Policy" content="${cspPolicy}" />`;
  let replaced = false;
  const normalized = html.replace(
    /<meta\b[^>]*http-equiv\s*=\s*["']Content-Security-Policy["'][^>]*>/gi,
    () => {
      if (!replaced) {
        replaced = true;
        return metaTag;
      }
      return '';
    }
  );
  if (replaced) {
    return normalized;
  }
  if (!normalized.includes('</head>')) {
    return `${metaTag}\n${normalized}`;
  }
  return normalized.replace('</head>', `    ${metaTag}\n  </head>`);
}

function getHeaderValue(headers: Record<string, string | string[] | undefined> | undefined, name: string): string | undefined {
  if (!headers) return undefined;
  const target = name.toLowerCase();
  for (const [k, v] of Object.entries(headers)) {
    if (k.toLowerCase() === target) {
      if (Array.isArray(v)) return v[0];
      return v;
    }
  }
  return undefined;
}

function parseAuthorityHost(hostHeader: string): URL | null {
  const trimmed = hostHeader.trim();
  if (!trimmed || /[\s@\/\\]/.test(trimmed)) return null;
  try {
    return new URL(`http://${trimmed}`);
  } catch {
    return null;
  }
}

function isAllowedDevOriginAndHost(headers: Record<string, string | string[] | undefined> | undefined): boolean {
  const hostHeader = getHeaderValue(headers, 'host');
  const originHeader = getHeaderValue(headers, 'origin');

  let parsedHost: URL | null = null;
  if (hostHeader !== undefined) {
    parsedHost = parseAuthorityHost(hostHeader);
    if (!parsedHost || !ALLOWED_LOOPBACK_HOSTS.has(parsedHost.hostname.toLowerCase())) {
      return false;
    }
  }

  if (originHeader !== undefined) {
    let parsedOrigin: URL;
    try {
      parsedOrigin = new URL(originHeader.trim());
    } catch {
      return false;
    }
    if (parsedOrigin.protocol !== 'http:' && parsedOrigin.protocol !== 'https:') {
      return false;
    }
    if (!ALLOWED_LOOPBACK_HOSTS.has(parsedOrigin.hostname.toLowerCase())) {
      return false;
    }
    if (parsedHost && parsedOrigin.host.toLowerCase() !== parsedHost.host.toLowerCase()) {
      return false;
    }
  }

  return true;
}

function sanitizeJsonValue<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => sanitizeJsonValue(item)) as unknown as T;
  }
  if (value !== null && typeof value === 'object') {
    const clean: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (DANGEROUS_JSON_KEYS.has(k)) continue;
      clean[k] = sanitizeJsonValue(v);
    }
    return clean as T;
  }
  return value;
}

function sendJson(res: any, statusCode: number, payload: Record<string, unknown>, extraHeaders: Record<string, string> = {}): void {
  if (res.writableEnded) return;
  res.writeHead(statusCode, { 'Content-Type': 'application/json', ...extraHeaders });
  res.end(JSON.stringify(payload));
}

/**
 * Dev-server route for POST /api/ats/extract (AI evidence extraction, shadow mode).
 * Loopback-only transport guards (host, origin, POST, JSON, body cap); the work is done by src/server/atsExtractHandler.ts,
 * which the Vercel function api/ats/extract.ts also uses.
 */
export function createAtsExtractMiddleware(options: { fetchImpl?: typeof fetch; maxBodyBytes?: number } = {}) {
  const maxBodyBytes = options.maxBodyBytes ?? ATS_EXTRACT_MAX_BODY_BYTES;
  const fetchFn = options.fetchImpl ?? fetch;
  return (req: any, res: any, next: any) => {
    const pathname = String(req?.url || '').split('?')[0];
    if (pathname !== '/api/ats/extract') {
      if (typeof next === 'function') next();
      return;
    }
    if (!isAllowedDevOriginAndHost(req.headers)) {
      sendJson(res, 403, { available: false, reason: 'bad_request', message: 'Origin or host is not allowed.' });
      return;
    }
    if (req.method !== 'POST') {
      sendJson(res, 405, { available: false, reason: 'bad_request', message: 'Only POST is supported.' }, { Allow: 'POST' });
      return;
    }
    const mediaType = (getHeaderValue(req.headers, 'content-type') || '').split(';')[0].trim().toLowerCase();
    if (mediaType !== 'application/json') {
      sendJson(res, 415, { available: false, reason: 'bad_request', message: 'Content-Type must be application/json.' });
      return;
    }
    const declaredLength = Number(getHeaderValue(req.headers, 'content-length'));
    if (Number.isFinite(declaredLength) && declaredLength > maxBodyBytes) {
      if (typeof req.destroy === 'function') req.destroy();
      sendJson(res, 413, { available: false, reason: 'bad_request', message: 'Request payload exceeds maximum allowed size.' });
      return;
    }
    const chunks: Buffer[] = [];
    let total = 0;
    let aborted = false;
    req.on('data', (chunk: any) => {
      if (aborted) return;
      const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk), 'utf8');
      total += buf.length;
      if (total > maxBodyBytes) {
        aborted = true;
        chunks.length = 0;
        if (typeof req.destroy === 'function') req.destroy();
        sendJson(res, 413, { available: false, reason: 'bad_request', message: 'Request payload exceeds maximum allowed size.' });
        return;
      }
      chunks.push(buf);
    });
    req.on('error', () => {
      if (aborted) return;
      aborted = true;
      sendJson(res, 400, { available: false, reason: 'bad_request', message: 'Unable to read request body.' });
    });
    req.on('end', async () => {
      if (aborted) return;
      let parsed: unknown;
      try {
        parsed = JSON.parse(Buffer.concat(chunks, total).toString('utf8') || '{}', (key, value) =>
          DANGEROUS_JSON_KEYS.has(key) ? undefined : value
        );
      } catch {
        sendJson(res, 400, { available: false, reason: 'bad_request', message: 'Invalid JSON request body.' });
        return;
      }
      try {
        const result = await handleAtsExtract(sanitizeJsonValue(parsed), pickAiEnv(process.env), fetchFn);
        sendJson(res, result.status, result.body as unknown as Record<string, unknown>);
      } catch {
        sendJson(res, 200, { available: false, reason: 'upstream_error', message: 'AI extraction failed unexpectedly.' });
      }
    });
  };
}

function atsApiPlugin(): Plugin {
  return {
    name: 'ats-api-server',
    apply: 'serve',
    configureServer(server) {
      if (process.env.VITEST) return;
      // Vite does not put .env values into process.env for server code. Load only the AI
      // server-side settings (never VITE_-prefixed, never sent to the browser bundle).
      const fileEnv = loadEnv(server.config.mode, server.config.envDir || process.cwd(), '');
      for (const [key, value] of Object.entries(pickAiEnv(fileEnv))) {
        if (!process.env[key]) process.env[key] = value;
      }
      server.middlewares.use(createAtsExtractMiddleware());
    },
  };
}

function portBridgePlugin(): Plugin {
  return {
    name: 'port-bridge',
    configureServer(server) {
      if (process.env.VITEST) return;
      import('node:http').then(({ default: http }) => {
        const bridge = http.createServer((req, res) => {
          res.writeHead(302, {
            Location: `http://localhost:5173${req.url || '/'}`,
          });
          res.end();
        });
        bridge.on('error', (err: any) => {
          if (err.code !== 'EADDRINUSE') {
            console.warn('[port-bridge] error:', err.message);
          }
        });
        bridge.listen(5176, '0.0.0.0', () => {
          bridge.unref();
          console.log('⚡ Localhost Bridge listening on http://localhost:5176 -> redirecting to http://localhost:5173');
        });
        server.httpServer?.on('close', () => {
          try {
            bridge.close();
          } catch {
            // ignore
          }
        });
      });
    },
  };
}

function cspDevPlugin(): Plugin {
  return {
    name: 'csp-dev-hmr-compat',
    apply: 'serve',
    transformIndexHtml: {
      order: 'post',
      handler(html) {
        const devPolicy = [
          "default-src 'self'",
          "script-src 'self' 'unsafe-inline' 'unsafe-eval'",
          "worker-src 'self' blob:",
          "style-src 'self' 'unsafe-inline'",
          "img-src 'self' data: blob:",
          "font-src 'self' data:",
          "connect-src 'self' ws: wss: http://localhost:* https://*.supabase.co wss://*.supabase.co",
          "object-src 'none'",
          "base-uri 'self'",
          "form-action 'self'",
        ].join('; ') + ';';
        return html.replace(
          /<meta\b[^>]*http-equiv\s*=\s*["']Content-Security-Policy["'][^>]*>/gi,
          `<meta http-equiv="Content-Security-Policy" content="${devPolicy}" />`
        );
      },
    },
  };
}

export function cspBuildPlugin(): Plugin {
  return {
    name: 'csp-meta-injector',
    apply: 'build',
    transformIndexHtml: {
      order: 'post',
      handler(html) {
        return applyProductionCspToHtml(html);
      },
    },
  };
}

export function injectSwBuildMetadata(
  swTemplate: string,
  dynamicAssets: string[],
  hashAssets: string[] = dynamicAssets
): { content: string; cacheVersion: string; buildHash: string } {
  const sortedAssets = [...dynamicAssets].sort();
  const buildHash = crypto
    .createHash('sha256')
    .update(JSON.stringify([...hashAssets].sort()))
    .update('\n')
    .update(swTemplate)
    .digest('hex')
    .slice(0, 12);
  const cacheVersion = `hireflow-v5-${buildHash}`;

  let updated = swTemplate.replaceAll(SW_CACHE_VERSION_PLACEHOLDER, cacheVersion);
  const injection = JSON.stringify(sortedAssets, null, 2);
  updated = updated.replace(
    'const PRECACHE_ASSETS = [',
    `const PRECACHE_ASSETS = [\n  ...${injection},`
  );

  return {
    content: updated,
    cacheVersion,
    buildHash,
  };
}

export function pwaBuildPlugin(): Plugin {
  return {
    name: 'pwa-precache-injector',
    apply: 'build',
    closeBundle() {
      try {
        const distDir = path.resolve(process.cwd(), 'dist');
        const assetsDir = path.join(distDir, 'assets');
        const swPath = path.join(distDir, 'sw.js');

        if (!fs.existsSync(swPath) || !fs.existsSync(assetsDir)) {
          return;
        }

        const assetFiles = fs.readdirSync(assetsDir);
        const allAssets = assetFiles.filter((f) => /\.(js|css|woff2)$/.test(f)).sort();
        // Only small shell chunks are precached (src/config/precache.ts); data chunks load on use.
        const dynamicAssets = selectPrecacheAssets(
          allAssets.map((name) => ({ name, bytes: fs.statSync(path.join(assetsDir, name)).size }))
        );

        const swTemplate = fs.readFileSync(swPath, 'utf-8');
        // The cache version still changes when any chunk changes.
        const { content, cacheVersion } = injectSwBuildMetadata(swTemplate, dynamicAssets, allAssets);

        fs.writeFileSync(swPath, content, 'utf-8');
        console.log(`[PWA Plugin] Precached ${dynamicAssets.length} of ${allAssets.length} build assets in dist/sw.js (${cacheVersion})`);
      } catch (err) {
        console.warn('[PWA Plugin] Failed to inject dynamic assets into sw.js:', err);
      }
    },
  };
}


/** Public site URL for share tags, robots.txt and the sitemap (Vercel sets VERCEL_PROJECT_PRODUCTION_URL). */
function siteUrl(): string {
  const raw = process.env.SITE_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : '');
  return raw.replace(/\/+$/, '');
}

export const SITEMAP_ROUTES = [
  '/', '/tools', '/tools/resume-checker', '/demo', '/tools/build-briefs', '/tools/build-briefs/method', '/tools/credential-engine',
  '/tools/career-path', '/tools/career-path/dream-job-roadmap', '/tools/career-path/company-levels',
  '/tools/career-path/role-ladders', '/tools/career-path/company-ladders', '/tools/career-path/switch-paths',
  '/tools/offer-calculator', '/tools/cgpa-calculator', '/methodology', '/privacy', '/terms',
];

export function applySiteUrlToHtml(html: string, base: string): string {
  html = html.split('%EMPLOYERS%').join(String(PLATFORM_DATA_META.companyCounts.totalPlatformListings));
  if (base) return html.split('%SITE_URL%').join(base);
  // No known domain: share image falls back to a relative path; tags that need an absolute URL are dropped.
  return html
    .replace(/\s*<meta property="og:url"[^>]*>/, '')
    .replace(/\s*<link rel="canonical"[^>]*>/, '')
    .split('%SITE_URL%').join('');
}

export function seoBuildPlugin(): Plugin {
  return {
    name: 'seo-files',
    transformIndexHtml: { order: 'pre', handler: (html) => applySiteUrlToHtml(html, siteUrl()) },
    generateBundle() {
      const base = siteUrl();
      const robots = ['User-agent: *', 'Allow: /', 'Disallow: /api/', 'Disallow: /my-space', ...(base ? [`Sitemap: ${base}/sitemap.xml`] : [])].join('\n') + '\n';
      this.emitFile({ type: 'asset', fileName: 'robots.txt', source: robots });
      if (base) {
        const today = new Date().toISOString().slice(0, 10);
        const urls = SITEMAP_ROUTES.map((r) => `  <url><loc>${base}${r}</loc><lastmod>${today}</lastmod></url>`).join('\n');
        this.emitFile({ type: 'asset', fileName: 'sitemap.xml', source: `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n` });
      }
    },
  };
}

export default defineConfig({
  // Vercel Web Analytics only exists on Vercel deployments; elsewhere its script would 404.
  define: { 'import.meta.env.VITE_ON_VERCEL': JSON.stringify(process.env.VERCEL ? '1' : '') },
  plugins: [react(), tailwindcss(), seoBuildPlugin(), atsApiPlugin(), portBridgePlugin(), cspDevPlugin(), cspBuildPlugin(), pwaBuildPlugin()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  server: {
    host: true,
    port: 5173,
    open: false,
    headers: {
      'X-Content-Type-Options': 'nosniff',
      'X-Frame-Options': 'DENY',
      'Referrer-Policy': 'strict-origin-when-cross-origin',
      'Cross-Origin-Opener-Policy': 'same-origin',
      'Cross-Origin-Resource-Policy': 'same-origin',
    },
  },
  build: {
    sourcemap: false, // Security: Never leak TypeScript source maps in production build
    chunkSizeWarningLimit: 2000,
    rollupOptions: {
      output: {
        manualChunks(id) {
          // Shared runtime pieces every page needs go with React, which every page loads anyway. Left to the
          // bundler, Vite's preload helper and React's scheduler land in whichever big chunk is handy (TalentLens
          // data, PDF, charts), and the home page then preloads that whole chunk.
          if (
            id.includes('vite/preload-helper') ||
            id.includes('vite/modulepreload-polyfill') ||
            id.includes('node_modules/scheduler/') ||
            id.includes('node_modules/react-is/')
          ) {
            return 'vendor-react';
          }
          // Large, page-specific modules (TalentLens and company catalogues, PDF, DOCX and chart libraries) are NOT
          // forced into named chunks:
          // when they were, the bundler placed Vite's shared preload helper inside the 14 MB TalentLens chunk, so
          // every page preloaded it. Left alone, they become lazy chunks loaded only by the pages that use them.
          // Only the scoring spec that the site config reads at start-up is grouped. The scoring engine, its trace
          // builder and fixtures used to be forced in here too, which put ~46 KB (gzip) on every page.
          if (id.includes('src/scoring/spec') || id.includes('src/config/scoring')) {
            return 'ats-scoring-spec';
          }
          // Small config modules every page reads. Left alone they were bundled with the DOCX validator and its XML
          // library, so every page downloaded that too.
          if (id.includes('/src/config/')) {
            return 'app-config';
          }
          if (id.includes('node_modules')) {
            if (id.includes('react') || id.includes('react-dom') || id.includes('react-router-dom')) {
              return 'vendor-react';
            }
            if (id.includes('lucide-react')) {
              return 'vendor-icons';
            }
          }
        },
      },
    },
  },
  preview: {
    port: 4173,
    headers: {
      'X-Content-Type-Options': 'nosniff',
      'X-Frame-Options': 'DENY',
      'Referrer-Policy': 'strict-origin-when-cross-origin',
      'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
      'Content-Security-Policy': getProductionCspPolicy({ includeFrameAncestors: true }),
    },
  },
})

