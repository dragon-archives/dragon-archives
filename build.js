// Builds the static site from content/ into dist/.
// Run: bun build.js

import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  cpSync,
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  countWords,
  extractWikiLinks,
  parseFrontmatter,
  renderMarkdown,
  slugify,
  stripEmptyHeadings,
} from './src/markdown.js';
import { OC_FIELDS } from './src/oc-fields.js';
import { MISC_OTHER_LABEL, WIKI_MISC_CATS } from './src/wiki-cats.js';
import { FORMATION_SHAPES } from './src/formations-data.js';
import { moveTypeLabel } from './src/oc-moves.js';
import { renderArchive } from './src/ui.js';

export const ROOT = dirname(fileURLToPath(import.meta.url));
const CONTENT = join(ROOT, 'content');
const DIST = join(ROOT, 'dist');

function readJson(path, label) {
  try {
    return JSON.parse(readFileSync(path, 'utf8'));
  } catch (error) {
    throw new Error(`${label}: invalid JSON (${error.message})`);
  }
}

function listFiles(dir, extension) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((name) => name.endsWith(extension))
    .sort();
}

function humanize(slug) {
  return String(slug)
    .replace(/^\d+[-_]?/, '')
    .replace(/[-_]+/g, ' ')
    .trim()
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

// Header photos in assets/images/headers/ rotate on the home page. If the
// folder is empty, fall back to the single headerImage in site.json.
const HEADER_EXT = /\.(jpe?g|png|webp|gif|avif)$/i;

function loadHeaderImages(site) {
  const dir = join(ROOT, 'assets', 'images', 'headers');
  const files = existsSync(dir)
    ? readdirSync(dir)
        .filter((name) => HEADER_EXT.test(name))
        .sort((a, b) => a.localeCompare(b))
    : [];
  const images = files.map((name) => `/assets/images/headers/${encodeURIComponent(name)}`);
  if (images.length) return images;
  return site.headerImage ? [site.headerImage] : [];
}

function loadSite() {
  const site = readJson(join(CONTENT, 'site.json'), 'content/site.json');
  site.name = site.name || "zay's archive";
  site.wordmark = site.wordmark || site.name;
  site.tagline = site.tagline || '';
  site.headerImage = site.headerImage || '';
  site.headerAlt = site.headerAlt || '';
  site.headerImages = loadHeaderImages(site);
  site.description = site.description || '';
  site.note = site.note || '';
  site.links = Array.isArray(site.links) ? site.links : [];
  site.theme = {
    preset: site.theme?.preset || 'blue',
    font: site.theme?.font || 'serif',
  };
  return site;
}

// When each post file was first added to the repo, from git history. This
// gives same-day posts a real order (newest added first). Falls back to 0 when
// git history is not available.
function loadPostTimes() {
  const times = new Map();
  try {
    const out = execFileSync(
      'git',
      ['log', '--diff-filter=A', '--format=@@%at', '--name-only', '--', 'content/posts'],
      { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }
    );
    let stamp = 0;
    for (const raw of out.split(/\r?\n/)) {
      const line = raw.trim();
      if (!line) continue;
      if (line.startsWith('@@')) {
        stamp = Number(line.slice(2)) || 0;
        continue;
      }
      if (!stamp) continue;
      const name = line.replace(/\\/g, '/');
      if (!name.startsWith('content/posts/')) continue;
      const slug = name.slice('content/posts/'.length).replace(/\.json$/, '');
      if (!times.has(slug)) times.set(slug, stamp);
    }
  } catch (error) {}
  return times;
}

function loadPosts() {
  const dir = join(CONTENT, 'posts');
  const postTimes = loadPostTimes();
  const types = ['text', 'quote', 'image', 'fic'];

  const posts = listFiles(dir, '.json')
    .map((file) => {
      const slug = file.replace(/\.json$/, '');
      const data = readJson(join(dir, file), `content/posts/${file}`);
      const type = data.type || 'text';
      if (!types.includes(type)) {
        throw new Error(
          `content/posts/${file}: "type" must be one of ${types.join(', ')}`
        );
      }
      const images = Array.isArray(data.images)
        ? data.images.filter((item) => typeof item === 'string' && item.trim())
        : data.image
          ? [data.image]
          : [];
      return {
        ...data,
        slug,
        type,
        date: data.date || '2026-01-01',
        tags: Array.isArray(data.tags) ? data.tags : [],
        author: data.author || 'you',
        title: data.title || '',
        text: data.text || '',
        caption: data.caption || '',
        artist: typeof data.artist === 'string' ? data.artist.trim() : '',
        note: data.note || '',
        images,
        image: images[0] || '',
        pinned: data.pinned === true,
        postedAt: postTimes.get(slug) || 0,
      };
    })
    .sort(
      (a, b) =>
        b.date.localeCompare(a.date) ||
        b.postedAt - a.postedAt ||
        a.slug.localeCompare(b.slug)
    );

  const pinnedPost = posts.find((post) => post.pinned);
  if (pinnedPost) {
    posts.forEach((post) => {
      post.pinned = post === pinnedPost;
    });
    posts.splice(posts.indexOf(pinnedPost), 1);
    posts.unshift(pinnedPost);
  }
  return posts;
}

function loadFics() {
  const base = join(CONTENT, 'fics');
  if (!existsSync(base)) return [];

  const dirs = readdirSync(base)
    .filter((name) => statSync(join(base, name)).isDirectory())
    .sort();

  return dirs.map((dir) => {
    const ficDir = join(base, dir);
    const meta = readJson(join(ficDir, 'fic.json'), `content/fics/${dir}/fic.json`);

    let chapterFiles;
    if (Array.isArray(meta.chapters) && meta.chapters.length) {
      chapterFiles = meta.chapters.map((entry) =>
        typeof entry === 'string' ? entry : entry.file
      );
    } else {
      const chapterDir = join(ficDir, 'chapters');
      chapterFiles = existsSync(chapterDir)
        ? readdirSync(chapterDir)
            .filter((name) => name.endsWith('.md'))
            .sort()
            .map((name) => `chapters/${name}`)
        : [];
    }

    const chapters = chapterFiles.map((file, index) => {
      const full = join(ficDir, file);
      if (!existsSync(full)) {
        throw new Error(`content/fics/${dir}: chapter not found: ${file}`);
      }
      const raw = readFileSync(full, 'utf8');
      const { data, body } = parseFrontmatter(raw);
      const slug = file.split('/').pop().replace(/\.md$/, '');
      const words = countWords(body);
      return {
        slug,
        number: index + 1,
        title: data.title || humanize(slug),
        body,
        words,
        minutes: Math.max(1, Math.round(words / 220)),
        href: `/stories/${dir}/${slug}/`,
      };
    });

    const words = chapters.reduce((sum, chapter) => sum + chapter.words, 0);

    return {
      slug: dir,
      title: meta.title || humanize(dir),
      summary: meta.summary || '',
      status: String(meta.status || 'ongoing').toLowerCase(),
      tags: Array.isArray(meta.tags) ? meta.tags : [],
      cover: meta.cover || '',
      wattpad: meta.wattpad || '',
      order: typeof meta.order === 'number' ? meta.order : 999,
      chapters,
      words,
      minutes: Math.max(1, Math.round(words / 220)),
      href: `/stories/${dir}/`,
    };
  });
}

function parseOcMoveList(kind, value) {
  if (!Array.isArray(value)) return [];
  const rows = [];
  for (const raw of value) {
    let row = raw;
    if (typeof raw === 'string') {
      try {
        row = JSON.parse(raw);
      } catch (error) {
        continue;
      }
    }
    if (!row || typeof row !== 'object' || Array.isArray(row)) continue;
    const type = moveTypeLabel(kind, row.type).slice(0, 60);
    const imageRaw = String(row.image || '').trim();
    const image = /^(\/|https?:\/\/)/.test(imageRaw) ? imageRaw : '';
    const name = String(row.name || '').replace(/\s+/g, ' ').trim().slice(0, 120);
    const element = String(row.element || '').replace(/\s+/g, ' ').trim().slice(0, 60);
    const description = String(row.description || '').trim().slice(0, 1000);
    if (!type && !image && !name && !element && !description) continue;
    rows.push({ type, image, name, element, description });
  }
  return rows;
}

function loadOcs() {
  const dir = join(CONTENT, 'ocs');

  return listFiles(dir, '.md')
    .map((file) => {
      const slug = file.replace(/\.md$/, '');
      const raw = readFileSync(join(dir, file), 'utf8');
      const { data, body } = parseFrontmatter(raw);
      const fields = {};
      for (const field of OC_FIELDS) {
        const value = data[field.key];
        if (value === undefined || value === null || typeof value === 'object') continue;
        const clean = String(value).trim();
        if (clean) fields[field.key] = clean;
      }
      const cleanBody = stripEmptyHeadings(body);
      const kindRaw = String(data.kind || 'oc').trim() || 'oc';
      const kindKey = kindRaw.toLowerCase();
      const creatorRaw = String(data.creator || 'zay').trim() || 'zay';
      const creatorKey = creatorRaw.toLowerCase();
      return {
        slug,
        name: data.name || humanize(slug),
        pronouns: data.pronouns || '',
        age: data.age || '',
        role: data.role || '',
        kind: kindKey === 'canon' || kindKey === 'oc' ? kindKey : kindRaw,
        creator:
          creatorRaw === 'others'
            ? 'others'
            : creatorKey === 'zay' || creatorKey === 'rue' || creatorKey === 'ruezay'
              ? creatorKey
              : creatorRaw,
        story: data.story || '',
        portrait: data.portrait || '',
        artist: typeof data.artist === 'string' ? data.artist.trim() : '',
        gallery: Array.isArray(data.gallery)
          ? data.gallery
              .filter((item) => typeof item === 'string' && item.trim())
              .map((item) => item.trim())
          : [],
        galleryCaptions: Array.isArray(data.gallery_captions)
          ? data.gallery_captions.map((item) =>
              item === null || item === undefined || typeof item === 'object'
                ? ''
                : String(item).trim()
            )
          : [],
        hissatsu: parseOcMoveList('hissatsu', data.hissatsu),
        gimmicks: parseOcMoveList('gimmicks', data.gimmicks),
        color: /^#[0-9a-fA-F]{3,8}$/.test(String(data.color || ''))
          ? String(data.color)
          : '',
        short: data.short || '',
        tags: Array.isArray(data.tags) ? data.tags : [],
        fields,
        body: cleanBody,
        wikiTargets: extractWikiLinks(cleanBody),
        href: `/wiki/${slug}/`,
      };
    })
    .sort((a, b) => a.name.localeCompare(b.name));
}

function loadMisc() {
  const dir = join(CONTENT, 'misc');

  return listFiles(dir, '.md')
    .map((file) => {
      const slug = file.replace(/\.md$/, '');
      const raw = readFileSync(join(dir, file), 'utf8');
      const { data, body } = parseFrontmatter(raw);
      const category = String(data.category || MISC_OTHER_LABEL).trim() || MISC_OTHER_LABEL;
      let catSlug = slugify(category) || 'others';
      // /wiki/characters/ is the character list, so a custom category that
      // slugifies to the same word goes under its own slot.
      if (catSlug === 'characters') catSlug = 'characters-others';
      const cleanBody = stripEmptyHeadings(body);
      return {
        slug,
        name: String(data.name || humanize(slug)).trim(),
        category,
        catSlug,
        source: String(data.source || '').trim(),
        short: String(data.short || '').trim(),
        image: String(data.image || '').trim(),
        color: /^#[0-9a-fA-F]{3,8}$/.test(String(data.color || '')) ? String(data.color) : '',
        tags: Array.isArray(data.tags) ? data.tags : [],
        gallery: Array.isArray(data.gallery)
          ? data.gallery
              .filter((item) => typeof item === 'string' && item.trim())
              .map((item) => item.trim())
          : [],
        galleryCaptions: Array.isArray(data.gallery_captions)
          ? data.gallery_captions.map((item) =>
              item === null || item === undefined || typeof item === 'object'
                ? ''
                : String(item).trim()
            )
          : [],
        body: cleanBody,
        wikiTargets: extractWikiLinks(cleanBody),
        href: `/wiki/${catSlug}/${slug}/`,
        listHref: `/wiki/${catSlug}/`,
      };
    })
    .sort((a, b) => a.name.localeCompare(b.name));
}

// Turns the raw gallery lists (image paths and post:<slug> tokens) into tiles.
// Shared by character pages and misc wiki pages.
function resolveGalleryItems(ownerName, tokens, rawCaptions, postBySlug) {
  const items = [];
  const captions = (rawCaptions || []).map((text) => String(text || '').slice(0, 150));
  for (let index = 0; index < (tokens || []).length; index++) {
    const token = tokens[index];
    if (items.length >= 10) break;
    if (token.startsWith('post:')) {
      const post = postBySlug.get(token.slice(5));
      const src = post ? post.images[0] || post.image || '' : '';
      if (post && src) {
        items.push({
          src,
          alt: post.alt || post.title || `${ownerName} gallery image`,
          postSlug: post.slug,
          title: post.title || '',
          caption: post.caption || '',
          tileCaption: captions[index] || '',
        });
      }
    } else if (token.startsWith('/') || /^https?:\/\//.test(token)) {
      let src = token;
      if (token.startsWith('/') && !token.includes('?')) {
        const file = join(ROOT, token.replace(/^\/+/, ''));
        if (existsSync(file)) {
          const hash = createHash('sha256').update(readFileSync(file)).digest('hex').slice(0, 8);
          src = `${token}?v=${hash}`;
        }
      }
      items.push({
        src,
        alt: `${ownerName} gallery image`,
        postSlug: '',
        title: '',
        caption: captions[index] || '',
        tileCaption: captions[index] || '',
      });
    }
  }
  return items;
}

function loadChart(ocs) {
  const path = join(CONTENT, 'chart.json');
  let raw = { width: 1300, height: 850, nodes: [], groups: [], links: [] };
  if (existsSync(path)) {
    const data = readJson(path, 'content/chart.json');
    raw = {
      width: Number(data.width) > 0 ? Number(data.width) : 1300,
      height: Number(data.height) > 0 ? Number(data.height) : 850,
      nodes: (Array.isArray(data.nodes) ? data.nodes : [])
        .map((node) => ({
          slug: String(node?.slug || ''),
          x: Number(node?.x) || 0,
          y: Number(node?.y) || 0,
          note: typeof node?.note === 'string' ? node.note : '',
        }))
        .filter((node) => node.slug),
      groups: (Array.isArray(data.groups) ? data.groups : []).map((group, index) => ({
        id: String(group?.id || `group-${index + 1}`),
        label: String(group?.label || ''),
        color: /^#[0-9a-fA-F]{6}$/.test(String(group?.color || ''))
          ? String(group.color)
          : '#CDBBF2',
        members: (Array.isArray(group?.members) ? group.members : []).map(String).filter(Boolean),
        showName: group?.showName !== false,
        labelOffset: {
          dx: Number(group?.labelOffset?.dx) || 0,
          dy: Number(group?.labelOffset?.dy) || 0,
        },
      })),
      links: (Array.isArray(data.links) ? data.links : [])
        .map((link) => ({
          from: String(link?.from || ''),
          to: String(link?.to || ''),
          label: String(link?.label || ''),
          type: String(link?.type || 'red'),
          arrows: ['to', 'both', 'none'].includes(link?.arrows) ? link.arrows : 'to',
        }))
        .filter((link) => link.from && link.to && link.from !== link.to),
    };
  }

  const chars = {};
  for (const oc of ocs) {
    chars[oc.slug] = {
      slug: oc.slug,
      name: oc.name,
      role: oc.role || '',
      short: oc.short || '',
      subtitle: oc.role || oc.short || '',
      portrait: oc.portrait || '',
      color: oc.color || '',
      href: oc.href,
    };
  }

  return { data: raw, chars };
}

function cacheBustPath(token) {
  if (typeof token !== 'string' || !token.trim()) return '';
  const value = token.trim();
  if (value.startsWith('/') && !value.includes('?')) {
    const file = join(ROOT, value.replace(/^\/+/, ''));
    if (existsSync(file)) {
      const hash = createHash('sha256').update(readFileSync(file)).digest('hex').slice(0, 8);
      return `${value}?v=${hash}`;
    }
  }
  return value;
}

function cleanRef(value) {
  if (typeof value === 'string') {
    const name = value.trim();
    return name ? { name, oc: '', image: '' } : null;
  }
  if (!value || typeof value !== 'object') return null;
  const name = String(value.name || '').trim();
  const oc = String(value.oc || '').trim();
  if (!name && !oc) return null;
  const clean = { name, oc, image: typeof value.image === 'string' ? value.image.trim() : '' };
  for (const key of ['position', 'element', 'gender', 'year', 'number']) {
    const text = value[key] === undefined || value[key] === null ? '' : String(value[key]).trim();
    if (text) clean[key] = text;
  }
  return clean;
}

function starCount(value) {
  const number = Number(value);
  if (!Number.isFinite(number)) return 0;
  return Math.max(0, Math.min(5, Math.round(number)));
}

function loadTeams() {
  const dir = join(CONTENT, 'teams');
  if (!existsSync(dir)) return [];
  return listFiles(dir, '.json')
    .map((file) => {
      const slug = file.replace(/\.json$/, '');
      const data = readJson(join(dir, file), `content/teams/${file}`);
      const members = (Array.isArray(data.members) ? data.members : [])
        .map(cleanRef)
        .filter(Boolean);
      const formations = (Array.isArray(data.formations) ? data.formations : [])
        .map((entry) => {
          const shape = typeof entry === 'string' ? entry.trim() : String(entry?.shape || '').trim();
          const name = entry && typeof entry === 'object' ? String(entry.name || '').trim() : '';
          if (!shape && !name) return null;
          const def = shape ? FORMATION_SHAPES.find((item) => item.id === shape) : null;
          const image = entry && typeof entry === 'object'
            ? String(entry.image || entry.picture || '').trim()
            : '';
          return {
            shape,
            name,
            title: name || shape || 'formation',
            rows: def ? def.rows : null,
            image: cacheBustPath(image),
            of: entry && typeof entry === 'object' ? starCount(entry.of ?? entry.ofStars) : 0,
            df: entry && typeof entry === 'object' ? starCount(entry.df ?? entry.dfStars) : 0,
            description: entry && typeof entry === 'object' ? String(entry.description || entry.game || '').trim() : '',
          };
        })
        .filter(Boolean);
      const tacticItems = (Array.isArray(data.tacticItems) ? data.tacticItems : [])
        .map((entry) => {
          if (!entry || typeof entry !== 'object') return null;
          const name = String(entry.name || '').trim();
          const description = String(entry.description || '').trim();
          const image = String(entry.image || entry.picture || '').trim();
          if (!name && !description && !image) return null;
          return { name, description, image: cacheBustPath(image) };
        })
        .filter(Boolean);
      const kit = (Array.isArray(data.kit) ? data.kit : [])
        .filter((item) => typeof item === 'string' && item.trim())
        .slice(0, 5)
        .map((item) => cacheBustPath(item));
      return {
        slug,
        name: String(data.name || '').trim() || humanize(slug),
        story: String(data.story || '').trim(),
        logo: cacheBustPath(typeof data.logo === 'string' ? data.logo.trim() : ''),
        coach: cleanRef(data.coach),
        captain: cleanRef(data.captain),
        members,
        formations,
        tactics: String(data.tactics || '').trim(),
        tacticItems,
        details: stripEmptyHeadings(typeof data.details === 'string' ? data.details : '').trim(),
        kit,
      };
    })
    .filter((team) => team.name)
    .sort((a, b) => a.name.localeCompare(b.name));
}

function resolveRef(ref, ocs) {
  if (!ref) return ref;
  const oc = ref.oc ? ocs.find((item) => item.slug === ref.oc) : null;
  if (!oc) return { ...ref, image: cacheBustPath(ref.image), href: '' };
  return {
    ...ref,
    name: ref.name || oc.name,
    image: cacheBustPath(ref.image || oc.portrait || ''),
    href: oc.href,
  };
}

function resolveTeamMember(ref, ocs) {
  const base = resolveRef(ref, ocs);
  const oc = base.oc ? ocs.find((item) => item.slug === base.oc) : null;
  const fields = oc && oc.fields ? oc.fields : {};
  return {
    ...base,
    image: base.image || cacheBustPath(oc ? oc.portrait || '' : ''),
    position: String(base.position || fields.position || '').trim(),
    element: String(base.element || fields.element || '').trim(),
    gender: String(base.gender || fields.gender || '').trim(),
    year: String(base.year || fields.year || '').trim(),
    number: String(base.number || fields.number || '').trim(),
  };
}

function loadMusic() {
  const path = join(CONTENT, 'music.json');
  if (!existsSync(path)) return [];
  const data = readJson(path, 'content/music.json');
  const list = Array.isArray(data.tracks) ? data.tracks : [];
  return list
    .filter((track) => track && typeof track.src === 'string' && track.src.trim())
    .map((track, index) => {
      const title = String(track.title || '').trim() || `track ${index + 1}`;
      return {
        title,
        artist: typeof track.artist === 'string' ? track.artist.trim() : '',
        src: track.src.trim(),
        cover: typeof track.cover === 'string' ? track.cover.trim() : '',
      };
    });
}

export function build({ quiet = false } = {}) {
  const site = loadSite();
  const posts = loadPosts();
  const fics = loadFics();
  const ocs = loadOcs();
  const misc = loadMisc();
  const chart = loadChart(ocs);
  const music = loadMusic();
  const teams = loadTeams().map((team) => {
    const teamName = team.name.toLowerCase();
    const members = team.members.slice();
    const seen = new Set(members.map((member) => member.oc).filter(Boolean));
    for (const oc of ocs) {
      const ocTeam = String(oc.fields.team || '').trim();
      if (!ocTeam) continue;
      const matchesTeam = ocTeam.toLowerCase() === teamName || slugify(ocTeam) === team.slug;
      if (!matchesTeam || seen.has(oc.slug)) continue;
      members.push({ oc: oc.slug, name: oc.name });
      seen.add(oc.slug);
    }
    return {
      ...team,
      logo: team.logo || '',
      href: `/teams/${team.slug}/`,
      coach: resolveRef(team.coach, ocs),
      captain: resolveRef(team.captain, ocs),
      members: members.map((member) => resolveTeamMember(member, ocs)),
    };
  });
  // --- wiki link resolution (characters + misc pages) ---
  const wikiBySlug = new Map(ocs.map((oc) => [oc.slug, oc]));
  const wikiByName = new Map(ocs.map((oc) => [oc.name.toLowerCase(), oc]));
  const miscBySlug = new Map(misc.map((page) => [page.slug, page]));
  const miscByName = new Map(misc.map((page) => [page.name.toLowerCase(), page]));

  const findOc = (target) => {
    const t = String(target ?? '').trim();
    return (
      wikiBySlug.get(t) ||
      wikiBySlug.get(slugify(t)) ||
      wikiByName.get(t.toLowerCase()) ||
      null
    );
  };

  const findMisc = (target) => {
    const t = String(target ?? '').trim();
    return (
      miscBySlug.get(t) ||
      miscBySlug.get(slugify(t)) ||
      miscByName.get(t.toLowerCase()) ||
      null
    );
  };

  const resolveWiki = (target) => {
    const oc = findOc(target);
    if (oc) return { name: oc.name, href: oc.href };
    const page = findMisc(target);
    return page ? { name: page.name, href: page.href } : null;
  };

  const mdCtx = { resolveWiki };

  // --- teams: render the extra details text ---
  for (const team of teams) {
    team.detailsHtml = team.details ? renderMarkdown(team.details, mdCtx).html : '';
  }

  // --- OCs + misc pages: render body, compute related + backlinks ---
  const wikiEntries = [...ocs, ...misc];
  for (const oc of ocs) {
    const rendered = renderMarkdown(oc.body, mdCtx);
    oc.html = rendered.html;
    oc.headings = rendered.headings;
  }
  for (const page of misc) {
    const rendered = renderMarkdown(page.body, mdCtx);
    page.html = rendered.html;
    page.headings = rendered.headings;
  }
  for (const entry of wikiEntries) {
    entry.relatedEntries = [];
    for (const target of entry.wikiTargets) {
      const other = findOc(target) || findMisc(target);
      if (other && other !== entry && !entry.relatedEntries.includes(other)) {
        entry.relatedEntries.push(other);
      }
    }
  }

  const backlinks = new Map(wikiEntries.map((entry) => [entry, []]));
  for (const entry of wikiEntries) {
    for (const other of entry.relatedEntries) backlinks.get(other).push(entry);
  }
  for (const entry of wikiEntries) {
    entry.backlinks = backlinks
      .get(entry)
      .slice()
      .sort((a, b) => a.name.localeCompare(b.name));
  }

  // --- misc wiki pages: category sections, image paths, gallery ---
  const miscCats = [];
  const miscCatById = new Map();
  for (const base of WIKI_MISC_CATS) {
    const cat = { id: base.id, label: base.label, blurb: base.blurb || '', items: [] };
    miscCatById.set(cat.id, cat);
    miscCats.push(cat);
  }
  const extraCats = [];
  for (const page of misc) {
    let cat = miscCatById.get(page.catSlug);
    if (!cat) {
      cat = { id: page.catSlug, label: page.category, blurb: '', items: [] };
      miscCatById.set(cat.id, cat);
      extraCats.push(cat);
    }
    cat.items.push(page);
  }
  extraCats.sort((a, b) => a.label.localeCompare(b.label));
  miscCats.push(...extraCats);
  for (const cat of miscCats) {
    cat.href = `/wiki/${cat.id}/`;
    cat.count = cat.items.length;
  }

  // --- fics: render chapters ---
  for (const fic of fics) {
    for (const chapter of fic.chapters) {
      chapter.html = renderMarkdown(chapter.body, mdCtx).html;
    }
  }

  fics.sort((a, b) => a.order - b.order || a.title.localeCompare(b.title));

  const ficBySlug = new Map(fics.map((fic) => [fic.slug, fic]));

  // --- posts: resolve fic links, render text ---
  for (const post of posts) {
    post.ficDoc = post.fic ? ficBySlug.get(post.fic) || null : null;
    if (post.type === 'text') {
      post.html = renderMarkdown(post.text, mdCtx).html;
    }
    if (post.caption) post.captionHtml = renderMarkdown(post.caption, mdCtx).html;
  }

  const art = posts.filter(
    (post) => post.type === 'image' && post.tags.includes('fanart')
  );

  for (const oc of ocs) {
    oc.art = art.filter((post) => post.tags.includes(`oc:${oc.slug}`));
  }

  // --- gallery: uploaded image paths and linked feed posts (max 10) ---
  const postBySlug = new Map(posts.map((post) => [post.slug, post]));
  for (const oc of ocs) {
    oc.gallery = resolveGalleryItems(oc.name, oc.gallery, oc.galleryCaptions, postBySlug);
  }
  for (const page of misc) {
    page.gallery = resolveGalleryItems(page.name, page.gallery, page.galleryCaptions, postBySlug);
    page.image = cacheBustPath(page.image);
    delete page.relatedEntries;
  }
  for (const oc of ocs) delete oc.relatedEntries;

  // --- output ---
  rmSync(DIST, { recursive: true, force: true });
  mkdirSync(join(DIST, 'assets'), { recursive: true });

  const assetsSource = join(ROOT, 'assets');
  if (existsSync(assetsSource)) {
    cpSync(assetsSource, join(DIST, 'assets'), { recursive: true });
  }
  cpSync(join(ROOT, 'src', 'styles.css'), join(DIST, 'assets', 'styles.css'));
  cpSync(join(ROOT, 'src', 'theme.js'), join(DIST, 'assets', 'theme.js'));
  cpSync(join(ROOT, 'src', 'cursor.js'), join(DIST, 'assets', 'cursor.js'));
  cpSync(join(ROOT, 'src', 'neko.js'), join(DIST, 'assets', 'neko.js'));
  cpSync(join(ROOT, 'src', 'shimeji.js'), join(DIST, 'assets', 'shimeji.js'));
  cpSync(join(ROOT, 'src', 'player.js'), join(DIST, 'assets', 'player.js'));
  cpSync(join(ROOT, 'src', 'compose.js'), join(DIST, 'assets', 'compose.js'));
  cpSync(join(ROOT, 'src', 'collab.js'), join(DIST, 'assets', 'collab.js'));
  cpSync(join(ROOT, 'src', 'reader.js'), join(DIST, 'assets', 'reader.js'));
  cpSync(join(ROOT, 'src', 'chart.js'), join(DIST, 'assets', 'chart.js'));
  cpSync(join(ROOT, 'src', 'chart-editor.js'), join(DIST, 'assets', 'chart-editor.js'));
  cpSync(join(ROOT, 'src', 'tierlist.js'), join(DIST, 'assets', 'tierlist.js'));
  cpSync(join(ROOT, 'src', 'pickers.js'), join(DIST, 'assets', 'pickers.js'));
  cpSync(join(ROOT, 'src', 'formations.js'), join(DIST, 'assets', 'formations.js'));
  cpSync(join(ROOT, 'src', 'chat.js'), join(DIST, 'assets', 'chat.js'));
  cpSync(join(ROOT, 'src', 'team-sort.js'), join(DIST, 'assets', 'team-sort.js'));
  // Service worker must sit at the site root so it can control every page.
  cpSync(join(ROOT, 'src', 'sw.js'), join(DIST, 'sw.js'));

  // Change the asset URL whenever styles.css or theme.js changes, so browsers
  // pick up new files without waiting for the long Nekoweb cache to expire.
  const assetVersion = createHash('sha256')
    .update(readFileSync(join(ROOT, 'src', 'styles.css')))
    .update(readFileSync(join(ROOT, 'src', 'theme.js')))
    .update(readFileSync(join(ROOT, 'src', 'cursor.js')))
    .update(readFileSync(join(ROOT, 'src', 'neko.js')))
    .update(readFileSync(join(ROOT, 'src', 'shimeji.js')))
    .update(readFileSync(join(ROOT, 'src', 'player.js')))
    .update(readFileSync(join(ROOT, 'src', 'compose.js')))
    .update(readFileSync(join(ROOT, 'src', 'collab.js')))
    .update(readFileSync(join(ROOT, 'src', 'reader.js')))
    .update(readFileSync(join(ROOT, 'src', 'chart.js')))
    .update(readFileSync(join(ROOT, 'src', 'chart-editor.js')))
    .update(readFileSync(join(ROOT, 'src', 'tierlist.js')))
    .update(readFileSync(join(ROOT, 'src', 'pickers.js')))
    .update(readFileSync(join(ROOT, 'src', 'formations.js')))
    .update(readFileSync(join(ROOT, 'src', 'chat.js')))
    .update(readFileSync(join(ROOT, 'src', 'team-sort.js')))
    .digest('hex')
    .slice(0, 8);

  const archive = {
    site,
    theme: site.theme,
    assetVersion,
    posts,
    fics,
    ocs,
    misc,
    miscCats,
    art,
    chart,
    music,
    teams,
    wikiBySlug,
    backlinks,
  };

  const pages = renderArchive(archive);
  for (const page of pages) {
    const full = join(DIST, page.path);
    mkdirSync(dirname(full), { recursive: true });
    writeFileSync(full, page.html);
  }

  // robots.txt and a simple sitemap for search engines.
  const siteUrl = 'https://drakonverse.nekoweb.org';
  writeFileSync(
    join(DIST, 'robots.txt'),
    `User-agent: *\nAllow: /\nSitemap: ${siteUrl}/sitemap.xml\n`
  );
  const sitemapUrls = pages
    .filter((page) => page.path !== 'compose/index.html' && page.path !== 'chart/index.html' && !page.path.startsWith('chart/'))
    .map((page) =>
      page.path === 'index.html'
        ? `${siteUrl}/`
        : `${siteUrl}/${page.path.replace(/index\.html$/, '')}`
    );
  const sitemapXml =
    '<?xml version="1.0" encoding="UTF-8"?>\n' +
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
    sitemapUrls.map((url) => `  <url><loc>${url.replace(/&/g, '&amp;')}</loc></url>`).join('\n') +
    '\n</urlset>\n';
  writeFileSync(join(DIST, 'sitemap.xml'), sitemapXml);

  if (!quiet) {
    console.log(`built ${pages.length} pages into dist/`);
    console.log(
      `  ${fics.length} fics · ${ocs.length} ocs · ${misc.length} misc pages · ${posts.length} posts · ${art.length} fanart`
    );
  }

  return archive;
}

if (import.meta.main) {
  build();
}
