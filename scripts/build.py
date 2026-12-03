#!/usr/bin/env python3
"""
Build the site data from content/.

  content/site.json          -> data/site.js
  content/works/<id>.json    -> data/paintings.js
                                images/large/<id>.jpg  (2200px, for the feed / detail / full screen)
                                images/thumb/<id>.jpg  (800px, for grids)

Runs automatically on GitHub (see .github/workflows/deploy.yml) every time
something is saved from the admin panel. Run it locally to preview changes:

    python3 scripts/build.py

Bulk import: turn a folder of photos (HEIC/JPG/PNG/WEBP) into new works:

    python3 scripts/build.py --import ~/Desktop/NewPaintings --series Paintings

Needs: pip install pillow pillow-heif
"""
import argparse
import datetime as dt
import json
import os
import re
import sys

from PIL import Image, ImageOps

try:
    import pillow_heif
    pillow_heif.register_heif_opener()
except ImportError:  # HEIC support is optional
    pass

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
WORKS_DIR = os.path.join(ROOT, "content", "works")
SITE_JSON = os.path.join(ROOT, "content", "site.json")
ORIGINALS = os.path.join(ROOT, "images", "originals")
LARGE = os.path.join(ROOT, "images", "large")
THUMB = os.path.join(ROOT, "images", "thumb")
OUT_WORKS = os.path.join(ROOT, "data", "paintings.js")
OUT_SITE = os.path.join(ROOT, "data", "site.js")
SIZES = {"large": (LARGE, 2200, 84), "thumb": (THUMB, 800, 80)}
IMG_EXT = (".heic", ".heif", ".jpg", ".jpeg", ".png", ".webp", ".tif", ".tiff")


def read_js_array(path):
    """Read the JSON array inside a `window.X = [...]` file (used as a cache)."""
    if not os.path.exists(path):
        return []
    txt = open(path, encoding="utf-8").read()
    try:
        return json.loads(txt[txt.index("["): txt.rindex("]") + 1])
    except ValueError:
        return []


def write_js(path, var, data, header):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w", encoding="utf-8") as fh:
        fh.write(header + f"window.{var} = ")
        json.dump(data, fh, indent=2, ensure_ascii=False)
        fh.write(";\n")


def open_image(path):
    im = Image.open(path)
    taken = None
    try:
        ex = im.getexif()
        raw = ex.get_ifd(0x8769).get(36867) or ex.get(306)
        taken = dt.datetime.strptime(raw, "%Y:%m:%d %H:%M:%S").isoformat()
    except Exception:
        pass
    im = ImageOps.exif_transpose(im).convert("RGB")
    return im, taken


def palette(img, n=6):
    small = img.copy()
    small.thumbnail((120, 120))
    q = small.quantize(colors=n, method=Image.Quantize.MEDIANCUT)
    pal = q.getpalette()[: n * 3]
    counts = sorted(q.getcolors(), reverse=True)
    total = sum(c for c, _ in counts)
    return [{"hex": "#%02x%02x%02x" % tuple(pal[i * 3:i * 3 + 3]), "w": round(c / total, 3)}
            for c, i in counts]


def resolve(src):
    """Map an `image` value from the CMS ("/images/originals/x.webp" or "images/large/p1.jpg") to a file."""
    if not src:
        return None
    src = re.sub(r"^https?://[^/]+", "", src).lstrip("/")
    path = os.path.join(ROOT, src)
    return path if os.path.exists(path) else None


def slugify(s):
    s = re.sub(r"[^a-zA-Z0-9]+", "-", s).strip("-").lower()
    return s or "work"


def to_number(v):
    if v in (None, ""):
        return None
    try:
        return float(str(v).replace(".", "").replace(",", "")) if isinstance(v, str) else float(v)
    except ValueError:
        return None


# ---------------------------------------------------------------- import
def bulk_import(folder, series):
    os.makedirs(WORKS_DIR, exist_ok=True)
    os.makedirs(ORIGINALS, exist_ok=True)
    files = sorted(f for f in os.listdir(folder) if f.lower().endswith(IMG_EXT))
    for f in files:
        stem = slugify(os.path.splitext(f)[0])
        wid = stem
        n = 2
        while os.path.exists(os.path.join(WORKS_DIR, wid + ".json")):
            wid, n = f"{stem}-{n}", n + 1
        im, taken = open_image(os.path.join(folder, f))
        im.thumbnail((2400, 2400), Image.Resampling.LANCZOS)
        im.save(os.path.join(ORIGINALS, wid + ".jpg"), "JPEG", quality=88, optimize=True)
        entry = {
            "title": "", "image": f"/images/originals/{wid}.jpg", "series": series,
            "technique": "", "size": "", "year": "", "status": "", "price": None,
            "currency": "COP", "date": taken or dt.datetime.now().isoformat(timespec="seconds"),
            "published": True,
        }
        with open(os.path.join(WORKS_DIR, wid + ".json"), "w", encoding="utf-8") as fh:
            json.dump(entry, fh, indent=2, ensure_ascii=False)
        print("imported", f, "->", wid)


# ---------------------------------------------------------------- build
def build():
    os.makedirs(LARGE, exist_ok=True)
    os.makedirs(THUMB, exist_ok=True)

    # site settings
    site = json.load(open(SITE_JSON, encoding="utf-8")) if os.path.exists(SITE_JSON) else {}
    write_js(OUT_SITE, "SITE", site,
             "// Generated by scripts/build.py from content/site.json. Edit that file (or use /admin), not this one.\n")

    cache = {p["id"]: p for p in read_js_array(OUT_WORKS)}
    works, problems = [], []
    for fname in sorted(os.listdir(WORKS_DIR)) if os.path.isdir(WORKS_DIR) else []:
        if not fname.endswith(".json"):
            continue
        wid = fname[:-5]
        try:
            w = json.load(open(os.path.join(WORKS_DIR, fname), encoding="utf-8"))
        except json.JSONDecodeError as e:
            problems.append(f"{fname}: invalid JSON ({e})")
            continue
        if w.get("published") is False:
            continue
        src = resolve(w.get("image"))
        if not src:
            problems.append(f"{fname}: image not found ({w.get('image')!r})")
            continue

        large = os.path.join(LARGE, wid + ".jpg")
        thumb = os.path.join(THUMB, wid + ".jpg")
        prev = cache.get(wid)
        fresh = (prev and prev.get("source") == w.get("image")
                 and os.path.exists(large) and os.path.exists(thumb)
                 and os.path.getmtime(large) >= os.path.getmtime(src) - 1)
        if fresh:
            width, height, pal, taken = prev["width"], prev["height"], prev["palette"], prev.get("date")
        else:
            im, taken = open_image(src)
            width, height = im.size
            for out, (folder, edge, q) in (("large", SIZES["large"]), ("thumb", SIZES["thumb"])):
                dest = large if out == "large" else thumb
                if os.path.abspath(dest) == os.path.abspath(src):
                    continue  # never overwrite the source
                c = im.copy()
                c.thumbnail((edge, edge), Image.Resampling.LANCZOS)
                c.save(dest, "JPEG", quality=q, optimize=True, progressive=True)
            pal = palette(im)
            print("processed", wid, f"{width}x{height}")

        status = (w.get("status") or "").strip()
        works.append({
            "id": wid,
            "file": wid + ".jpg",
            "source": w.get("image"),
            "width": width, "height": height,
            "title": (w.get("title") or "").strip(),
            "technique": (w.get("technique") or "").strip(),
            "size": (w.get("size") or "").strip(),
            "year": str(w.get("year") or "").strip(),
            "series": (w.get("series") or "").strip(),
            "status": status,
            "price": to_number(w.get("price")),
            "currency": (w.get("currency") or "COP").strip(),
            "notes": (w.get("notes") or "").strip(),
            "date": w.get("date") or taken or dt.datetime.fromtimestamp(os.path.getmtime(src)).isoformat(timespec="seconds"),
            "palette": pal,
        })

    works.sort(key=lambda p: str(p["date"]), reverse=True)  # newest first
    write_js(OUT_WORKS, "PAINTINGS", works,
             "// Generated by scripts/build.py from content/works/*.json. Edit those files (or use /admin), not this one.\n")
    print(f"built {len(works)} works")
    for p in problems:
        print("WARNING:", p, file=sys.stderr)


if __name__ == "__main__":
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--import", dest="imp", metavar="FOLDER", help="create new works from every photo in FOLDER")
    ap.add_argument("--series", default="Paintings", help="series for imported works (default: Paintings)")
    a = ap.parse_args()
    if a.imp:
        bulk_import(os.path.expanduser(a.imp), a.series)
    build()
