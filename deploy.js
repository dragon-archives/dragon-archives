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
//   - Files you deleted or renamed locally stay on Nekoweb until you remove them
//     from the Nekoweb file manager.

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

console.log(`uploading ${files.length} files in ${byFolder.size} folders to ${SITE_PATH} ...`);

let uploaded = 0;

for (const [folder, entries] of [...byFolder.entries()].sort(([a], [b]) => a.localeCompare(b))) {
  const form = new FormData();
  form.append('path', SITE_PATH === '/' ? folder : `${SITE_PATH}${folder === '/' ? '' : folder}`);
  if (SITE_OWNER) form.append('site', SITE_OWNER);

  for (const entry of entries) {
    form.append('files', Bun.file(entry.path), entry.name);
  }

  let response;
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
