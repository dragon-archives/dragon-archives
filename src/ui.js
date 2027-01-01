// Renders every page of the archive as plain HTML.

import { escapeHtml as esc, renderInline } from './markdown.js';
import { OC_FIELD_GROUPS, OC_FIELDS } from './oc-fields.js';
import { FORMATION_SHAPES, PICKER_OPTIONS, TEAM_TACTICS, pickerOptionFor } from './formations-data.js';
import { GIMMICK_TYPES, HISSATSU_TYPES, moveTypeIcon, moveTypeLabel } from './oc-moves.js';
import { WIKI_MISC_CATS } from './wiki-cats.js';

const MONTHS = [
  'jan', 'feb', 'mar', 'apr', 'may', 'jun',
  'jul', 'aug', 'sep', 'oct', 'nov', 'dec',
];

function formatDate(iso) {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || ''));
  if (!match) return String(iso || '');
  const month = MONTHS[Number(match[2]) - 1] || '';
  return `${month} ${Number(match[3])}, ${match[1]}`;
}

const STATUS = {
  ongoing: { label: 'ongoing', cls: 'status-ongoing' },
  complete: { label: 'complete', cls: 'status-complete' },
  completed: { label: 'complete', cls: 'status-complete' },
  done: { label: 'complete', cls: 'status-complete' },
  hiatus: { label: 'on hold', cls: 'status-hiatus' },
};

function statusOf(fic) {
  return STATUS[fic.status] || { label: fic.status || 'story', cls: 'chip-plain' };
}

function plural(count, word) {
  return `${count} ${word}${count === 1 ? '' : 's'}`;
}

const PRESET_META = [
  { id: 'rose', name: 'rose garden', hint: 'pink & plum', swatch: ['#FDF4F7', '#C94A72', '#6C4A8F', '#B5792A'] },
  { id: 'clay', name: 'desert clay', hint: 'terracotta & teal', swatch: ['#FBF5EC', '#C2603A', '#D9A441', '#2F6F73'] },
  { id: 'lilac', name: 'lilac haze', hint: 'violet & orchid', swatch: ['#F7F2FF', '#7B4BD6', '#C9A7F0', '#4A3BB5'] },
  { id: 'blue', name: 'blue hour', hint: 'bold & bright', swatch: ['#2F55BA', '#189E7E', '#8A54B8', '#FFFFFF'] },
  { id: 'marigold', name: 'marigold & navy', hint: 'sunny & crisp', swatch: ['#FFFAEF', '#E3A51A', '#2F3E6E', '#6C8CC7'] },
  { id: 'midnight', name: 'midnight', hint: 'neon night', swatch: ['#0F1226', '#3DD6C6', '#FF9ECB', '#FFC857'] },
];

// Short story tags that link to a story by slug.
const FIC_TAG_ALIASES = {
  storm: 'inabikari-storm',
  altered: 'altered-season-1',
  atlas: 'inazuma-eleven-journey-of-atlas',
};

function ficForTag(tag, ctx) {
  const key = String(tag || '').toLowerCase();
  const prefixed = key.startsWith('fic:');
  const name = prefixed ? key.slice(4) : key;
  const slug = Object.prototype.hasOwnProperty.call(FIC_TAG_ALIASES, name)
    ? FIC_TAG_ALIASES[name]
    : prefixed
      ? name
      : '';
  return slug ? ctx.ficBySlug.get(slug) || null : null;
}

// Keep in sync with src/theme.js.
const PRESET_COLORS = {
  rose: { primary: '#C94A72', secondary: '#6C4A8F', accent: '#B5792A' },
  clay: { primary: '#C2603A', secondary: '#D9A441', accent: '#2F6F73' },
  lilac: { primary: '#7B4BD6', secondary: '#C9A7F0', accent: '#4A3BB5' },
  blue: { primary: '#189E7E', secondary: '#8A54B8', accent: '#2F55BA' },
  marigold: { primary: '#E3A51A', secondary: '#2F3E6E', accent: '#6C8CC7' },
  midnight: { primary: '#3DD6C6', secondary: '#FF9ECB', accent: '#FFC857' },
};

// Picks a random home header photo on each page load. In the same tab, the
// next refresh shows a different photo than the one before it.
const HERO_ROTATE_SCRIPT = `(function(){var s=document.currentScript;var img=s&&s.previousElementSibling;if(!img)return;var list;try{list=JSON.parse(img.getAttribute('data-hero-images')||'[]');}catch(e){return;}if(!Array.isArray(list)||list.length<2)return;var n=list.length,last=-1;try{last=parseInt(sessionStorage.getItem('zay-hero-last'),10);}catch(e){}var i=last>=0&&last<n?(last+1+Math.floor(Math.random()*(n-1)))%n:Math.floor(Math.random()*n);if(list[i])img.src=list[i];try{sessionStorage.setItem('zay-hero-last',String(i));}catch(e){}})();`;

const EARLY_THEME_SCRIPT = `(function(){try{var s=JSON.parse(localStorage.getItem('zay-theme')||'null');if(!s)return;var d=document.documentElement;if(s.preset)d.dataset.theme=s.preset;if(s.font)d.dataset.font=s.font;if(s.colors){var lum=function(h){h=String(h).replace('#','');if(h.length===3)h=h.split('').map(function(c){return c+c;}).join('');var a=[0,2,4].map(function(i){var v=parseInt(h.substr(i,2),16)/255;return v<=0.03928?v/12.92:Math.pow((v+0.055)/1.055,2.4);});return 0.2126*a[0]+0.7152*a[1]+0.0722*a[2];};['primary','secondary','accent'].forEach(function(k){var c=s.colors[k];if(!/^#[0-9a-fA-F]{6}$/.test(c||''))return;d.style.setProperty('--'+k,c);d.style.setProperty('--'+k+'-ink',lum(c)>0.4?'#0D120F':'#FFFFFF');});}}catch(e){}})();`;

function makeWikiResolver(wikiBySlug) {
  return (target) => {
    const t = String(target ?? '').trim();
    const slug = t.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
    let oc = wikiBySlug.get(t) || wikiBySlug.get(slug);
    if (!oc) {
      for (const candidate of wikiBySlug.values()) {
        if (candidate.name.toLowerCase() === t.toLowerCase()) {
          oc = candidate;
          break;
        }
      }
    }
    return oc ? { name: oc.name, href: oc.href } : null;
  };
}

function themePanel(theme) {
  const colors = PRESET_COLORS[theme.preset] || PRESET_COLORS.blue;

  return `
  <div class="theme-overlay" id="theme-overlay" hidden></div>
  <aside class="theme-panel" id="theme-panel" role="dialog" aria-modal="true" aria-label="Theme picker" aria-hidden="true">
    <div class="theme-head">
      <h2>make it yours</h2>
      <button type="button" class="icon-btn" id="theme-close" aria-label="Close theme picker">✕</button>
    </div>
    <p class="theme-help">Saved in this browser only. To change the default for everyone, edit <code>content/site.json</code>.</p>

    <fieldset class="theme-group">
      <legend>presets</legend>
      <div class="preset-grid">
        ${PRESET_META.map(
          (preset) => `
          <button type="button" class="preset-btn${preset.id === theme.preset ? ' is-active' : ''}" data-preset="${preset.id}" aria-pressed="${preset.id === theme.preset}">
            <span class="preset-dots" aria-hidden="true">${preset.swatch
              .map((color) => `<span style="background:${color}"></span>`)
              .join('')}</span>
            <span class="preset-name">${esc(preset.name)}</span>
            <span class="preset-hint">${esc(preset.hint)}</span>
          </button>`
        ).join('')}
      </div>
    </fieldset>

    <fieldset class="theme-group">
      <legend>colors</legend>
      <div class="color-row">
        <label for="color-primary">main <small>buttons &amp; highlights</small></label>
        <input class="color-input" id="color-primary" type="color" data-color="primary" value="${colors.primary}">
      </div>
      <div class="color-row">
        <label for="color-secondary">second <small>tags &amp; soft shapes</small></label>
        <input class="color-input" id="color-secondary" type="color" data-color="secondary" value="${colors.secondary}">
      </div>
      <div class="color-row">
        <label for="color-accent">accent <small>links &amp; pop bits</small></label>
        <input class="color-input" id="color-accent" type="color" data-color="accent" value="${colors.accent}">
      </div>
      <button type="button" class="link-btn" id="reset-colors">reset colors to preset</button>
    </fieldset>

    <fieldset class="theme-group">
      <legend>font</legend>
      <div class="seg" role="group" aria-label="Font style">
        <button type="button" class="seg-btn${theme.font === 'default' ? ' is-active' : ''}" data-font-option="default" aria-pressed="${theme.font === 'default'}">default</button>
        <button type="button" class="seg-btn${theme.font === 'serif' ? ' is-active' : ''}" data-font-option="serif" aria-pressed="${theme.font === 'serif'}">serif</button>
        <button type="button" class="seg-btn${theme.font === 'mono' ? ' is-active' : ''}" data-font-option="mono" aria-pressed="${theme.font === 'mono'}">mono</button>
      </div>
    </fieldset>

    <div class="theme-foot">
      <button type="button" class="btn btn-ghost" id="theme-reset">reset everything</button>
    </div>
  </aside>`;
}

/* ---------- vinyl music player ---------- */

const PLAYER_ICONS = {
  prev: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 5h2.4v14H7zM19 5.6v12.8L9.6 12z"/></svg>',
  next: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14.6 5H17v14h-2.4zM5 5.6v12.8L14.4 12z"/></svg>',
  play: '<svg class="player-icon-play" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.4v13.2L19 12z"/></svg>',
  pause: '<svg class="player-icon-pause" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 5h3.6v14H7zM13.4 5H17v14h-3.6z"/></svg>',
  shuffle: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10.59 9.17 5.41 4 4 5.41l5.17 5.17 1.42-1.41zM14.5 4l2.04 2.04L4 18.59 5.41 20 17.96 7.46 20 9.5V4h-5.5zm.33 9.41-1.41 1.41 3.13 3.13L14.5 20H20v-5.5l-2.04 2.04-3.13-3.13z"/></svg>',
  loop: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 7h10v3l4-4-4-4v3H5v6h2V7zm10 10H7v-3l-4 4 4 4v-3h12v-6h-2v4z"/></svg>',
};

function playerCoverImg(track) {
  return track.cover
    ? `<img class="player-cover" data-player-cover src="${esc(track.cover)}" alt="">`
    : '<img class="player-cover" data-player-cover alt="" hidden>';
}

function playerDisc(track, extraClass = '') {
  return `<span class="player-disc${extraClass}" aria-hidden="true">${playerCoverImg(track)}</span>`;
}

function playerControls() {
  return `<div class="player-controls">
        <button type="button" class="player-btn" data-player-prev aria-label="Previous song" title="Previous song">${PLAYER_ICONS.prev}</button>
        <button type="button" class="player-btn player-btn-play" data-player-play aria-label="Play song" title="Play song" aria-pressed="false">${PLAYER_ICONS.play}${PLAYER_ICONS.pause}</button>
        <button type="button" class="player-btn" data-player-next aria-label="Next song" title="Next song">${PLAYER_ICONS.next}</button>
        <button type="button" class="player-btn player-btn-mode" data-player-shuffle aria-label="Shuffle songs" title="Shuffle songs" aria-pressed="false">${PLAYER_ICONS.shuffle}</button>
        <button type="button" class="player-btn player-btn-mode" data-player-loop aria-label="Loop this song" title="Loop this song" aria-pressed="false">${PLAYER_ICONS.loop}</button>
      </div>`;
}

function playerSeek() {
  return `<div class="player-seek">
        <input type="range" class="player-range" data-player-seek min="0" max="1000" step="1" value="0" aria-label="Song position">
        <span class="player-time"><span data-player-cur>0:00</span><span class="player-time-sep"> / </span><span data-player-dur>0:00</span></span>
      </div>`;
}

function playerTrackList(tracks, { id = '', hidden = false } = {}) {
  const items = tracks
    .map(
      (track, index) => `<li>
          <button type="button" class="player-track${index === 0 ? ' is-active' : ''}" data-track="${index}" data-src="${esc(track.src)}" data-title="${esc(track.title)}" data-artist="${esc(track.artist)}" data-cover="${esc(track.cover)}"${index === 0 ? ' aria-current="true"' : ''}>
            <span class="player-track-num" aria-hidden="true">${index + 1}</span>
            <span class="player-track-text">
              <span class="player-track-name">${esc(track.title)}</span>
              ${track.artist ? `<span class="player-track-artist">${esc(track.artist)}</span>` : ''}
            </span>
          </button>
        </li>`
    )
    .join('\n        ');
  return `<ol class="player-list"${id ? ` id="${id}"` : ''} data-player-list${hidden ? ' hidden' : ''}>
        ${items}
      </ol>`;
}

function musicPlayer(tracks) {
  const first = tracks[0];
  return `
  <div class="player-dock" data-player>
    <section class="player-panel" id="player-panel" aria-label="Music player">
      <div class="player-panel-head">
        <div class="player-info">
          <p class="player-kicker">now playing</p>
          <p class="player-title" data-player-title>${esc(first.title)}</p>
          ${first.artist ? `<p class="player-artist" data-player-artist>${esc(first.artist)}</p>` : '<p class="player-artist" data-player-artist hidden></p>'}
        </div>
        <button type="button" class="player-btn player-btn-text" data-player-tracks-toggle aria-expanded="false" aria-controls="player-track-list" aria-label="Pick a song" title="Pick a song">tracks</button>
      </div>
      ${playerControls()}
      ${playerSeek()}
      <div class="player-toggles">
        <button type="button" class="player-btn player-btn-text" data-cats-toggle role="switch" aria-checked="true" title="Turn the cursor-following cats on, or off so they rest in the bottom-left corner.">cats: on</button>
        <button type="button" class="player-btn player-btn-text" data-trail-toggle role="switch" aria-checked="true" title="Turn the cursor trail on or off.">trail: on</button>
      </div>
      ${playerTrackList(tracks, { id: 'player-track-list', hidden: true })}
    </section>
    <button type="button" class="player-vinyl" id="player-vinyl" data-player-toggle aria-expanded="false" aria-controls="player-panel" aria-label="Open music player" title="Open music player">
      ${playerDisc(first, ' player-disc--float')}
    </button>
  </div>`;
}

function layout(archive, { title = '', description = '', active = '', body = '', hero = '', subnav = '', scripts = [], wide = false, head = '' }) {
  const { site, theme } = archive;
  const pageTitle = title ? `${title} · ${site.name}` : `${site.name} · ${site.tagline}`;
  const desc = description || site.description || '';
  const navItems = [
    ['feed', '/', 'feed'],
    ['stories', '/stories/', 'stories'],
    ['fanart', '/fanart/', 'fanart'],
    ['wiki', '/wiki/', 'wiki'],
    ['teams', '/teams/', 'teams'],
    ['formations', '/formations/', 'formations'],
    ['extras', '/extras/', 'extras'],
  ];
  const extrasActive =
    active === 'extras' || active === 'chart' || active === 'chart-edit' || active === 'chat' || active === 'tiers';
  const wordmark = esc(site.wordmark).replace(
    '★',
    '<span class="wm-star" aria-hidden="true">★</span>'
  );
  const music = Array.isArray(archive.music) ? archive.music : [];
  const hasMusic = music.length > 0;

  return `<!doctype html>
<html lang="en" data-theme="${esc(theme.preset)}" data-font="${esc(theme.font)}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${esc(pageTitle)}</title>
  <meta name="description" content="${esc(desc)}">
  ${head}
  <link rel="icon" href="/assets/favicon.png?v=2" type="image/png">
  <link rel="apple-touch-icon" href="/assets/favicon.png?v=2">
  <link rel="preconnect" href="https://fonts.bunny.net" crossorigin>
  <link rel="stylesheet" href="https://fonts.bunny.net/css?family=funnel-sans:400,500,600,700|lora:400,400i,600,600i|google-sans-code:400,600|gabarito:500,600,700|lexend:500,600,700&amp;display=swap">
  <link rel="stylesheet" href="/assets/styles.css?v=${esc(archive.assetVersion || '1')}">
  <script>${EARLY_THEME_SCRIPT}</script>
</head>
<body>
  <a class="skip-link" href="#main">skip to content</a>
  <header class="topbar">
    <div class="topbar-inner">
      <a class="wordmark" href="/" aria-label="${esc(site.name)} — home">
        ${site.icon ? `<img class="wordmark-icon" src="${esc(site.icon)}" alt="">` : ''}
        <span class="wordmark-text">
          <span class="wordmark-title">${wordmark}</span>
          ${site.subtitle ? `<span class="wordmark-sub">${esc(site.subtitle)}</span>` : ''}
        </span>
      </a>
      <nav class="mainnav" aria-label="Main">
        ${navItems
          .map(([key, href, label]) => {
            const on = active === key || (key === 'extras' && extrasActive);
            return `<a class="nav-link${on ? ' is-active' : ''}" href="${href}"${
              on ? ' aria-current="page"' : ''
            }>${label}</a>`;
          })
          .join('\n        ')}
      </nav>
      <a class="post-btn${active === 'post' ? ' is-active' : ''}" href="/compose/"${active === 'post' ? ' aria-current="page"' : ''} data-collab-link hidden>
        <span class="post-btn-icon" aria-hidden="true">+</span><span class="post-btn-text">post</span>
      </a>
      <button type="button" class="theme-btn" id="theme-open" aria-haspopup="dialog" aria-controls="theme-panel" aria-expanded="false">
        <span class="theme-btn-icon" aria-hidden="true">◐</span><span class="theme-btn-text">theme</span>
      </button>
    </div>
  </header>
  ${hero}
  ${subnav}
  <main id="main" class="shell${wide ? ' shell--wide' : ''}">
${body}
  </main>
  <footer class="footer">
    <div class="footer-inner">
      <p class="footer-note">${site.note ? `<span class="footer-star" aria-hidden="true">★</span> ${esc(site.note)}` : ''}</p>
      <p class="footer-meta">
        <a href="/stories/">stories</a> · <a href="/fanart/">fanart</a> · <a href="/wiki/">wiki</a> · <a href="/compose/" data-collab-link hidden>new post</a> · <button type="button" class="js-open-theme">change theme</button>
      </p>
    </div>
  </footer>
  <dialog class="lightbox lightbox--gallery" id="gallery-lightbox" aria-label="Image viewer">
    <div class="lightbox-inner">
      <button type="button" class="lightbox-close" data-gallery-close aria-label="Close viewer">✕</button>
      <div class="gallery-stage">
        <button type="button" class="gallery-nav gallery-nav--prev" data-gallery-prev aria-label="Previous image" hidden>‹</button>
        <div class="gallery-view" data-gallery-view></div>
        <button type="button" class="gallery-nav gallery-nav--next" data-gallery-next aria-label="Next image" hidden>›</button>
        <span class="gallery-count" data-gallery-count hidden></span>
      </div>
      <div class="lightbox-cap" data-gallery-cap hidden>
        <strong data-gallery-title></strong>
        <span data-gallery-desc></span>
      </div>
    </div>
  </dialog>
  ${hasMusic ? `${musicPlayer(music)}\n  <audio id="player-audio" preload="metadata"></audio>` : ''}
  ${themePanel(theme)}
  <script src="/assets/theme.js?v=${esc(archive.assetVersion || '1')}" defer></script>
  <script src="/assets/player.js?v=${esc(archive.assetVersion || '1')}" defer></script>
  <script src="/assets/cursor.js?v=${esc(archive.assetVersion || '1')}" defer></script>
  <script src="/assets/neko.js?v=${esc(archive.assetVersion || '1')}" defer></script>
  <script src="/assets/shimeji.js?v=${esc(archive.assetVersion || '1')}" defer></script>
  <script src="/assets/collab.js?v=${esc(archive.assetVersion || '1')}" defer></script>
  ${scripts
    .map((src) => `<script src="${esc(src)}?v=${esc(archive.assetVersion || '1')}" defer></script>`)
    .join('\n  ')}
</body>
</html>`;
}

function tagButtons(tags) {
  return tags
    .map(
      (tag) =>
        `<button type="button" class="tag js-tag" data-tag="${esc(tag)}" aria-pressed="false">#${esc(tag)}</button>`
    )
    .join('');
}

function staticTags(tags, ctx, { linked = true } = {}) {
  return tags
    .map((tag) => {
      if (linked && tag.startsWith('oc:')) {
        const oc = ctx.wikiBySlug.get(tag.slice(3));
        if (oc) return `<a class="tag tag-link" href="${oc.href}">#${esc(tag)}</a>`;
      }
      if (linked) {
        const fic = ficForTag(tag, ctx);
        if (fic) return `<a class="tag tag-link" href="${fic.href}">#${esc(tag)}</a>`;
      }
      return `<span class="tag tag-static">#${esc(tag)}</span>`;
    })
    .join('');
}

function pageHead({ eyebrow, title, lead }) {
  return `<header class="page-head">
    ${eyebrow ? `<p class="eyebrow">${esc(eyebrow)}</p>` : ''}
    <h1 class="page-title">${esc(title)}</h1>
    ${lead ? `<p class="page-lead">${lead}</p>` : ''}
  </header>`;
}

/* ---------- home / feed ---------- */

function postImages(post) {
  if (Array.isArray(post.images) && post.images.length) return post.images;
  return post.image ? [post.image] : [];
}

function postGallery(images, alt, title) {
  if (!images.length) return '';
  const count = images.length;
  const size = count === 1 ? '1' : count === 2 ? '2' : count === 3 ? '3' : count === 4 ? '4' : 'many';
  const label = alt || title || 'artwork';
  const wideLast = count === 5;
  const hiddenCount = count > 6 ? count - 6 : 0;
  const tiles = images
    .map((src, index) => {
      const hidden = hiddenCount > 0 && index >= 6;
      const more = hiddenCount > 0 && index === 5;
      const classes =
        'post-tile' +
        (wideLast && index === count - 1 ? ' post-tile--wide' : '') +
        (more ? ' post-tile--more' : '');
      const aria = more
        ? `view all ${count} images full size`
        : `view image ${index + 1} of ${count} full size`;
      return `<button type="button" class="${classes}" data-gallery-open data-full="${esc(
        src
      )}" data-alt="${esc(label)}" aria-label="${aria}"${
        hidden ? ' hidden' : ''
      }><img src="${esc(src)}" alt="${esc(label)}" loading="lazy">${
        more ? `<span class="post-more" aria-hidden="true">+${hiddenCount}</span>` : ''
      }</button>`;
    })
    .join('');
  return `<div class="post-gallery post-gallery--${size}" data-gallery>${tiles}</div>`;
}

function renderPost(post, archive, ctx) {
  const isFanart = post.type === 'image' && post.tags.includes('fanart');
  const kindLabel =
    post.type === 'image'
      ? isFanart
        ? 'fanart'
        : 'image'
      : post.type === 'fic'
        ? 'fic update'
        : post.type;
  let content = '';

  if (post.type === 'image') {
    const images = postImages(post);
    content = `
      ${images.length ? postGallery(images, post.alt, post.title) : ''}
      ${post.artist ? `<p class="post-artist">art by <span>${esc(post.artist)}</span></p>` : ''}
      ${post.title ? `<h2 class="post-title">${esc(post.title)}</h2>` : ''}
      ${post.captionHtml ? `<div class="post-caption">${post.captionHtml}</div>` : ''}`;
  } else if (post.type === 'quote') {
    const sourceName = post.source || (post.ficDoc ? post.ficDoc.title : '');
    const cite = sourceName
      ? post.ficDoc
        ? `<a href="${post.ficDoc.href}">${esc(sourceName)}</a>`
        : esc(sourceName)
      : '';
    content = `
      <blockquote class="quote">
        <p class="quote-text">“${renderInline(post.text, ctx)}”</p>
        ${cite ? `<cite class="quote-source">— ${cite}</cite>` : ''}
      </blockquote>`;
  } else if (post.type === 'text') {
    content = `
      ${post.title ? `<h2 class="post-title">${esc(post.title)}</h2>` : ''}
      <div class="prose prose--post">${post.html || ''}</div>`;
  } else if (post.type === 'fic') {
    const fic = post.ficDoc;
    if (fic) {
      const status = statusOf(fic);
      const note = post.note
        ? renderInline(post.note, ctx)
        : esc(fic.summary || '');
      content = `
      <div class="fic-embed">
        <a class="fic-embed-cover" href="${fic.href}" tabindex="-1" aria-hidden="true">
          ${
            fic.cover
              ? `<img src="${esc(fic.cover)}" alt="" loading="lazy">`
              : `<span class="cover-fallback">${esc(fic.title)}</span>`
          }
        </a>
        <div class="fic-embed-body">
          <p class="eyebrow">${status.label} · ${plural(fic.chapters.length, 'chapter')}</p>
          <h2 class="fic-embed-title"><a href="${fic.href}">${esc(fic.title)}</a></h2>
          <p class="fic-embed-note">${note}</p>
          <a class="btn btn-small btn-primary" href="${fic.href}">read it <span aria-hidden="true">✮</span></a>
        </div>
      </div>`;
    } else {
      content = `<p class="empty-note">This post points to a story that is not on the shelf yet: <code>${esc(
        post.fic || ''
      )}</code></p>`;
    }
  }

  return `<article class="post post--${post.type}${post.pinned ? ' post--pinned' : ''}" id="post-${esc(
    post.slug
  )}" data-post data-tags="${esc(JSON.stringify(post.tags))}">
    <header class="post-head">
      <span class="post-kind kind-${post.type}">${kindLabel}</span>
      ${post.pinned ? '<span class="post-pin">pinned</span>' : ''}
      <time class="post-date" datetime="${esc(post.date)}">${esc(formatDate(post.date))}</time>
      <a class="post-anchor" href="#post-${esc(post.slug)}" aria-label="Link to this post">#</a>
    </header>
    ${content}
    ${
      post.tags.length
        ? `<footer class="post-foot"><div class="tags">${tagButtons(post.tags)}</div></footer>`
        : ''
    }
  </article>`;
}

function renderHome(archive, ctx) {
  const { site, posts, ocs, fics, art } = archive;

  const tagCounts = new Map();
  for (const post of posts) {
    for (const tag of post.tags) tagCounts.set(tag, (tagCounts.get(tag) || 0) + 1);
  }
  const tagList = [...tagCounts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, 14);

  const links = site.links
    .map((link, index) => {
      const external = /^https?:\/\//.test(link.url || '');
      const cls = index === 0 ? 'btn-accent' : 'btn-ghost';
      return `<a class="btn btn-small ${cls}" href="${esc(link.url || '#')}"${
        external ? ' target="_blank" rel="noopener noreferrer"' : ''
      }>${esc(link.label || 'link')} <span aria-hidden="true">✮</span></a>`;
    })
    .join('');

  const headerImages = (Array.isArray(site.headerImages) ? site.headerImages : []).filter(Boolean);
  if (!headerImages.length && site.headerImage) headerImages.push(site.headerImage);
  const heroAlt = headerImages.length > 1 ? `${site.name} header art` : site.headerAlt;
  const heroImg =
    headerImages.length === 1
      ? `<img class="home-hero-img" src="${esc(headerImages[0])}" alt="${esc(heroAlt)}">`
      : headerImages.length > 1
        ? `<img class="home-hero-img" data-hero-images="${esc(JSON.stringify(headerImages))}" src="${esc(headerImages[0])}" alt="${esc(heroAlt)}">\n      <script>${HERO_ROTATE_SCRIPT}</script>`
        : '';

  const hero = `
    <section class="home-hero">
      ${heroImg}
      <div class="home-hero-inner">
        <div class="hero-copy">
          <p class="eyebrow">a story archive ★ est. ${new Date().getFullYear()}</p>
          <h1 class="hero-title">${esc(site.name)}</h1>
          <p class="hero-tagline">${esc(site.tagline)}</p>
          <p class="hero-desc">${esc(site.description)}</p>
          <div class="hero-actions">
            <a class="btn btn-primary" href="/stories/">browse the shelf <span aria-hidden="true">✮</span></a>
            <a class="btn btn-secondary" href="/wiki/">meet the ocs <span aria-hidden="true">✮</span></a>
          </div>
        </div>
      </div>
    </section>`;

  const storyShortcuts = Object.entries(FIC_TAG_ALIASES)
    .map(([label, slug]) => {
      const fic = fics.find((item) => item.slug === slug);
      if (!fic) return '';
      return `<a class="story-btn" href="${fic.href}" title="${esc(fic.title)}" aria-label="open ${esc(fic.title)}">${label} <span aria-hidden="true">✮</span></a>`;
    })
    .join('');

  const subnav = storyShortcuts
    ? `<nav class="story-divider" aria-label="Jump to a story">
    <div class="story-divider-inner">
      <div class="story-divider-links">${storyShortcuts}</div>
    </div>
  </nav>`
    : '';

  const body = `
    <div class="home-grid">
      <div class="feed-col">
        <div class="feed-toolbar">
          <h2 class="section-title">the feed <span class="section-count">${plural(posts.length, 'post')}</span></h2>
          <div class="filter-bar" data-filter-bar hidden>
            <span>showing <span class="tag tag-active">#<span data-filter-label></span></span></span>
            <span class="filter-count" data-filter-count></span>
            <button type="button" class="filter-clear" data-filter-clear>clear filter ✕</button>
          </div>
        </div>
        <div class="feed" data-feed>
          ${posts.map((post) => renderPost(post, archive, ctx)).join('\n')}
        </div>
        <p class="empty-note" data-feed-empty hidden>no posts with that tag yet.</p>
      </div>

      <aside class="sidebar" aria-label="About this archive">
        <section class="side-card profile-card">
          <div class="avatar" aria-hidden="true">★</div>
          <h2 class="side-title">${esc(site.name)}</h2>
          <p class="side-text">${esc(site.bio || site.description)}</p>
          ${site.note ? `<p class="side-note">${esc(site.note)}</p>` : ''}
          <div class="side-links">
            ${links}
            <a class="btn btn-small btn-ghost" href="/wiki/">oc wiki</a>
            <a class="btn btn-small btn-ghost" href="/fanart/">fanart wall</a>
          </div>
        </section>

        ${
          tagList.length
            ? `<section class="side-card">
          <h2 class="side-title">tags</h2>
          <div class="tag-cloud">
            ${tagList
              .map(
                ([tag, count]) =>
                  `<button type="button" class="tag js-tag" data-tag="${esc(tag)}" aria-pressed="false">#${esc(tag)} <span class="tag-count">${count}</span></button>`
              )
              .join('')}
          </div>
        </section>`
            : ''
        }

        ${
          ocs.length
            ? `<section class="side-card">
          <h2 class="side-title">from the wiki</h2>
          <ul class="mini-ocs">
            ${ocs
              .slice(0, 5)
              .map(
                (oc) => `<li><a href="${oc.href}">
              <span class="oc-dot" style="background:${oc.color || 'var(--primary)'}"></span>
              <span class="mini-oc-name">${esc(oc.name)}</span>
              <span class="mini-oc-role">${esc(oc.role)}</span>
            </a></li>`
              )
              .join('')}
          </ul>
          <a class="side-more" href="/wiki/">open the wiki <span aria-hidden="true">✮</span></a>
        </section>`
            : ''
        }
      </aside>
    </div>`;

  return layout(archive, {
    title: '',
    description: site.description,
    active: 'feed',
    hero,
    subnav,
    body,
  });
}

/* ---------- stories ---------- */

function renderStoriesPage(archive, ctx) {
  const { fics } = archive;

  const cards = fics
    .map((fic) => {
      const status = statusOf(fic);
      return `<article class="fic-card">
        <a class="fic-cover" href="${fic.href}" tabindex="-1" aria-hidden="true">
          ${
            fic.cover
              ? `<img src="${esc(fic.cover)}" alt="" loading="lazy">`
              : `<span class="cover-fallback">${esc(fic.title)}</span>`
          }
        </a>
        <div class="fic-card-body">
          <div class="fic-badges">
            <span class="chip ${status.cls}">${status.label}</span>
            <span class="chip chip-plain">${plural(fic.chapters.length, 'chapter')}</span>
          </div>
          <h2 class="fic-title"><a href="${fic.href}">${esc(fic.title)}</a></h2>
          ${fic.summary ? `<p class="fic-summary">${esc(fic.summary)}</p>` : ''}
          ${fic.tags.length ? `<div class="fic-tags">${staticTags(fic.tags, ctx)}</div>` : ''}
          <a class="fic-open" href="${fic.href}">open story <span aria-hidden="true">✮</span></a>
        </div>
      </article>`;
    })
    .join('\n');

  const body = `
    ${pageHead({
      eyebrow: 'The Archive',
      title: 'Story Shelf',
      lead: 'All of Zay\'s fics in one place plus link to Wattpad!!',
    })}
    ${
      fics.length
        ? `<div class="shelf">${cards}</div>`
        : `<p class="empty-note">no stories yet. add one in <code>content/fics/</code>.</p>`
    }`;

  return layout(archive, {
    title: 'Story Shelf',
    description: 'All of the fics in the archive.',
    active: 'stories',
    body,
  });
}

function crumb(items) {
  const parts = items.map((item, index) => {
    const isLast = index === items.length - 1;
    if (!isLast && item.href) {
      return `<a href="${item.href}">${esc(item.label)}</a>`;
    }
    return `<span${isLast ? ' aria-current="page"' : ''}>${esc(item.label)}</span>`;
  });
  return `<nav class="crumbs" aria-label="Breadcrumb">${parts.join(
    '<span class="crumb-sep" aria-hidden="true">/</span>'
  )}</nav>`;
}

function renderFicPage(archive, fic, ctx) {
  const status = statusOf(fic);
  const first = fic.chapters[0];
  const storyAuthor = archive.site.storyAuthor || 'zay';

  const chapterRows = fic.chapters
    .map(
      (chapter) => `<li>
        <a class="chapter-row" href="${chapter.href}">
          <span class="chapter-num">${String(chapter.number).padStart(2, '0')}</span>
          <span class="chapter-name">${esc(chapter.title)}</span>
          <span class="chapter-meta">${chapter.minutes} min</span>
        </a>
      </li>`
    )
    .join('');

  const body = `
    ${crumb([{ label: 'stories', href: '/stories/' }, { label: fic.title }])}
    <header class="fic-hero">
      <div class="fic-hero-cover">
        ${
          fic.cover
            ? `<img src="${esc(fic.cover)}" alt="cover of ${esc(fic.title)}">`
            : `<span class="cover-fallback">${esc(fic.title)}</span>`
        }
      </div>
      <div class="fic-hero-info">
        <p class="eyebrow">a story by ${esc(storyAuthor)}</p>
        <h1 class="page-title page-title--fic">${esc(fic.title)}</h1>
        ${fic.summary ? `<p class="fic-summary fic-summary--lg">${esc(fic.summary)}</p>` : ''}
        <div class="fic-badges">
          <span class="chip ${status.cls}">${status.label}</span>
          <span class="chip chip-plain">${plural(fic.chapters.length, 'chapter')}</span>
          <span class="chip chip-plain">${fic.words.toLocaleString('en-US')} words</span>
          <span class="chip chip-plain">~${fic.minutes} min read</span>
        </div>
        ${fic.tags.length ? `<div class="fic-tags">${staticTags(fic.tags, ctx)}</div>` : ''}
        <div class="fic-actions">
          ${first ? `<a class="btn btn-primary" href="${first.href}">start reading <span aria-hidden="true">✮</span></a>` : ''}
          ${
            fic.wattpad
              ? `<a class="btn btn-dark" href="${esc(fic.wattpad)}" target="_blank" rel="noopener noreferrer">read on wattpad <span aria-hidden="true">✮</span></a>`
              : ''
          }
        </div>
      </div>
    </header>

    <section class="chapters" aria-labelledby="chapters-title">
      <h2 class="section-title section-title--onpaper" id="chapters-title">chapters <span class="section-count">${fic.chapters.length}</span></h2>
      ${
        fic.chapters.length
          ? `<ol class="chapter-list">${chapterRows}</ol>`
          : `<p class="empty-note">no chapters posted yet — check back soon.</p>`
      }
    </section>`;

  return layout(archive, {
    title: fic.title,
    description: fic.summary,
    active: 'stories',
    body,
    scripts: ['/assets/reader.js'],
  });
}

function renderChapterPage(archive, fic, chapter) {
  const prev = fic.chapters[chapter.number - 2] || null;
  const next = fic.chapters[chapter.number] || null;
  const total = fic.chapters.length;

  const body = `
    ${crumb([
      { label: 'stories', href: '/stories/' },
      { label: fic.title, href: fic.href },
      { label: `chapter ${String(chapter.number).padStart(2, '0')}` },
    ])}
    <article class="reader">
      <header class="reader-head">
        <p class="eyebrow"><a href="${fic.href}">${esc(fic.title)}</a> · chapter ${String(chapter.number).padStart(2, '0')} of ${String(total).padStart(2, '0')}</p>
        <h1 class="reader-title">${esc(chapter.title)}</h1>
        <p class="reader-meta">${chapter.minutes} min read · ${chapter.words.toLocaleString('en-US')} words</p>
      </header>
      <div class="prose prose--reader">${chapter.html}</div>
      <nav class="reader-nav" aria-label="Chapter navigation">
        ${
          prev
            ? `<a class="reader-nav-btn reader-nav-prev" href="${prev.href}">
          <span class="nav-dir">← previous</span>
          <span class="nav-name">${esc(prev.title)}</span>
        </a>`
            : `<span class="reader-nav-btn is-empty" aria-hidden="true"></span>`
        }
        ${
          next
            ? `<a class="reader-nav-btn reader-nav-next" href="${next.href}">
          <span class="nav-dir">next →</span>
          <span class="nav-name">${esc(next.title)}</span>
        </a>`
            : `<span class="reader-nav-btn reader-nav-done">
          <span class="nav-dir">end of posted chapters</span>
          <span class="nav-name">★</span>
        </span>`
        }
      </nav>
      <p class="reader-back"><a class="text-link" href="${fic.href}">← all chapters of ${esc(fic.title)}</a></p>
    </article>`;

  return layout(archive, {
    title: `${chapter.title} — ${fic.title}`,
    description: `Chapter ${chapter.number} of ${fic.title}.`,
    active: 'stories',
    body,
    scripts: ['/assets/reader.js'],
  });
}

/* ---------- fanart ---------- */

function renderFanartPage(archive) {
  const { art } = archive;

  const tagCounts = new Map();
  for (const post of art) {
    for (const tag of post.tags) {
      if (tag === 'fanart') continue;
      tagCounts.set(tag, (tagCounts.get(tag) || 0) + 1);
    }
  }
  const filterTags = [...tagCounts.keys()].sort(
    (a, b) => tagCounts.get(b) - tagCounts.get(a) || a.localeCompare(b)
  );

  const cards = art
    .map((post) => {
      const images = postImages(post);
      const extra = images.slice(1);
      return `<figure class="art-card" data-art-card data-tags="${esc(JSON.stringify(post.tags))}">
        ${
          images.length
            ? `<button class="art-open" type="button" data-gallery-open data-full="${esc(images[0])}"${
                extra.length ? ` data-extra="${esc(JSON.stringify(extra))}"` : ''
              } data-title="${esc(post.title || 'untitled')}" data-caption="${esc(
                post.caption || ''
              )}" aria-label="view ${esc(post.title || 'artwork')} full size">
            <img src="${esc(images[0])}" alt="${esc(post.alt || post.title || 'fanart')}" loading="lazy">
            <span class="art-zoom" aria-hidden="true">↗</span>
          </button>`
            : ''
        }
        <figcaption class="art-cap">
          ${post.title ? `<h2 class="art-title">${esc(post.title)}</h2>` : ''}
          ${post.caption ? `<p class="art-desc">${esc(post.caption)}</p>` : ''}
          <div class="art-tags">${post.tags
            .map((tag) => `<span class="tag tag-static">#${esc(tag)}</span>`)
            .join('')}</div>
        </figcaption>
      </figure>`;
    })
    .join('\n');

  const filterBar = filterTags.length
    ? `<div class="art-filters" role="group" aria-label="Filter fanart">
        <button type="button" class="filter-chip is-active" data-art-filter="all" aria-pressed="true">all <span class="tag-count">${art.length}</span></button>
        ${filterTags
          .map(
            (tag) =>
              `<button type="button" class="filter-chip" data-art-filter="${esc(tag)}" aria-pressed="false">#${esc(tag)} <span class="tag-count">${tagCounts.get(tag)}</span></button>`
          )
          .join('')}
      </div>`
    : '';

  const body = `
    ${pageHead({
      eyebrow: 'Made for the Stories',
      title: 'Fanwork Corner',
      lead: 'Mostly artworks made for Zay\'s fics!! Click any piece to see it full size teehee.',
    })}
    ${filterBar}
    ${
      art.length
        ? `<div class="art-wall" data-art-wall>${cards}</div>
    <p class="empty-note" data-art-empty hidden>no art with that tag yet.</p>`
        : `<p class="empty-note">No fanart yet. Post an image with the <code>fanart</code> tag and it lands here.</p>`
    }`;

  return layout(archive, {
    title: 'Fanwork Corner',
    description: 'Fanart made for Zay!!',
    active: 'fanart',
    body,
  });
}

/* ---------- wiki ---------- */

// Tabs under the top bar for every wiki section. The top-bar "wiki" button
// stays active on all of them.
function wikiSubnav(archive, activeId) {
  const link = (id, href, label) =>
    `<a class="story-btn${activeId === id ? ' is-active' : ''}" href="${href}"${
      activeId === id ? ' aria-current="page"' : ''
    }>${label}</a>`;
  const links = [
    link('home', '/wiki/', 'all sections'),
    link('characters', '/wiki/characters/', 'characters'),
    ...(archive.miscCats || []).map((cat) =>
      link(cat.id, cat.href, esc(cat.label.toLowerCase()))
    ),
  ].join('');
  return `<nav class="story-divider wiki-subnav" aria-label="Wiki sections">
    <div class="story-divider-inner">
      <div class="wiki-subnav-links">${links}</div>
    </div>
  </nav>`;
}

function renderWikiHome(archive) {
  const tiles = [
    {
      href: '/wiki/characters/',
      label: 'Characters',
      blurb: "Meet Zay's super awesome OCs and canon characters, with profile facts and art.",
      count: archive.ocs.length,
      unit: 'character',
    },
    ...(archive.miscCats || []).map((cat) => ({
      href: cat.href,
      label: cat.label,
      blurb: cat.blurb || `Misc wiki pages filed under ${cat.label}.`,
      count: cat.count,
      unit: 'page',
    })),
  ];
  const cards = tiles
    .map(
      (tile) => `<a class="wiki-tile" href="${tile.href}">
        <span class="wiki-tile-badge" aria-hidden="true">${esc(tile.label.slice(0, 1).toUpperCase())}</span>
        <span class="wiki-tile-title">${esc(tile.label)}</span>
        <span class="wiki-tile-count">${plural(tile.count, tile.unit)}</span>
        <span class="wiki-tile-blurb">${esc(tile.blurb)}</span>
        <span class="wiki-tile-go" aria-hidden="true">open section <span aria-hidden="true">→</span></span>
      </a>`
    )
    .join('\n');

  const body = `
    ${pageHead({
      eyebrow: 'The Wiki',
      title: 'Characters & Lore',
      lead: 'Pick a section: characters, items, locations, systems, and more!!',
    })}
    <div class="wiki-tiles">${cards}</div>`;

  return layout(archive, {
    title: 'wiki',
    description: 'Characters, items, locations, and systems from the fics.',
    active: 'wiki',
    subnav: wikiSubnav(archive, 'home'),
    body,
  });
}

function renderWikiPage(archive, ctx) {
  const { ocs } = archive;
  const storyFilters = Object.entries(FIC_TAG_ALIASES)
    .map(([label, slug]) => {
      const fic = ctx.ficBySlug.get(slug);
      return fic ? { label, slug, title: fic.title } : null;
    })
    .filter(Boolean);
  const kindTextOf = (oc) => {
    const text = String(oc.kind || '').trim();
    const lower = text.toLowerCase();
    if (!text || lower === 'oc') return 'OC';
    if (lower === 'canon') return 'Canon';
    return text;
  };
  const kindOf = (oc) => {
    const lower = String(oc.kind || '').trim().toLowerCase();
    return lower === 'canon' || lower === 'oc' ? lower : 'other';
  };
  const creatorTextOf = (oc) => {
    const text = String(oc.creator || '').trim();
    const lower = text.toLowerCase();
    if (!text || lower === 'zay') return 'By Zay';
    if (lower === 'rue') return 'By Rue';
    if (lower === 'ruezay') return 'By RueZay';
    if (text === 'others') return 'By others';
    return text;
  };
  const creatorOf = (oc) => {
    const text = String(oc.creator || '').trim();
    const lower = text.toLowerCase();
    if (!text || lower === 'zay') return 'zay';
    if (lower === 'rue') return 'rue';
    if (lower === 'ruezay') return 'ruezay';
    if (text === 'others') return 'others';
    return 'other';
  };
  const creatorLabel = (creator) =>
    creator === 'others'
      ? 'by others'
      : creator === 'rue'
        ? 'by rue'
        : creator === 'ruezay'
          ? 'by ruezay'
          : 'by zay';
  const otherStories = [];
  ocs.forEach((oc) => {
    const story = String(oc.story || '').trim();
    if (!story || storyFilters.some((item) => item.slug === story)) return;
    if (otherStories.indexOf(story) === -1) otherStories.push(story);
  });
  otherStories.sort((a, b) => a.localeCompare(b));
  const storyFilterItems = storyFilters
    .map((item) => ({ value: item.slug, label: item.label, title: item.title }))
    .concat(
      otherStories.map((story) => {
        const fic = ctx.ficBySlug.get(story);
        const label = fic ? fic.title : story;
        return { value: story, label, title: label };
      })
    );
  const hasOtherKind = ocs.some((oc) => kindOf(oc) === 'other');
  const hasRueCreator = ocs.some((oc) => creatorOf(oc) === 'rue');
  const hasRueZayCreator = ocs.some((oc) => creatorOf(oc) === 'ruezay');
  const hasOtherCreator = ocs.some((oc) => creatorOf(oc) === 'other');

  const cards = ocs
    .map((oc) => {
      const fic = oc.story ? ctx.ficBySlug.get(oc.story) : null;
      const alias = storyFilters.find((item) => item.slug === oc.story);
      const kind = kindOf(oc);
      const creator = creatorOf(oc);
      const kindText = kindTextOf(oc);
      const creatorText = creatorTextOf(oc);
      const search = [
        oc.name,
        oc.role,
        oc.short,
        oc.pronouns,
        oc.age,
        ...(oc.tags || []),
        fic ? fic.title : oc.story || '',
        alias ? alias.label : '',
        kindText,
        kind === 'canon' ? 'canon' : kind === 'oc' ? 'oc original character' : '',
        creatorLabel(creator),
        creatorText,
      ]
        .join(' ')
        .toLowerCase();
      return `<a class="oc-card" href="${oc.href}"${
        oc.color ? ` style="--oc-color:${oc.color}"` : ''
      } data-wiki-card data-story="${esc(oc.story || '')}" data-kind="${kind}" data-creator="${creator}" data-search="${esc(
        search
      )}">
        <span class="oc-card-stripe" aria-hidden="true"></span>
        <span class="oc-card-portrait">${
          oc.portrait
            ? `<img src="${esc(oc.portrait)}" alt="portrait of ${esc(oc.name)}" loading="lazy">`
            : `<span class="cover-fallback">${esc(oc.name.slice(0, 1))}</span>`
        }</span>
        <span class="oc-card-body">
          ${oc.role ? `<span class="chip chip-role">${esc(oc.role)}</span>` : ''}
          <h2 class="oc-card-name">${esc(oc.name)}</h2>
          ${oc.short ? `<p class="oc-card-short">${esc(oc.short)}</p>` : ''}
          <span class="oc-card-meta">${
            fic
              ? `appears in <em>${esc(fic.title)}</em>`
              : oc.story
                ? `story: ${esc(oc.story)}`
                : 'wiki entry'
          }</span>
        </span>
      </a>`;
    })
    .join('\n');

  const filterGroup = (title, group, items) => `<div class="wiki-filter-group" role="group" aria-label="Filter by ${esc(
    title
  )}">
      <span class="wiki-filter-label">${esc(title)}</span>
      <div class="wiki-filter-row">
        <button type="button" class="filter-chip is-active" data-wiki-filter="${group}" data-wiki-value="" aria-pressed="true">all</button>
        ${items
          .map(
            (item) =>
              `<button type="button" class="filter-chip" data-wiki-filter="${group}" data-wiki-value="${esc(
                item.value
              )}" aria-pressed="false"${
                item.title ? ` title="${esc(item.title)}"` : ''
              }>${esc(item.label)}</button>`
          )
          .join('')}
      </div>
    </div>`;

  const tools = `
    <div class="wiki-tools" data-wiki-tools>
      <div class="wiki-search-box">
        <label class="wiki-search">
          <span class="wiki-search-label">search</span>
          <input class="wiki-search-input" type="search" placeholder="search characters…" data-wiki-search autocomplete="off" role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="wiki-search-suggest">
        </label>
        <ul class="wiki-search-suggest" id="wiki-search-suggest" data-wiki-suggest role="listbox" aria-label="Character suggestions" hidden></ul>
      </div>
      <button type="button" class="filter-chip wiki-filter-toggle" data-wiki-filter-toggle aria-expanded="false" aria-controls="wiki-filters">filters <span class="tag-count" data-wiki-filter-count hidden></span></button>
    </div>
    <div class="wiki-filters" id="wiki-filters" data-wiki-filters hidden>
      ${filterGroup('story', 'story', storyFilterItems)}
      ${filterGroup('type', 'kind', [
        { value: 'oc', label: 'oc' },
        { value: 'canon', label: 'canon' },
        ...(hasOtherKind ? [{ value: 'other', label: 'Others' }] : []),
      ])}
      ${filterGroup('creator', 'creator', [
        { value: 'zay', label: 'by zay' },
        ...(hasRueCreator ? [{ value: 'rue', label: 'by rue' }] : []),
        ...(hasRueZayCreator ? [{ value: 'ruezay', label: 'by ruezay' }] : []),
        { value: 'others', label: 'by others' },
        ...(hasOtherCreator ? [{ value: 'other', label: 'Others' }] : []),
      ])}
    </div>`;

  const body = `
    ${crumb([{ label: 'wiki', href: '/wiki/' }, { label: 'characters' }])}
    ${pageHead({
      eyebrow: 'The OC Wiki',
      title: 'Characters & Lore',
      lead: 'Check out Zay\'s super awesome OCs in here and tidbits about them!!',
    })}
    ${
      ocs.length
        ? `${tools}
    <div class="oc-grid" data-wiki-grid>${cards}</div>
    <p class="empty-note wiki-empty" data-wiki-empty hidden>no characters match that search or those filters.</p>`
        : `<p class="empty-note">no characters yet. add a <code>.md</code> file in <code>content/ocs/</code>.</p>`
    }`;

  return layout(archive, {
    title: 'characters',
    description: 'Original characters and lore from the fics.',
    active: 'wiki',
    subnav: wikiSubnav(archive, 'characters'),
    body,
  });
}

function renderOcGallery(oc) {
  const items = Array.isArray(oc.gallery) ? oc.gallery : [];
  if (!items.length) return '';
  const tiles = items
    .map((item, index) => {
      const tileCaption = item.postSlug ? item.tileCaption || '' : item.caption || '';
      return `<figure class="oc-gallery-item">
          <button type="button" class="oc-gallery-tile" data-gallery-open data-full="${esc(
            item.src
          )}" data-alt="${esc(item.alt)}"${item.title ? ` data-title="${esc(item.title)}"` : ''}${
            item.caption ? ` data-caption="${esc(item.caption)}"` : ''
          } aria-label="view gallery image ${index + 1} of ${items.length} full size">
            <img src="${esc(item.src)}" alt="${esc(item.alt)}" loading="lazy">
          </button>
          ${tileCaption ? `<figcaption class="oc-gallery-cap">${esc(tileCaption)}</figcaption>` : ''}
        </figure>`;
    })
    .join('');
  return `<section class="oc-gallery" aria-labelledby="oc-gallery-title">
          <h2 class="oc-gallery-title" id="oc-gallery-title">gallery <span class="section-count">${items.length}</span></h2>
          <div class="oc-gallery-grid" data-gallery>${tiles}</div>
        </section>`;
}

function renderOcMoves(kind, rows) {
  const items = (Array.isArray(rows) ? rows : []).filter(
    (row) => row && (row.type || row.image || row.name || row.element || row.description)
  );
  if (!items.length) return '';
  const heading = kind === 'gimmicks' ? 'Gimmicks' : 'Hissatsu';
  const body = items
    .map((row) => {
      const typeIcon = moveTypeIcon(kind, row.type);
      const typeLabel = moveTypeLabel(kind, row.type);
      const elIcon = row.element ? optionIcon('element', row.element) : '';
      const photo = row.image
        ? `<button type="button" class="oc-move-photo" data-gallery-open data-full="${esc(
            row.image
          )}" data-alt="${esc(row.name || typeLabel || heading)}" aria-label="view ${esc(
            row.name || heading
          )} photo full size"><img src="${esc(row.image)}" alt="" loading="lazy"></button>`
        : '<span class="oc-move-none">—</span>';
      return `<tr>
          <td data-label="type">${
            typeLabel
              ? typeIcon
                ? `<span class="oc-move-type"><img src="${esc(typeIcon)}" alt=""><span class="oc-move-type-label">${esc(
                    typeLabel
                  )}</span></span>`
                : `<span class="oc-move-type-label">${esc(typeLabel)}</span>`
              : '<span class="oc-move-none">—</span>'
          }</td>
          <td data-label="photo">${photo}</td>
          <td data-label="name">${row.name ? esc(row.name) : '<span class="oc-move-none">—</span>'}</td>
          <td data-label="element">${
            row.element
              ? elIcon
                ? `<span class="fact-icon"><img src="${esc(elIcon)}" alt=""><span>${esc(
                    row.element
                  )}</span></span>`
                : esc(row.element)
              : '<span class="oc-move-none">—</span>'
          }</td>
          <td data-label="description" class="oc-move-desc">${
            row.description ? esc(row.description) : '<span class="oc-move-none">—</span>'
          }</td>
        </tr>`;
    })
    .join('\n');
  return `<section class="oc-moves oc-moves--${kind}" aria-labelledby="oc-moves-${kind}-title">
          <h2 class="oc-gallery-title" id="oc-moves-${kind}-title">${heading} <span class="section-count">${items.length}</span></h2>
          <div class="oc-moves-wrap">
            <table class="oc-moves-table">
              <thead><tr><th>type</th><th>photo</th><th>name</th><th>element</th><th>description</th></tr></thead>
              <tbody>${body}</tbody>
            </table>
          </div>
        </section>`;
}

function renderOcPage(archive, oc, ctx) {
  const fic = oc.story ? ctx.ficBySlug.get(oc.story) : null;

  const facts = [];
  if (oc.pronouns) facts.push(['pronouns', esc(oc.pronouns)]);
  if (oc.age) facts.push(['age', esc(oc.age)]);
  const kindLower = String(oc.kind || '').trim().toLowerCase();
  if (oc.kind && kindLower !== 'oc' && kindLower !== 'canon') {
    facts.push(['type', esc(String(oc.kind).trim())]);
  }
  const creatorText = String(oc.creator || '').trim();
  const creatorLower = creatorText.toLowerCase();
  const showCreator = !!(creatorText && creatorLower !== 'zay' && creatorText !== 'others');
  const creatorShown =
    creatorLower === 'rue' ? 'Rue' : creatorLower === 'ruezay' ? 'RueZay' : creatorText;
  if (oc.story) {
    facts.push([
      'story',
      fic
        ? `<a class="text-link" href="${fic.href}">${esc(fic.title)}</a>`
        : esc(oc.story),
    ]);
  }
  const iconFields = { gender: 'gender', position: 'position', element: 'element', year: 'year' };
  for (const field of OC_FIELDS) {
    if (!oc.fields || !oc.fields[field.key]) continue;
    const value = oc.fields[field.key];
    const icon = iconFields[field.key] ? optionIcon(iconFields[field.key], value) : '';
    const content = icon
      ? `<span class="fact-icon"><img src="${esc(icon)}" alt=""><span>${esc(value)}</span></span>`
      : esc(value);
    facts.push([field.label, content]);
  }

  const toc =
    oc.headings.length >= 2
      ? `<nav class="toc" aria-label="Contents">
      <p class="toc-title">contents</p>
      <ol>${oc.headings
        .map(
          (heading) =>
            `<li class="toc-l${heading.level}"><a href="#${heading.id}">${esc(heading.text)}</a></li>`
        )
        .join('')}</ol>
    </nav>`
      : '';

  const artThumbs = (oc.art || [])
    .filter((post) => post.image)
    .map(
      (post) =>
        `<a class="infobox-art" href="/fanart/" title="${esc(post.title || 'fanart')}"><img src="${esc(
          post.image
        )}" alt="${esc(post.alt || post.title || `fanart of ${oc.name}`)}" loading="lazy"></a>`
    )
    .join('');

  const body = `
    ${crumb([{ label: 'wiki', href: '/wiki/' }, { label: oc.name }])}
    <div class="oc-layout">
      <article class="oc-article">
        <header class="oc-head">
          <p class="eyebrow">wiki entry</p>
          <h1 class="page-title oc-name">${esc(oc.name)}</h1>
          ${oc.short ? `<p class="oc-short">${esc(oc.short)}</p>` : ''}
          ${
            oc.tags.length
              ? `<div class="tags">${oc.tags
                  .map((tag) => `<span class="tag tag-static">#${esc(tag)}</span>`)
                  .join('')}</div>`
              : ''
          }
        </header>
        ${toc}
        <div class="prose prose--wiki">${oc.html}</div>
        ${renderOcMoves('hissatsu', oc.hissatsu)}
        ${renderOcMoves('gimmicks', oc.gimmicks)}
        ${renderOcGallery(oc)}
        ${
          oc.backlinks && oc.backlinks.length
            ? `<footer class="backlinks">
          <h2 class="backlinks-title">also mentioned in</h2>
          <div class="chip-row">${oc.backlinks
            .map((other) => `<a class="chip chip-link" href="${other.href}">${esc(other.name)}</a>`)
            .join('')}</div>
        </footer>`
            : ''
        }
      </article>

      <div class="oc-aside">
        <aside class="infobox"${oc.color ? ` style="--oc-color:${oc.color}"` : ''} aria-label="Quick facts">
          <div class="infobox-portrait">${
            oc.portrait
              ? `<img src="${esc(oc.portrait)}" alt="portrait of ${esc(oc.name)}">`
              : `<span class="cover-fallback">${esc(oc.name)}</span>`
          }</div>
          <div class="infobox-body">
            <h2 class="infobox-name">${esc(oc.name)}</h2>
            ${oc.role ? `<p class="infobox-role">${esc(oc.role)}</p>` : ''}
            ${oc.artist ? `<p class="infobox-artist">art by <span>${esc(oc.artist)}</span></p>` : ''}
            ${showCreator ? `<p class="infobox-creator">created by <span>${esc(creatorShown)}</span></p>` : ''}
            <dl class="facts">
              ${facts
                .map(([key, value]) => `<div class="fact"><dt>${key}</dt><dd>${value}</dd></div>`)
                .join('')}
            </dl>
            ${
              artThumbs
                ? `<div class="infobox-block">
              <h3 class="infobox-label">fanart</h3>
              <div class="infobox-art-grid">${artThumbs}</div>
            </div>`
                : ''
            }
          </div>
        </aside>
      </div>
    </div>`;

  return layout(archive, {
    title: oc.name,
    description: oc.short || `${oc.name} — OC wiki entry.`,
    active: 'wiki',
    body,
  });
}

function renderMiscListPage(archive, cat, ctx) {
  const items = cat.items || [];
  const storyFilters = Object.entries(FIC_TAG_ALIASES)
    .map(([label, slug]) => {
      const fic = ctx.ficBySlug.get(slug);
      return fic ? { label, slug, title: fic.title } : null;
    })
    .filter(Boolean);
  const otherSources = [];
  items.forEach((page) => {
    const source = String(page.source || '').trim();
    if (!source || storyFilters.some((filter) => filter.slug === source)) return;
    if (otherSources.indexOf(source) === -1) otherSources.push(source);
  });
  otherSources.sort((a, b) => a.localeCompare(b));
  const sourceFilterItems = storyFilters
    .map((item) => ({ value: item.slug, label: item.label, title: item.title }))
    .concat(
      otherSources.map((source) => {
        const fic = ctx.ficBySlug.get(source);
        const label = fic ? fic.title : source;
        return { value: source, label, title: label };
      })
    );

  const cards = items
    .map((page) => {
      const fic = page.source ? ctx.ficBySlug.get(page.source) : null;
      const sourceText = fic ? fic.title : page.source || '';
      const search = [page.name, page.short, page.category, ...(page.tags || []), sourceText]
        .join(' ')
        .toLowerCase();
      return `<a class="oc-card" href="${page.href}"${
        page.color ? ` style="--oc-color:${page.color}"` : ''
      } data-wiki-card data-source="${esc(page.source || '')}" data-search="${esc(search)}">
        <span class="oc-card-stripe" aria-hidden="true"></span>
        <span class="oc-card-portrait">${
          page.image
            ? `<img src="${esc(page.image)}" alt="${esc(page.name)}" loading="lazy">`
            : `<span class="cover-fallback">${esc(page.name.slice(0, 1))}</span>`
        }</span>
        <span class="oc-card-body">
          <span class="chip chip-role">${esc(page.category)}</span>
          <h2 class="oc-card-name">${esc(page.name)}</h2>
          ${page.short ? `<p class="oc-card-short">${esc(page.short)}</p>` : ''}
          <span class="oc-card-meta">${
            sourceText ? `source: <em>${esc(sourceText)}</em>` : 'wiki entry'
          } <span class="oc-card-go" aria-hidden="true">→</span></span>
        </span>
      </a>`;
    })
    .join('\n');

  const tools = `
    <div class="wiki-tools" data-wiki-tools>
      <div class="wiki-search-box">
        <label class="wiki-search">
          <span class="wiki-search-label">search</span>
          <input class="wiki-search-input" type="search" placeholder="search ${esc(
            cat.label.toLowerCase()
          )}…" data-wiki-search autocomplete="off" role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="wiki-search-suggest">
        </label>
        <ul class="wiki-search-suggest" id="wiki-search-suggest" data-wiki-suggest role="listbox" aria-label="Search suggestions" hidden></ul>
      </div>
      <button type="button" class="filter-chip wiki-filter-toggle" data-wiki-filter-toggle aria-expanded="false" aria-controls="wiki-filters">filters <span class="tag-count" data-wiki-filter-count hidden></span></button>
    </div>
    <div class="wiki-filters" id="wiki-filters" data-wiki-filters hidden>
      <div class="wiki-filter-group" role="group" aria-label="Filter by source">
        <span class="wiki-filter-label">source</span>
        <div class="wiki-filter-row">
          <button type="button" class="filter-chip is-active" data-wiki-filter="source" data-wiki-value="" aria-pressed="true">all</button>
          ${sourceFilterItems
            .map(
              (item) =>
                `<button type="button" class="filter-chip" data-wiki-filter="source" data-wiki-value="${esc(
                  item.value
                )}" aria-pressed="false"${
                  item.title ? ` title="${esc(item.title)}"` : ''
                }>${esc(item.label)}</button>`
            )
            .join('')}
        </div>
      </div>
    </div>`;

  const body = `
    ${crumb([{ label: 'wiki', href: '/wiki/' }, { label: cat.label.toLowerCase() }])}
    ${pageHead({
      eyebrow: 'The Wiki',
      title: cat.label,
      lead: cat.blurb || `Misc wiki pages filed under ${cat.label}.`,
    })}
    ${
      items.length
        ? `${tools}
    <div class="oc-grid" data-wiki-grid>${cards}</div>
    <p class="empty-note wiki-empty" data-wiki-empty hidden>no pages match that search or filter.</p>`
        : `<p class="empty-note">no pages in this section yet. add a <code>.md</code> file in <code>content/misc/</code> or use the <a class="text-link" href="/compose/">compose form</a>.</p>`
    }`;

  return layout(archive, {
    title: cat.label.toLowerCase(),
    description: cat.blurb || `Misc wiki pages in ${cat.label}.`,
    active: 'wiki',
    subnav: wikiSubnav(archive, cat.id),
    body,
  });
}

function renderMiscPage(archive, page, ctx) {
  const cat = (archive.miscCats || []).find((item) => item.id === page.catSlug);
  const fic = page.source ? ctx.ficBySlug.get(page.source) : null;
  const facts = [];
  facts.push(['category', `<a class="text-link" href="${page.listHref}">${esc(page.category)}</a>`]);
  if (page.source) {
    facts.push([
      'source',
      fic ? `<a class="text-link" href="${fic.href}">${esc(fic.title)}</a>` : esc(page.source),
    ]);
  }

  const toc =
    page.headings.length >= 2
      ? `<nav class="toc" aria-label="Contents">
      <p class="toc-title">contents</p>
      <ol>${page.headings
        .map(
          (heading) =>
            `<li class="toc-l${heading.level}"><a href="#${heading.id}">${esc(heading.text)}</a></li>`
        )
        .join('')}</ol>
    </nav>`
      : '';

  const body = `
    ${crumb([
      { label: 'wiki', href: '/wiki/' },
      { label: (cat ? cat.label : page.category).toLowerCase(), href: page.listHref },
      { label: page.name },
    ])}
    <div class="oc-layout">
      <article class="oc-article">
        <header class="oc-head">
          <p class="eyebrow">wiki entry</p>
          <h1 class="page-title oc-name">${esc(page.name)}</h1>
          ${page.short ? `<p class="oc-short">${esc(page.short)}</p>` : ''}
          ${
            page.tags.length
              ? `<div class="tags">${page.tags
                  .map((tag) => `<span class="tag tag-static">#${esc(tag)}</span>`)
                  .join('')}</div>`
              : ''
          }
        </header>
        ${toc}
        <div class="prose prose--wiki">${page.html}</div>
        ${renderOcGallery(page)}
        ${
          page.backlinks && page.backlinks.length
            ? `<footer class="backlinks">
          <h2 class="backlinks-title">also mentioned in</h2>
          <div class="chip-row">${page.backlinks
            .map((other) => `<a class="chip chip-link" href="${other.href}">${esc(other.name)}</a>`)
            .join('')}</div>
        </footer>`
            : ''
        }
      </article>

      <div class="oc-aside">
        <aside class="infobox"${page.color ? ` style="--oc-color:${page.color}"` : ''} aria-label="Quick facts">
          <div class="infobox-portrait">${
            page.image
              ? `<img src="${esc(page.image)}" alt="${esc(page.name)}">`
              : `<span class="cover-fallback">${esc(page.name)}</span>`
          }</div>
          <div class="infobox-body">
            <h2 class="infobox-name">${esc(page.name)}</h2>
            <p class="infobox-role">${esc(page.category)}</p>
            <dl class="facts">
              ${facts
                .map(([key, value]) => `<div class="fact"><dt>${key}</dt><dd>${value}</dd></div>`)
                .join('')}
            </dl>
          </div>
        </aside>
      </div>
    </div>`;

  return layout(archive, {
    title: page.name,
    description: page.short || `${page.name} — wiki entry.`,
    active: 'wiki',
    subnav: wikiSubnav(archive, page.catSlug),
    body,
  });
}

/* ---------- teams & formations ---------- */

function optionIcon(group, value) {
  const opt = pickerOptionFor(group, value);
  return opt && opt.icon ? opt.icon : '';
}

function teamRefHtml(ref) {
  if (!ref || !ref.name) return '';
  const label = esc(ref.name);
  return ref.href ? `<a class="text-link" href="${ref.href}">${label}</a>` : label;
}

function teamStars(count) {
  const n = Math.max(0, Math.min(5, Math.round(Number(count) || 0)));
  if (!n) return '<span class="team-cell-empty">—</span>';
  return `<span class="team-stars" title="${n} of 5 stars" aria-label="${n} of 5 stars">${'★'.repeat(n)}${'☆'.repeat(5 - n)}</span>`;
}

function teamCellHtml(group, value) {
  if (!value) return '<span class="team-cell-empty">—</span>';
  const icon = optionIcon(group, value);
  if (icon) {
    return `<span class="team-cell team-cell--icon" title="${esc(value)}"><img src="${esc(icon)}" alt="${esc(value)}"></span>`;
  }
  return `<span class="team-cell"><span>${esc(value)}</span></span>`;
}

function teamPortraitHtml(team, className) {
  if (team.logo) {
    return `<img class="${className}" src="${esc(team.logo)}" alt="${esc(team.name)} logo" loading="lazy">`;
  }
  return `<span class="${className} ${className}--fallback" aria-hidden="true">${esc(String(team.name || '?').slice(0, 1).toUpperCase())}</span>`;
}

function teamIsCaptain(member, captain) {
  if (!member || !captain || !captain.name) return false;
  if (captain.oc && member.oc) return captain.oc === member.oc;
  return String(member.name || '').trim().toLowerCase() === String(captain.name || '').trim().toLowerCase();
}

// Default member order: FW -> MF -> DF -> GK -> Coach -> Manager, then other values.
const TEAM_POSITION_RANK = {
  fw: 0,
  forward: 0,
  mf: 1,
  midfielder: 1,
  df: 2,
  defender: 2,
  gk: 3,
  goalkeeper: 3,
  coach: 4,
  manager: 5,
};

function teamMemberNumber(member) {
  const text = String(member && member.number ? member.number : '').trim();
  if (!/^\d+$/.test(text)) return null;
  return Number(text);
}

function teamPositionRank(member) {
  const position = String(member && member.position ? member.position : '').trim().toLowerCase();
  if (!position) return 99;
  return Object.prototype.hasOwnProperty.call(TEAM_POSITION_RANK, position) ? TEAM_POSITION_RANK[position] : 50;
}

function sortTeamMembers(members) {
  return members
    .map((member, index) => ({ member, index }))
    .sort((a, b) => {
      const diff = teamPositionRank(a.member) - teamPositionRank(b.member);
      if (diff) return diff;
      const aNum = teamMemberNumber(a.member);
      const bNum = teamMemberNumber(b.member);
      if (aNum !== null && bNum === null) return -1;
      if (aNum === null && bNum !== null) return 1;
      if (aNum !== null && bNum !== null && aNum !== bNum) return aNum - bNum;
      const byName = String(a.member.name || '').localeCompare(String(b.member.name || ''), undefined, { sensitivity: 'base' });
      return byName || a.index - b.index;
    })
    .map((item) => item.member);
}

function teamSortHeader(label, key, type, defaultSort, defaultDir) {
  const active = key === defaultSort;
  const aria = active ? (defaultDir === 'desc' ? 'descending' : 'ascending') : 'none';
  return `<th scope="col" aria-sort="${aria}"><button type="button" class="team-sort-btn" data-sort-key="${key}" data-sort-type="${type}" data-sort-field="${key}">${label}</button></th>`;
}

function renderTeamMemberTable(team) {
  if (!team.members.length) return '';
  const rows = sortTeamMembers(team.members)
    .map((member) => {
      const num = member.number ? esc(member.number) : '<span class="team-cell-empty">—</span>';
      const portrait = member.image
        ? `<img class="team-table-face" src="${esc(member.image)}" alt="portrait of ${esc(member.name)}" loading="lazy">`
        : `<span class="team-table-face team-table-face--fallback" aria-hidden="true">${esc(String(member.name || '?').slice(0, 1).toUpperCase())}</span>`;
      const isCap = teamIsCaptain(member, team.captain);
      const name = member.href
        ? `<a class="text-link" href="${esc(member.href)}">${esc(member.name)}</a>`
        : esc(member.name);
      const star = isCap ? ' <span class="fm-star" aria-label="captain" title="captain">★</span>' : '';
      return `<tr>
          <td class="team-table-num" data-sort-value="${esc(member.number || '')}">${num}</td>
          <td class="team-table-player">${portrait}</td>
          <td class="team-table-name" data-sort-value="${esc(member.name || '')}">${name}${star}</td>
          <td data-sort-value="${esc(member.position || '')}">${teamCellHtml('position', member.position)}</td>
          <td data-sort-value="${esc(member.element || '')}">${teamCellHtml('element', member.element)}</td>
          <td data-sort-value="${esc(member.gender || '')}">${teamCellHtml('gender', member.gender)}</td>
          <td data-sort-value="${esc(member.year || '')}">${teamCellHtml('year', member.year)}</td>
        </tr>`;
    })
    .join('');
  return `<div class="team-block">
      <h3 class="infobox-label">members</h3>
      <div class="team-table-wrap" data-gallery>
        <table class="team-table team-table--members" data-sortable data-default-sort="position">
          <thead><tr>${teamSortHeader('№', 'number', 'number', 'position', 'asc')}<th scope="col">player</th>${teamSortHeader('name', 'name', 'text', 'position', 'asc')}${teamSortHeader('position', 'position', 'position', 'position', 'asc')}${teamSortHeader('element', 'element', 'element', 'position', 'asc')}${teamSortHeader('gender', 'gender', 'gender', 'position', 'asc')}${teamSortHeader('year', 'year', 'text', 'position', 'asc')}</tr></thead>
          <tbody>${rows}</tbody>
        </table>
      </div>
    </div>`;
}

function renderTeamFormationTable(team) {
  if (!team.formations.length) return '';
  const rows = team.formations
    .map((f) => {
      const preview = f.image
        ? `<button type="button" class="team-table-shot" data-gallery-open data-full="${esc(f.image)}" data-alt="${esc(
            team.name
          )} formation ${esc(f.title)}" aria-label="view formation picture full size"><img src="${esc(f.image)}" alt="${esc(
            f.title
          )} formation picture" loading="lazy"></button>`
        : f.rows
          ? `<div class="team-pitch-mini team-pitch-mini--table" aria-hidden="true">${f.rows
              .map((row) => `<div class="team-pitch-mini-row">${row.map((slot) => `<span>${esc(slot)}</span>`).join('')}</div>`)
              .join('')}</div>`
          : '<span class="team-cell-empty">—</span>';
      return `<tr>
          <td class="team-table-preview">${preview}</td>
          <td class="team-table-name" data-sort-value="${esc(f.title || '')}"><strong>${esc(f.title)}</strong></td>
          <td data-sort-value="${esc(f.shape || '')}">${f.shape ? `<span class="team-shape-tag">${esc(f.shape)}</span>` : '<span class="team-cell-empty">—</span>'}</td>
          <td class="team-table-stars" data-sort-value="${esc(String(f.of || 0))}">${teamStars(f.of)}</td>
          <td class="team-table-stars" data-sort-value="${esc(String(f.df || 0))}">${teamStars(f.df)}</td>
          <td class="team-table-desc" data-sort-value="${esc(f.description || '')}">${f.description ? esc(f.description) : '<span class="team-cell-empty">—</span>'}</td>
        </tr>`;
    })
    .join('');
  return `<div class="team-block">
      <h3 class="infobox-label">formations</h3>
      <div class="team-table-wrap" data-gallery>
        <table class="team-table team-table--formations" data-sortable>
          <thead><tr><th scope="col">preview</th>${teamSortHeader('name', 'name', 'text', '', 'asc')}${teamSortHeader('layout', 'layout', 'text', '', 'asc')}${teamSortHeader('OF', 'of', 'stars', '', 'asc')}${teamSortHeader('DF', 'df', 'stars', '', 'asc')}${teamSortHeader('game description', 'description', 'text', '', 'asc')}</tr></thead>
          <tbody>${rows}</tbody>
        </table>
      </div>
    </div>`;
}

function renderTeamTacticTable(team) {
  const items =
    Array.isArray(team.tacticItems) && team.tacticItems.length
      ? team.tacticItems
      : team.tactics
        ? [{ name: team.tactics, description: '', image: '' }]
        : [];
  if (!items.length) return '';
  const hasImages = items.some((item) => item.image);
  const rows = items
    .map(
      (item) => `<tr>
          ${
            hasImages
              ? `<td class="team-table-preview">${
                  item.image
                    ? `<button type="button" class="team-table-shot" data-gallery-open data-full="${esc(
                        item.image
                      )}" data-alt="${esc(item.name || 'tactic')} tactic picture" aria-label="view tactic picture full size"><img src="${esc(
                        item.image
                      )}" alt="${esc(item.name || 'tactic')} tactic picture" loading="lazy"></button>`
                    : ''
                }</td>`
              : ''
          }
          <td class="team-table-name" data-sort-value="${esc(item.name || '')}"><strong>${item.name ? esc(item.name) : '<span class="team-cell-empty">—</span>'}</strong></td>
          <td class="team-table-desc" data-sort-value="${esc(item.description || '')}">${item.description ? esc(item.description) : '<span class="team-cell-empty">—</span>'}</td>
        </tr>`
    )
    .join('');
  return `<div class="team-block">
      <h3 class="infobox-label">tactics</h3>
      <div class="team-table-wrap" data-gallery>
        <table class="team-table team-table--tactics" data-sortable>
          <thead><tr>${hasImages ? '<th scope="col">preview</th>' : ''}${teamSortHeader('name', 'name', 'text', '', 'asc')}${teamSortHeader('description', 'description', 'text', '', 'asc')}</tr></thead>
          <tbody>${rows}</tbody>
        </table>
      </div>
    </div>`;
}

function renderTeamsPage(archive, ctx) {
  const teams = archive.teams || [];
  const storyFilters = Object.entries(FIC_TAG_ALIASES)
    .map(([label, slug]) => {
      const fic = ctx.ficBySlug.get(slug);
      return fic ? { label, slug, title: fic.title } : null;
    })
    .filter(Boolean);
  const cards = teams
    .map((team) => {
      const fic = team.story ? ctx.ficBySlug.get(team.story) : null;
      const alias = storyFilters.find((item) => item.slug === team.story);
      const storyTitle = fic ? fic.title : team.story || '';
      const search = [
        team.name,
        storyTitle,
        team.story || '',
        alias ? alias.label : '',
        team.tactics || '',
        ...(team.tacticItems || []).map((item) => item.name || ''),
        ...team.members.map((member) => member.name || ''),
        team.coach && team.coach.name ? team.coach.name : '',
        'football team club',
      ]
        .join(' ')
        .toLowerCase();
      return `<a class="oc-card team-index-card" href="${esc(team.href)}" data-wiki-card data-story="${esc(
        team.story || ''
      )}" data-search="${esc(search)}">
        <span class="oc-card-stripe" aria-hidden="true"></span>
        <span class="oc-card-portrait oc-card-portrait--team">${teamPortraitHtml(team, 'team-index-logo')}</span>
        <span class="oc-card-body">
          ${storyTitle ? `<span class="chip chip-role">${esc(storyTitle)}</span>` : ''}
          <h2 class="oc-card-name">${esc(team.name)}</h2>
          <span class="oc-card-meta">${
            storyTitle ? `appears in <em>${esc(storyTitle)}</em>` : 'football team'
          }</span>
        </span>
      </a>`;
    })
    .join('\n');

  const storyChips = storyFilters
    .map(
      (item) =>
        `<button type="button" class="filter-chip" data-wiki-filter="story" data-wiki-value="${esc(
          item.slug
        )}" aria-pressed="false" title="${esc(item.title)}">${esc(item.label)}</button>`
    )
    .join('');

  const tools = `
    <div class="wiki-tools" data-wiki-tools>
      <div class="wiki-search-box">
        <label class="wiki-search">
          <span class="wiki-search-label">search</span>
          <input class="wiki-search-input" type="search" placeholder="search teams…" data-wiki-search autocomplete="off" role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="team-search-suggest">
        </label>
        <ul class="wiki-search-suggest" id="team-search-suggest" data-wiki-suggest role="listbox" aria-label="Team suggestions" hidden></ul>
      </div>
      <button type="button" class="filter-chip wiki-filter-toggle" data-wiki-filter-toggle aria-expanded="false" aria-controls="team-filters">filters <span class="tag-count" data-wiki-filter-count hidden></span></button>
    </div>
    <div class="wiki-filters" id="team-filters" data-wiki-filters hidden>
      <div class="wiki-filter-group" role="group" aria-label="Filter by story">
        <span class="wiki-filter-label">story</span>
        <div class="wiki-filter-row">
          <button type="button" class="filter-chip is-active" data-wiki-filter="story" data-wiki-value="" aria-pressed="true">all</button>
          ${storyChips}
        </div>
      </div>
    </div>`;

  const body = `
    ${pageHead({
      eyebrow: 'The Teams',
      title: 'Teams & Clubs',
      lead: 'Football teams from the stories: their coaches, captains, members, formations, tactics, and kits.',
    })}
    ${
      teams.length
        ? `${tools}
    <div class="oc-grid team-index-grid" data-wiki-grid>${cards}</div>
    <p class="empty-note wiki-empty" data-wiki-empty hidden>no teams match that search or those filters.</p>`
        : `<p class="empty-note">no teams yet. add one in the <a class="text-link" href="/compose/">compose page</a> under <strong>team</strong>.</p>`
    }`;

  return layout(archive, {
    title: 'teams',
    description: 'Football teams from the stories.',
    active: 'teams',
    body,
  });
}

function renderTeamPage(archive, team, ctx) {
  const fic = team.story ? ctx.ficBySlug.get(team.story) : null;
  const storyHtml = team.story
    ? fic
      ? `<a class="text-link" href="${esc(fic.href)}">${esc(fic.title)}</a>`
      : esc(team.story)
    : '';
  const facts = [];
  if (storyHtml) facts.push(`<div class="fact"><dt>story</dt><dd>${storyHtml}</dd></div>`);
  if (team.coach && team.coach.name) facts.push(`<div class="fact"><dt>coach</dt><dd>${teamRefHtml(team.coach)}</dd></div>`);
  if (team.captain && team.captain.name) {
    facts.push(`<div class="fact"><dt>captain</dt><dd>${teamRefHtml(team.captain)} <span class="fm-star" aria-label="captain">★</span></dd></div>`);
  }
  const detailsHtml = team.detailsHtml
    ? `<div class="team-block team-details"><div class="prose prose--wiki">${team.detailsHtml}</div></div>`
    : '';
  const kit = team.kit.length
    ? `<div class="team-block">
        <h3 class="infobox-label">kit / uniform</h3>
        <div class="team-kit-grid" data-gallery>${team.kit
          .map(
            (src, index) =>
              `<button type="button" class="oc-gallery-tile" data-gallery-open data-full="${esc(src)}" data-alt="${esc(
                team.name
              )} kit photo ${index + 1}" aria-label="view kit photo ${index + 1} of ${team.kit.length} full size"><img src="${esc(src)}" alt="${esc(
                team.name
              )} kit photo ${index + 1}" loading="lazy"></button>`
          )
          .join('')}</div>
      </div>`
    : '';
  const body = `
    ${crumb([{ label: 'teams', href: '/teams/' }, { label: team.name }])}
    <div class="team-layout">
      <article class="team-card team-page-card">
        <header class="team-card-head team-page-head">
          ${team.logo ? `<img class="team-page-logo" src="${esc(team.logo)}" alt="${esc(team.name)} logo">` : ''}
          <h1 class="team-name team-page-name">${esc(team.name)}</h1>
        </header>
        ${detailsHtml}
        ${renderTeamMemberTable(team)}
        ${renderTeamFormationTable(team)}
        ${renderTeamTacticTable(team)}
        ${kit}
      </article>
      <aside class="team-aside" aria-label="Team facts">
        <div class="team-side">
          ${team.logo ? `<div class="team-side-logo"><img src="${esc(team.logo)}" alt="${esc(team.name)} logo"></div>` : ''}
          <div class="team-side-body">
            <p class="eyebrow">team</p>
            <h2 class="team-side-name">${esc(team.name)}</h2>
            ${facts.length ? `<dl class="facts team-facts">${facts.join('')}</dl>` : ''}
          </div>
        </div>
      </aside>
    </div>`;
  return layout(archive, {
    title: team.name,
    description: `${team.name} — football team${fic ? ` from ${fic.title}` : ''}.`,
    active: 'teams',
    body,
    scripts: ['/assets/team-sort.js'],
  });
}

function ocsJsonForClient(archive) {
  return JSON.stringify(
    (archive.ocs || []).map((oc) => ({
      slug: oc.slug,
      name: oc.name,
      portrait: oc.portrait || '',
      position: oc.fields ? oc.fields.position || '' : '',
      element: oc.fields ? oc.fields.element || '' : '',
      href: oc.href,
    }))
  ).replace(/</g, '\\u003c');
}

function renderFormationsPage(archive) {
  const clientData = JSON.stringify({
    shapes: FORMATION_SHAPES,
    positions: PICKER_OPTIONS.position,
    elements: PICKER_OPTIONS.element,
    ocs: (archive.ocs || []).map((oc) => ({
      slug: oc.slug,
      name: oc.name,
      portrait: oc.portrait || '',
      position: oc.fields ? oc.fields.position || '' : '',
      element: oc.fields ? oc.fields.element || '' : '',
      href: oc.href,
    })),
  }).replace(/</g, '\\u003c');

  const body = `
    ${pageHead({
      eyebrow: 'The Formation Board',
      title: 'Formations',
      lead: 'Build a line-up on the pitch, then download it as a picture.',
    })}
    <section class="fm-builder" data-fm-builder aria-label="Formation builder">
      <div class="fm-builder-head">
        <p class="eyebrow">formation maker</p>
        <h2 class="section-title">build a formation</h2>
        <p class="fm-builder-lead">Pick a formation, fill the slots with wiki characters or your own photos and names, then choose a captain, reserves, a coach, and up to three supports. Supports show beside the manager in the preview and the picture. Press <strong>download image</strong> to save the board as a PNG photo on your device.</p>
      </div>
      <div class="fm-builder-layout">
        <div class="fm-builder-controls" data-fm-controls>
          <p class="compose-hint">loading the builder…</p>
        </div>
        <div class="fm-builder-preview">
          <h3 class="fm-preview-title">preview</h3>
          <div data-fm-preview></div>
        </div>
        <div class="fm-history" data-fm-history hidden>
          <div class="fm-history-head">
            <h3 class="fm-history-title">formation history <span class="compose-opt">(last 3, saved in this browser only)</span></h3>
            <button type="button" class="link-btn" data-fm-history-clear>clear formation history</button>
          </div>
          <ul class="fm-history-list" data-fm-history-list></ul>
        </div>
        <div class="fm-builder-actions">
          <button type="button" class="btn btn-ghost" data-fm-download>download image</button>
          <p class="compose-hint" data-fm-msg role="status" aria-live="polite"></p>
        </div>
      </div>
    </section>
    <script type="application/json" id="formations-data">${clientData}</script>`;

  return layout(archive, {
    title: 'formations',
    description: 'Build and view football formations.',
    active: 'formations',
    body,
    wide: true,
    scripts: ['/assets/pickers.js', '/assets/formations.js'],
  });
}

/* ---------- relationship chart ---------- */

// Tabs under the top bar for the extras section. The top-bar "extras"
// button stays active on all of them.
function extrasSubnav(activeId) {
  const link = (id, href, label) =>
    `<a class="story-btn${activeId === id ? ' is-active' : ''}" href="${href}"${
      activeId === id ? ' aria-current="page"' : ''
    }>${label}</a>`;
  return `<nav class="story-divider extras-subnav" aria-label="Extras sections">
    <div class="story-divider-inner">
      <div class="wiki-subnav-links">${link('home', '/extras/', 'all tools')}${link(
        'chart-edit',
        '/chart/edit/',
        'chart maker'
      )}${link('tiers', '/tierlist/', 'tier list')}${link('chat', '/chart/chat/', 'chat maker')}</div>
    </div>
  </nav>`;
}

function renderExtrasHome(archive) {
  const tiles = [
    {
      href: '/chart/edit/',
      label: 'Chart maker',
      badge: 'CM',
      blurb: 'Pick characters from the wiki, drag them into place, group them, and draw labeled arrows. Download the chart as an image.',
    },
    {
      href: '/tierlist/',
      label: 'Tier list',
      badge: 'TL',
      blurb: 'Drag and drop wiki characters into tiers, rename the tiers, recolor them, and save the list as an image.',
    },
    {
      href: '/chart/chat/',
      label: 'Chat maker',
      badge: 'CH',
      blurb: 'Build a fake iMessage chat with wiki characters or your own photos, then download the phone screen as a PNG.',
    },
  ];
  const cards = tiles
    .map(
      (tile) => `<a class="wiki-tile" href="${tile.href}">
        <span class="wiki-tile-badge" aria-hidden="true">${esc(tile.badge)}</span>
        <span class="wiki-tile-title">${esc(tile.label)}</span>
        <span class="wiki-tile-blurb">${esc(tile.blurb)}</span>
        <span class="wiki-tile-go" aria-hidden="true">open tool <span aria-hidden="true">→</span></span>
      </a>`
    )
    .join('\n');

  const body = `
    ${pageHead({
      eyebrow: 'Extras',
      title: 'Extras',
      lead: 'Pick a tool: chart maker, tier list, or chat maker!!',
    })}
    <div class="wiki-tiles">${cards}</div>`;

  return layout(archive, {
    title: 'extras',
    description: 'Chart maker, tier list, and chat maker.',
    active: 'extras',
    subnav: extrasSubnav('home'),
    body,
  });
}

function renderChartRedirect(archive) {
  return layout(archive, {
    title: 'chart maker',
    description: 'Make a character relationship chart.',
    active: 'chart-edit',
    wide: true,
    head: `<meta http-equiv="refresh" content="0; url=/chart/edit/">\n  <link rel="canonical" href="/chart/edit/">\n  <script>location.replace('/chart/edit/');</script>`,
    body: `<h1 style="position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap">Chart maker</h1>\n  <p class="compose-hint">Taking you to the <a href="/chart/edit/">chart maker</a>…</p>`,
  });
}

function renderChartEditPage(archive) {
  const chart = archive.chart || { data: { nodes: [], groups: [], links: [] }, chars: {} };
  const repo = archive.site.repo || 'dragon-archives/dragon-archives';
  const wiki = archive.ocs.map((oc) => ({
    slug: oc.slug,
    name: oc.name,
    role: oc.role || '',
    short: oc.short || '',
    portrait: oc.portrait || '',
    color: oc.color || '',
    href: oc.href,
  }));
  const payload = JSON.stringify({ chart: chart.data, chars: chart.chars, wiki }).replace(/</g, '\\u003c');
  const body = `
    ${pageHead({
      eyebrow: 'chart maker',
      title: 'Make a Relationship Chart',
      lead: 'Pick characters from the OC wiki, drag them into place, group them, and draw labeled arrows. Anyone can make a chart and download it as an image. If you have connected the editor in compose, you can also save it to the site.',
    })}
    <section class="chart-editor" data-chart-editor data-repo="${esc(repo)}" data-branch="main">
      <div class="chart-editor-app" data-chart-editor-app>
        <div class="chart-editor-bar">
          <span class="chart-editor-status" data-chart-editor-status role="status" aria-live="polite"></span>
          <span class="compose-who" data-chart-editor-who hidden>connected as <strong data-chart-editor-user>github user</strong></span>
          <button type="button" class="btn btn-primary" data-chart-editor-download>download image</button>
          <button type="button" class="btn btn-primary" data-chart-editor-save hidden>save chart</button>
        </div>
        <div class="chart-editor-mode-row">
          <p class="chart-editor-mode" data-chart-editor-mode></p>
          <button type="button" class="link-btn" data-chart-editor-reset>reset to site chart</button>
        </div>
        <div class="chart-editor-grid">
          <aside class="chart-editor-side">
            <section class="chart-editor-block">
              <h2 class="chart-editor-title">wiki characters</h2>
              <p class="compose-hint">Click a character to put them on the chart. They keep their portrait and wiki page link. Type in the search box to find a character fast.</p>
              <div class="wiki-search-box chart-wiki-searchbox">
                <label class="wiki-search">
                  <span class="wiki-search-label">search</span>
                  <input class="wiki-search-input" type="search" placeholder="search characters…" data-chart-wiki-search autocomplete="off" role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="chart-wiki-suggest">
                </label>
                <ul class="wiki-search-suggest" id="chart-wiki-suggest" data-chart-wiki-suggest role="listbox" aria-label="Character suggestions" hidden></ul>
              </div>
              <div class="chart-wiki-list" data-chart-wiki-list></div>
            </section>
            <section class="chart-editor-block" data-chart-node-panel hidden>
              <h2 class="chart-editor-title">selected character</h2>
              <p class="chart-node-panel-name" data-chart-node-name></p>
              <label class="compose-label" for="chart-node-note">subtitle <span class="compose-opt">(optional)</span></label>
              <input class="compose-input" id="chart-node-note" type="text" maxlength="60" data-chart-node-note placeholder="like Moroccan, or team captain">
              <button type="button" class="btn btn-ghost btn-small chart-remove-btn" data-chart-node-remove>remove from chart</button>
            </section>
            <section class="chart-editor-block">
              <div class="chart-editor-block-head">
                <h2 class="chart-editor-title">groups</h2>
                <button type="button" class="btn btn-ghost btn-small" data-chart-group-add>+ group</button>
              </div>
              <p class="compose-hint">You can group the same character more than once.</p>
              <div class="chart-groups-list" data-chart-groups-list></div>
              <p class="compose-hint" data-chart-groups-empty>no groups yet.</p>
            </section>
            <section class="chart-editor-block">
              <h2 class="chart-editor-title">arrows</h2>
              <div class="chart-link-form" data-chart-link-form>
                <div class="compose-row">
                  <div class="compose-field">
                    <label class="compose-label" for="chart-link-from">from</label>
                    <select class="compose-input compose-select" id="chart-link-from" data-chart-link-from data-picker data-picker-search data-picker-search-placeholder="search characters…"></select>
                  </div>
                  <div class="compose-field">
                    <label class="compose-label" for="chart-link-to">to</label>
                    <select class="compose-input compose-select" id="chart-link-to" data-chart-link-to data-picker data-picker-search data-picker-search-placeholder="search characters…"></select>
                  </div>
                </div>
                <div class="compose-field">
                  <label class="compose-label" for="chart-link-label">label <span class="compose-opt">(optional)</span></label>
                  <input class="compose-input" id="chart-link-label" type="text" maxlength="40" data-chart-link-label placeholder="Friends">
                </div>
                <div class="compose-row">
                  <div class="compose-field">
                    <span class="compose-label">color</span>
                    <div class="chart-swatches" data-chart-link-type role="radiogroup" aria-label="Arrow color"></div>
                  </div>
                  <div class="compose-field">
                    <label class="compose-label" for="chart-link-arrows">arrow</label>
                    <select class="compose-input compose-select" id="chart-link-arrows" data-chart-link-arrows>
                      <option value="to">one way →</option>
                      <option value="both">both ways ↔</option>
                      <option value="none">line only —</option>
                    </select>
                  </div>
                </div>
                <button type="button" class="btn btn-ghost btn-small" data-chart-link-add>add arrow</button>
              </div>
              <div class="chart-links-list" data-chart-links-list></div>
              <p class="compose-hint" data-chart-links-empty>no arrows yet.</p>
            </section>
          </aside>
          <div class="chart-editor-main">
            <div class="chart-frame chart-frame--edit" data-chart-frame>
              <div class="chart-viewport" data-chart-viewport>
                <div class="chart-stage" data-chart-stage></div>
              </div>
              <div class="chart-zoom" aria-label="Chart zoom">
                <button type="button" class="chart-zoom-btn" data-chart-zoom-out aria-label="Zoom out">−</button>
                <button type="button" class="chart-zoom-btn" data-chart-zoom-reset aria-label="Reset zoom">fit</button>
                <button type="button" class="chart-zoom-btn" data-chart-zoom-in aria-label="Zoom in">+</button>
              </div>
            </div>
            <p class="compose-hint chart-editor-tip">Drag a character to move it. Drag a group name to move its label. Click a character to edit its subtitle or remove it. Drag the background or use + / − to look around. Your changes are kept in this browser as a draft.</p>
          </div>
        </div>
      </div>
      <script type="application/json" id="chart-editor-data">${payload}</script>
    </section>`;

  return layout(archive, {
    title: 'edit chart',
    description: 'Edit the character relationship chart.',
    active: 'chart-edit',
    wide: true,
    subnav: extrasSubnav('chart-edit'),
    body,
    scripts: ['/assets/pickers.js', '/assets/chart.js', '/assets/chart-editor.js'],
  });
}

/* ---------- fake chat maker ---------- */

function renderChatPage(archive) {
  const clientData = JSON.stringify({
    ocs: (archive.ocs || []).map((oc) => ({
      slug: oc.slug,
      name: oc.name,
      portrait: oc.portrait || '',
      href: oc.href,
    })),
  }).replace(/</g, '\\u003c');
  const body = `
    ${pageHead({
      eyebrow: 'chart chat',
      title: 'Chat Maker',
      lead: 'Build an iMessage-style chat with wiki characters or your own photos. Edit in the controls, watch the live iPhone preview, click any bubble to edit it, then download only the phone screen as a clean PNG at 2x.',
    })}
    <section class="chat-builder" data-chat-builder aria-label="Chat maker">
      <div class="chat-builder-layout">
        <div class="chat-editor-panel">
          <div class="chat-controls" data-chat-controls>
            <p class="compose-hint">loading the chat maker…</p>
          </div>
        </div>
        <aside class="chat-preview" aria-label="iPhone preview">
          <div class="chat-preview-top">
            <h2 class="chat-preview-title">live iPhone preview</h2>
            <span class="chat-preview-tip">click a bubble to edit</span>
          </div>
          <div class="chat-device-stage"><div data-chat-preview></div></div>
          <div class="chat-inspector" data-chat-inspector hidden></div>
          <div class="chat-preview-actions">
            <button type="button" class="btn btn-primary chat-download-btn" data-chat-download>Download Screenshot</button>
            <p class="compose-hint chat-preview-limit">Long chats save as a taller image, up to 6000 px tall.</p>
            <p class="compose-hint chat-preview-msg" data-chat-msg role="status" aria-live="polite"></p>
          </div>
        </aside>
        <div class="fm-history" data-chat-history hidden>
          <div class="fm-history-head">
            <h3 class="fm-history-title">chat history <span class="compose-opt">(last 3, saved in this browser only)</span></h3>
            <button type="button" class="link-btn" data-chat-history-clear>clear chat history</button>
          </div>
          <ul class="fm-history-list" data-chat-history-list></ul>
        </div>
      </div>
    </section>
    <script type="application/json" id="chat-data">${clientData}</script>`;

  return layout(archive, {
    title: 'chat maker',
    description: 'Make a fake chat with wiki characters and download it as a picture.',
    active: 'chat',
    wide: true,
    subnav: extrasSubnav('chat'),
    body,
    scripts: ['/assets/pickers.js', '/assets/chat.js'],
  });
}

/* ---------- tier list ---------- */

function renderTierlistPage(archive) {
  const chars = archive.ocs.map((oc) => ({
    slug: oc.slug,
    name: oc.name,
    role: oc.role || '',
    short: oc.short || '',
    portrait: oc.portrait || '',
    color: oc.color || '',
    href: oc.href,
  }));
  const payload = JSON.stringify({ chars }).replace(/</g, '\\u003c');
  const body = `
    ${pageHead({
      eyebrow: 'ranking',
      title: 'Tier List',
      lead: "Now it's time you drag and drop the characters and make an amazing tierlist! I wonder what you'll make today? Oh and don't forget to save! You're only able to make a tier list from characters that exist in the wiki so don't forget to make them!",
    })}
    <section class="tierlist-page" data-tierlist>
      <div class="tierlist-toolbar">
        <div class="tierlist-actions">
          <button type="button" class="btn btn-ghost btn-small" data-tierlist-add>+ add tier</button>
          <button type="button" class="btn btn-ghost btn-small" data-tierlist-reset>reset list</button>
        </div>
        <div class="tierlist-toolbar-end">
          <span class="tierlist-status" data-tierlist-status role="status" aria-live="polite"></span>
          <button type="button" class="btn btn-primary btn-small" data-tierlist-download>download image</button>
        </div>
      </div>
      <p class="compose-hint tierlist-empty" data-tierlist-empty hidden>No characters in the wiki yet. Add a character in the compose editor first. You can still change the tiers now.</p>
      <div class="tierboard" data-tierlist-board></div>
      <section class="tierlist-pool">
        <div class="tierlist-pool-head">
          <h2 class="tierlist-pool-title">unranked characters</h2>
          <span class="compose-hint" data-tierlist-pool-count></span>
        </div>
        <div class="tierlist-pool-cells" data-tierlist-pool data-pool-drop role="list" aria-label="Unranked characters"></div>
      </section>
      <p class="compose-hint tierlist-tip">Drag a character into a tier to rank them. Drag a character between tiers to change its place, or back to the unranked list to remove it from the tiers. Use the color box to change a tier color, and type in the colored box to rename the tier. Your changes are saved in this browser only anddd up to 20 tiers!! You know what's so fun about it? NO WATERMARKS!!</p>
      <script type="application/json" id="tierlist-data">${payload}</script>
    </section>`;

  return layout(archive, {
    title: 'tier list',
    description: 'Make a tier list with the wiki characters.',
    active: 'tiers',
    wide: true,
    subnav: extrasSubnav('tiers'),
    body,
    scripts: ['/assets/tierlist.js'],
  });
}

/* ---------- compose page ---------- */

function formattingGuide() {
  return `
                <div class="compose-help">
                  <p class="compose-help-title">formatting you can use</p>
                  <p class="compose-hint">Text uses Markdown, not HTML. Type these exactly, and they turn into formatting on the site:</p>
                  <ul class="compose-help-list">
                    <li><code>## Heading</code> or <code>### Subheading</code> — section titles.</li>
                    <li><code>**bold**</code>, <code>*italic*</code>, or <code>***bold italic***</code> — text styles.</li>
                    <li><code>~~strikethrough~~</code> or <code>__underline__</code> — crossed-out and underlined text.</li>
                    <li><code>||Spoilers||</code> — spoiler. The text stays hidden until the reader clicks it.</li>
                    <li><code>[Color text]{#c94a72}</code> — colored text. Replace <code>#c94a72</code> with a hex color code, or a color name like <code>red</code>, <code>blue</code>, or <code>pink</code>.</li>
                    <li><code>\`code\`</code> — monospace code text.</li>
                    <li><code>- item</code> — bullet list. Put each item on its own line.</li>
                    <li><code>&gt; quote</code> — quote block. Put <code>&gt;</code> at the start of each line.</li>
                    <li><code>---</code> — divider line. Put it on its own line.</li>
                    <li><code>[link text](https://example.com)</code> — clickable link to a web page.</li>
                    <li><code>[[Name]]</code> — links to another wiki character by name, like <code>[[Tariq Akrim]]</code>. The link shows that name.</li>
                    <li><code>[[tariq-akrim|Mountain boy]]</code> — uses the slug <code>tariq-akrim</code> to find the page, then shows your own label, "Mountain boy". The slug is the page address: the name in lowercase, with hyphens instead of spaces.</li>
                  </ul>
                  <p class="compose-hint">Leave a blank line between paragraphs. If a character link has no matching wiki page yet, it shows as plain text. Characters like <code>["..."]</code> show as typed.</p>
                </div>`;
}

function renderComposePage(archive) {
  const repo = archive.site.repo || 'dragon-archives/dragon-archives';
  const ficOptions = archive.fics
    .map((fic) => `<option value="${esc(fic.slug)}">${esc(fic.title)}</option>`)
    .join('');
  const ocPickerOptions = (archive.ocs || [])
    .map((oc) => {
      const pos = oc.fields ? oc.fields.position || '' : '';
      const el = oc.fields ? oc.fields.element || '' : '';
      const posIcon = pos ? optionIcon('position', pos) : '';
      const elIcon = el ? optionIcon('element', el) : '';
      return `<option value="oc:${esc(oc.slug)}" data-portrait="${esc(oc.portrait || '')}" data-pos="${esc(pos)}"${
        posIcon ? ` data-pos-icon="${esc(posIcon)}"` : ''
      } data-el="${esc(el)}"${elIcon ? ` data-el-icon="${esc(elIcon)}"` : ''}>${esc(oc.name)}</option>`;
    })
    .join('');
  const ocChoiceFields = {
    gender: PICKER_OPTIONS.gender,
    position: PICKER_OPTIONS.position,
    element: PICKER_OPTIONS.element,
    year: PICKER_OPTIONS.year,
  };
  const teamOptions = (archive.teams || [])
    .map(
      (team) =>
        `<option value="${esc(team.name)}"${team.logo ? ` data-icon="${esc(team.logo)}"` : ''}>${esc(
          team.name
        )}</option>`
    )
    .join('');
  const ocFieldInput = (field) => {
    if (field.key === 'team') {
      return `<div class="compose-field">
                        <label class="compose-label" for="compose-oc-team">team <span class="compose-opt">(optional)</span></label>
                        <select class="compose-input compose-select" id="compose-oc-team" data-oc-field="team" data-oc-label="team" data-oc-choice="team" data-picker>
                          <option value="">None</option>
                          ${teamOptions}
                          <option value="__other">Others</option>
                        </select>
                        <input class="compose-input compose-other-input" id="compose-oc-team-other" type="text" maxlength="80" placeholder="Write the team name (optional)" aria-label="Other team" hidden>
                      </div>`;
    }
    const options = ocChoiceFields[field.key];
    if (options) {
      const lower = esc(field.label.toLowerCase());
      return `<div class="compose-field">
                        <label class="compose-label" for="compose-oc-${field.key}">${esc(field.label)} <span class="compose-opt">(optional)</span></label>
                        <select class="compose-input compose-select" id="compose-oc-${field.key}" data-oc-field="${field.key}" data-oc-label="${esc(field.label)}" data-oc-choice="${field.key}" data-picker>
                          <option value="">Choose one…</option>
                          ${options
                            .map(
                              (opt) =>
                                `<option value="${esc(opt.value)}" data-icon="${esc(opt.icon)}">${esc(opt.value)}</option>`
                            )
                            .join('')}
                          <option value="__other">Other</option>
                        </select>
                        <input class="compose-input compose-other-input" id="compose-oc-${field.key}-other" type="text" maxlength="60" placeholder="write the ${lower} (optional)" aria-label="Other ${lower}" hidden>
                      </div>`;
    }
    return `<div class="compose-field">
                        <label class="compose-label" for="compose-oc-${field.key}">${esc(field.label)} <span class="compose-opt">(optional)</span></label>
                        <textarea class="compose-input compose-textarea compose-detail-input" id="compose-oc-${field.key}" rows="3" maxlength="600" data-oc-field="${field.key}" data-oc-label="${esc(field.label)}" placeholder="${esc(field.placeholder || '')}"></textarea>
                      </div>`;
  };
  const moveTemplate = (kind) => {
    const isGimmick = kind === 'gimmicks';
    const types = isGimmick ? GIMMICK_TYPES : HISSATSU_TYPES;
    const label = isGimmick ? 'Gimmick' : 'Hissatsu';
    const templateId = isGimmick ? 'oc-gimmick-row-template' : 'oc-hissatsu-row-template';
    return `<template id="${templateId}">
                  <tr class="compose-move-row" data-move-row>
                    <td data-label="type">
                      <select class="compose-input compose-select" data-move-field="type" data-picker aria-label="${label} type">
                        <option value="">Choose one…</option>
                        ${types
                          .map(
                            (opt) =>
                              `<option value="${esc(opt.value)}" data-icon="${esc(
                                opt.icon
                              )}">${esc(opt.value)}</option>`
                          )
                          .join('')}
                      </select>
                    </td>
                    <td data-label="photo">
                      <input class="compose-file compose-move-file" type="file" data-move-field="photo" accept="image/png,image/jpeg,image/webp,image/gif" aria-label="${label} photo">
                      <div class="compose-move-photo" data-move-photo hidden>
                        <img class="compose-move-thumb" src="" alt="" data-move-photo-img>
                        <button type="button" class="link-btn" data-move-photo-remove>remove photo</button>
                      </div>
                    </td>
                    <td data-label="name">
                      <input class="compose-input" type="text" maxlength="100" data-move-field="name" placeholder="${label} name" aria-label="${label} name">
                    </td>
                    <td data-label="element">
                      <select class="compose-input compose-select" data-move-field="element" data-picker aria-label="${label} element">
                        <option value="">Choose one…</option>
                        ${PICKER_OPTIONS.element
                          .map(
                            (opt) =>
                              `<option value="${esc(opt.value)}" data-icon="${esc(
                                opt.icon
                              )}">${esc(opt.value)}</option>`
                          )
                          .join('')}
                        <option value="__other">Other</option>
                      </select>
                      <input class="compose-input compose-other-input" type="text" maxlength="60" data-move-field="elementOther" placeholder="Write the element" aria-label="Other element" hidden>
                    </td>
                    <td data-label="description">
                      <textarea class="compose-input compose-textarea" rows="2" maxlength="600" data-move-field="description" placeholder="Describe it" aria-label="${label} description"></textarea>
                    </td>
                    <td data-label="remove"><button type="button" class="link-btn" data-move-remove>remove</button></td>
                  </tr>
                </template>`;
  };
  const teamFormationOptions = FORMATION_SHAPES.map(
    (shape) => `<option value="${esc(shape.id)}">${esc(shape.id)}</option>`
  ).join('');
  const teamStarOptions = [1, 2, 3, 4, 5]
    .map((value) => `<option value="${value}">${'★'.repeat(value)}${'☆'.repeat(5 - value)} (${value})</option>`)
    .join('');
  const teamTacticOptions = TEAM_TACTICS.map(
    (tactic) => `<option value="${esc(tactic)}">${esc(tactic)}</option>`
  ).join('');
  const teamMemberPositionOptions = PICKER_OPTIONS.position
    .map(
      (opt) => `<option value="${esc(opt.value)}" data-icon="${esc(opt.icon || '')}">${esc(opt.value)}</option>`
    )
    .join('');
  const teamMemberElementOptions = PICKER_OPTIONS.element
    .map(
      (opt) => `<option value="${esc(opt.value)}" data-icon="${esc(opt.icon || '')}">${esc(opt.value)}</option>`
    )
    .join('');
  const ficData = JSON.stringify(
    archive.fics.map((fic) => ({
      slug: fic.slug,
      title: fic.title,
      status: statusOf(fic).label,
      cover: fic.cover,
      summary: fic.summary,
      chapters: fic.chapters.length,
    }))
  ).replace(/</g, '\\u003c');

  const body = `
    ${pageHead({
      eyebrow: 'Quick post',
      title: 'New post',
      lead: 'Write a post, a story chapter, a character page, or a misc wiki page and publish it right here. It shows up on the site in about a minute so PLEASE WAITTTT!!',
    })}
    <section class="compose" data-compose data-repo="${esc(repo)}" data-branch="main">
      <div class="compose-gate" data-compose-gate>
        <p class="eyebrow">One-time Setup</p>
        <h2 class="compose-gate-title">Connect Github (Ask Rue since she handles it!!)</h2>
        <p class="compose-gate-text">Posting saves your post, chapter, or character to the shared archive folder for you, so you never edit files by hand. Do this setup once on each device.</p>
        <ol class="compose-steps">
          <li>Open <a class="text-link" href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noopener noreferrer">github.com/settings/personal-access-tokens/new</a>.</li>
          <li>Set <strong>Resource owner</strong> to the organization <code>${esc(repo.split('/')[0])}</code>. Do not leave it on your own account, or the token cannot see the repo.</li>
          <li>Give the token a name, like <code>archive poster</code>. Pick any expiration date.</li>
          <li>Under <strong>Repository access</strong>, pick <strong>Only select repositories</strong>, then choose <code>${esc(repo)}</code>. Ask Sepheru to add your GitHub account to the organization first if you cannot see it. If the org needs to approve the token, wait for approval before you connect.</li>
          <li>Under <strong>Permissions</strong> → <strong>Repository permissions</strong>, set <strong>Contents</strong> to <strong>Read and write</strong>.</li>
          <li>Click <strong>Generate token</strong> and copy the token.</li>
        </ol>
        <div class="compose-field">
          <label class="compose-label" for="compose-token">token</label>
          <input class="compose-input" id="compose-token" type="password" autocomplete="off" spellcheck="false" placeholder="github_pat_…">
        </div>
        <button type="button" class="btn btn-primary" data-compose-connect>connect</button>
        <p class="compose-msg" data-compose-msg role="status" aria-live="polite"></p>
        <p class="compose-fineprint">The token stays in this browser only. It is never added to the site files. Click disconnect at any time to remove it.</p>
      </div>

      <div class="compose-editor" data-compose-editor hidden>
        <div class="compose-col">
          <div class="compose-bar">
            <span class="compose-who">connected as <strong data-compose-user>…</strong></span>
            <button type="button" class="link-btn" data-compose-disconnect>disconnect</button>
          </div>
          <div class="compose-draft" data-compose-draft hidden>
            <span class="compose-draft-text" data-compose-draft-status role="status" aria-live="polite"></span>
            <button type="button" class="link-btn" data-compose-draft-discard>discard draft</button>
          </div>
          <section class="compose-drafts" data-compose-drafts aria-label="Saved drafts in this browser" hidden>
            <div class="compose-drafts-head">
              <h2 class="compose-drafts-title">saved drafts in this browser</h2>
              <span class="compose-hint" data-compose-drafts-count></span>
            </div>
            <ul class="compose-drafts-list" data-compose-drafts-list></ul>
          </section>
          <form class="compose-form" data-compose-form novalidate>
            <fieldset class="compose-block" data-compose-modes>
              <legend class="compose-label">what do you want to do?</legend>
              <div class="seg compose-seg" role="radiogroup" aria-label="Post, story, character, misc page, team, or edit">
                <button type="button" class="seg-btn is-active" data-post-mode="post" role="radio" aria-checked="true">feed post</button>
                <button type="button" class="seg-btn" data-post-mode="story" role="radio" aria-checked="false">story chapter</button>
                <button type="button" class="seg-btn" data-post-mode="oc" role="radio" aria-checked="false">character</button>
                <button type="button" class="seg-btn" data-post-mode="misc" role="radio" aria-checked="false">misc page</button>
                <button type="button" class="seg-btn" data-post-mode="team" role="radio" aria-checked="false">team</button>
                <button type="button" class="seg-btn seg-btn--accent" data-post-mode="manage" role="radio" aria-checked="false">edit or delete</button>
              </div>
            </fieldset>
            <div class="compose-editing" data-compose-editing hidden>
              <span data-compose-editing-label>editing</span>
              <button type="button" class="link-btn" data-compose-cancel-edit>cancel edit</button>
            </div>
            <div data-mode-body="post">
            <fieldset class="compose-block">
              <legend class="compose-label">what kind of post?</legend>
              <div class="seg compose-seg" role="radiogroup" aria-label="Post type">
                <button type="button" class="seg-btn is-active" data-post-type="text" role="radio" aria-checked="true">text</button>
                <button type="button" class="seg-btn" data-post-type="quote" role="radio" aria-checked="false">quote</button>
                <button type="button" class="seg-btn" data-post-type="image" role="radio" aria-checked="false">image</button>
                <button type="button" class="seg-btn" data-post-type="fic" role="radio" aria-checked="false">fic update</button>
              </div>
            </fieldset>
            <div class="compose-row">
              <div class="compose-field">
                <label class="compose-label" for="compose-date">date</label>
                <input class="compose-input" id="compose-date" name="date" type="date">
              </div>
              <div class="compose-field" data-for="text image">
                <label class="compose-label" for="compose-title">title <span class="compose-opt">(optional)</span></label>
                <input class="compose-input" id="compose-title" name="title" type="text" maxlength="120" placeholder="a short title">
              </div>
            </div>
            <div class="compose-field" data-for="text quote">
              <label class="compose-label" for="compose-text" data-compose-text-label>post text</label>
              <textarea class="compose-input compose-textarea" id="compose-text" name="text" rows="7" placeholder="write your post…"></textarea>
              <div data-for="text">${formattingGuide()}</div>
            </div>
            <div class="compose-field" data-for="quote">
              <label class="compose-label" for="compose-source">source <span class="compose-opt">(optional)</span></label>
              <input class="compose-input" id="compose-source" name="source" type="text" placeholder="who said it, or where it is from">
            </div>
            <div class="compose-field" data-for="fic">
              <label class="compose-label" for="compose-fic">story</label>
              <select class="compose-input compose-select" id="compose-fic" name="fic">${ficOptions || '<option value="">no stories on the shelf yet</option>'}</select>
            </div>
            <div class="compose-field" data-for="fic">
              <label class="compose-label" for="compose-note">note <span class="compose-opt">(optional)</span></label>
              <textarea class="compose-input compose-textarea compose-textarea--short" id="compose-note" name="note" rows="3" placeholder="new chapter is up!"></textarea>
            </div>
            <div class="compose-field" data-for="image">
              <label class="compose-label" for="compose-image">images</label>
              <input class="compose-file" id="compose-image" type="file" accept="image/png,image/jpeg,image/webp,image/gif" multiple>
              <p class="compose-hint">Pick one or more images. JPG, PNG, WebP, or GIF. Big images are shrunk to 1600 px before upload. They show as a collage in the feed; click one to view them all full size.</p>
            </div>
            <div class="compose-field" data-for="image">
              <label class="compose-label" for="compose-artist">artist <span class="compose-opt">(optional)</span></label>
              <select class="compose-input compose-select" id="compose-artist" name="artist">
                <option value="">choose one…</option>
                <option value="Rue">Rue</option>
                <option value="Crisis">Crisis</option>
                <option value="__other">Other</option>
              </select>
              <input class="compose-input compose-other-input" id="compose-artist-other" type="text" maxlength="60" placeholder="write the artist name (optional)" aria-label="Other artist name" hidden>
              <p class="compose-hint">Pick who made the art. If you pick Other, you can write a name, or leave it blank to show "Other".</p>
            </div>
            <div class="compose-field" data-for="image">
              <label class="compose-label" for="compose-alt">alt text <span class="compose-opt">(short description for screen readers)</span></label>
              <input class="compose-input" id="compose-alt" type="text" maxlength="200" placeholder="what is in the picture">
            </div>
            <div class="compose-field" data-for="image">
              <label class="compose-label" for="compose-caption">caption <span class="compose-opt">(optional)</span></label>
              <textarea class="compose-input compose-textarea compose-textarea--short" id="compose-caption" rows="3" placeholder="a few words about the art"></textarea>
            </div>
            <label class="compose-check" data-for="image">
              <input type="checkbox" id="compose-fanart" name="fanart">
              <span>put this on the fanart wall too</span>
            </label>
            <label class="compose-check" data-for="text quote image fic">
              <input type="checkbox" id="compose-pin" name="pinned">
              <span>pin this post to the top of the feed</span>
            </label>
            <div class="compose-field">
              <label class="compose-label" for="compose-tags">tags <span class="compose-opt">(separate with commas)</span></label>
              <input class="compose-input" id="compose-tags" name="tags" type="text" placeholder="fic update, announcement">
              <p class="compose-hint">Tags become clickable filters on the feed. Use <code>storm</code>, <code>altered</code>, or <code>atlas</code> to link a story, or start a tag with <code>oc:</code> to link a character.</p>
            </div>
            </div>
            <div data-mode-body="story" hidden>
              <div class="compose-field">
                <label class="compose-label" for="compose-story">story</label>
                <select class="compose-input compose-select" id="compose-story">${ficOptions}<option value="__new">＋ start a new story</option></select>
              </div>
              <p class="compose-hint compose-story-hint" data-story="existing">the new chapter goes at the end of this story. it shows on the story page as soon as the site updates.</p>
              <p class="compose-hint compose-story-hint" data-story-edit-hint hidden>editing the story details only. chapters are not changed.</p>
              <div data-story-details>
                <div class="compose-field">
                  <label class="compose-label" for="compose-story-title">story title</label>
                  <input class="compose-input" id="compose-story-title" type="text" maxlength="120" placeholder="my new story">
                </div>
                <div class="compose-field">
                  <label class="compose-label" for="compose-story-summary">summary <span class="compose-opt">(optional)</span></label>
                  <textarea class="compose-input compose-textarea compose-textarea--short" id="compose-story-summary" rows="3" placeholder="one or two lines about the story"></textarea>
                </div>
                <div class="compose-row">
                  <div class="compose-field">
                    <label class="compose-label" for="compose-story-status">status</label>
                    <select class="compose-input compose-select" id="compose-story-status">
                      <option value="ongoing">ongoing</option>
                      <option value="complete">complete</option>
                      <option value="hiatus">on hold</option>
                    </select>
                  </div>
                  <div class="compose-field">
                    <label class="compose-label" for="compose-story-tags">tags <span class="compose-opt">(separate with commas)</span></label>
                    <input class="compose-input" id="compose-story-tags" type="text" placeholder="inazuma, football, sports">
                  </div>
                </div>
                <div class="compose-field">
                  <label class="compose-label" for="compose-story-wattpad">wattpad link <span class="compose-opt">(optional)</span></label>
                  <input class="compose-input" id="compose-story-wattpad" type="url" placeholder="https://www.wattpad.com/story/...">
                </div>
                <div class="compose-field">
                  <label class="compose-label" for="compose-story-cover">cover image <span class="compose-opt">(optional)</span></label>
                  <input class="compose-file" id="compose-story-cover" type="file" accept="image/png,image/jpeg,image/webp">
                  <p class="compose-hint">JPG, PNG, or WebP. Shrunk to 1600 px before upload. A 3:4 portrait looks best.</p>
                  <p class="compose-hint" data-cover-keep hidden>leave this blank to keep the current cover.</p>
                </div>
              </div>
              <div data-chapter-fields>
                <div class="compose-field">
                  <label class="compose-label" for="compose-chapter-title">chapter title</label>
                  <input class="compose-input" id="compose-chapter-title" type="text" maxlength="140" placeholder="chapter one">
                </div>
                <div class="compose-field">
                  <label class="compose-label" for="compose-chapter-text">chapter text</label>
                  <textarea class="compose-input compose-textarea compose-textarea--tall" id="compose-chapter-text" rows="14" placeholder="paste or write the chapter here…"></textarea>
                  ${formattingGuide()}
                </div>
                <div class="compose-field">
                  <label class="compose-label" for="compose-chapter-photo">add photo in chapter <span class="compose-opt">(optional)</span></label>
                  <input class="compose-file" id="compose-chapter-photo" type="file" accept="image/png,image/jpeg,image/webp,image/gif">
                  <p class="compose-hint">Adds a photo where your cursor is in the chapter text. JPG, PNG, WebP, or GIF. Big images are shrunk to 1600 px before upload. Add a caption by typing inside the <code>![ ]</code> brackets in the text.</p>
                  <p class="compose-hint" data-chapter-photo-note hidden></p>
                </div>
              </div>
            </div>
            <div data-mode-body="oc" hidden>
              <div class="compose-field">
                <label class="compose-label" for="compose-oc-name">Character Name <span class="compose-opt">(required)</span></label>
                <input class="compose-input" id="compose-oc-name" type="text" maxlength="80" required aria-required="true" aria-describedby="compose-oc-name-error" placeholder="Zayn Drakon">
                <p class="compose-field-error" id="compose-oc-name-error" data-oc-error="name" hidden></p>
              </div>
              <div class="compose-row">
                <div class="compose-field">
                  <label class="compose-label" for="compose-oc-pronouns">Pronouns <span class="compose-opt">(optional)</span></label>
                  <select class="compose-input compose-select" id="compose-oc-pronouns" data-oc-field="pronouns" data-oc-label="pronouns" data-oc-fallback="Others">
                    <option value="">Choose one…</option>
                    <option value="He/Him">He/Him</option>
                    <option value="She/Her">She/Her</option>
                    <option value="They/Them">They/Them</option>
                    <option value="__other">Others</option>
                  </select>
                  <input class="compose-input compose-other-input" id="compose-oc-pronouns-other" type="text" maxlength="40" placeholder="Write the pronouns (optional)" aria-label="Other pronouns" hidden>
                  <p class="compose-hint">Pick Others to write your own, or leave it blank to show "Others".</p>
                </div>
                <div class="compose-field">
                  <label class="compose-label" for="compose-oc-age">Age <span class="compose-opt">(optional)</span></label>
                  <input class="compose-input" id="compose-oc-age" type="text" maxlength="30" data-oc-field="age" data-oc-label="age" placeholder="19">
                </div>
              </div>
              <div class="compose-field">
                <label class="compose-label" for="compose-oc-role">Role <span class="compose-opt">(optional)</span></label>
                <input class="compose-input" id="compose-oc-role" type="text" maxlength="80" data-oc-field="role" data-oc-label="role" placeholder="The Shining Dragon">
              </div>
              <div class="compose-row">
                <div class="compose-field">
                  <label class="compose-label" for="compose-oc-kind">Character Type <span class="compose-opt">(required)</span></label>
                  <select class="compose-input compose-select" id="compose-oc-kind" required aria-required="true" aria-describedby="compose-oc-kind-error">
                    <option value="">Choose one…</option>
                    <option value="oc">OC</option>
                    <option value="canon">Canon</option>
                    <option value="__other">Other</option>
                  </select>
                  <input class="compose-input compose-other-input" id="compose-oc-kind-other" type="text" maxlength="60" placeholder="Write the character type" aria-label="Other character type" hidden>
                  <p class="compose-hint">Pick Other to write a type, or leave it blank to show "Others".</p>
                  <p class="compose-field-error" id="compose-oc-kind-error" data-oc-error="kind" hidden></p>
                </div>
                <div class="compose-field">
                  <label class="compose-label" for="compose-oc-creator">Created By <span class="compose-opt">(required)</span></label>
                  <select class="compose-input compose-select" id="compose-oc-creator" required aria-required="true" aria-describedby="compose-oc-creator-error">
                    <option value="">Choose one…</option>
                    <option value="zay">By Zay</option>
                    <option value="rue">By Rue</option>
                    <option value="ruezay">By RueZay</option>
                    <option value="__other">Other</option>
                  </select>
                  <input class="compose-input compose-other-input" id="compose-oc-creator-other" type="text" maxlength="60" placeholder="Write who created the character" aria-label="Other creator" hidden>
                  <p class="compose-hint">Pick Other to write a creator, or leave it blank to show "Others".</p>
                  <p class="compose-field-error" id="compose-oc-creator-error" data-oc-error="creator" hidden></p>
                </div>
              </div>
              <div class="compose-row">
                <div class="compose-field">
                  <label class="compose-label" for="compose-oc-color">Card Color <span class="compose-opt">(optional)</span></label>
                  <input class="compose-input" id="compose-oc-color" type="text" maxlength="9" placeholder="put hex code here (e.g. #189E7E)" spellcheck="false" aria-describedby="compose-oc-color-error">
                  <p class="compose-field-error" id="compose-oc-color-error" data-oc-error="color" hidden></p>
                </div>
                <div class="compose-field">
                  <label class="compose-label" for="compose-oc-story">Story <span class="compose-opt">(required)</span></label>
                  <select class="compose-input compose-select" id="compose-oc-story" required aria-required="true" aria-describedby="compose-oc-story-error"><option value="">Choose a story…</option>${ficOptions}<option value="__other">Other</option></select>
                  <input class="compose-input compose-other-input" id="compose-oc-story-other" type="text" maxlength="80" placeholder="Write the story name" aria-label="Other story name" hidden>
                  <p class="compose-hint">Pick Other to write a story, or leave it blank to show "Others".</p>
                  <p class="compose-field-error" id="compose-oc-story-error" data-oc-error="story" hidden></p>
                </div>
              </div>
              <div class="compose-field">
                <label class="compose-label" for="compose-oc-short">Character Quote <span class="compose-opt">(optional)</span></label>
                <input class="compose-input" id="compose-oc-short" type="text" maxlength="160" placeholder="I got that Dragon in me.">
              </div>
              <div class="compose-field">
                <label class="compose-label" for="compose-oc-tags">Tags <span class="compose-opt">(separate with commas)</span></label>
                <input class="compose-input" id="compose-oc-tags" type="text" placeholder="Storm, Dragonlings, etc.">
              </div>
              <details class="compose-more">
                <summary class="compose-more-summary">Character Details <span class="compose-opt">(all optional)</span></summary>
                <div class="compose-more-body">
                  <p class="compose-hint">Fill in only what you want and add more if needed!</p>
                  ${OC_FIELD_GROUPS.map(
                    (group) => `
                  <div class="compose-oc-group">
                    <p class="compose-group-title">${esc(group.title)}</p>
                    <div class="compose-grid">
                      ${group.fields.map((field) => ocFieldInput(field)).join('')}
                    </div>
                  </div>`
                  ).join('')}
                </div>
              </details>
              <div class="compose-field">
                <label class="compose-label" for="compose-oc-portrait">Portrait <span class="compose-opt">(optional)</span></label>
                <input class="compose-file" id="compose-oc-portrait" type="file" accept="image/png,image/jpeg,image/webp">
                <p class="compose-hint">JPG, PNG, or WebP. Shrunk to 1600 px before upload.</p>
              </div>
              <div class="compose-field">
                <label class="compose-label" for="compose-oc-artist">artist <span class="compose-opt">(optional)</span></label>
                <select class="compose-input compose-select" id="compose-oc-artist" name="oc-artist">
                  <option value="">Choose one…</option>
                  <option value="Rue">Rue</option>
                  <option value="Crisis">Crisis</option>
                  <option value="__other">Other</option>
                </select>
                <input class="compose-input compose-other-input" id="compose-oc-artist-other" type="text" maxlength="60" placeholder="Write the artist name (optional)" aria-label="Other artist name" hidden>
                <p class="compose-hint">Pick who made the art. If you pick Other, you can write a name, or leave it blank to show "Other".</p>
              </div>
              <div class="compose-field">
                <label class="compose-label" for="compose-oc-gallery-files">gallery photos <span class="compose-opt">(optional, up to 10 images)</span></label>
                <input class="compose-file" id="compose-oc-gallery-files" type="file" accept="image/png,image/jpeg,image/webp,image/gif" multiple>
                <p class="compose-hint">Add other pictures of this character, like ref sheets, outfits, or extra art. JPG, PNG, WebP, or GIF. Big images are shrunk to 1600 px before upload. They show in a gallery under the character text on the wiki page. Each photo can get a caption under it; captions show on the wiki page and in the viewer.</p>
              </div>
              <div class="compose-field">
                <label class="compose-label" for="compose-oc-gallery-post">link a feed post <span class="compose-opt">(optional)</span></label>
                <div class="compose-oc-gallery-add">
                  <select class="compose-input compose-select" id="compose-oc-gallery-post"><option value="">Choose an image post…</option></select>
                  <button type="button" class="btn btn-ghost btn-small" data-oc-gallery-add>add post</button>
                </div>
                <p class="compose-hint" data-oc-gallery-note hidden></p>
                <ul class="compose-oc-gallery-list" data-oc-gallery-list hidden></ul>
                <p class="compose-hint">Every gallery image, including linked posts, can get its own optional caption. The gallery holds up to 10 images in total.</p>
              </div>
              <div class="compose-field">
                <label class="compose-label" for="compose-oc-text">Character Text</label>
                <textarea class="compose-input compose-textarea compose-textarea--tall" id="compose-oc-text" rows="12" placeholder="## appearance&#10;text here…&#10;&#10;## relationships&#10;- [[rowan-vale|Rowan Vale]] — rival."></textarea>
                <p class="compose-hint">The text starts with <code>## appearance</code>, <code>## personality</code>, <code>## history</code>, <code>## relationships</code>, and <code>## trivia</code>. Fill only the parts you want; empty sections do not show on the wiki page. Add or remove headings as you like.</p>
                ${formattingGuide()}
              </div>
              <div class="compose-field">
                <div class="compose-move-head">
                  <span class="compose-label">Hissatsu <span class="compose-opt">(optional)</span></span>
                  <button type="button" class="btn btn-ghost btn-small" data-oc-move-add="hissatsu">+ add hissatsu</button>
                </div>
                <p class="compose-hint">Add each hissatsu with its type, photo, name, element, and description. They show in a table on the wiki page.</p>
                <div class="compose-move-wrap" data-oc-move-wrap="hissatsu" hidden>
                  <table class="compose-move-table">
                    <thead><tr><th>type</th><th>photo</th><th>name</th><th>element</th><th>description</th><th></th></tr></thead>
                    <tbody data-oc-move-body="hissatsu"></tbody>
                  </table>
                </div>
                <p class="compose-hint" data-oc-move-empty="hissatsu">no hissatsu added yet.</p>
              </div>
              <div class="compose-field">
                <div class="compose-move-head">
                  <span class="compose-label">Gimmicks <span class="compose-opt">(optional)</span></span>
                  <button type="button" class="btn btn-ghost btn-small" data-oc-move-add="gimmicks">+ add gimmick</button>
                </div>
                <p class="compose-hint">Add each gimmick with its type, photo, name, element, and description. They show in a table on the wiki page.</p>
                <div class="compose-move-wrap" data-oc-move-wrap="gimmicks" hidden>
                  <table class="compose-move-table">
                    <thead><tr><th>type</th><th>photo</th><th>name</th><th>element</th><th>description</th><th></th></tr></thead>
                    <tbody data-oc-move-body="gimmicks"></tbody>
                  </table>
                </div>
                <p class="compose-hint" data-oc-move-empty="gimmicks">no gimmicks added yet.</p>
              </div>
            </div>
            <div data-mode-body="misc" hidden>
              <div class="compose-field">
                <label class="compose-label" for="compose-misc-name">Page Name <span class="compose-opt">(required)</span></label>
                <input class="compose-input" id="compose-misc-name" type="text" maxlength="80" required aria-required="true" placeholder="Knights' Crest">
              </div>
              <div class="compose-row">
                <div class="compose-field">
                  <label class="compose-label" for="compose-misc-category">Category <span class="compose-opt">(required)</span></label>
                  <select class="compose-input compose-select" id="compose-misc-category" required aria-required="true">
                    <option value="">Choose one…</option>
                    ${WIKI_MISC_CATS.map(
                      (cat) => `<option value="${esc(cat.label)}">${esc(cat.label)}</option>`
                    ).join('')}
                    <option value="__other">Other</option>
                  </select>
                  <input class="compose-input compose-other-input" id="compose-misc-category-other" type="text" maxlength="40" placeholder="Write the category" aria-label="Other category" hidden>
                  <p class="compose-hint">Pick Other to make a new section, like "Powers". A blank Other becomes "Others".</p>
                </div>
                <div class="compose-field">
                  <label class="compose-label" for="compose-misc-source">Source <span class="compose-opt">(required)</span></label>
                  <select class="compose-input compose-select" id="compose-misc-source" required aria-required="true"><option value="">Choose one…</option>${ficOptions}<option value="__other">Other</option></select>
                  <input class="compose-input compose-other-input" id="compose-misc-source-other" type="text" maxlength="80" placeholder="Write the source" aria-label="Other source" hidden>
                  <p class="compose-hint">Pick the story this page belongs to, or write your own source.</p>
                </div>
              </div>
              <div class="compose-row">
                <div class="compose-field">
                  <label class="compose-label" for="compose-misc-color">Card Color <span class="compose-opt">(optional)</span></label>
                  <input class="compose-input" id="compose-misc-color" type="text" maxlength="9" placeholder="put hex code here (e.g. #189E7E)" spellcheck="false">
                </div>
                <div class="compose-field">
                  <label class="compose-label" for="compose-misc-short">Short Description <span class="compose-opt">(optional)</span></label>
                  <input class="compose-input" id="compose-misc-short" type="text" maxlength="160" placeholder="One line about this page.">
                </div>
              </div>
              <div class="compose-field">
                <label class="compose-label" for="compose-misc-tags">Tags <span class="compose-opt">(separate with commas)</span></label>
                <input class="compose-input" id="compose-misc-tags" type="text" placeholder="crest, elite, etc.">
              </div>
              <div class="compose-field">
                <label class="compose-label" for="compose-misc-image">Image <span class="compose-opt">(optional)</span></label>
                <input class="compose-file" id="compose-misc-image" type="file" accept="image/png,image/jpeg,image/webp">
                <p class="compose-hint">JPG, PNG, or WebP. Shrunk to 1600 px before upload. Shows at the top of the side box.</p>
              </div>
              <div class="compose-field">
                <label class="compose-label" for="compose-misc-gallery">Gallery Photos <span class="compose-opt">(optional, up to 10 images)</span></label>
                <input class="compose-file" id="compose-misc-gallery" type="file" accept="image/png,image/jpeg,image/webp,image/gif" multiple>
                <p class="compose-hint">Extra pictures for this page. They show in a gallery under the text. JPG, PNG, WebP, or GIF, shrunk to 1600 px before upload.</p>
              </div>
              <div class="compose-field">
                <label class="compose-label" for="compose-misc-text">Page Text</label>
                <textarea class="compose-input compose-textarea compose-textarea--tall" id="compose-misc-text" rows="12" placeholder="## Info&#10;text here…&#10;&#10;## History&#10;text here…"></textarea>
                <p class="compose-hint">The text starts with <code>## Info</code>, <code>## History</code>, <code>## Usage</code>, and <code>## Trivia</code>. Fill only the parts you want; empty sections do not show on the wiki page. Add or remove headings as you like.</p>
                ${formattingGuide()}
              </div>
            </div>
            <div data-mode-body="team" hidden>
              <div class="compose-field">
                <label class="compose-label" for="compose-team-name">Team Name <span class="compose-opt">(required)</span></label>
                <input class="compose-input" id="compose-team-name" type="text" maxlength="80" placeholder="Aurora Storm">
              </div>
              <div class="compose-field">
                <label class="compose-label" for="compose-team-logo">Team Logo / Icon <span class="compose-opt">(optional)</span></label>
                <input class="compose-file" id="compose-team-logo" type="file" accept="image/png,image/jpeg,image/webp,image/gif">
                <p class="compose-hint">Shown on the teams list and team page. Big images are shrunk before upload.</p>
                <p class="compose-hint" data-team-logo-note hidden></p>
                <ul class="compose-team-kit-list" data-team-logo-list hidden></ul>
              </div>
              <div class="compose-row">
                <div class="compose-field">
                  <label class="compose-label" for="compose-team-story">Story <span class="compose-opt">(optional)</span></label>
                  <select class="compose-input compose-select" id="compose-team-story" data-picker>
                    <option value="">no story</option>
                    ${ficOptions}
                    <option value="__other">Other</option>
                  </select>
                  <input class="compose-input compose-other-input" id="compose-team-story-other" type="text" maxlength="80" placeholder="write the story name" aria-label="Other story name" hidden>
                </div>
                <div class="compose-field">
                  <label class="compose-label" for="compose-team-tactics">Tactics <span class="compose-opt">(optional)</span></label>
                  <select class="compose-input compose-select" id="compose-team-tactics" data-picker>
                    <option value="">choose one…</option>
                    ${teamTacticOptions}
                    <option value="__other">Other</option>
                  </select>
                  <input class="compose-input compose-other-input" id="compose-team-tactics-other" type="text" maxlength="80" placeholder="write the tactic" aria-label="Other tactic" hidden>
                </div>
              </div>
              <div class="compose-row">
                <div class="compose-field">
                  <label class="compose-label" for="compose-team-coach">Coach <span class="compose-opt">(optional)</span></label>
                  <select class="compose-input compose-select" id="compose-team-coach" data-picker data-picker-rich data-picker-search>
                    <option value="">no coach</option>
                    ${ocPickerOptions}
                    <option value="__other">Other</option>
                  </select>
                  <input class="compose-input compose-other-input" id="compose-team-coach-other" type="text" maxlength="80" placeholder="write the coach name" aria-label="Other coach name" hidden>
                </div>
                <div class="compose-field">
                  <label class="compose-label" for="compose-team-captain">Captain <span class="compose-opt">(from members)</span></label>
                  <select class="compose-input compose-select" id="compose-team-captain" data-picker>
                    <option value="">no captain</option>
                  </select>
                  <p class="compose-hint">The captain gets a star beside their name.</p>
                </div>
              </div>
              <div class="compose-field">
                <label class="compose-label" for="compose-team-member">Team Members <span class="compose-opt">(no limit)</span></label>
                <div class="compose-oc-gallery-add">
                  <select class="compose-input compose-select" id="compose-team-member" data-picker data-picker-rich data-picker-search>
                    <option value="">choose a character or Other…</option>
                    ${ocPickerOptions}
                    <option value="__other">Other</option>
                  </select>
                  <button type="button" class="btn btn-ghost btn-small" data-team-member-add>add member</button>
                </div>
                <div class="team-member-other" data-team-member-other-fields hidden>
                  <div class="compose-field">
                    <label class="compose-label" for="compose-team-member-other">Member Name <span class="compose-opt">(required)</span></label>
                    <input class="compose-input compose-other-input" id="compose-team-member-other" type="text" maxlength="80" placeholder="write the member name" aria-label="Other member name" hidden>
                  </div>
                  <div class="compose-row">
                    <div class="compose-field">
                      <label class="compose-label" for="compose-team-member-position">Position <span class="compose-opt">(optional)</span></label>
                      <select class="compose-input compose-select" id="compose-team-member-position" data-picker>
                        <option value="">no position</option>
                        ${teamMemberPositionOptions}
                      </select>
                    </div>
                    <div class="compose-field">
                      <label class="compose-label" for="compose-team-member-element">Element <span class="compose-opt">(optional)</span></label>
                      <select class="compose-input compose-select" id="compose-team-member-element" data-picker>
                        <option value="">no element</option>
                        ${teamMemberElementOptions}
                      </select>
                    </div>
                  </div>
                  <div class="compose-field">
                    <label class="compose-label" for="compose-team-member-picture">Member Picture <span class="compose-opt">(optional)</span></label>
                    <input class="compose-file" id="compose-team-member-picture" type="file" accept="image/png,image/jpeg,image/webp,image/gif">
                    <p class="compose-hint">Shows in the portrait column on the team page. Big images are shrunk before upload.</p>
                    <p class="compose-hint" data-team-member-picture-note hidden></p>
                    <button type="button" class="link-btn" data-team-member-picture-clear hidden>remove picture</button>
                  </div>
                </div>
                <ul class="compose-team-list" data-team-members-list hidden></ul>
              </div>
              <div class="compose-field">
                <span class="compose-label">Formations <span class="compose-opt">(optional)</span></span>
                <div class="compose-row">
                  <div class="compose-field">
                    <label class="compose-label" for="compose-team-formation">Layout</label>
                    <select class="compose-input compose-select" id="compose-team-formation" data-picker>
                      ${teamFormationOptions}
                    </select>
                  </div>
                  <div class="compose-field">
                    <label class="compose-label" for="compose-team-formation-name">Formation Name <span class="compose-opt">(optional)</span></label>
                    <input class="compose-input" id="compose-team-formation-name" type="text" maxlength="60" placeholder="leave blank to use the layout">
                  </div>
                </div>
                <div class="compose-row">
                  <div class="compose-field">
                    <label class="compose-label" for="compose-team-formation-of">Offence (OF) stars</label>
                    <select class="compose-input compose-select" id="compose-team-formation-of" data-picker>
                      <option value="">no stars</option>
                      ${teamStarOptions}
                    </select>
                  </div>
                  <div class="compose-field">
                    <label class="compose-label" for="compose-team-formation-df">Defence (DF) stars</label>
                    <select class="compose-input compose-select" id="compose-team-formation-df" data-picker>
                      <option value="">no stars</option>
                      ${teamStarOptions}
                    </select>
                  </div>
                </div>
                <div class="compose-field">
                  <label class="compose-label" for="compose-team-formation-desc">Game Description <span class="compose-opt">(optional)</span></label>
                  <input class="compose-input" id="compose-team-formation-desc" type="text" maxlength="160" placeholder="like Resistance: Japan's 3-4-3 is a balance formation.">
                </div>
                <div class="compose-field">
                  <label class="compose-label" for="compose-team-formation-image">Formation Picture <span class="compose-opt">(optional)</span></label>
                  <input class="compose-file" id="compose-team-formation-image" type="file" accept="image/png,image/jpeg,image/webp,image/gif">
                  <p class="compose-hint" data-team-formation-image-note hidden></p>
                  <button type="button" class="link-btn" data-team-formation-image-clear hidden>remove picture</button>
                </div>
                <div>
                  <button type="button" class="btn btn-ghost btn-small" data-team-formation-add>add formation</button>
                </div>
                <ul class="compose-team-list" data-team-formations-list hidden></ul>
              </div>
              <div class="compose-field">
                <span class="compose-label">Tactic Entries <span class="compose-opt">(optional, shown in the tactics table)</span></span>
                <div class="compose-row">
                  <div class="compose-field">
                    <label class="compose-label" for="compose-team-tactic-name">Tactic Name</label>
                    <input class="compose-input" id="compose-team-tactic-name" type="text" maxlength="60" placeholder="Infinite Zero">
                  </div>
                  <div class="compose-field">
                    <label class="compose-label" for="compose-team-tactic-desc">Description <span class="compose-opt">(optional)</span></label>
                    <input class="compose-input" id="compose-team-tactic-desc" type="text" maxlength="160" placeholder="Transport an opposing player to outer space, and steal the ball!">
                  </div>
                </div>
                <div class="compose-field">
                  <label class="compose-label" for="compose-team-tactic-image">Tactic Picture <span class="compose-opt">(optional)</span></label>
                  <input class="compose-file" id="compose-team-tactic-image" type="file" accept="image/png,image/jpeg,image/webp,image/gif">
                  <p class="compose-hint" data-team-tactic-image-note hidden></p>
                  <button type="button" class="link-btn" data-team-tactic-image-clear hidden>remove picture</button>
                </div>
                <div>
                  <button type="button" class="btn btn-ghost btn-small" data-team-tactic-add>add tactic</button>
                </div>
                <ul class="compose-team-list" data-team-tactics-list hidden></ul>
              </div>
              <div class="compose-field">
                <label class="compose-label" for="compose-team-kit">Kit / Uniform Photos <span class="compose-opt">(optional, up to 5)</span></label>
                <input class="compose-file" id="compose-team-kit" type="file" accept="image/png,image/jpeg,image/webp,image/gif" multiple>
                <p class="compose-hint">JPG, PNG, WebP, or GIF. Big images are shrunk to 1600 px before upload. Up to 5 photos.</p>
                <p class="compose-hint" data-team-kit-note hidden></p>
                <ul class="compose-team-kit-list" data-team-kit-list hidden></ul>
              </div>
              <div class="compose-field">
                <label class="compose-label" for="compose-team-details">Extra Details <span class="compose-opt">(optional)</span></label>
                <textarea class="compose-input compose-textarea compose-textarea--tall" id="compose-team-details" rows="10" placeholder="## history&#10;text here…&#10;&#10;## relationships&#10;- text here…&#10;&#10;## trivia&#10;- text here…"></textarea>
                <p class="compose-hint">The text starts with <code>## history</code>, <code>## relationships</code>, and <code>## trivia</code>. Fill only the parts you want; empty sections do not show on the team page. Add or remove headings as you like. This text shows just before the members table.</p>
                ${formattingGuide()}
              </div>
            </div>
            <div data-mode-body="manage" hidden>
              <fieldset class="compose-block">
                <legend class="compose-label">edit or delete</legend>
                <div class="seg compose-seg" role="radiogroup" aria-label="Feed post, chapter, character, misc page, story, or team">
                  <button type="button" class="seg-btn is-active" data-manage-kind="post" role="radio" aria-checked="true">feed post</button>
                  <button type="button" class="seg-btn" data-manage-kind="chapter" role="radio" aria-checked="false">chapter</button>
                  <button type="button" class="seg-btn" data-manage-kind="oc" role="radio" aria-checked="false">character</button>
                  <button type="button" class="seg-btn" data-manage-kind="misc" role="radio" aria-checked="false">misc page</button>
                  <button type="button" class="seg-btn" data-manage-kind="story" role="radio" aria-checked="false">story</button>
                  <button type="button" class="seg-btn" data-manage-kind="team" role="radio" aria-checked="false">team</button>
                </div>
              </fieldset>
              <div data-manage-body="post">
                <div class="compose-field">
                  <label class="compose-label" for="compose-manage-post">post</label>
                  <select class="compose-input compose-select" id="compose-manage-post"><option value="">choose a post…</option></select>
                </div>
                <div class="compose-actions">
                  <button type="button" class="btn btn-primary" data-manage-edit-post>edit post</button>
                  <button type="button" class="btn btn-ghost compose-danger" data-manage-delete-post>delete post</button>
                </div>
              </div>
              <div data-manage-body="chapter" hidden>
                <div class="compose-field">
                  <label class="compose-label" for="compose-manage-story">story</label>
                  <select class="compose-input compose-select" id="compose-manage-story">${ficOptions || '<option value="">no stories yet</option>'}</select>
                </div>
                <div class="compose-field">
                  <label class="compose-label" for="compose-manage-chapter">chapter</label>
                  <select class="compose-input compose-select" id="compose-manage-chapter"><option value="">choose a story first</option></select>
                </div>
                <div class="compose-actions">
                  <button type="button" class="btn btn-primary" data-manage-edit-chapter>edit chapter</button>
                  <button type="button" class="btn btn-ghost compose-danger" data-manage-delete-chapter>delete chapter</button>
                </div>
              </div>
              <div data-manage-body="oc" hidden>
                <div class="compose-field">
                  <label class="compose-label" for="compose-manage-oc">character</label>
                  <select class="compose-input compose-select" id="compose-manage-oc" data-picker data-picker-rich data-picker-search><option value="">choose a character…</option></select>
                </div>
                <div class="compose-actions">
                  <button type="button" class="btn btn-primary" data-manage-edit-oc>edit character</button>
                  <button type="button" class="btn btn-ghost compose-danger" data-manage-delete-oc>delete character</button>
                </div>
              </div>
              <div data-manage-body="misc" hidden>
                <div class="compose-field">
                  <label class="compose-label" for="compose-manage-misc">misc page</label>
                  <select class="compose-input compose-select" id="compose-manage-misc"><option value="">choose a page…</option></select>
                </div>
                <div class="compose-actions">
                  <button type="button" class="btn btn-primary" data-manage-edit-misc>edit misc page</button>
                  <button type="button" class="btn btn-ghost compose-danger" data-manage-delete-misc>delete misc page</button>
                </div>
              </div>
              <div data-manage-body="story" hidden>
                <div class="compose-field">
                  <label class="compose-label" for="compose-manage-fic">story</label>
                  <select class="compose-input compose-select" id="compose-manage-fic">${ficOptions || '<option value="">no stories yet</option>'}</select>
                </div>
                <div class="compose-actions">
                  <button type="button" class="btn btn-primary" data-manage-edit-story>edit story details</button>
                </div>
                <p class="compose-hint">change title, summary, status, tags, cover, or Wattpad link. to delete a whole story or change its shelf order, use GitHub.</p>
              </div>
              <div data-manage-body="team" hidden>
                <div class="compose-field">
                  <label class="compose-label" for="compose-manage-team">team</label>
                  <select class="compose-input compose-select" id="compose-manage-team"><option value="">choose a team…</option></select>
                </div>
                <div class="compose-actions">
                  <button type="button" class="btn btn-primary" data-manage-edit-team>edit team</button>
                  <button type="button" class="btn btn-ghost compose-danger" data-manage-delete-team>delete team</button>
                </div>
              </div>
              <p class="compose-hint compose-delete-note">editing opens the item in the editor. deleting asks you to confirm first: click the delete button twice. after deleting, the site updates in about a minute.</p>
            </div>
            <div class="compose-actions" data-compose-publish-row>
              <button type="submit" class="btn btn-primary" data-compose-publish>publish post</button>
              <span class="compose-hint">Publishing saves this to the site. It updates in about a minute.</span>
            </div>
            <p class="compose-msg" data-compose-form-msg role="status" aria-live="polite"></p>
          </form>
          ${moveTemplate('hissatsu')}
          ${moveTemplate('gimmicks')}
        </div>
        <aside class="compose-preview-col" aria-label="Post preview">
          <h2 class="section-title">live preview</h2>
          <div class="feed" data-compose-preview></div>
        </aside>
      </div>
    </section>
    <script type="application/json" id="compose-fics">${ficData}</script>
    <script type="application/json" id="compose-ocs">${ocsJsonForClient(archive)}</script>`;

  return layout(archive, {
    title: 'New Post',
    description: 'Write a new post, story chapter, character, team, or story for the archive!',
    active: 'post',
    body,
    scripts: ['/assets/pickers.js', '/assets/compose.js'],
  });
}

/* ---------- all pages ---------- */

export function renderArchive(archive) {
  const resolveWiki = makeWikiResolver(archive.wikiBySlug);
  const ctx = {
    wikiBySlug: archive.wikiBySlug,
    ficBySlug: new Map(archive.fics.map((fic) => [fic.slug, fic])),
    resolveWiki,
  };

  const pages = [];

  pages.push({
    path: 'index.html',
    html: renderHome(archive, ctx),
  });

  pages.push({
    path: 'stories/index.html',
    html: renderStoriesPage(archive, ctx),
  });

  for (const fic of archive.fics) {
    pages.push({
      path: `stories/${fic.slug}/index.html`,
      html: renderFicPage(archive, fic, ctx),
    });
    for (const chapter of fic.chapters) {
      pages.push({
        path: `stories/${fic.slug}/${chapter.slug}/index.html`,
        html: renderChapterPage(archive, fic, chapter),
      });
    }
  }

  pages.push({
    path: 'fanart/index.html',
    html: renderFanartPage(archive),
  });

  pages.push({
    path: 'teams/index.html',
    html: renderTeamsPage(archive, ctx),
  });

  for (const team of archive.teams || []) {
    pages.push({
      path: `teams/${team.slug}/index.html`,
      html: renderTeamPage(archive, team, ctx),
    });
  }

  pages.push({
    path: 'formations/index.html',
    html: renderFormationsPage(archive),
  });

  pages.push({
    path: 'extras/index.html',
    html: renderExtrasHome(archive),
  });

  pages.push({
    path: 'wiki/index.html',
    html: renderWikiHome(archive),
  });

  pages.push({
    path: 'wiki/characters/index.html',
    html: renderWikiPage(archive, ctx),
  });

  for (const cat of archive.miscCats || []) {
    pages.push({
      path: `wiki/${cat.id}/index.html`,
      html: renderMiscListPage(archive, cat, ctx),
    });
  }

  for (const page of archive.misc || []) {
    pages.push({
      path: `wiki/${page.catSlug}/${page.slug}/index.html`,
      html: renderMiscPage(archive, page, ctx),
    });
  }

  for (const oc of archive.ocs) {
    pages.push({
      path: `wiki/${oc.slug}/index.html`,
      html: renderOcPage(archive, oc, ctx),
    });
  }

  pages.push({
    path: 'chart/index.html',
    html: renderChartRedirect(archive),
  });

  pages.push({
    path: 'chart/edit/index.html',
    html: renderChartEditPage(archive),
  });

  pages.push({
    path: 'chart/chat/index.html',
    html: renderChatPage(archive),
  });

  pages.push({
    path: 'tierlist/index.html',
    html: renderTierlistPage(archive),
  });

  pages.push({
    path: 'compose/index.html',
    html: renderComposePage(archive),
  });

  return pages;
}
