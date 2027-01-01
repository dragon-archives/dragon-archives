# zay's archive

A small static site for Zay's stories, your fanart, and the OC wiki. Built with Bun and plain HTML, CSS, and JS. No frameworks, no database, no npm dependencies.

Live site: https://drakonverse.nekoweb.org (rebuilt and uploaded on every push to `main`).

The archive holds Zay's stories: Inazuma Eleven: Journey of Atlas, Inabikari Storm, and Altered Season 1, plus the OC wiki, teams, and fanart.

## Run it locally

Needs Bun (https://bun.sh).

```bash
bun run dev      # preview at http://127.0.0.1:4321 (rebuilds on refresh)
bun run build    # writes the finished site to dist/
```

## Folder map

```
content/
  site.json              site name, tagline, bio, header photo, default theme, links
  posts/                 one .json file per feed post
  fics/<slug>/fic.json   story info
  fics/<slug>/chapters/  one .md file per chapter (sorted by filename)
  ocs/<slug>.md          one OC wiki page per file
  misc/<slug>.md         one misc wiki page per file (items, locations, systems, others)
  teams/<slug>.json      one team for the Teams page per file
assets/
  favicon.png
  cursors/               Floradinn mouse cursor images (.png)
  music/                 songs and cover images for the vinyl music player
  images/                real art, covers, portraits, etc.
  images/headers/        home page header photos (rotated at random)
src/                     template, styles, browser scripts (theme, compose), markdown helpers
build.js                 turns content/ into dist/
serve.js                 local preview server
deploy.js                uploads dist/ to Nekoweb
```

## Edit, delete, or add posts in the browser (no coding)

You can do all of this on GitHub.com. You do not need to install anything.

1. Open the repo: https://github.com/dragon-archives/dragon-archives
2. Open the folder `content`, then `posts`. Each file in there is one feed post.
3. **Edit a post:** click the file, click the pencil icon near the top right, change the words, then click **Commit changes**.
4. **Delete a placeholder post:** open the file, click the trash can icon near the top right, then click **Commit changes**.
5. **Add a post:** click **Add file → Create new file**. In the file name box type `content/posts/2026-12-20-your-name.json` (use today's date and any short name). Copy the text from an existing post, paste it, change the words, then click **Commit changes**.

After you commit, GitHub rebuilds the site and uploads it to Nekoweb by itself. Wait about 1–2 minutes, then refresh the live site. Open the **Actions** tab to check for a green check mark.

Tips:

- Change only the words between the quote marks `"` and the values in brackets. Keep the quotes and commas exactly as they are.
- If the build fails, open the **Actions** tab. The error names the file, and it is usually a missing quote or comma.
- `date` is the day shown on the post, like `2026-12-20`. The newest date shows first.
- To remove a placeholder story, open `content/fics/<story>/`, delete its files (trash can on each file), then delete `fic.json` last. The empty folder goes away by itself.
- To remove a placeholder OC, open `content/ocs/` and delete its `.md` file. To remove placeholder art, delete its post in `content/posts/` (and the image in `assets/images/` if you want).

You can also edit the same files on your computer with any text editor, then run `bun run dev` to preview. On Windows, open the project folder and double-click a file in `content/posts/` to open it in Notepad.

## Post from the site (no file editing)

The site has its own post form at https://drakonverse.nekoweb.org/compose/ — click the **+ post** button in the top bar, or **new post** in the footer. It works like a simple Tumblr post form. There are four modes:

- **feed post**: pick **text**, **quote**, **image**, or **fic update**, write the post, check the live preview, and press **publish post**. For an **image** post you can pick several images at once: the preview shows them as a collage, and clicking any image opens a viewer with all of them at full size. An image post also has an optional **artist** list: **Rue**, **Crisis**, or **Other**. Pick **Other** to type a name; if you leave the text field blank, the post says "Other". The post saves it as `artist` and shows "art by …" under the images.
- **story chapter**: pick an existing story and add the next chapter, or choose **start a new story** to make a new story with its title, summary, status, tags, optional cover and Wattpad link, plus its first chapter. Press **publish chapter** or **create story**.
- **edit or delete → story**: choose a story and press **edit story details** to change its title, summary, status, tags, Wattpad link, or cover. Press **save changes**. Deleting a whole story still needs GitHub.
- **character**: add an OC wiki entry with name, pronouns (a drop-down list: **He/Him**, **She/Her**, **They/Them**, or **Others**; pick **Others** to type your own text, or leave it blank to show and save "Others"), age, role, story, character type (OC, Canon, or Other), created by (By Zay, By Rue, By RueZay, or Other), card colour, one-line summary, tags, optional portrait, an optional **artist** list (**Rue**, **Crisis**, or **Other**; pick **Other** to type a name, or leave it blank to show "Other"), optional **hissatsu** and **gimmicks** tables (each row has a type with an icon, a photo, a name, an element with an icon, and a description), and the character text. The artist saves as `artist` and shows "art by …" in the character card. The story, type, and creator are required so the wiki filters work. Pick **Other** on story, character type, or created by to write your own value; if you leave that text field blank, it saves and shows "Others". The form saves `content/ocs/<name>.md` in the same format as the OC section below. Below the portrait, **gallery photos** adds several other pictures at once, and **link a feed post** adds an image post from the feed. Up to 10 images in total show in a **gallery** section under the character text on the wiki page; click one to view it full size in the image viewer. Every gallery image, including a linked feed post, can get its own optional caption, up to 150 characters. This caption is separate from the post's own caption and shows centered under the image in the gallery like on the fanart wall. If it is left blank, nothing shows under that image. Uploaded photo captions also show under the picture in the viewer. Linked feed posts show the post's own title and caption in the viewer, like on the fanart wall. In the character file this is a `gallery: [...]` line with image paths and `post:<post-slug>` entries, plus an optional `gallery_captions:` list with one caption per gallery entry. Open **more character details** for optional fields: date of birth, gender, height, weight, build, hair colour, eye colour, skin tone, distinguishing marks, accent, residence, relationship status, social status, languages, hometown, education, social class, significant other, children, friends, enemies, parents, other, hobbies, habits, religion, goals, fears, flaws, strengths, and sexual orientation. The character text starts pre-filled with `## appearance`, `## personality`, `## history`, `## relationships`, and `## trivia` headings. Fill only what you want: empty fields and empty sections do not show on the wiki page. **Gender**, **Year**, **Position**, **Element**, and **Team** are drop-down lists that show an icon with each choice (for example the MF icon and "Midfielder"). The **Team** list uses the teams added to the site, with their logos, plus **None** and **Others** (with a text field). Pick **Other** or **Others** to type your own text; if you leave the text blank, that field does not show on the wiki page. Press **publish character**.
- **misc page**: add a page for the other wiki sections (Items, Locations, Systems, or your own with Other). Fill in the required name, category, and source (pick one of the stories or Other), plus optional card colour, short description, tags, image, up to 10 gallery photos, and the page text. The text starts with `## Info`, `## History`, `## Usage`, and `## Trivia`; empty sections do not show. The form saves `content/misc/<name>.md` and the page shows at `/wiki/<category>/<name>/`. Pick Other as the category to make a new section, like "Powers"; a blank Other becomes "Others".
- **team**: add a team to the Teams page with a required team name, plus optional story (pick a story or Other), tactics (pick one or Other), coach (pick a wiki character or Other), captain, unlimited team members (pick a wiki character, or pick Other to write a name and optionally add a picture, position, and element), formations used (pick a formation number and add an optional name; if the name is blank, the number is the name), and up to 5 kit/uniform photos. Team members have no limit. Choosing a captain puts a star beside their name. Kit photos are shrunk to 1600 px before upload. The form saves `content/teams/<name>.json`. To change or remove a team later, use **edit or delete → team**.
- **edit or delete**: choose **feed post**, **chapter**, **character**, **misc page**, **story**, or **team**, pick the item from the list, then press **edit** or **delete**. Editing opens the item in the form; change it and press **save changes**. Deleting asks for a second click on the same button to confirm. Deleting a chapter also removes it from the story's chapter list in `fic.json`. Deleting an image post leaves its image file in `assets/images/`. Deleting a character leaves its portrait file in `assets/images/`.

Publishing saves `content/posts/<date>-<name>.json` for feed posts, `content/fics/<story>/chapters/NN-name.md` for chapters, `content/ocs/<name>.md` for characters, or updates `content/fics/<story>/fic.json` for story details, in the GitHub repo through the GitHub API. For a story with an explicit chapter list in `fic.json`, the form adds the new chapter to that list too. A new story is saved without a chapter list, so later chapters are picked up by filename. An uploaded image (or images), cover, or portrait is saved to `assets/images/` at the same time (big images are shrunk to 1600 px in the browser first). A post with several images saves them as `<post>-1.jpg`, `<post>-2.jpg`, and so on, and lists them in an `images` array. Then the normal GitHub Action rebuilds the site and uploads it to Nekoweb in about a minute.
- The **+ post** button and the footer **new post** link only show when this browser has a working token for the repo. Other visitors do not see them. This hides the buttons only: the `/compose/` page still opens if someone types the link, but it shows the connect box, and nothing can be saved without a token that can write to the repo.
- Text you type in the compose form is saved as a browser draft while you work. It comes back when you reopen `/compose/` in the same browser. Images are not saved in drafts, so pick image files again before publishing. Press **discard draft** to remove the saved draft, or publish to clear it automatically. The **saved drafts in this browser** list on `/compose/` shows every saved draft, with **open** and **discard** buttons for each one.
- The first time on a device, connect a GitHub token. The page shows the steps. In short: open https://github.com/settings/personal-access-tokens/new, set **Resource owner** to `dragon-archives`, give the token access to only `dragon-archives/dragon-archives`, and set **Contents** under repository permissions to **Read and write**. If the organization needs to approve the token, wait for the approval before you connect.
- Zay must be a member of the `dragon-archives` organization before their token can post. Add them under the organization's **People** page.
- The token is kept in this browser's local storage only. It is never written into the site files. Use **disconnect** to remove it from the browser, or revoke the token on GitHub at any time.
- The form needs JavaScript and internet access. It commits straight to `main`, so changes go live without opening GitHub. Deleting a whole story and changing its shelf order still need GitHub.com or a local edit for now.
- The repo name is in `content/site.json` under `repo`. Change it there if the repo is renamed. The branch is `main`.

## Add a feed post

Create `content/posts/YYYY-MM-DD-name.json`. Post types:

- **text**: `type`, `date`, `title`, `text` (markdown), `author`, `tags`
- **quote**: `type`, `date`, `text`, `source` (optional), `fic` (optional slug, links the source), `author`, `tags`
- **image**: `type`, `date`, `title`, `image` (`/assets/images/name.jpg`), or `images` (a list like `["/assets/images/a.jpg", "/assets/images/b.jpg"]`) for several pictures, `alt`, `caption`, `author`, `tags`
- **fic**: `type`, `date`, `fic` (story slug), `note` (optional text), `author`, `tags`

`author` is optional (`"you"` or `"zay"`) and is not shown on the site. Add `"pinned": true` to one post to keep it at the top of the feed with a pinned badge. Pinning a post in the editor removes the pin from the old one.

Posts sort by their `date` (newest first). Posts with the same date sort by when their file was first added to the repo (newest first), so same-day posts stay in posting order. The build reads this from git history; the GitHub Action checks out the full history for this.

Fanart: use an `image` post and put `"fanart"` in `tags`. It shows on the feed and on the fanart wall. Add `"oc:nyx-arden"` to connect it to an OC page, or `"fic:the-hollow-crown"` to connect it to a story.

Short story tags: use `storm` for Inabikari Storm, `altered` for Altered Season 1, and `atlas` for Inazuma Eleven: Journey of Atlas. Plain `storm`, `altered`, and `atlas` tags link to those stories, just like `fic:inabikari-storm`, `fic:altered-season-1`, and `fic:inazuma-eleven-journey-of-atlas`.

The newest posts show first, except the pinned post stays at the top. Same-day posts show in the order they were added (newest first). Tags on the feed filter the stream when clicked.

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

## Add a misc wiki page

The **wiki** page opens to section tiles: Characters, Items, Locations, Systems, and any extra category you make. Each section lists its pages at `/wiki/<category>/` with search and a source filter, and the top sub-nav switches sections. Character pages stay at `/wiki/<name>/`; misc pages are at `/wiki/<category>/<name>/`.

Create `content/misc/slug-name.md`. The filename becomes the page URL (`/wiki/<category>/<name>/`).

```md
---
name: Knights' Crest
category: Items
source: inabikari-storm
color: "#189E7E"
short: One line about it.
tags: [crest]
image: /assets/images/crest.webp
gallery: [/assets/images/crest-2.webp]
gallery_captions: [optional caption]
---

## Info

## History

## Usage

## Trivia

Text goes here. A link like [[jiaoling]] or [[other-misc-page]] opens that wiki page.
```

`category` can be `Items`, `Locations`, `Systems`, or any other word (it becomes a new section tile). `source` is a story slug or free text. The sections `Info`, `History`, `Usage`, and `Trivia` are a template; use any `##` headings you like, and empty ones are hidden. Misc pages and character pages can link to each other with `[[links]]`, and the "also mentioned in" box lists pages that link back. The three files `content/misc/sample-*.md` are placeholders for previewing the layout; delete them when real pages are ready.

## Add an OC

Create `content/ocs/slug-name.md`. The filename becomes the page URL (`/wiki/slug-name/`).

```md
---
name: Nyx Arden
pronouns: she/her
age: 19
role: the reluctant heir
kind: oc
creator: zay
height: 172 cm
hair: silver
residence: the hollow crown
friends: Rowan Vale
goals: to break the crown
story: the-hollow-crown
portrait: /assets/images/nyx.jpg
color: "#189E7E"
short: One line for the wiki card.
tags: [protagonist, insomniac]
---

## appearance
Text here.

## personality

## history

## relationships
- [[rowan-vale|Rowan Vale]] — rival, technically.

## trivia
```

`artist` is optional. Use `Rue`, `Crisis`, `Other`, or another name; the wiki page shows "art by …" in the character card. `kind` is `oc` or `canon` (default `oc`). `creator` is `zay`, `rue`, `ruezay`, or `others` (default `zay`). The wiki page uses them for the search and filters, along with `story`. `hissatsu` and `gimmicks` are optional lists. Each row is a JSON object with `type`, `image`, `name`, `element`, and `description`. Hissatsu types are `Shoot`, `Dribble`, `Block`, and `Catch`. Gimmick types are `Mixi Trans`, `Soul`, and `Keshin`. The wiki page shows them in tables under the character text. The profile fields are optional: `height`, `weight`, `build`, `date_of_birth`, `gender`, `year`, `hair`, `eyes`, `skin`, `marks`, `accent`, `residence`, `relationship_status`, `social_status`, `languages`, `hometown`, `education`, `social_class`, `significant_other`, `children`, `friends`, `enemies`, `parents`, `other`, `hobbies`, `habits`, `religion`, `goals`, `fears`, `flaws`, `strengths`, and `orientation`. Blank fields do not show on the wiki page. Headings in the character text with no text under them (like an empty `## history`) also do not show.

On the wiki page, the search bar filters the character cards as you type and also shows a short list of matching character names under the bar. Type a few letters (like `dra`) to see every name with those letters, even if you do not know the full name. Use the arrow keys and Enter, or click a name, to open that character's page. The list also respects the active story, type, and creator filters.

Link to other OCs with `[[slug|Label]]` or `[[Name]]` inside any chapter, post, or OC text. The OC page lists pages that mention it ("also mentioned in"). The `color` field tints the card stripe and infobox accent.

## Relationship chart

The chart maker is at `/chart/edit/`. The old `/chart/` address takes you straight there. The **extras** page in the top bar (`/extras/`) has tiles for **chart maker**, **tier list**, and **chat maker**, with the same section tabs under the top bar as the wiki. Charts show wiki characters as cards with their portrait, name, wiki page link, and an optional subtitle (like nationality or role). Colored arrows show how characters know each other. Groups draw a soft color slime shape that joins each member to the group's center, and the group name pill sits above the chart.

Anyone can open the chart maker and make a chart in the browser. In the editor:

- Click a character under **wiki characters** to place them on the chart. All characters come from `content/ocs/`; you never upload them by hand.
- Drag a character to move it. Click a character to change its subtitle or remove it from the chart.
- Press **+ group** to add a group, type a name, pick a color, and tick its members. Drag a group name on the chart to move its label, and untick **show name on chart** to hide it. The label position is saved with the group.
- Use **arrows** to pick two characters, a label, a color, and a one-way or two-way arrow. Arrow colors are red, orange, yellow, green, mint, blue, purple, and pink. The arrow label text uses the same color. Very light colors get a darker shade for the text so it stays easy to read.
- Press **download image** to save the whole chart as a PNG picture (2600 × 1700 pixels for the default 1300 × 850 chart).
- Visitors' changes stay in their own browser as a draft. They do not change the site. **reset to site chart** clears the draft and loads the site chart again.

Only a connected editor can change the site chart. Connect the same GitHub token used by `/compose/`, then the editor shows **save chart**. It saves `content/chart.json` in the repo, and the live site updates in about a minute.

The chart file only stores positions, groups, and arrows. Names and portraits are read from the OC wiki files at build time, so changes to a character page show after the next build. The default chart is 1300 × 850 units; drag the background or use + / − to zoom in the maker.

## Tier list

The tier list maker is at `/tierlist/`, under the **extras** tab in the top bar. It uses the characters from `content/ocs/`; they show up in the unranked list with their portrait and name.

- Drag a character into a tier to rank it. Drag a character between tiers to move it, or drag it back to the unranked list to remove it from the tiers.
- Edit a tier name in its colored box, and use the color box to change its color. Press **+ add tier** to add more, up to 20 tiers. Press **✕** to remove a tier; its characters go back to the unranked list.
- Press **download image** to save the finished tier list as a PNG picture (up to 2560 pixels wide). The image shows the tier rows and the ranked characters.
- Everything happens in the browser. Changes stay in this browser as a draft only, and **reset list** returns to the default five tiers (S, A, B, C, D).

## Teams

The Teams page at `/teams/` works like the OC wiki: it has a search box with suggestions, a story filter, and cards with the team logo (or an initial), team name, and story. Each card opens its own team page at `/teams/<slug>/`. The team page keeps the story, coach, captain (with a star), and kit/uniform photos. It also shows the optional **extra details** text right before the members table. The text uses markdown, like a character page. The ready-made template starts with `## history`, `## relationships`, and `## trivia`; empty sections do not show. The page adds three tables:

- **members**: number, portrait, name (with a star when that character is the team captain), position, element, gender, and year (taken from each linked wiki character). Position, element, gender, and year show as small icons only; hold the pointer on an icon to see its value in a tooltip. Values without an icon show as text. The table starts sorted by position in this order: FW → MF → DF → GK → Coach → Manager, then other values. Players with the same position sort by number (lowest first), then by name. Click a column heading to sort by that column; click it again to reverse the order. Element sorts Wind → Fire → Forest → Mountain. Gender sorts Male → Female → other/unknown.
- **formations**: picture (or the small pitch diagram when there is no picture), name, layout, OF stars, DF stars, and game description. Click a column heading to sort.
- **tactics**: picture when one is uploaded, plus the tactic name and description. Click a column heading to sort.

Add a team with the **team** mode on `/compose/`. You can upload a team logo, write optional **extra details** text (markdown, with a ready-made `## history`, `## relationships`, `## trivia` template; it shows before the members table on the team page), pick formations with a picture, name, layout, OF/DF stars and game description, and add tactic entries with a name, description, and optional picture. The file format is:

```json
{
  "name": "Aurora Storm",
  "story": "inabikari-storm",
  "logo": "/assets/images/team-aurora-storm-logo.png",
  "details": "## history\nThe team was formed after the storm.\n\n## trivia\n- Their colours are blue and gold.",
  "coach": { "name": "Zayn", "oc": "zayn" },
  "captain": { "name": "Zayn", "oc": "zayn" },
  "members": [
    { "name": "Zayn", "oc": "zayn" },
    { "name": "Drakon", "oc": "", "position": "Forward", "element": "Wind", "image": "/assets/images/team-aurora-storm-member-2.png" }
  ],
  "formations": [
    { "shape": "4-4-2", "name": "", "of": 3, "df": 4, "description": "", "image": "" },
    { "shape": "4-3-3", "name": "Storm attack", "of": 4, "df": 3, "description": "Balanced press.", "image": "/assets/images/team-aurora-storm-formation-2.png" }
  ],
  "tactics": "Pressing",
  "tacticItems": [
    { "name": "Infinite Zero", "description": "Steal the ball!", "image": "" }
  ],
  "kit": ["/assets/images/team-kit-1.jpg"]
}
```

`oc` is the wiki page slug for a linked character, or empty for a name typed in Other. A member can also have an optional `position`, `element`, `gender`, `year`, `number`, and `image` (the member picture). Linked characters get their portrait, position, and element from their wiki page. `story` can be a story slug or any text. `tactics` is one of Balanced, Offensive, Defensive, Counter-attack, Pressing, or text typed in Other. `formations[].shape` uses the formation numbers (like `4-4-2`). `of` and `df` are star counts from 0 to 5. Old teams without `logo`, `image`, `of`, `df`, or `tacticItems` still work. In the edit form on `/compose/`, pick a formation or tactic picture and press **add formation** or **add tactic** before you press **save changes**; a picture that is only picked is not saved, and the save shows a message if a picked picture is still waiting.

## Formations

The Formations page at `/formations/` has a **build a formation** builder. Pick a formation from the drop-down list (the numbers are the same as the site's formation list, like 4-4-2, 4-3-3, 4-2-3-1, 3-5-2). Fill the starting eleven: pick a wiki character, or pick **other** to upload a photo and write a name, position, and element. You can also pick a captain (a star shows beside the name), a coach, three optional supports, and reserves. The coach and supports have the same picker with search, so you can pick a wiki character or choose **other** to upload a photo and write a name, position, and element. The preview shows the board as you go: player cards with a photo, name, captain star, and the position and element icons under the name, plus reserves and one bottom panel with the manager and the supports (support cards show in the same panel as the manager, not in a separate section).

Press **download image** to save the current board as a PNG photo on your device. Each downloaded formation is kept in a small **formation history** in this browser only, with the last 3 formations. Press **load** on a history item to bring it back into the builder, or **clear formation history** to remove them all. The formation name is optional: if it is left blank, the number (like 4-4-2) is the name. Formations are not saved to the site; teams can still list their formations in the **team** form on `/compose/`.

## Chat maker

The fake chat maker is at `/chart/chat/`, under the **extras** tab in the top bar. It has two columns: **editor controls** on the left and a **live iPhone preview** on the right (stacked on mobile).

- **Chat setup:** switch between a 1-on-1 chat and a group chat, light or dark theme (`#FFFFFF` screen, `#007AFF` blue, `#E9E9EB` gray bubbles; dark `#000000`, `#0A84FF`, `#262629`), and iMessage blue or SMS green (`#34C759`) bubbles.
- **Status bar:** edit the clock time, battery percentage (the battery icon fill follows it), signal bars on/off, Wi-Fi / 5G / no network icon, and Dynamic Island or standard notch.
- **Header:** edit the contact or group name, add an unread badge count (like `12`), upload a contact or group photo (with initials fallback), and show the FaceTime icon. Group chats show overlapping member avatars in the header.
- **People:** add people from the OC wiki with the searchable picker, or pick **other** to upload your own photo and write a name. Each person has a **←** / **→** button for their side. In a 1-on-1 chat, the two people swap sides. Each person can also get an optional **group chat nickname** that shows above their incoming bubbles instead of their wiki name. New people appear in every message's **sender** drop-down.
- **Messages:** add text, photo, voice note, typing indicator, centered timestamp, or centered system message rows (small gray text like “Aimé Quintet added Bailong to the group.”). Photo rows accept an image upload and optional caption. Voice rows have an editable duration and show a play button and waveform. Typing rows show an animated gray bubble with three dots. Each message can have a Tapback reaction (heart, thumbs up, thumbs down, HA HA, ‼️, ❓) and a read receipt such as `Delivered` or `Read 9:42 AM`, which shows under sent bubbles. Consecutive messages from the same person share one curved bubble tail on the last message. Hold a row's three-dash drag handle and drag to reorder messages (or focus the handle and use the arrow keys).
- **Edit in the preview:** click any bubble to open the small editor under the phone. Change its text (or photo caption or voice duration), toggle a Tapback, move it up or down, or delete it. Click a Tapback pill to remove it.
- **Download Screenshot:** saves only the phone screen as a clean PNG at 2x resolution (780 px wide), with no editor borders or buttons. Short chats stay 780 × 1688. Longer chats become a tall screenshot up to 6000 px tall, so the whole conversation is kept. If a chat is longer than that limit, the oldest messages are trimmed. Chats are not saved to the site. **Chat history** keeps the last 3 downloaded chats in this browser only, with **load** and **remove** buttons.

## Markdown you can use

`## heading`, `### heading`, `> quote`, `- list item`, `---` (divider), `**bold**`, `*italic*`, `***bold italic***`, `~~strikethrough~~`, `__underline__`, `||Spoilers||` (hidden until clicked), `[Color text]{#c94a72}` or `[Color text]{red}` (colored text), `` `code` ``, `[text](https://link)`, `[[wiki link]]`, `![caption](/assets/images/name.jpg)` (photo, on its own line), and `<!-- comments -->` (hidden). Use `##` headings in OC pages to build the automatic table of contents. In the chapter editor, the **add photo in chapter** button uploads a photo to `assets/images/` and inserts the photo line at the cursor.

## Theme

The site-wide default is in `content/site.json`:

```json
"theme": { "preset": "blue", "font": "serif" }
```

The default is the **blue hour** preset (`blue`) with the `serif` font. Presets: `blue` (default), `rose`, `clay`, `lilac`, `marigold`, `midnight`. Fonts: `serif` (default), `default`, `mono`.

The default layout copies the Guardian Deity Tumblr theme by glenthemes: post headers, cards with light borders, and warm link colors. With the `blue` preset, the top bar and backgrounds use the bold blue hour palette from `src/styles.css`. Fonts (Lora, Funnel Sans, Gabarito, Lexend, Google Sans Code) load from Bunny Fonts, so the exact fonts need an internet connection; offline, the browser uses system fonts.

Visitors can change the theme with the **theme** button in the top bar (presets, three custom colors, font). That choice is saved in their own browser only and does not change the site for others.

## Header photos

Put header photos in `assets/images/headers/` (`.jpg`, `.jpeg`, `.png`, `.webp`, `.gif`, or `.avif`). The home page picks one at random on each refresh. In the same browser tab, the next refresh shows a different photo than the one before it. Files are listed in name order; rename them with numbers at the front to change that order. Wide images near **2:1** look best (for example 1600 × 800 px).

If `assets/images/headers/` has no images, the home page uses the single `headerImage` from `content/site.json` and its `headerAlt` text.

## Cursor

On computers with a mouse, the site uses the Floradinn cursor set from `assets/cursors/` (normal, link, text, and unavailable pointers). A smooth ice-skating wake follows the pointer, inspired by Luna Snow's trail in Marvel Rivals. It uses one canvas overlay scaled for the screen pixel ratio. Recent pointer points are smoothed with Chaikin's corner-cutting algorithm (2 passes), then drawn as one tapered ribbon: a glowing outer wake and a bright frost core. Small diamond frost crystals and round ice specks drift and fade along the path, with more sparkles on fast moves. The trail script is `src/cursor.js`.

The wake takes its colors from the active theme CSS variables: the **secondary** color for the outer glow and frosting, a near-white secondary mix for the core, and **secondary**, **accent**, and **primary** mixes for the sparkles. It changes when the theme preset or custom colors change.

Touch devices keep their normal behavior. The trail is off when the system asks for reduced motion; the cursor images still show on desktop. On desktop, open the mini music player (click the vinyl disc) to turn **cats** and **trail** on or off. Both choices are saved in the browser (`localStorage`) and stay after page loads and refreshes until turned back on.

Cursor set: "Basic Floradinn Cursor Set" by Dashat (https://www.rw-designer.com/cursor-set/floradinn), with sprites by ViperPXLS from The Spriters Resource. Released to the public domain.

## Music player

Every page has a small vinyl music player in the bottom right corner. The round record turns while a song plays and stops when paused. It stays in the corner as the visitor scrolls.

Click the vinyl to open a small panel above it. The panel shows the song title and artist, the previous / play / next buttons, a shuffle button, a loop button, a seek bar with the time played and the song length, and a **tracks** button that opens the song list. Shuffle plays a random next song. Loop plays the same song again when it ends. Click the vinyl again (or press Escape) to fold the panel back to just the record. When a song ends, the next song starts by itself; after the last song, it goes back to the first one.

The player remembers the song, the time played, whether it was playing, shuffle, loop, and whether the panel was open in the visitor's browser (key `zay-player`). When a visitor opens another page, the player returns to the same spot and tries to keep playing. If the browser blocks sound until a click, the visitor presses play to continue.

Edit `content/music.json` to set the songs:

```json
{
  "tracks": [
    {
      "title": "song name",
      "artist": "artist name",
      "src": "/assets/music/song.mp3",
      "cover": "/assets/music/song-cover.jpg"
    }
  ]
}
```

Put song files and cover images in `assets/music/`. Use `.mp3` or `.ogg` files, about 3–5 MB each. The songs are public files, so anyone can download them. The player script is `src/player.js`. The current cover for the vinyl is `vinyl-cover.jpg`.

## Images

Put images in `assets/images/` (JPG or WebP, about 300 KB max each is plenty) and point the content files at them, like `/assets/images/nyx.jpg`. All three stories use their own covers in `assets/images/`. All placeholder art, portraits, and covers are removed.

## Shared folder and auto-deploy (GitHub)

The shared folder is this project in a GitHub repository. Every push to `main` makes GitHub Actions build the site and upload `dist/` to Nekoweb. You and Zay never need to run the deploy command by hand, and Git stops one person's push from silently overwriting the other person's work. A private repo is best because the archive has Zay's full stories.

### One-time setup

1. Make a Nekoweb account and a site, then copy your API key from https://nekoweb.org/api.
2. Create an empty repository on GitHub. A private repo is best.
3. Add the deploy secret before the first push. The workflow runs on every push to `main`, so the secret must exist first.
   - In the repo, open **Settings → Secrets and variables → Actions → New repository secret**. Name it `NEKOWEB_API_KEY` and paste your Nekoweb API key.
   - Add a repository **variable** `NEKOWEB_PATH` with the site folder on Nekoweb. For this archive it is `/drakonverse.nekoweb.org`. (On newer Nekoweb accounts each site lives in its own folder like that. Uploading to `/` puts files outside the site folder, and the live page does not change.)
   - Optional: add a repository **variable** `NEKOWEB_SITE` only if the API key belongs to a different Nekoweb account that was given edit access to Zay's site. Use Zay's Nekoweb username.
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
6. Add Zay's GitHub account to the `dragon-archives` organization under the organization's **People** page, then give them write access on the repo under **Settings → Collaborators and teams**.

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

Use this when GitHub Actions is stuck or used up its minutes.

1. Put your Nekoweb API key in a file named `.env` in the project folder, next to `package.json`. The file must contain these two lines:

```
NEKOWEB_API_KEY=your-nekoweb-api-key
NEKOWEB_PATH=/drakonverse.nekoweb.org
```

`.env` is already in `.gitignore`, so Git never commits it. Do not rename it or add it to Git.
2. On Windows, double-click `publish.cmd` in the project folder. It pulls the latest changes, builds the site, and uploads `dist/` to Nekoweb. The first run needs an internet connection and Bun installed.
3. In Git Bash or a terminal, you can also run `bun run deploy` from the project folder. Bun reads the key from `.env` by itself.

Press `Ctrl+F5` on the live site after the upload, because Nekoweb caches pages for up to 5 days.

Notes:
- If the API reports a bad path, check your Nekoweb file manager. If your files live inside a folder such as `/drakonverse.nekoweb.org`, set `NEKOWEB_PATH` to that folder instead of `/`.
- The deploy packs `dist/` into one zip, uploads it, and unpacks it over the site folder. New files replace old files, and the site stays online during the upload. After the unpack works, old files in the top folders that are not in `dist/` are removed from Nekoweb.
- If Nekoweb rate limits the zip import (error `429`), the deploy waits for the limit window to reset and sends the zip again. If the zip import limit is already in use, the deploy waits before it changes the site. A large upload can take a few minutes.

The default theme is `blue` (blue hour) with the `serif` font. Blue hour uses green `#189E7E` as main, purple `#8A54B8` as second, and blue `#2F55BA` as accent. The other presets are rose garden (rose `#C94A72`, plum `#6C4A8F`, gold `#B5792A`), desert clay (terracotta `#C2603A`, ochre `#D9A441`, teal `#2F6F73`), lilac haze (violet `#7B4BD6`, orchid `#C9A7F0`, indigo `#4A3BB5`), marigold & navy (marigold `#E3A51A`, navy `#2F3E6E`, steel blue `#6C8CC7`), and midnight (aqua `#3DD6C6`, pink `#FF9ECB`, gold `#FFC857` on deep indigo `#0F1226`).
