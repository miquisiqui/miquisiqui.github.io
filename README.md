# Miguel Moya — Miquisiqui

Portfolio of paintings and drawings. A static site (HTML + CSS + JS) with a browser-based admin panel, deployed on GitHub Pages.

## Structure

```
content/works/<id>.json   one file per work: title, image, series, technique, size, year, status, price…
content/site.json         name, bio, location, email, links
images/originals/         photos uploaded from the admin panel
images/large, images/thumb   generated web sizes (don't edit)
data/paintings.js, data/site.js   generated from content/ (don't edit)
admin/                    Sveltia CMS (the /admin panel) + config.yml
scripts/build.py          content/ → data/ + images
.github/workflows/deploy.yml   on every push: build → commit generated files → deploy to Pages
GUIA-MIGUEL.md            guide for Miguel (Spanish)
```

## How an upload works

1. Miguel opens `/admin`, adds a work (photo + fields) and saves.
2. Sveltia commits the JSON file and the photo (shrunk to WebP in the browser) to `main`.
3. The GitHub Action runs `scripts/build.py`. It makes the 2200px and 800px JPGs, pulls the colour palette, rebuilds `data/`, commits the result and deploys. It's live in about 1–2 minutes.

## Run locally

Double-click `start-local-server.command`, or run:

```bash
python3 scripts/build.py      # after changing anything in content/
python3 -m http.server 8000   # then open http://localhost:8000
```

Bulk-add a folder of photos as new works:

```bash
python3 scripts/build.py --import ~/Desktop/NewWorks --series Drawings
```

To try the admin panel locally, open http://localhost:8000/admin in **Chrome or Edge**, then click
**Work with Local Repository** and pick this folder (it has to be a git repo, so run `git init` first).
Saving writes straight into `content/`. Run `python3 scripts/build.py` afterwards to see the change.

Requirements: Python 3 with `pip install pillow pillow-heif`.

## Publish (when ready)

1. Create the repo (for example `miquisiqui/miquisiqui.github.io` for a root URL) and push this folder.
2. **Settings → Pages → Source: GitHub Actions.**
3. In `admin/config.yml`, set `backend.repo` to `owner/repo`.
4. Add Miguel as a collaborator and send him `GUIA-MIGUEL.md`.

## Fields on the site

- **Technique** and **Size** show "Technique —" and "Size —" until they're filled in.
- **Status** decides the price line:
  - `available` shows the price (or "Price on request"), plus an "Inquire →" link if an email or Instagram link is set.
  - `sold` shows a red dot and "Sold".
  - `not_for_sale` shows "Not for sale".
  - Empty shows "Price —".
- Works with no title show as "Untitled Nº 07", numbered oldest to newest.
