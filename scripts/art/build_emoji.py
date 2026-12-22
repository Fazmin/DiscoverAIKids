"""Builds the app's comic emoji font: every pictograph the app shows, redrawn as an inked,
halftone-shaded comic sticker. See docs/ART.md.

Input  : flat vector drawings (MIT, Microsoft Fluent Emoji) plus our own in scripts/art/originals.
Output : one COLRv0 colour font (woff2). COLRv0 is plain layered shapes, which WebKit (Mac, iPad)
         and Chromium (Windows) both draw, so every picture looks the same on every computer.

For each picture we: snap its colours to one small set of comic inks, draw a dark outline that is
heavier at the lower right, ink the edges between parts, then add a cel shadow, halftone dots and
a gloss mark. Palette 1 (dark mode) also shows a pale die-cut edge, so dark pictures stay visible.
"""

import json
import math
import re
import sys
import xml.etree.ElementTree as ET
from pathlib import Path as File

import pathops
from fontTools.feaLib.builder import addOpenTypeFeaturesFromString
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.cu2quPen import Cu2QuPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.svgLib.path import parse_path
from pathops import FillType, LineCap, LineJoin, PathOp

HERE = File(__file__).parent
ROOT = HERE.parent.parent

UPEM = 1000
VIEW = 32  # the drawings' own grid
SCALE = 32  # font units per drawing unit
ADVANCE = 1200
MIDDLE = 365  # the pictures' middle, above the baseline
ASCENT, DESCENT = 990, 260

INK = '#1b1838'
INKS = """
#1b1838 #3a3563 #5d5987 #8f8bb5 #c3c0dd #e6e4f4 #ffffff #fff3da
#ff4b4b #c21f43 #8c1238 #ff7a3d #e2561f #ffb52e #ffd93b #fff07a #e08a00
#2ecc7a #9be036 #128a57 #0b5c49 #12b5a6 #7cf0d0
#35b9f2 #a5e3ff #3f6df6 #1f4bb8 #0b6fb8
#7a5cf0 #c9b3ff #4b2f9e #a56bff
#ff6fb5 #f0257f #ffc2dc #a8125f #ff9a9a
#8a4b34 #5e2f2a #c98242 #e5a35c #f7c98e #ffe0b8 #f0b184 #c47a52
""".split()


# ---------- colour ----------


def rgb(h):
    h = h.lstrip('#')
    if len(h) == 3:
        h = ''.join(c * 2 for c in h)
    return tuple(int(h[i : i + 2], 16) / 255 for i in (0, 2, 4))


def oklab(h):
    r, g, b = (c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in rgb(h))
    l = (0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b) ** (1 / 3)
    m = (0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b) ** (1 / 3)
    s = (0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b) ** (1 / 3)
    return (
        0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s,
        1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s,
        0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s,
    )


def distance(a, b):
    a, b = oklab(a), oklab(b)
    return math.sqrt((a[0] - b[0]) ** 2 + 1.6 * ((a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2))


_nearest = {}


def comic(h):
    """The comic ink closest to a source colour."""
    h = h.lower()
    if h not in _nearest:
        _nearest[h] = min(INKS, key=lambda c: distance(h, c))
    return _nearest[h]


# ---------- shapes ----------


def combine(a, b, how):
    """Skia sometimes gives up when two curves almost touch. A nudge too small to see
    (up to 1/200 of a drawing unit) gets it past that."""
    for nudge in (0, 0.0013, -0.0021, 0.0034, -0.005):
        try:
            return pathops.op(a, move(b, nudge, nudge * 0.7) if nudge else b, how)
        except pathops.PathOpsError as error:
            problem = error
    raise problem


def union(*paths):
    out = pathops.Path()
    for p in paths:
        out = combine(out, p, PathOp.UNION)
    return out


def clip(a, b):
    return combine(a, b, PathOp.INTERSECTION)


def minus(a, b):
    return combine(a, b, PathOp.DIFFERENCE)


def outline(p, width):
    for nudge in (0, 0.0017, -0.0023, 0.0041, -0.0067, 0.011, -0.017, 0.026, -0.035):
        s = pathops.Path(p)
        s.stroke((width + nudge) * 2, LineCap.ROUND_CAP, LineJoin.ROUND_JOIN, 4)
        s.convertConicsToQuads()
        try:
            s.simplify()
            return s
        except pathops.PathOpsError as error:
            problem = error
    raise problem


def grow(p, width):
    return union(p, outline(p, width))


def shrink(p, width):
    return minus(p, outline(p, width))


def move(p, dx, dy):
    return p.transform(1, 0, 0, 1, dx, dy)


def area(p):
    return abs(p.area)


def oval(cx, cy, rx, ry=None):
    ry = rx if ry is None else ry
    k = 0.5522847498
    p = pathops.Path()
    pen = p.getPen()
    pen.moveTo((cx + rx, cy))
    pen.curveTo((cx + rx, cy + ry * k), (cx + rx * k, cy + ry), (cx, cy + ry))
    pen.curveTo((cx - rx * k, cy + ry), (cx - rx, cy + ry * k), (cx - rx, cy))
    pen.curveTo((cx - rx, cy - ry * k), (cx - rx * k, cy - ry), (cx, cy - ry))
    pen.curveTo((cx + rx * k, cy - ry), (cx + rx, cy - ry * k), (cx + rx, cy))
    pen.closePath()
    return p


def dot(x, y, r):
    """A halftone dot. Six sides are enough at this size and keep the font small."""
    p = pathops.Path()
    pen = p.getPen()
    pts = [(x + r * math.cos(a * math.pi / 3), y + r * math.sin(a * math.pi / 3)) for a in range(6)]
    pen.moveTo(pts[0])
    for q in pts[1:]:
        pen.lineTo(q)
    pen.closePath()
    return p


# ---------- reading SVG ----------


def matrix(t):
    m = (1, 0, 0, 1, 0, 0)

    def mul(a, b):
        return (
            a[0] * b[0] + a[2] * b[1],
            a[1] * b[0] + a[3] * b[1],
            a[0] * b[2] + a[2] * b[3],
            a[1] * b[2] + a[3] * b[3],
            a[0] * b[4] + a[2] * b[5] + a[4],
            a[1] * b[4] + a[3] * b[5] + a[5],
        )

    for name, args in re.findall(r'(\w+)\(([^)]*)\)', t or ''):
        v = [float(x) for x in re.split(r'[\s,]+', args.strip())]
        if name == 'translate':
            n = (1, 0, 0, 1, v[0], v[1] if len(v) > 1 else 0)
        elif name == 'scale':
            n = (v[0], 0, 0, v[1] if len(v) > 1 else v[0], 0, 0)
        elif name == 'rotate':
            a = math.radians(v[0])
            c, s = math.cos(a), math.sin(a)
            n = (c, s, -s, c, 0, 0)
            if len(v) == 3:
                n = mul(mul((1, 0, 0, 1, v[1], v[2]), n), (1, 0, 0, 1, -v[1], -v[2]))
        else:
            n = tuple(v)
        m = mul(m, n)
    return m


def read_svg(body):
    """(path, colour, opacity, line) for every shape, in drawing order."""
    root = ET.fromstring(f'<svg xmlns:xlink="http://www.w3.org/1999/xlink">{body}</svg>')
    out = []

    def shape(e):
        f = lambda k, d=0.0: float(e.get(k, d))
        if e.tag == 'path':
            p = pathops.Path()
            parse_path(e.get('d'), p.getPen())
            return p
        if e.tag == 'circle':
            return oval(f('cx'), f('cy'), f('r'))
        if e.tag == 'ellipse':
            return oval(f('cx'), f('cy'), f('rx'), f('ry'))
        if e.tag == 'rect':
            x, y, w, h = f('x'), f('y'), f('width'), f('height')
            r = min(f('rx', e.get('ry', 0)), w / 2, h / 2)
            d = (
                f'M{x + r} {y}H{x + w - r}A{r} {r} 0 0 1 {x + w} {y + r}V{y + h - r}'
                f'A{r} {r} 0 0 1 {x + w - r} {y + h}H{x + r}A{r} {r} 0 0 1 {x} {y + h - r}V{y + r}'
                f'A{r} {r} 0 0 1 {x + r} {y}Z'
                if r
                else f'M{x} {y}H{x + w}V{y + h}H{x}Z'
            )
            p = pathops.Path()
            parse_path(d, p.getPen())
            return p
        return None

    def walk(e, st):
        if e.tag in ('defs', 'clipPath', 'filter', 'mask'):
            return
        st = dict(st)
        for k in ('fill', 'stroke', 'stroke-width', 'fill-rule', 'data-line', 'stroke-linecap'):
            if e.get(k) is not None:
                st[k] = e.get(k)
        st['opacity'] = st.get('opacity', 1) * float(e.get('opacity', e.get('fill-opacity', 1)))
        if e.get('transform'):
            st['m'] = st['m'] + [matrix(e.get('transform'))]
        p = shape(e)
        if p is not None:

            def place(q):
                for m in reversed(st['m']):
                    q = q.transform(*m)
                return q

            if st.get('fill', '#000') not in ('none', 'transparent'):
                q = pathops.Path(p)
                q.fillType = FillType.EVEN_ODD if st.get('fill-rule') == 'evenodd' else FillType.WINDING
                q.convertConicsToQuads()
                q.simplify()
                out.append((place(q), st.get('fill', '#000'), st['opacity'], st.get('data-line')))
            if st.get('stroke', 'none') != 'none':
                q = pathops.Path(p)
                cap = LineCap.BUTT_CAP if st.get('stroke-linecap') == 'butt' else LineCap.ROUND_CAP
                q.stroke(float(st.get('stroke-width', 1)), cap, LineJoin.ROUND_JOIN, 4)
                q.convertConicsToQuads()
                q.simplify()
                out.append((place(q), st['stroke'], st['opacity'], st.get('data-line')))
        for c in e:
            walk(c, st)

    for c in root:
        walk(c, {'m': []})
    return out


# ---------- inking ----------

OUTER = 0.74  # outline width, in drawing units
INNER = 0.32  # lines between parts
WHITE = '#ffffff'


def ink_picture(shapes, own):
    """Turns flat shapes into comic layers: [(path, colour, alpha)], back to front."""
    # Our own drawings already use comic inks, so their colours are kept as drawn.
    parts = [(p, c.lower() if own else comic(c), o, line) for p, c, o, line in shapes if area(p) > 0.02]
    body = union(*[p for p, _, _, _ in parts])
    # The outline is a touch heavier at the lower right, like a brush line.
    edge = union(grow(body, OUTER), move(grow(body, OUTER * 0.86), 0.28, 0.36))
    layers = [(grow(edge, 0.95), WHITE, 'halo'), (edge, INK, 1)]

    beneath = []
    for p, c, o, line in parts:
        # Ink the edge of a part when it stands out from what it sits on.
        under = None
        best = 0
        for q, qc in reversed(beneath):
            a = area(clip(p, q))
            if a > best:
                best, under = a, qc
            if a > area(p) * 0.6:
                break
        dark = oklab(c)[0] < 0.42
        stands_out = under is not None and distance(c, under) > 0.2 and oklab(under)[0] > 0.42
        if line != 'no' and (line == 'yes' or (stands_out and not dark and area(p) > 5)):
            layers.append((clip(grow(p, INNER), body), INK, 1))
        layers.append((p, c, o))
        beneath.append((p, c))

    # Cel shadow and halftone along the lower right, gloss at the upper left.
    x0, y0, x1, y1 = body.bounds
    size = max(x1 - x0, y1 - y0)
    d = size * 0.075
    shade = minus(body, move(body, -d, -d * 1.1))
    if area(shade) > 0.4:
        layers.append((shade, INK, 0.2))
    inner = shrink(body, 0.5)
    dots = []
    step = 1.75
    reach = (x1 - x0) + (y1 - y0)
    row = 0
    y = y0
    while y < y1:
        x = x0 + (step / 2 if row % 2 else 0)
        while x < x1:
            t = ((x - x0) + (y - y0)) / reach
            r = (t - 0.5) * 1.35
            if r > 0.13:
                dots.append(dot(x, y, min(r, 0.56)))
            x += step
        y += step / 2
        row += 1
    if dots and area(body) > 90:
        many = pathops.Path()
        pen = many.getPen()
        for q in dots:
            q.draw(pen)
        tone = clip(minus(inner, shade), many)
        if area(tone) > 0.2:
            layers.append((tone, INK, 0.17))
    core = shrink(body, 1.0)
    if area(core) > 60:
        gloss = minus(core, move(core, 0.75, 0.85))
        window = oval(x0 + size * 0.2, y0 + size * 0.24, size * 0.26, size * 0.15)
        gloss = clip(gloss, window)
        # Leave out slivers: only marks big enough to read as a brush stroke stay.
        keep = pathops.Path()
        pen = keep.getPen()
        for c in gloss.contours:
            if area(c) > 0.5:
                c.draw(pen)
        if area(keep) > 0.5:
            layers.append((keep, WHITE, 0.75))
    return layers


def drawing(source, name):
    """A drawing's SVG. Some are another drawing turned or flipped."""
    if name in source['icons']:
        return source['icons'][name]['body']
    a = source['aliases'][name]
    turn = f"rotate({90 * a.get('rotate', 0)} 16 16)"
    if a.get('hFlip'):
        turn = 'translate(32 0) scale(-1 1) ' + turn
    if a.get('vFlip'):
        turn = 'translate(0 32) scale(1 -1) ' + turn
    return f'<g transform="{turn}">{drawing(source, a["parent"])}</g>'


# ---------- the font ----------


def main():
    wanted = json.loads(File(sys.argv[1]).read_text(encoding='utf-8'))
    source = json.loads(File(sys.argv[2]).read_text(encoding='utf-8'))
    out = File(sys.argv[3])

    colours = {}  # (hex, alpha) -> palette index
    order = ['.notdef', 'space', 'zwj', 'vs16']
    glyphs = {}
    advances = {}
    colr = {}
    cmap = {0x20: 'space', 0x200D: 'zwj', 0xFE0F: 'vs16'}
    rules = []
    empty = TTGlyphPen(None).glyph()
    for g in order:
        glyphs[g] = empty
        advances[g] = 0 if g in ('zwj', 'vs16') else 640

    def add(path, name):
        pen = TTGlyphPen(None)
        quad = Cu2QuPen(pen, 0.8, reverse_direction=True)
        s = SCALE
        t = TransformPen(quad, (s, 0, 0, -s, ADVANCE / 2 - VIEW / 2 * s, MIDDLE + VIEW / 2 * s))
        path.draw(t)
        order.append(name)
        glyphs[name] = pen.glyph()
        advances[name] = ADVANCE

    def component(cp):
        n = f'u{cp:04x}'
        if cp not in cmap:
            cmap[cp] = n
            order.append(n)
            glyphs[n] = empty
            advances[n] = ADVANCE
        return cmap[cp]

    for w in wanted:
        own = HERE / 'originals' / f"{w['cp']}.svg"
        if own.exists():
            body = re.sub(r'(?s)^.*?<svg[^>]*>|</svg>\s*$', '', own.read_text(encoding='utf-8'))
        else:
            body = drawing(source, w['fluent'])
        try:
            layers = ink_picture(read_svg(body), own.exists())
        except Exception as e:  # name the picture, then stop: a silent gap would show as a box
            raise SystemExit(f"{w['c']} {w['cp']}: {e!r}")
        cps = [int(x, 16) for x in w['cp'].split('-')]
        base = 'e' + '_'.join(f'{c:x}' for c in cps)
        stack = []
        for i, (p, c, a) in enumerate(layers):
            p.convertConicsToQuads()
            add(p, f'{base}.{i}')
            stack.append((f'{base}.{i}', colours.setdefault((c, a), len(colours))))
        order.append(base)
        glyphs[base] = glyphs[f'{base}.1']  # plain fallback: the silhouette
        advances[base] = ADVANCE
        colr[base] = stack
        if len(cps) == 1:
            cmap[cps[0]] = base
        else:
            rules.append((cps, base))

    # Joined pictures (people at work, skin tones…). Longest first; the emoji-style mark is optional.
    lines = []
    for cps, base in sorted(rules, key=lambda r: -len(r[0])):
        names = [component(c) for c in cps]
        lines.append((len(names), f"sub {' '.join(names)} by {base};"))
        soft = [n for c, n in zip(cps, names) for n in ([n, 'vs16'] if c in (0x2695, 0x2696, 0x2708, 0x2620) else [n])]
        if soft != names:
            lines.append((len(soft), f"sub {' '.join(soft)} by {base};"))
    lines.sort(key=lambda x: -x[0])

    fb = FontBuilder(UPEM, isTTF=True)
    fb.setupGlyphOrder(order)
    fb.setupCharacterMap(cmap)
    fb.setupGlyf(glyphs)
    table = fb.font['glyf']
    fb.setupHorizontalMetrics({g: (advances[g], getattr(table[g], 'xMin', 0) or 0) for g in order})
    fb.setupHorizontalHeader(ascent=ASCENT, descent=-DESCENT)
    fb.setupNameTable(
        {
            'familyName': 'Bit Comic Emoji',
            'styleName': 'Regular',
            'copyright': 'Base drawings (c) Microsoft Corporation, MIT License (Fluent Emoji). Inking and original drawings (c) Discover AI Kids.',
        }
    )
    fb.setupOS2(sTypoAscender=ASCENT, sTypoDescender=-DESCENT, usWinAscent=ASCENT + 60, usWinDescent=DESCENT + 60)
    fb.setupPost(keepGlyphNames=False)
    if lines:
        addOpenTypeFeaturesFromString(
            fb.font, 'languagesystem DFLT dflt;\nfeature ccmp {\n' + '\n'.join(l for _, l in lines) + '\n} ccmp;'
        )
    fb.setupCOLR(colr, version=0)

    def palette(dark):
        out = []
        for (c, a), _ in sorted(colours.items(), key=lambda kv: kv[1]):
            alpha = (0.94 if dark else 0) if a == 'halo' else a
            out.append((*rgb(c), alpha))
        return out

    fb.setupCPAL([palette(False), palette(True)], paletteTypes=[1, 2])
    out.parent.mkdir(parents=True, exist_ok=True)
    fb.font.flavor = 'woff2'
    fb.save(out)
    print(f'{len(colr)} pictures, {len(order)} glyphs, {len(colours)} inks, {out.stat().st_size / 1024:.0f} KB')


main()
