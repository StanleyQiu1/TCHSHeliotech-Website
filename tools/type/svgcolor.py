import sys, uharfbuzz as hb
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.boundsPen import BoundsPen
path, out, slug, text, base, accent = sys.argv[1:7]
font = TTFont(path); gs = font.getGlyphSet(); order = font.getGlyphOrder()
hbf = hb.Font(hb.Face(hb.Blob.from_file_path(path)))
cap = getattr(font['OS/2'], 'sCapHeight', 0) or font['hhea'].ascent
lines = text.split('|'); shaped = []
for line in lines:
    plain = line.replace('[', '').replace(']', '')
    marks = []; inside = False
    for ch in line:
        if ch == '[': inside = True; continue
        if ch == ']': inside = False; continue
        marks.append(inside)
    buf = hb.Buffer(); buf.add_str(plain); buf.guess_segment_properties(); hb.shape(hbf, buf, {'kern': True})
    bp = BoundsPen(gs); x = 0
    for info, pos in zip(buf.glyph_infos, buf.glyph_positions):
        gs[order[info.codepoint]].draw(TransformPen(bp, (1,0,0,1,x+pos.x_offset,0))); x += pos.x_advance
    shaped.append((buf, bp.bounds[0], bp.bounds[2], marks))
maxw = max(b[2]-b[1] for b in shaped)
pens = {False: SVGPathPen(gs), True: SVGPathPen(gs)}; bp = BoundsPen(gs)
for li, (buf, x0, x1, marks) in enumerate(shaped):
    x = (maxw - (x1-x0))/2 - x0
    for info, pos in zip(buf.glyph_infos, buf.glyph_positions):
        t = (1,0,0,-1, x+pos.x_offset, cap - pos.y_offset + li*cap*1.3)
        g = order[info.codepoint]; gs[g].draw(TransformPen(pens[marks[info.cluster]], t)); gs[g].draw(TransformPen(bp, t)); x += pos.x_advance
a,b,c,d = bp.bounds
open(f'{out}/{slug}.svg','w').write(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{a:.0f} {b:.0f} {c-a:.0f} {d-b:.0f}" aria-hidden="true"><path fill="{base}" d="{pens[False].getCommands()}"/><path fill="{accent}" d="{pens[True].getCommands()}"/></svg>\n')
print(slug, round(c-a), round(d-b))
