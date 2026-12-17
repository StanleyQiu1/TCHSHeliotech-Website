import glob
import os
import re
import subprocess
import sys
import urllib.parse

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
os.chdir(ROOT)

PAGES = sorted(glob.glob("*.html"))
STYLES = [p for p in glob.glob("*.css") + glob.glob("css/**/*.css", recursive=True) if "bold" not in p]
SCRIPTS = ["js/pages/contact.js"]
RASTER = re.compile(r"(images/[^\"'\s(),]+?)\.(jpe?g|png|JPG)\b")
ATTR = re.compile(r"""(\b(?:src|srcset)=")([^"]*)(")|(url\(['"]?)([^)'"]*)(['"]?\))""")


def orientation(path):
    out = subprocess.run(["sips", "-g", "orientation", path], capture_output=True, text=True).stdout
    found = re.search(r"orientation:\s*(\d+)", out)
    return int(found.group(1)) if found else 1


def encode(path):
    target = os.path.splitext(path)[0] + ".webp"
    if os.path.exists(target) and os.path.getmtime(target) >= os.path.getmtime(path):
        return os.path.getsize(target) < os.path.getsize(path)
    if orientation(path) != 1:
        return False
    if path.lower().endswith(".png"):
        args = ["cwebp", "-quiet", "-mt", "-m", "6", "-q", "90", "-alpha_q", "100", "-exact", path, "-o", target]
    else:
        args = ["cwebp", "-quiet", "-mt", "-m", "6", "-q", "82", "-sharp_yuv", path, "-o", target]
    subprocess.run(args, check=True)
    if os.path.getsize(target) >= os.path.getsize(path):
        os.remove(target)
        return False
    return True


cache = {}


def ok(ref):
    path = urllib.parse.unquote(ref.split("?")[0])
    if path not in cache:
        cache[path] = os.path.exists(path) and encode(path)
    return cache[path]


def swap(text):
    return RASTER.sub(lambda m: f"{m.group(1)}.webp" if ok(f"{m.group(1)}.{m.group(2)}") else m.group(0), text)


changed = []
for path in PAGES + STYLES:
    text = open(path, encoding="utf-8").read()
    new = ATTR.sub(lambda m: (m.group(1) + swap(m.group(2)) + m.group(3)) if m.group(1) else (m.group(4) + swap(m.group(5)) + m.group(6)), text)
    if new != text:
        open(path, "w", encoding="utf-8").write(new)
        changed.append(path)

gallery = sorted(glob.glob("images/gallery/**/*.jpg", recursive=True))
if all(ok(path) for path in gallery):
    for path in SCRIPTS:
        text = open(path, encoding="utf-8").read()
        new = re.sub(r"(images/gallery/(?:800w/|1280w/)?\$\{name\})\.jpg", r"\1.webp", text)
        if new != text:
            open(path, "w", encoding="utf-8").write(new)
            changed.append(path)
else:
    print("gallery has files without a smaller webp; contact.js left on jpg", file=sys.stderr)

before = sum(os.path.getsize(urllib.parse.unquote(p)) for p, good in cache.items() if good and os.path.exists(p))
after = sum(os.path.getsize(os.path.splitext(p)[0] + ".webp") for p, good in cache.items() if good)
print(f"{sum(cache.values())} of {len(cache)} images now webp, {before // 1024} KB -> {after // 1024} KB")
print("changed:", ", ".join(changed))
