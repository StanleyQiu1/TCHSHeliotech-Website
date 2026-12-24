import base64
import glob
import os
import re
import subprocess
import sys
import tempfile
import urllib.parse

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
os.chdir(ROOT)

PAGES = sys.argv[1:] or sorted(glob.glob("*.html"))
WIDTH = 16
SKIP = re.compile(r"images/(sponsors|garage|type)/|logo|nobg|schematic|new-hero-car", re.I)
IMG = re.compile(r"<img\b[^>]*>")
OLD = re.compile(r"\s*--lq:url\([^)]*\);?")
BLUR = (
    "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 {wide} {tall}'>"
    "<filter id='b'><feGaussianBlur stdDeviation='.5'/><feComponentTransfer><feFuncA type='linear' slope='9'/></feComponentTransfer></filter>"
    "<image width='{wide}' height='{tall}' preserveAspectRatio='none' filter='url(#b)' href='data:image/webp;base64,{tiny}'/></svg>"
)
cache = {}


def smallest(tag):
    srcset = re.search(r'\bsrcset="([^"]+)"', tag)
    src = re.search(r'\bsrc="([^"]+)"', tag)
    if srcset:
        parts = [part.split() for part in srcset.group(1).split(",")]
        return min(parts, key=lambda part: int(part[1].rstrip("w")))[0]
    return src.group(1) if src else ""


def preview(path):
    if path not in cache:
        facts = subprocess.run(["sips", "-g", "hasAlpha", "-g", "pixelWidth", "-g", "pixelHeight", path], capture_output=True, text=True, check=True).stdout
        cache[path] = ""
        if "hasAlpha: no" in facts:
            wide, tall = (int(re.search(rf"{side}: (\d+)", facts).group(1)) for side in ("pixelWidth", "pixelHeight"))
            with tempfile.NamedTemporaryFile(suffix=".webp") as out:
                subprocess.run(["cwebp", "-quiet", "-metadata", "none", "-m", "6", "-q", "30", "-resize", str(WIDTH), "0", path, "-o", out.name], check=True)
                tiny = base64.b64encode(open(out.name, "rb").read()).decode()
            svg = BLUR.format(wide=WIDTH, tall=f"{WIDTH * tall / wide:.4g}", tiny=tiny)
            cache[path] = "data:image/svg+xml," + re.sub(r"[<>#'() ]", lambda m: f"%{ord(m.group(0)):02x}", svg)
    return cache[path]


def mark(match):
    tag = match.group(0)
    style = re.search(r'\s*\bstyle="([^"]*)"', tag)
    kept = OLD.sub("", style.group(1)).strip() if style else ""
    if style:
        tag = tag.replace(style.group(0), "")
    path = urllib.parse.unquote(smallest(tag).split("?")[0]).lstrip("/")
    data = preview(path) if path and not SKIP.search(path) else ""
    rules = ";".join(part for part in [kept.rstrip(";"), f"--lq:url({data})" if data else ""] if part)
    return f'{tag[:-1]} style="{rules}">' if rules else tag


for page in PAGES:
    text = open(page, encoding="utf-8").read()
    new = IMG.sub(mark, text)
    if new != text:
        open(page, "w", encoding="utf-8").write(new)
    print(f"{page}: {len(re.findall('--lq:', new))} previews, {len(new) - len(text):+d} bytes")
