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
//   - The zip is extracted over the current site first. New files replace old files.
//     The site stays online if the upload or extract fails.
//   - After the extract works, old files that are not in dist/ are removed.
//   - Nekoweb rate limits zip imports and file operations. When it answers 429, the
//     script waits for the limit window to reset and tries again. If an upload
//     expires while waiting, the script sends the zip again.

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

const CHUNK_SIZE = 8 * 1024 * 1024;
const MAX_EXTRACT_ATTEMPTS = 8;
// Cleanup lists folders down to this depth. Deeper folders (story chapters) are
// many small folders; listing them all would hit the API request limit.
const MAX_PRUNE_DEPTH = 2;
// Asset folders at max depth that only hold files (no many subfolders), so
// cleanup can enter them to remove old header photos, songs, and cursors.
const LEAF_PRUNE_DIRS = new Set([
  '/assets/images/headers',
  '/assets/music',
  '/assets/cursors',
]);
const REQUEST_TIMEOUT_MS = 60000;
// Upload pieces can be slow on a home connection, so give each piece more time.
const CHUNK_TIMEOUT_MS = 5 * 60 * 1000;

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

// Paths that must exist on Nekoweb after the deploy.
const expectedFiles = new Set();
const expectedDirs = new Set();
for (const file of files) {
  const rel = '/' + relative(DIST, file).split(sep).join('/');
  expectedFiles.add(rel);
  let dir = rel.slice(0, rel.lastIndexOf('/'));
  while (dir && !expectedDirs.has(dir)) {
    expectedDirs.add(dir);
    dir = dir.slice(0, dir.lastIndexOf('/'));
  }
}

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

async function apiFetch(url, options, label, timeoutMs = REQUEST_TIMEOUT_MS) {
  for (let attempt = 1; ; attempt++) {
    let response;
    try {
      response = await fetch(url, { ...options, signal: AbortSignal.timeout(timeoutMs) });
    } catch (error) {
      if (attempt > 4) throw error;
      console.log(`  network error on ${label}; retrying ...`);
      await Bun.sleep(attempt * 2000);
      continue;
    }
    if (response.status !== 429 || attempt > 8) return response;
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

/* ---------- 2. wait for the zip import limit before touching the site ---------- */

async function waitForZipLimit() {
  for (let attempt = 1; attempt <= 4; attempt++) {
    let response;
    try {
      response = await apiFetch(`${API}/limits`, { headers: authHeaders() }, 'check limits');
    } catch {
      return; // Limits are only a hint. Try the deploy anyway.
    }
    if (!response.ok) return;
    let zipLimit;
    try {
      zipLimit = (await response.json())?.data?.zip;
    } catch {
      return;
    }
    if (!zipLimit || !(Number(zipLimit.remaining) <= 0)) return;
    const reset = Number(zipLimit.reset);
    const wait = reset > 1e9 ? reset - Date.now() : reset > 0 ? reset * 1000 : 0;
    if (!(wait > 0)) {
      // The counter says busy but the reset time is missing or already past.
      // Waiting on it loops forever, so give it a short pause and try the deploy.
      console.log('zip import limit shows in use with no future reset time; trying the deploy anyway ...');
      await Bun.sleep(15000);
      return;
    }
    const sleepMs = Math.min(wait + 1500, 600000);
    console.log(`zip import limit is in use; waiting ${Math.ceil(sleepMs / 1000)}s before deploy ...`);
    await Bun.sleep(sleepMs);
  }
  console.log('zip import limit still looks busy; trying the deploy anyway ...');
}

/* ---------- 3. upload the zip as a big upload ---------- */

const createUrl = `${API}/uploads${SITE_OWNER ? `?site=${encodeURIComponent(SITE_OWNER)}` : ''}`;

async function uploadZip() {
  const createRes = await apiFetch(createUrl, { method: 'POST', headers: authHeaders() }, 'create upload');
  if (!createRes.ok) {
    throw new Error(`could not start upload (${createRes.status}): ${await readError(createRes)}`);
  }
  const uploadId = (await createRes.json())?.data?.id;
  if (!uploadId) throw new Error('Nekoweb did not return an upload id.');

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
        'upload zip',
        CHUNK_TIMEOUT_MS
      );
      if (response.status === 409 && attempt <= 15) {
        // upload_busy: another chunk is still saving on Nekoweb's side.
        await Bun.sleep(2000);
        continue;
      }
      break;
    }
    if (!response.ok) {
      const message = await readError(response);
      await cancelUpload(uploadId);
      throw new Error(`upload failed (${response.status}): ${message}`);
    }
    const size = (await response.json())?.data?.size;
    sent = Number.isFinite(size) && size > 0 ? Math.min(size, zip.length) : Math.min(sent + chunk.length, zip.length);
    console.log(`  sent ${sent} / ${zip.length} bytes`);
  }
  return uploadId;
}

async function cancelUpload(uploadId) {
  try {
    await fetch(`${API}/uploads/${encodeURIComponent(uploadId)}`, {
      method: 'DELETE',
      headers: authHeaders(),
    });
  } catch {
    /* best effort */
  }
}

/* ---------- 4. extract the zip over the live site ---------- */

async function extractZip(startId) {
  let uploadId = startId;
  for (let attempt = 1; attempt <= MAX_EXTRACT_ATTEMPTS; attempt++) {
    const response = await fetch(`${API}/uploads/${encodeURIComponent(uploadId)}/extract`, {
      method: 'POST',
      headers: authHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ path: SITE_PATH }),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
    if (response.ok) return;

    const status = response.status;
    const message = await readError(response);

    if (status === 429 && attempt < MAX_EXTRACT_ATTEMPTS) {
      const wait = rateLimitWait(response);
      console.log(`  extract rate limited; waiting ${Math.ceil(wait / 1000)}s, then uploading again ...`);
      await cancelUpload(uploadId);
      await Bun.sleep(wait);
      await waitForZipLimit();
      uploadId = await uploadZip();
      continue;
    }
    if ((status === 404 || message === 'Upload not found') && attempt <= 3) {
      // Upload expired. Send the zip again and retry right away.
      console.log('  upload expired before extract; uploading again ...');
      uploadId = await uploadZip();
      continue;
    }
    await cancelUpload(uploadId);
    throw new Error(`extract failed (${status}): ${message}`);
  }
  await cancelUpload(uploadId);
  throw new Error('extract failed after several retries.');
}

/* ---------- 5. remove old files that are not in dist/ ---------- */

async function pruneDir(rel, depth) {
  for (const entry of await listRemote(rel)) {
    const name = String(entry.name || '');
    if (!name) continue;
    if (rel === '/' && (KEEP_NAMES.has(name) || name.startsWith('.'))) continue;
    const full = rel === '/' ? `/${name}` : `${rel}/${name}`;
    if (expectedDirs.has(full)) {
      if (depth < MAX_PRUNE_DEPTH || LEAF_PRUNE_DIRS.has(full)) {
        await pruneDir(full, depth + 1);
      }
      continue;
    }
    if (expectedFiles.has(full)) continue;
    await deleteRemote(full);
    console.log(`  removed stale ${full}`);
  }
}

/* ---------- run ---------- */

try {
  await waitForZipLimit();
  console.log(`packed ${files.length} files into ${kb(zip.length)}; uploading to ${SITE_PATH} ...`);
  const uploadId = await uploadZip();
  console.log(`extracting ${files.length} files ...`);
  await extractZip(uploadId);

  try {
    await pruneDir('/', 0);
  } catch (error) {
    console.error(`new files are live, but old files could not be fully removed: ${error.message}`);
    process.exit(1);
  }

  console.log(`done: ${files.length} files uploaded to ${SITE_PATH}.`);
} catch (error) {
  console.error(error.message);
  process.exit(1);
}
