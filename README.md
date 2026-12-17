# zay's archive

A small static site for Zay's stories, your fanart, and the OC wiki. Built with Bun and plain HTML, CSS, and JS. No frameworks, no database, no npm dependencies.

Sample note: all posts, fics, OCs, and images in `content/` and `assets/` are placeholders. Replace them with the real ones.

## Run it locally

Needs Bun (https://bun.sh).

```bash
bun run dev      # preview at http://127.0.0.1:4321 (rebuilds on refresh)
bun run build    # writes the finished site to dist/
```

## Folder map

```
content/
  site.json              site name, tagline, bio, default theme, links
  posts/                 one .json file per feed post
  fics/<slug>/fic.json   story info
  fics/<slug>/chapters/  one .md file per chapter (sorted by filename)
  ocs/<slug>.md          one OC wiki page per file
assets/
  favicon.svg
  images/                real art, covers, portraits, etc.
src/                     template, styles, browser script, markdown helpers
build.js                 turns content/ into dist/
serve.js                 local preview server
deploy.js                uploads dist/ to Nekoweb
```

## Add a feed post

Create `content/posts/YYYY-MM-DD-name.json`. Post types:

- **text**: `type`, `date`, `title`, `text` (markdown), `author`, `tags`
- **quote**: `type`, `date`, `text`, `source` (optional), `fic` (optional slug, links the source), `author`, `tags`
- **image**: `type`, `date`, `title`, `image` (`/assets/images/name.jpg`), `alt`, `caption`, `author`, `tags`
- **fic**: `type`, `date`, `fic` (story slug), `note` (optional text), `author`, `tags`

`author` is `"you"` or `"zay"`. It shows as a chip on the post.

Fanart: use an `image` post and put `"fanart"` in `tags`. It shows on the feed and on the fanart wall. Add `"oc:nyx-arden"` to connect it to an OC page, or `"fic:the-hollow-crown"` to connect it to a story.

The newest posts show first. Tags on the feed filter the stream when clicked.

## Add a story

1. Make a folder: `content/fics/my-story/`
2. Add `fic.json`:

```json
{
  "title": "my story",
  "summary": "One or two lines about it.",
  "status": "ongoing",
  "tags": ["fantasy", "oc:some-oc"],
  "cover": "/assets/images/my-cover.jpg",
  "wattpad": "https://www.wattpad.com/story/...",
  "chapters": [
    { "file": "chapters/01-first.md" },
    { "file": "chapters/02-second.md" }
  ]
}
```

3. Put each chapter in `chapters/` as a `.md` file with a title:

```md
---
title: the first chapter
---
Chapter text goes here. Leave a blank line between paragraphs.

## A scene break or heading works too.

> Quotes work like this.
```

New stories appear on the shelf, and new chapters appear on the story page, with no code changes. `status` can be `ongoing`, `complete`, or `hiatus`. If you leave out `"chapters"`, every `.md` file in `chapters/` is used in filename order. Add an `"order"` number to control shelf order.

## Add an OC

Create `content/ocs/slug-name.md`. The filename becomes the page URL (`/wiki/slug-name/`).

```md
---
name: Nyx Arden
pronouns: she/her
age: 19
role: the reluctant heir
story: the-hollow-crown
portrait: /assets/images/nyx.jpg
color: "#4EED8D"
short: One line for the wiki card.
tags: [protagonist, insomniac]
---

## appearance
Text here.

## relationships
- [[rowan-vale|Rowan Vale]] — rival, technically.
```

Link to other OCs with `[[slug|Label]]` or `[[Name]]` inside any chapter, post, or OC text. The OC page lists related characters ("see also") and pages that link back to it ("linked from"). The `color` field tints the card stripe and infobox accent.

## Markdown you can use

`## heading`, `### heading`, `> quote`, `- list item`, `---` (divider), `**bold**`, `*italic*`, `` `code` ``, `[text](https://link)`, `[[wiki link]]`, and `<!-- comments -->` (hidden). Use `##` headings in OC pages to build the automatic table of contents.

## Theme

The site-wide default is in `content/site.json`:

```json
"theme": { "preset": "mint", "font": "default" }
```

Presets: `mint`, `lilac`, `blue`, `mono`, `midnight`. Fonts: `default`, `serif`, `mono`.

Visitors can change the theme with the **theme** button in the top bar (presets, three custom colors, font). That choice is saved in their own browser only and does not change the site for others.

## Replace the placeholder images

Put real images in `assets/images/` (JPG or WebP, about 300 KB max each is plenty) and point the content files at them, like `/assets/images/nyx.jpg`. Current covers, portraits, and art are SVG placeholders.

## Shared folder and auto-deploy (GitHub)

The shared folder is this project in a GitHub repository. Every push to `main` makes GitHub Actions build the site and upload `dist/` to Nekoweb. You and Zay never need to run the deploy command by hand, and Git stops one person's push from silently overwriting the other person's work. A private repo is best because the archive has Zay's full stories.

### One-time setup

1. Make a Nekoweb account and a site, then copy your API key from https://nekoweb.org/api.
2. Create an empty repository on GitHub. A private repo is best.
3. Add the deploy secret before the first push. The workflow runs on every push to `main`, so the secret must exist first.
   - In the repo, open **Settings → Secrets and variables → Actions → New repository secret**. Name it `NEKOWEB_API_KEY` and paste your Nekoweb API key.
   - Optional: add a repository **variable** `NEKOWEB_PATH` if your site files live in a folder on Nekoweb (for example `/yourname.nekoweb.org`). Leave it out for a site at the root.
   - Optional: add a repository **variable** `NEKOWEB_SITE` only if you upload to someone else's Nekoweb site.
4. Connect this folder to the repo and push it (this folder already has a first commit):

```bash
git remote add origin https://github.com/YOUR-NAME/YOUR-REPO.git
git push -u origin main
```

If Git says it does not know your name or email (on a new computer), set them once so your commits have your name:

```bash
git config --global user.name "your name"
git config --global user.email "you@example.com"
```

5. Open the **Actions** tab and check that "Build and deploy to Nekoweb" passes. It runs on every push to `main`, and you can also start it by hand from that tab.
6. Open **Settings → Collaborators → Add people** and invite Zay's GitHub account.

### Everyday use

- Pull first: `git pull`.
- Add your post, story, chapter, OC, or image (see the sections above).
- Commit and push:

```bash
git add -A
git commit -m "add zay's new post"
git push
```

- GitHub Actions builds and uploads the site. Check the **Actions** tab if the live site does not change after a minute or two.

No Git on your computer? You can add files on GitHub.com: open the repo, click **Add file → Create new file** (or **Upload files**), type the path and content, then click **Commit changes**. To change a file, open it and click the pencil button. That works in a browser on any computer.

### How to avoid overwriting each other

- Give each new post, story, OC, and image its own new file or folder. Examples: `content/posts/2026-12-20-you-news.json`, `content/fics/new-story/fic.json`, `content/ocs/new-oc.md`, `assets/images/zay-art.png`.
- Put your name in new post filenames so two posts on the same day do not clash: `2026-12-20-you-title.json` and `2026-12-20-zay-title.json`.
- Do not both edit the same existing file at the same time. Git will reject the second push and ask that person to pull and merge first, so nothing is lost.
- For a new story, leave out `"chapters"` in `fic.json`. Then every `.md` file in `chapters/` is picked up automatically, and you and Zay can add chapters as new files without editing `fic.json`. Some existing stories list chapters in `fic.json`; for those, add the new chapter file and add its path to that list.
- `content/site.json` holds the shared site settings. Change it only when you mean to change the whole site.

### Deploy by hand (optional)

`bun run deploy` builds the site locally and uploads `dist/` straight to Nekoweb. Set `NEKOWEB_API_KEY` (and `NEKOWEB_PATH` if needed) in your shell, or put `NEKOWEB_API_KEY=...` in a local `.env` file. Do not commit that file.

Notes:
- If the API reports a bad path, check your Nekoweb file manager. If your files live inside a folder such as `/yourname.nekoweb.org`, set `NEKOWEB_PATH` to that folder instead of `/`.
- Deleted or renamed files are not removed from Nekoweb automatically. Delete old ones in the Nekoweb file manager.
- If you get a `429` error, you are being rate limited. Wait a bit and run the deploy again.

For now the default theme is set to `mint` with the site-wide palette: mint `#4EED8D` as main, lilac `#DFC2F2` as second, blue `#2F55BA` as accent, plus white and black.
