import sys, uharfbuzz as hb
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.boundsPen import BoundsPen
path, out, slug, text = sys.argv[1:5]; align = sys.argv[5] if len(sys.argv) > 5 else "c"
font = TTFont(path); gs = font.getGlyphSet(); order = font.getGlyphOrder()
hbf = hb.Font(hb.Face(hb.Blob.from_file_path(path)))
cap = getattr(font['OS/2'], 'sCapHeight', 0) or font['hhea'].ascent
lines = text.split('|'); shaped = []
for line in lines:
    buf = hb.Buffer(); buf.add_str(line); buf.guess_segment_properties(); hb.shape(hbf, buf, {'kern': True})
    bp = BoundsPen(gs); x = 0
    for info, pos in zip(buf.glyph_infos, buf.glyph_positions):
        gs[order[info.codepoint]].draw(TransformPen(bp, (1,0,0,1,x+pos.x_offset,0))); x += pos.x_advance
    shaped.append((buf, bp.bounds[0], bp.bounds[2]))
maxw = max(b[2]-b[1] for b in shaped)
pen = SVGPathPen(gs); bp = BoundsPen(gs)
for li, (buf, x0, x1) in enumerate(shaped):
    x = ((maxw - (x1-x0))/2 if align == "c" else 0) - x0
    for info, pos in zip(buf.glyph_infos, buf.glyph_positions):
        t = (1,0,0,-1, x+pos.x_offset, cap - pos.y_offset + li*cap*1.45)
        g = order[info.codepoint]; gs[g].draw(TransformPen(pen, t)); gs[g].draw(TransformPen(bp, t)); x += pos.x_advance
a,b,c,d = bp.bounds; label = text.replace('|',' ').title()
open(f'{out}/{slug}.svg','w').write(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{a:.0f} {b:.0f} {c-a:.0f} {d-b:.0f}" role="img" aria-label="{label}"><title>{label}</title><path fill="currentColor" d="{pen.getCommands()}"/></svg>\n')
print(slug, round(c-a), round(d-b))
