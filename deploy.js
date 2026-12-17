// Uploads dist/ to Nekoweb using the Nekoweb API.
//
// Setup:
//   1. Log in at https://nekoweb.org/api and copy your API key.
//   2. Set it in your shell before running:
//        export NEKOWEB_API_KEY="your-key"
//      (Optional) if your site is not at the account root:
//        export NEKOWEB_PATH="/yoursite.nekoweb.org"
//   3. Run: bun run deploy
//
// Notes:
//   - Files are uploaded folder by folder and overwrite files with the same name.
//   - After the upload, files and folders that are no longer in dist/ are removed
//     from the site folder on Nekoweb, so deleted posts and chapters go away too.

import { existsSync, readdirSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

const ROOT = import.meta.dirname ?? new URL('.', import.meta.url).pathname;
const DIST = join(ROOT, 'dist');
const API = 'https://nekoweb.org/api/2';

const API_KEY = process.env.NEKOWEB_API_KEY;
const SITE_PATH = (process.env.NEKOWEB_PATH || '/').replace(/\/+$/, '') || '/';
const SITE_OWNER = process.env.NEKOWEB_SITE || ''; // only for editing someone else's site

if (!API_KEY) {
  console.error(
    'missing NEKOWEB_API_KEY.\n' +
      'Get one at https://nekoweb.org/api and run:\n' +
      '  export NEKOWEB_API_KEY="your-key"\n' +
      '  bun run deploy'
  );
  process.exit(1);
}

if (!existsSync(DIST)) {
  console.error('dist/ not found. Run "bun run build" first.');
  process.exit(1);
}

function walk(dir, files = []) {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) walk(full, files);
    else files.push(full);
  }
  return files;
}

const files = walk(DIST);
const byFolder = new Map();

for (const file of files) {
  const rel = relative(DIST, file).split(sep).join('/');
  const parts = rel.split('/');
  const folder = parts.length > 1 ? '/' + parts.slice(0, -1).join('/') : '/';
  if (!byFolder.has(folder)) byFolder.set(folder, []);
  byFolder.get(folder).push({ path: file, name: parts[parts.length - 1] });
}

async function readError(response) {
  try {
    const data = await response.json();
    return data.error || response.statusText;
  } catch {
    return response.statusText;
  }
}

// Nekoweb rate limits large deploys (HTTP 429). Wait for the window to reset.
function rateLimitWait(response) {
  const reset = Number(response.headers.get('ratelimit-reset'));
  const retryAfter = Number(response.headers.get('retry-after'));
  if (Number.isFinite(reset) && reset > 0) {
    // Accept either an epoch timestamp in seconds or a number of seconds.
    const ms = reset > 1e9 ? reset * 1000 - Date.now() : reset * 1000;
    if (ms > 0) return Math.min(ms + 1500, 120000);
  }
  if (Number.isFinite(retryAfter) && retryAfter > 0) {
    return Math.min(retryAfter * 1000 + 1000, 120000);
  }
  return 30000;
}

async function apiFetch(url, options, label) {
  for (let attempt = 1; ; attempt++) {
    const response = await fetch(url, options);
    if (response.status !== 429 || attempt > 15) return response;
    const wait = rateLimitWait(response);
    console.log(`  rate limited on ${label}; waiting ${Math.ceil(wait / 1000)}s ...`);
    await Bun.sleep(wait);
  }
}

console.log(`uploading ${files.length} files in ${byFolder.size} folders to ${SITE_PATH} ...`);

let uploaded = 0;

for (const [folder, entries] of [...byFolder.entries()].sort(([a], [b]) => a.localeCompare(b))) {
  let response;

  for (let attempt = 1; ; attempt++) {
    const form = new FormData();
    form.append('path', SITE_PATH === '/' ? folder : `${SITE_PATH}${folder === '/' ? '' : folder}`);
    if (SITE_OWNER) form.append('site', SITE_OWNER);

    for (const entry of entries) {
      form.append('files', Bun.file(entry.path), entry.name);
    }

    try {
      response = await fetch(`${API}/files/upload`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${API_KEY}` },
        body: form,
      });
    } catch (error) {
      console.error(`network error while uploading ${folder}: ${error.message}`);
      process.exit(1);
    }

    if (response.status === 429 && attempt <= 15) {
      const wait = rateLimitWait(response);
      console.log(`  rate limited on ${folder}; waiting ${Math.ceil(wait / 1000)}s ...`);
      await Bun.sleep(wait);
      continue;
    }
    break;
  }

  if (!response.ok) {
    const message = await readError(response);
    console.error(`upload failed for ${folder} (${response.status}): ${message}`);
    if (response.status === 429) {
      console.error('rate limited: wait a bit, then run the deploy again.');
    }
    process.exit(1);
  }

  uploaded += entries.length;
  console.log(`  ok ${folder} (${entries.length} files)`);
}

console.log(`done: ${uploaded} files uploaded.`);

/* ---------- remove files that are no longer in dist/ ---------- */

// Never delete these Nekoweb system files, even if they are not in dist/.
const KEEP_NAMES = new Set(['elements.css', 'not_found.html', 'cursor.png', '_file_states']);

function sitePath(rel) {
  if (SITE_PATH === '/') return rel;
  return rel === '/' ? SITE_PATH : `${SITE_PATH}${rel}`;
}

function apiUrl(rel) {
  const params = new URLSearchParams({ path: sitePath(rel) });
  if (SITE_OWNER) params.set('site', SITE_OWNER);
  return `${API}/files?${params}`;
}

async function listRemote(rel) {
  const response = await apiFetch(
    apiUrl(rel),
    { headers: { Authorization: `Bearer ${API_KEY}` } },
    `list ${rel}`
  );
  if (!response.ok) {
    throw new Error(`list ${rel} failed (${response.status}): ${await readError(response)}`);
  }
  const data = await response.json();
  return Array.isArray(data.data) ? data.data : [];
}

async function deleteRemote(rel) {
  const response = await apiFetch(
    apiUrl(rel),
    { method: 'DELETE', headers: { Authorization: `Bearer ${API_KEY}` } },
    `delete ${rel}`
  );
  if (!response.ok) {
    throw new Error(`delete ${rel} failed (${response.status}): ${await readError(response)}`);
  }
}

const localFiles = new Set();
const localDirs = new Set(['/']);

for (const file of files) {
  const rel = '/' + relative(DIST, file).split(sep).join('/');
  localFiles.add(rel);
  let dir = rel;
  while (dir !== '/') {
    dir = dir.slice(0, dir.lastIndexOf('/')) || '/';
    localDirs.add(dir);
  }
}

let removed = 0;

async function prune(rel) {
  for (const entry of await listRemote(rel)) {
    const name = String(entry.name || '');
    if (!name || KEEP_NAMES.has(name) || name.startsWith('.')) continue;
    const child = rel === '/' ? `/${name}` : `${rel}/${name}`;
    if (entry.type === 'directory') {
      if (localDirs.has(child)) {
        await prune(child);
      } else {
        await deleteRemote(child);
        removed += 1;
        console.log(`  removed folder ${child}`);
      }
    } else if (!localFiles.has(child)) {
      await deleteRemote(child);
      removed += 1;
      console.log(`  removed ${child}`);
    }
  }
}

try {
  await prune('/');
  console.log(removed ? `cleanup: ${removed} old item(s) removed from Nekoweb.` : 'cleanup: nothing to remove.');
} catch (error) {
  console.warn(`cleanup warning: ${error.message}`);
}
