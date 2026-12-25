// Builds the web app into dist/, then adds what Expo's export doesn't: offline support and a strict security policy.
// The desktop app is made from the same folder. Run it with: npm run build:web
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const dist = join(root, 'dist');

rmSync(dist, { recursive: true, force: true });
execFileSync('npx', ['expo', 'export', '--platform', 'web', '--clear'], { cwd: root, stdio: 'inherit', shell: process.platform === 'win32' });

// The page may only load its own files, and can't send anything to another server
const policy = "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'";
const page = join(dist, 'index.html');
const html = readFileSync(page, 'utf8');
if (!html.includes('<meta name="dev" />')) throw new Error('public/index.html no longer has the <meta name="dev" /> line this script replaces.');
writeFileSync(page, html.replace(/ *<!-- scripts\/build-web\.mjs[^\n]*\n/, '').replace('<meta name="dev" />', `<meta http-equiv="Content-Security-Policy" content="${policy}" />`));

// Every file is stored on the first visit, so the app opens without a connection from then on.
// The name of the store changes with the contents, so a new release never mixes with an old one.
const files = readdirSync(dist, { recursive: true, withFileTypes: true })
  .filter((f) => f.isFile() && f.name !== 'metadata.json' && !f.name.endsWith('.map'))
  .map((f) => join(f.parentPath, f.name))
  .sort();
// encodeURI leaves "@" alone, as browsers do: these must match the addresses the page asks for exactly
const urls = files.map((f) => encodeURI(`/${relative(dist, f).split(sep).join('/')}`)).filter((u) => u !== '/index.html');
const hash = createHash('sha256').update(urls.join('\n'));
for (const f of files) hash.update(readFileSync(f));

writeFileSync(
  join(dist, 'sw.js'),
  `// Written by scripts/build-web.mjs. Don't edit.
const CACHE = 'finance-${hash.digest('hex').slice(0, 12)}';
const FILES = ${JSON.stringify(urls, null, 1)};
// The page itself is part of this file. The host can keep serving the old page for an hour after a release,
// and an old page with new files would not open.
const PAGE = ${JSON.stringify(readFileSync(page, 'utf8'))};

// Names under these folders contain a hash of the contents, so any copy the browser or an older version has is good
const isHashed = (url) => url.startsWith('/_expo/') || url.startsWith('/assets/');

async function store(cache, url) {
  const known = isHashed(url) && (await caches.match(url));
  if (known) return cache.put(url, known);
  for (let attempt = 1; ; attempt++) {
    const response = await fetch(new Request(url, { cache: isHashed(url) ? 'default' : 'reload' })).catch(() => null);
    if (response?.ok) return cache.put(url, response);
    if (attempt === 5) throw new Error('Could not store ' + url);
    // The host refuses requests that come too fast: wait longer each time
    await new Promise((resolve) => setTimeout(resolve, 1000 * 2 ** attempt));
  }
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE).then(async (cache) => {
      await cache.put('/', new Response(PAGE, { headers: { 'Content-Type': 'text/html; charset=utf-8' } }));
      // A few at a time, for the same reason
      const queue = [...FILES];
      await Promise.all([1, 2, 3, 4].map(async () => { while (queue.length) await store(cache, queue.shift()); }));
    }),
  );
});

// A new version takes over once every window of the old one is closed, so an open window never loads files from both.
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((names) => Promise.all(names.filter((n) => n.startsWith('finance-') && n !== CACHE).map((n) => caches.delete(n)))),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || new URL(request.url).origin !== location.origin) return;
  // Every address of the app is the same page
  const key = request.mode === 'navigate' ? '/' : request;
  event.respondWith(caches.open(CACHE).then((cache) => cache.match(key)).then((hit) => hit ?? fetch(request)));
});
`,
);
console.log(`\nReady in dist/: ${files.length} files, all available offline.`);
