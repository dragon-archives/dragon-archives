// Small, dependency-free markdown helpers for the archive.
// Supports: frontmatter, ## / ### headings, > quotes, - lists, --- rules,
// **bold**, *italic*, ***bold italic***, ~~strike~~, __underline__, `code`,
// ||spoiler||, [colored text]{#c94a72}, [color=red]colored text[/color],
// [links](url), ![images](/assets/images/file.jpg), and [[wiki links]].

export function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function slugify(text) {
  return (
    String(text)
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'section'
  );
}

function parseScalar(value) {
  const v = String(value).trim();
  if (v.startsWith('"') && v.endsWith('"')) {
    const inner = v.slice(1, -1);
    if (inner.includes('\\')) {
      try {
        return JSON.parse(v);
      } catch {
        return inner;
      }
    }
    return inner;
  }
  if (v.startsWith("'") && v.endsWith("'")) {
    return v.slice(1, -1);
  }
  if (v === 'true') return true;
  if (v === 'false') return false;
  return v;
}

// Reads a small YAML-ish frontmatter block. Values stay simple on purpose.
export function parseFrontmatter(raw) {
  const text = String(raw ?? '').replace(/\r\n/g, '\n');
  if (!text.startsWith('---\n')) return { data: {}, body: text };
  const close = text.search(/\n---[ \t]*(\n|$)/);
  if (close === -1) return { data: {}, body: text };
  const block = text.slice(4, close);
  let body = text.slice(close + 4);
  if (body.startsWith('\n')) body = body.slice(1);

  const data = {};
  let currentList = null;

  for (const line of block.split('\n')) {
    if (!line.trim() || line.trim().startsWith('#')) continue;

    const item = line.match(/^\s+-\s+(.*)$/);
    if (item && currentList) {
      currentList.push(parseScalar(item[1]));
      continue;
    }

    const pair = line.match(/^([A-Za-z0-9_-]+):\s*(.*)$/);
    if (!pair) continue;

    const key = pair[1];
    const value = pair[2].trim();
    currentList = null;

    if (value === '') {
      data[key] = [];
      currentList = data[key];
    } else if (value.startsWith('[') && value.endsWith(']')) {
      data[key] = value
        .slice(1, -1)
        .split(',')
        .map((part) => parseScalar(part.trim()))
        .filter((part) => part !== '');
    } else {
      data[key] = parseScalar(value);
    }
  }

  return { data, body };
}

export function extractWikiLinks(raw) {
  const found = [];
  const re = /\[\[([^\]|]+)(?:\|[^\]]+)?\]\]/g;
  let match;
  while ((match = re.exec(String(raw ?? '')))) found.push(match[1].trim());
  return found;
}

export function renderInline(text, ctx = {}) {
  const stash = [];
  const put = (html) => `\u0000${stash.push(html) - 1}\u0000`;

  let s = escapeHtml(text);

  // Protect generated HTML from the emphasis pass with placeholder tokens.
  s = s.replace(/`([^`]+)`/g, (_, code) => put(`<code>${code}</code>`));

  s = s.replace(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g, (_, target, label) => {
    const t = target.trim();
    const resolved = ctx.resolveWiki ? ctx.resolveWiki(t) : null;
    const shown = (label || (resolved && resolved.name) || t).trim();
    if (resolved) {
      return put(
        `<a class="wiki-link" href="${escapeHtml(resolved.href)}">${escapeHtml(shown)}</a>`
      );
    }
    return put(
      `<span class="wiki-link wiki-missing" title="no wiki page for this yet">${escapeHtml(shown)}</span>`
    );
  });

  s = s.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (match, label, url) => {
    if (!/^(https?:\/\/|mailto:|\/|#)/.test(url)) return match;
    const ext = /^https?:\/\//.test(url)
      ? ' target="_blank" rel="noopener noreferrer"'
      : '';
    return put(`<a class="text-link" href="${url}"${ext}>${label}</a>`);
  });

  s = s.replace(
    /\[([^\]\n]+)\]\{(#[0-9a-fA-F]{3,4}|#[0-9a-fA-F]{6}|#[0-9a-fA-F]{8}|[a-zA-Z]+)\}/g,
    (_, inner, color) =>
      `<span class="md-color" style="color:${color.toLowerCase()}">${inner}</span>`
  );
  s = s.replace(
    /\[color\s*=\s*(#[0-9a-fA-F]{3,4}|#[0-9a-fA-F]{6}|#[0-9a-fA-F]{8}|[a-zA-Z]+)\]([\s\S]+?)\[\/color\]/gi,
    (_, color, inner) =>
      `<span class="md-color" style="color:${color.toLowerCase()}">${inner}</span>`
  );
  s = s.replace(
    /\|\|([\s\S]+?)\|\|/g,
    '<label class="md-spoiler"><input type="checkbox" class="md-spoiler-toggle"><span class="md-spoiler-text">$1</span></label>'
  );

  s = s.replace(/\*\*\*([^*\n]+)\*\*\*/g, '<strong><em>$1</em></strong>');
  s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  s = s.replace(/\*([^*\n]+)\*/g, '<em>$1</em>');
  s = s.replace(/~~([^~\n]+)~~/g, '<del>$1</del>');
  s = s.replace(/__([^_\n]+)__/g, '<u>$1</u>');

  return s.replace(/\u0000(\d+)\u0000/g, (_, i) => stash[Number(i)]);
}

export function renderMarkdown(raw, ctx = {}) {
  const lines = String(raw ?? '').replace(/\r\n/g, '\n').split('\n');
  const html = [];
  const headings = [];
  let i = 0;

  const imageRe =
    /^!\[([^\]]*)\]\((\/assets\/images\/[A-Za-z0-9][A-Za-z0-9._-]*\.(?:jpe?g|png|webp|gif)|https?:\/\/[^\s)]+)\)$/i;

  const isBlockStart = (line) =>
    /^(#{2,3})\s+/.test(line) ||
    /^>\s?/.test(line) ||
    /^\s*[-*]\s+/.test(line) ||
    /^(-{3,}|\*{3,})\s*$/.test(line) ||
    /^<!--/.test(line.trim()) ||
    imageRe.test(line.trim());

  while (i < lines.length) {
    const line = lines[i];

    if (!line.trim()) {
      i++;
      continue;
    }

    // HTML comments are skipped completely.
    if (/^\s*<!--/.test(line)) {
      while (i < lines.length && !lines[i].includes('-->')) i++;
      i++;
      continue;
    }

    const heading = line.match(/^(#{2,3})\s+(.*)$/);
    if (heading) {
      const level = heading[1].length;
      const text = heading[2].trim();
      const id = slugify(text);
      headings.push({ level, text, id });
      html.push(`<h${level} id="${id}">${renderInline(text, ctx)}</h${level}>`);
      i++;
      continue;
    }

    if (/^(-{3,}|\*{3,})\s*$/.test(line)) {
      html.push('<hr>');
      i++;
      continue;
    }

    const image = line.trim().match(imageRe);
    if (image) {
      const alt = image[1].trim();
      html.push(
        `<figure class="prose-figure"><img src="${escapeHtml(image[2])}" alt="${escapeHtml(alt)}" loading="lazy">${
          alt ? `<figcaption>${renderInline(alt, ctx)}</figcaption>` : ''
        }</figure>`
      );
      i++;
      continue;
    }

    if (/^>\s?/.test(line)) {
      const buf = [];
      while (i < lines.length && /^>\s?/.test(lines[i])) {
        buf.push(lines[i].replace(/^>\s?/, ''));
        i++;
      }
      html.push(`<blockquote>${renderInline(buf.join(' '), ctx)}</blockquote>`);
      continue;
    }

    if (/^\s*[-*]\s+/.test(line)) {
      const items = [];
      while (i < lines.length && /^\s*[-*]\s+/.test(lines[i])) {
        items.push(
          `<li>${renderInline(lines[i].replace(/^\s*[-*]\s+/, ''), ctx)}</li>`
        );
        i++;
      }
      html.push(`<ul>${items.join('')}</ul>`);
      continue;
    }

    const buf = [];
    while (i < lines.length && lines[i].trim() && !isBlockStart(lines[i])) {
      buf.push(lines[i].trim());
      i++;
    }
    html.push(`<p>${renderInline(buf.join(' '), ctx)}</p>`);
  }

  return { html: html.join('\n'), headings };
}

// Removes headings (##, ###, ...) that have no text and no filled sub-headings.
// This keeps pre-filled character templates from showing empty headings.
export function stripEmptyHeadings(markdown) {
  const lines = String(markdown ?? '')
    .replace(/\r\n/g, '\n')
    .split('\n');
  const root = { level: 0, heading: null, content: [], children: [] };
  const stack = [root];

  for (const line of lines) {
    const match = /^(#{2,6})\s+.*$/.exec(line);
    if (match) {
      const node = { level: match[1].length, heading: line, content: [], children: [] };
      while (stack.length > 1 && stack[stack.length - 1].level >= node.level) stack.pop();
      stack[stack.length - 1].children.push(node);
      stack.push(node);
    } else {
      stack[stack.length - 1].content.push(line);
    }
  }

  function render(node) {
    const blocks = [];
    const bodyText = node.content.join('\n').trim();
    if (bodyText) blocks.push(bodyText);
    for (const child of node.children) {
      const rendered = render(child);
      if (rendered) blocks.push(rendered);
    }
    if (!node.heading) return blocks.join('\n\n');
    if (!blocks.length) return '';
    return node.heading + '\n' + blocks.join('\n\n');
  }
  return render(root);
}

export function countWords(markdown) {
  const plain = String(markdown ?? '')
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g, (_, a, b) => b || a)
    .replace(/\[([^\]]+)\]\{[^}]+\}/g, '$1')
    .replace(/\[\/?color(?:=[^\]]+)?\]/gi, ' ')
    .replace(/\|\|/g, ' ')
    .replace(/[#>*_`\[\]()!-]/g, ' ');
  return plain.split(/\s+/).filter(Boolean).length;
}
