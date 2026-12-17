// Uploads dist/ to Nekoweb using the Nekoweb API.
//
// Setup:
//   1. Log in at https://nekoweb.org/api and copy your API key.
//   2. Set it in your shell before running:
//        export NEKOWEB_API_KEY="your-key"
//      Set the site folder (newer Nekoweb accounts put each site in its own folder):
//        export NEKOWEB_PATH="/drakonverse.nekoweb.org"
//   3. Run: bun run deploy
//
// How it works:
//   - dist/ is packed into one zip and uploaded with the chunked upload endpoint.
//   - The current files in the site folder are removed, then the zip is extracted.
//     Files you deleted or renamed locally are removed from Nekoweb too.
//   - Nekoweb rate limits large numbers of requests. When it answers 429, the
//     script waits for the limit window to reset and tries again.
//   - The site can be down for a few seconds between clearing and extracting.

import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

import { makeZip } from './src/zip.js';

const ROOT = import.meta.dirname ?? new URL('.', import.meta.url).pathname;
const DIST = join(ROOT, 'dist');
const API = 'https://nekoweb.org/api/2';

const API_KEY = process.env.NEKOWEB_API_KEY;
const SITE_PATH = (process.env.NEKOWEB_PATH || '/').replace(/\/+$/, '') || '/';
const SITE_OWNER = process.env.NEKOWEB_SITE || ''; // only for editing someone else's site

// Never delete these Nekoweb system files, even if they are not in dist/.
const KEEP_NAMES = new Set(['elements.css', 'not_found.html', 'cursor.png', '_file_states']);

const CHUNK_SIZE = 90 * 1024 * 1024;

if (!API_KEY) {
  console.error(
    'missing NEKOWEB_API_KEY.\n' +
      'Get one at https://nekoweb.org/api and run:\n' +
      '  export NEKOWEB_API_KEY="your-key"\n' +
      '  bun run deploy'
  );
  process.exit(1);
}

if (!statSafe(DIST)?.isDirectory()) {
  console.error('dist/ not found. Run "bun run build" first.');
  process.exit(1);
}

function statSafe(path) {
  try {
    return statSync(path);
  } catch {
    return null;
  }
}

function walk(dir, files = []) {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) walk(full, files);
    else files.push(full);
  }
  return files;
}

const files = walk(DIST).sort();

async function readError(response) {
  try {
    const data = await response.json();
    return data.error || response.statusText;
  } catch {
    return response.statusText;
  }
}

// Wait time from Nekoweb's rate limit headers. Accepts epoch seconds or seconds left.
function rateLimitWait(response) {
  const reset = Number(response.headers.get('ratelimit-reset'));
  const retryAfter = Number(response.headers.get('retry-after'));
  if (Number.isFinite(reset) && reset > 0) {
    const ms = reset > 1e9 ? reset * 1000 - Date.now() : reset * 1000;
    if (ms > 0) return Math.min(ms + 1500, 600000);
  }
  if (Number.isFinite(retryAfter) && retryAfter > 0) {
    return Math.min(retryAfter * 1000 + 1000, 600000);
  }
  return 30000;
}

async function apiFetch(url, options, label) {
  for (let attempt = 1; ; attempt++) {
    let response;
    try {
      response = await fetch(url, options);
    } catch (error) {
      if (attempt > 4) throw error;
      console.log(`  network error on ${label}; retrying ...`);
      await Bun.sleep(attempt * 2000);
      continue;
    }
    if (response.status !== 429 || attempt > 12) return response;
    const wait = rateLimitWait(response);
    console.log(`  rate limited on ${label}; waiting ${Math.ceil(wait / 1000)}s ...`);
    await Bun.sleep(wait);
  }
}

function sitePath(rel) {
  if (SITE_PATH === '/') return rel;
  return rel === '/' ? SITE_PATH : `${SITE_PATH}${rel}`;
}

function filesApiUrl(rel) {
  const params = new URLSearchParams({ path: sitePath(rel) });
  if (SITE_OWNER) params.set('site', SITE_OWNER);
  return `${API}/files?${params}`;
}

function authHeaders(extra = {}) {
  return { Authorization: `Bearer ${API_KEY}`, ...extra };
}

async function listRemote(rel) {
  const response = await apiFetch(filesApiUrl(rel), { headers: authHeaders() }, `list ${rel}`);
  if (!response.ok) {
    throw new Error(`list ${rel} failed (${response.status}): ${await readError(response)}`);
  }
  const data = await response.json();
  return Array.isArray(data.data) ? data.data : [];
}

async function deleteRemote(rel) {
  const response = await apiFetch(
    filesApiUrl(rel),
    { method: 'DELETE', headers: authHeaders() },
    `delete ${rel}`
  );
  if (!response.ok) {
    throw new Error(`delete ${rel} failed (${response.status}): ${await readError(response)}`);
  }
}

/* ---------- 1. pack dist/ into one zip ---------- */

const zip = makeZip(
  files.map((file) => ({
    name: relative(DIST, file).split(sep).join('/'),
    data: readFileSync(file),
  }))
);

const kb = (bytes) => `${(bytes / 1024).toFixed(0)} KB`;

/* ---------- 2. upload the zip as a big upload ---------- */

console.log(`packed ${files.length} files into ${kb(zip.length)}; uploading to ${SITE_PATH} ...`);

const createUrl = `${API}/uploads${SITE_OWNER ? `?site=${encodeURIComponent(SITE_OWNER)}` : ''}`;
const createRes = await apiFetch(createUrl, { method: 'POST', headers: authHeaders() }, 'create upload');
if (!createRes.ok) {
  console.error(`could not start upload (${createRes.status}): ${await readError(createRes)}`);
  process.exit(1);
}
const uploadId = (await createRes.json())?.data?.id;
if (!uploadId) {
  console.error('Nekoweb did not return an upload id.');
  process.exit(1);
}

async function cancelUpload() {
  try {
    await fetch(`${API}/uploads/${encodeURIComponent(uploadId)}`, {
      method: 'DELETE',
      headers: authHeaders(),
    });
  } catch {
    /* best effort */
  }
}

let sent = 0;
while (sent < zip.length) {
  const chunk = zip.subarray(sent, Math.min(sent + CHUNK_SIZE, zip.length));
  let response;
  for (let attempt = 1; ; attempt++) {
    response = await apiFetch(
      `${API}/uploads/${encodeURIComponent(uploadId)}`,
      {
        method: 'PUT',
        headers: authHeaders({ 'Content-Type': 'application/octet-stream' }),
        body: chunk,
      },
      'upload zip'
    );
    if (response.status === 409 && attempt <= 15) {
      // upload_busy: another chunk is still saving on Nekoweb's side.
      await Bun.sleep(2000);
      continue;
    }
    break;
  }
  if (!response.ok) {
    console.error(`upload failed (${response.status}): ${await readError(response)}`);
    await cancelUpload();
    process.exit(1);
  }
  const size = (await response.json())?.data?.size;
  sent = Number.isFinite(size) && size > 0 ? Math.min(size, zip.length) : Math.min(sent + chunk.length, zip.length);
  console.log(`  sent ${sent} / ${zip.length} bytes`);
}

/* ---------- 3. clear the site folder ---------- */

try {
  for (const entry of await listRemote('/')) {
    const name = String(entry.name || '');
    if (!name || KEEP_NAMES.has(name) || name.startsWith('.')) continue;
    await deleteRemote(`/${name}`);
    console.log(`  cleared ${name}`);
  }
} catch (error) {
  console.error(`could not clear the old files: ${error.message}`);
  await cancelUpload();
  process.exit(1);
}

/* ---------- 4. extract the zip into the site folder ---------- */

console.log(`extracting ${files.length} files ...`);
const extractRes = await apiFetch(
  `${API}/uploads/${encodeURIComponent(uploadId)}/extract`,
  {
    method: 'POST',
    headers: authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify({ path: SITE_PATH }),
  },
  'extract zip'
);

if (!extractRes.ok) {
  console.error(`extract failed (${extractRes.status}): ${await readError(extractRes)}`);
  process.exit(1);
}

console.log(`done: ${files.length} files uploaded to ${SITE_PATH}.`);
