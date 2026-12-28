"""pictures.py: draws every picture of the story pages, so that they all share the same clean shapes, light and movement.
   python3 tools/pictures.py            redraws the pictures in the website
   python3 tools/pictures.py FOLDER     redraws them in a copy of the design canvas (the .dc.html files)
It only replaces what is inside <div class="pic" data-m="...">. Your own photos and videos are never touched.
Pieces carry data-in="what start length sound": what a piece does when you arrive. site.js plays it."""
import glob
import math
import os
import re
import sys

INK, WHITE, ORANGE, DEEP = '#0b0b0b', '#ffffff', '#ff5a00', '#c44000'
GREY, LINE, DIM = '#d9d6d3', '#dcd6d2', '#4a4a4a'


def n(x):
    s = f'{x:.1f}'.rstrip('0').rstrip('.')
    return '0' if s in ('-0', '') else s


# ---------------------------------------------------------------- pieces
def attrs(a, z):
    return (f' data-in="{a}"' if a else '') + (f' data-z="{z}"' if z else '')


def css(x, y, w=None, h=None, more='', turn=0, org=None):
    s = f'position: absolute; left: {n(x)}px; top: {n(y)}px'
    if w is not None:
        s += f'; width: {n(w)}px'
    if h is not None:
        s += f'; height: {n(h)}px'
    if turn:
        s += f'; transform: rotate({n(turn)}deg)'
    if org:
        s += f'; transform-origin: {org}'
    return s + (f'; {more}' if more else '')


GLASS = {'d': '#161617', 'm': ORANGE, 'l': WHITE, 'c': 'rgba(255, 255, 255, 0.05)'}


def R(x, y, w, h, r=0, look=INK, a='', z=0, turn=0, org=None, flat=False):
    """a rounded rectangle. look: a glass (d dark, m orange, l white, c clear) or a plain colour"""
    rad = r if isinstance(r, str) else f'{n(r)}px'
    g = look in GLASS
    c = f' class="g {look}{" flat" if flat else ""}"' if g else ''
    s = f'border-radius: {rad}; ' if r else ''
    return f'<div{c}{attrs(a, z)} style="{css(x, y, w, h, s + "background-color: " + (GLASS[look] if g else look), turn, org)}"></div>'


def T(x, y, text, size, col=INK, w=None, al='', weight=800, a='', z=0, turn=0, lh=1.2, op=1):
    s = f'font-size: {n(size)}px; font-weight: {weight}; letter-spacing: -0.018em; line-height: {n(size * lh)}px; color: {col}; white-space: nowrap'
    if al:
        s += f'; text-align: {al}'
    if op != 1:
        s += f'; opacity: {op}'
    return f'<div{attrs(a, z)} style="{css(x, y, w, None, s, turn)}">{text}</div>'


def G(x, y, w, h, *kids, a='', z=0, turn=0, org=None, clip=0):
    s = f'overflow: hidden; border-radius: {n(clip)}px' if clip else ''
    return f'<div{attrs(a, z)} style="{css(x, y, w, h, s, turn, org)}">\n' + '\n'.join(kids) + '\n</div>'


def P(d, look=None, line=None, sw=0, a='', cap='round', op=1, turn='', dash=''):
    """one shape inside a drawing. look: d m l (glass), or a colour. line: a colour, for strokes"""
    if look in ('d', 'm', 'l', 'k'):
        k = f' class="v{look}"'
    else:
        k = ''
    f = '' if k else f' fill="{look or "none"}"'
    st = f' stroke="{line}" stroke-width="{n(sw)}" stroke-linecap="{cap}" stroke-linejoin="round"' if line else ''
    return f'<path{k}{attrs(a, 0)} d="{d}"{f}{st}{f" opacity=\"{op}\"" if op != 1 else ""}{f" transform=\"{turn}\"" if turn else ""}{f" stroke-dasharray=\"{dash}\"" if dash else ""}></path>'


def V(x, y, w, h, *paths, a='', z=0, turn=0, org=None, shade=''):
    """a drawing. shade: s (a soft shadow) or m (an orange glow)"""
    k = f' class="sh{" " + shade if shade != "s" else ""}"' if shade else ''
    return f'<svg{k}{attrs(a, z)} aria-hidden="true" viewBox="0 0 {n(w)} {n(h)}" style="{css(x, y, w, h, "overflow: visible", turn, org)}">' + ''.join(paths) + '</svg>'


# ---------------------------------------------------------------- shapes
def pt(x, y):
    return f'{n(x)} {n(y)}'


def poly(pts, r=8):
    """a shape with every corner rounded"""
    k, out = len(pts), []
    rs = r if isinstance(r, (list, tuple)) else [r] * k
    for i, (x, y) in enumerate(pts):
        (ax, ay), (bx, by) = pts[i - 1], pts[(i + 1) % k]
        la, lb = math.hypot(ax - x, ay - y), math.hypot(bx - x, by - y)
        c = max(-1, min(1, ((ax - x) * (bx - x) + (ay - y) * (by - y)) / (la * lb)))
        t = min(rs[i] / math.tan(math.acos(c) / 2), la * .5, lb * .5)
        p, q = (x + (ax - x) / la * t, y + (ay - y) / la * t), (x + (bx - x) / lb * t, y + (by - y) / lb * t)
        out.append(('M' if not i else 'L') + pt(*p) + f'Q{pt(x, y)} {pt(*q)}')
    return ''.join(out) + 'Z'


def rr(x, y, w, h, r):
    r = min(r, w / 2, h / 2)
    k = f'A{n(r)} {n(r)} 0 0 1 '
    return f'M{pt(x + r, y)}H{n(x + w - r)}{k}{pt(x + w, y + r)}V{n(y + h - r)}{k}{pt(x + w - r, y + h)}H{n(x + r)}{k}{pt(x, y + h - r)}V{n(y + r)}{k}{pt(x + r, y)}Z'


def circle(cx, cy, r):
    return f'M{pt(cx - r, cy)}a{n(r)} {n(r)} 0 1 1 {n(2 * r)} 0a{n(r)} {n(r)} 0 1 1 {n(-2 * r)} 0Z'


def play(cx, cy, s):
    return poly([(cx - s * .44, cy - s * .56), (cx + s * .6, cy), (cx - s * .44, cy + s * .56)], s * .1)


def smooth(pts, close=False):
    """one soft line through every point"""
    k = len(pts)
    g = (lambda i: pts[i % k]) if close else (lambda i: pts[max(0, min(k - 1, i))])
    d = 'M' + pt(*pts[0])
    for i in range(k if close else k - 1):
        p0, p1, p2, p3 = g(i - 1), g(i), g(i + 1), g(i + 2)
        d += f'C{pt(p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6)} {pt(p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6)} {pt(*p2)}'
    return d + ('Z' if close else '')


def bubble(w, h, r, side, tail=26, at=None):
    """a speech bubble and its tail, in one piece. side: left or right"""
    A = f'A{n(r)} {n(r)} 0 0 1 '
    top = f'M{pt(r, 0)}H{n(w - r)}{A}{pt(w, r)}V{n(h - r)}{A}{pt(w - r, h)}'
    end = f'H{n(r)}{A}{pt(0, h - r)}V{n(r)}{A}{pt(r, 0)}Z'
    if side == 'left':
        x = at if at is not None else r * .72
        t = f'H{n(x + tail * 1.25)}C{pt(x + tail * .95, h + tail * .2)} {pt(x + tail * .45, h + tail * .85)} {pt(x - tail * .3, h + tail)}C{pt(x + tail * .02, h + tail * .72)} {pt(x + tail * .16, h + tail * .4)} {pt(x + tail * .14, h - (2 if x < r else 0))}'
        if x < r:  # the tail starts inside the round corner
            yy = h - r + math.sqrt(max(0, r * r - (r - x - tail * .14) ** 2))
            t = t[:t.rindex(' ', 0, t.rindex(' '))] + f' {pt(x + tail * .14, yy)}'
            return top + t + f'A{n(r)} {n(r)} 0 0 1 {pt(0, h - r)}V{n(r)}{A}{pt(r, 0)}Z'
        return top + t + end
    x = w - (at if at is not None else r * .72)
    xe = x - tail * .14
    start = f'M{pt(r, 0)}H{n(w - r)}{A}{pt(w, r)}V{n(h - r)}'
    if x > w - r:
        yy = h - r + math.sqrt(max(0, r * r - (xe - (w - r)) ** 2))
        start += f'{A}{pt(xe, yy)}'
    else:
        yy = h
        start += f'{A}{pt(w - r, h)}H{n(xe)}'
    return start + f'C{pt(x - tail * .16, h + tail * .4)} {pt(x - tail * .02, h + tail * .72)} {pt(x + tail * .3, h + tail)}C{pt(x - tail * .45, h + tail * .85)} {pt(x - tail * .95, h + tail * .2)} {pt(x - tail * 1.25, h)}' + end


def jig(w, h, r, kind):
    """a jigsaw piece. kind: tab (it sticks out on the right) or slot (it goes in on the left)"""
    cy, Ro, c, f = h * .5, h * .145, h * .125, h * .05
    Y = math.sqrt((Ro + f) ** 2 - (c - f) ** 2)
    tx, ty = f + (c - f) * f / (Ro + f), Y - Y * f / (Ro + f)
    A = f'A{n(r)} {n(r)} 0 0 1 '
    s = 6
    if kind == 'tab':
        return (f'M{pt(r, 0)}H{n(w - s)}Q{pt(w, 0)} {pt(w, s)}V{n(cy - Y)}A{n(f)} {n(f)} 0 0 0 {pt(w + tx, cy - ty)}A{n(Ro)} {n(Ro)} 0 1 1 {pt(w + tx, cy + ty)}A{n(f)} {n(f)} 0 0 0 {pt(w, cy + Y)}'
                f'V{n(h - s)}Q{pt(w, h)} {pt(w - s, h)}H{n(r)}{A}{pt(0, h - r)}V{n(r)}{A}{pt(r, 0)}Z')
    return (f'M{pt(s, 0)}H{n(w - r)}{A}{pt(w, r)}V{n(h - r)}{A}{pt(w - r, h)}H{n(s)}Q{pt(0, h)} {pt(0, h - s)}V{n(cy + Y)}A{n(f)} {n(f)} 0 0 1 {pt(tx, cy + ty)}A{n(Ro)} {n(Ro)} 0 1 0 {pt(tx, cy - ty)}A{n(f)} {n(f)} 0 0 1 {pt(0, cy - Y)}'
            f'V{n(s)}Q{pt(0, 0)} {pt(s, 0)}Z')


def heart(cx, cy, s):
    p = lambda x, y: pt(cx + x * s, cy + y * s)
    return f'M{p(0, .92)}C{p(-.36, .66)} {p(-1, .22)} {p(-1, -.32)}C{p(-1, -.7)} {p(-.72, -.92)} {p(-.46, -.92)}C{p(-.24, -.92)} {p(-.08, -.8)} {p(0, -.62)}C{p(.08, -.8)} {p(.24, -.92)} {p(.46, -.92)}C{p(.72, -.92)} {p(1, -.7)} {p(1, -.32)}C{p(1, .22)} {p(.36, .66)} {p(0, .92)}Z'


def cap(cx, cy, s, col, a=''):
    """the graduation cap"""
    p = lambda x, y: (cx + x * s, cy + y * s)
    return (P(poly([p(0, -.52), p(1, -.06), p(0, .4), p(-1, -.06)], s * .06), col)
            + P(f'M{pt(*p(-.56, .3))}V{n(cy + .52 * s)}C{pt(*p(-.3, .84))} {pt(*p(.3, .84))} {pt(*p(.56, .52))}V{n(cy + .3 * s)}L{pt(*p(0, .56))}Z', col)
            + P(f'M{pt(*p(.86, .02))}V{n(cy + .62 * s)}', None, col, s * .1))


def tick(x, y, s, col, sw, a=''):
    return P(f'M{pt(x, y + s * .42)}L{pt(x + s * .36, y + s * .76)}L{pt(x + s, y)}', None, col, sw, a=a)


# ---------------------------------------------------------------- pictures that come back
def phone(x, y, w, h, *inside, r=40, z=0, a=''):
    """white screen, dark edge. The parts inside are placed from the phone's own corner"""
    e = 10
    return G(x, y, w, h, R(0, 0, w, h, r, 'd'), R(e, e, w - 2 * e, h - 2 * e, r - e, 'l', flat=True), R(w / 2 - w * .13, e + 11, w * .26, 11, 6, INK), *inside, z=z, a=a)


def says(x, y, w, h, look, side, text=None, size=36, a='', z=0, r=None, tail=26, at=None, lines=None, kids=''):
    """a speech bubble with words, or with lines that stand for words"""
    r = min(r or 34, h / 2)
    dark = look == 'd'
    k = [V(0, 0, w, h, P(bubble(w, h, r, side, tail, at), look), shade='m' if look == 'm' else 's')]
    if text:
        k.append(T(0, h / 2 - size * .6, text, size, WHITE if dark else INK, w, 'center'))
    for lx, ly, lw, lh in lines or []:
        k.append(R(lx, ly, lw, lh, lh / 2, WHITE if dark else INK))
    if kids:
        k.append(kids)
    side_at = '16% 100%' if side == 'left' else '84% 100%'
    return G(x, y, w, h, G(0, 0, w, h, *k, a=a, org=side_at), z=z)


def pill(x, y, w, h, look, text, size, a='', z=0, turn=0):
    k = [R(0, 0, w, h, h / 2, look), T(0, h / 2 - size * .6, text, size, WHITE if look == 'd' else INK, w, 'center')]
    return G(x, y, w, h, *([G(0, 0, w, h, *k, a=a)] if a else k), z=z, turn=turn)


def frame(w, h, r, *inside, e=8):
    """a white frame around a dark screen"""
    return G(0, 0, w, h, R(0, 0, w, h, r, 'l'), R(e, e, w - 2 * e, h - 2 * e, r - e, 'd', flat=True), *inside)


def ring(cx, cy, rx, ry, spots, line, gap=11, start=.25, step=.3):
    """round and round: an arc with an arrow from every word to the next one. spots: the boxes of the words (x, y, w, h)"""
    out, W, H = [], cx + rx + 20, cy + ry + 20
    at = lambda t: (cx + rx * math.cos(t), cy + ry * math.sin(t))
    where = [math.atan2((y + h / 2 - cy) / ry, (x + w / 2 - cx) / rx) for x, y, w, h in spots]
    free = lambda t: all(not (x - gap < at(t)[0] < x + w + gap and y - gap < at(t)[1] < y + h + gap) for x, y, w, h in spots)
    for i, s in enumerate(where):
        e = where[(i + 1) % len(where)]
        while e <= s:
            e += 2 * math.pi
        L = [s + (e - s) * q / 400 for q in range(401)]
        L = [t for t in L if free(t)]
        a, b = L[0], L[-1]
        (x0, y0), (x1, y1) = at(a), at(b)
        last = i == len(where) - 1
        col = ORANGE
        # the arrow head: two short strokes, turned the way the line goes
        q = at(b - .012)
        g, m = math.atan2(y1 - q[1], x1 - q[0]), 15
        hx = [(x1 - m * math.cos(g + d), y1 - m * math.sin(g + d)) for d in (.62, -.62)]
        out.append(P(f'M{pt(x0, y0)}A{n(rx)} {n(ry)} 0 0 1 {pt(x1, y1)}', None, line, 5, a=f'draw {start + i * step:.2f} .34'))
        out.append(P(f'M{pt(*hx[0])}L{pt(x1, y1)}L{pt(*hx[1])}', None, WHITE if last and line == DIM else col, 7, a=f'fade {start + i * step + .26:.2f} .16'))
    return V(0, 0, W, H, *out)


def sheet(rows, look, size=35, num=True, w=582.4, small=False):
    """the lists. rows: every line of a row, or (big, small) pairs"""
    dark, y, k = look == 'c', 22, []
    ink, line, no = (WHITE, '#3a3a3a', ORANGE) if dark else (INK, LINE, DEEP)
    for i, row in enumerate(rows):
        L = row if isinstance(row, (list, tuple)) else [row]
        a = f'left {.08 + i * .1:.2f} .45 tick'
        if small:
            h = 109.6
            kids = [T(34, 19.5, L[0], size, ink), T(34, 64.3, L[1], size - 10, ink, weight=500)]
        else:
            lh = size * 1.17
            h = 71.7 if len(L) == 1 and size > 32 else (66.2 if len(L) == 1 else 30.9 + len(L) * lh)
            top = (h + 2.4) / 2 - len(L) * lh / 2
            kids = [T(34, top, str(i + 1), size, no, lh=1.17), T(91.8, top, '<br>'.join(L), size, ink, lh=1.17)]
        k.append(G(0, y, w, h, R(34, 0, w - 68, 2, 1, line), G(0, 0, w, h, *kids, a=a), z=12))
        y += h
    k.append(R(34, y, w - 68, 2, 1, line))
    return [R(0, 0, w, y + 24, 34, look)] + k


def bars(left, right, names, dark=False):
    """two weeks next to each other. left, right: (the number, how tall)"""
    k, ink, base = [], WHITE if dark else INK, 393.6
    for i, ((num, tall), name) in enumerate(zip((left, right), names)):
        x = 17.9 + i * 243.3
        k.append(G(x, 0, 189.4, 442.2, R(0, base - tall, 189.4, tall, '18px 18px 0 0' if tall > 30 else f'{n(max(4, tall * .55))}px {n(max(4, tall * .55))}px 0 0', ('g2' if dark else 'l') if not i else 'm', a=f'grow {.12 + i * .3:.2f} .95 {"rise" if i else ""}'.strip(), org='50% 100%'),
                     T(-30, base - tall - 65, num, 49.8, ink, 249.4, 'center', a=f'count {.12 + i * .3:.2f} 1'), T(-30, 409.9, name, 26.9, ink, 249.4, 'center', 600)))
    return k + [R(0, 391.1, 468.6, 5, 2.5, ink)]


GLASS['g2'] = '#3b3a3b'


# ---------------------------------------------------------------- every picture
PIC = {}


def pic(name, *kids):
    PIC[name] = '\n'.join(kids)


# ---- About me
pic('Main3',
    V(71, -4, 201, 118, P('M100.5 104C40 78 8 44 22 20C32 2 66 -2 100.5 -2C135 -2 169 2 179 20C193 44 161 78 100.5 104', None, ORANGE, 14), P('M100.5 97C47 74 15 44 27 23C36 8 68 4 100.5 4', None, 'rgba(255,255,255,.35)', 2.4), shade='m', a='swing .1 2.2', org='50% 0'),
    G(0, 82, 342.9, 366, R(0, 37, 342.9, 329, 32, 'd'), R(152, 6, 39, 40, 10, 'd'), R(140.4, 54, 62, 13, 6.5, WHITE),
      T(28, 93, 'Tupai AI', 30, ORANGE), T(26, 128, 'Vaniessa', 62, WHITE), T(28, 203, 'Social Media and<br>Digital Marketing<br>Intern', 29, WHITE, weight=600, lh=1.14), T(28, 317.5, 'Aug 2026 to Mar 2027', 26, ORANGE), a='swing .1 2.4 clip', org='50% -70px'))

L4 = lambda flip=0: [(27, 28.5, 64, 11), (27, 52.5, 38, 11)]
pic('Main4',
    phone(120.6, 0, 227.3, 460.6, G(25, 66.8, 177.3, 223.3, R(0, 0, 177.3, 223.3, 22, 'm'), V(0, 0, 177.3, 223.3, P(play(92, 111.6, 58), WHITE)), a='up .2 .7'),
          V(25, 308, 178, 100, P(heart(17, 13, 15), INK), P('M2 53H176M2 81H104', None, GREY, 12))),
    says(347, 52.8, 117.6, 91.7, 'd', 'left', a='pop .3 .6 pop', z=46, kids=V(0, 0, 117.6, 91.7, P(heart(58.8, 46, 21), ORANGE)), tail=22),
    says(0, 120.6, 117.6, 91.7, 'd', 'right', a='pop .62 .6 pop', z=34, lines=L4(), tail=22),
    says(355, 206.4, 117.6, 91.7, 'd', 'left', a='pop .94 .6 pop', z=26, lines=L4(), tail=22),
    says(6, 288.1, 117.6, 91.7, 'd', 'right', a='pop 1.26 .6 pop', z=52, kids=V(0, 0, 117.6, 91.7, P(heart(58.8, 46, 21), ORANGE)), tail=22))


def pieces(x2, one, two):
    ink1, ink2 = (WHITE, WHITE) if one == 'd' else (INK, INK)
    return [G(x2, 0, 214, 213.3, V(0, 0, 214, 213.3, P(jig(214, 213.3, 26, 'slot'), 'm'), shade='m'), V(0, 0, 214, 213.3, cap(124, 66, 50, ink2)), T(22, 150.2, 'Education', 32, INK, 192, 'center'), a='right .2 .95 slide'),
            G(0, 0, 273, 213.3, V(0, 0, 273, 213.3, P(jig(212, 213.3, 26, 'tab'), one), shade='s'), V(0, 0, 212, 213.3, P(play(106, 74, 46), ink1)), T(0, 150.2, 'Media', 32, ink1, 212, 'center'), a='left .2 .95')]


pic('Main5', *pieces(288, 'd', 'm'))
pic('Main6', *sheet(['Social media', 'Digital marketing', 'Advertising', 'Content creation', 'Video production', 'Digital communication'], 'c'))
pic('Main7', frame(513.4, 385.8, 46, R(8, 8, 248.7, 369.8, '38px 0 0 38px', 'l', flat=True), V(8, 8, 248.7, 369.8, P(play(124, 162, 72), INK)), T(8, 301, 'Make it', 33, INK, 248.7, 'center')),
    *[R(277 + i * 57, 258.6 - t, 40, t, 9, 'm', a=f'grow {.45 + i * .15:.2f} .7 bar', org='50% 100%', z=14 + i * 9) for i, t in enumerate((70, 120, 96, 168))], T(256.7, 301.6, 'See if it works', 31, WHITE, 248.7, 'center'))

S8 = [(176.4, 0, 155.7, 62), (320, 132, 181.1, 62), (278, 338, 176.3, 62), (70, 338, 143, 62), (0, 132, 195.7, 62)]
pic('Main8', ring(254.2, 214, 168, 184, S8, DIM), *[pill(*s, 'm' if i == 4 else 'l', w, 31, a=f'pop {.2 + i * .3:.2f} .5 step', z=[18, 40, 26, 34, 54][i]) for i, (s, w) in enumerate(zip(S8, ('Create', 'Observe', 'Analyse', 'Learn', 'Try again')))])
pic('Main9',
    G(0, 0, 506.4, 235.3, R(0, 0, 506.4, 235.3, 34, 'd'), T(32, 18, 'Video', 30, WHITE), V(0, 0, 506.4, 235.3, P(play(253, 104, 64), WHITE, a='pop .25 .6 play')), R(32, 195.9, 442.4, 11, 5.5, '#4b494a'), R(32, 195.9, 442.4, 11, 5.5, ORANGE, a='wide .5 1.6', org='0 50%')),
    G(0, 251.2, 247.2, 211.4, R(0, 0, 247.2, 211.4, 34, 'd'), T(28, 20.6, 'Post', 30, WHITE), V(0, 0, 247.2, 211.4, P(heart(52, 126, 23), WHITE, a='beat .9 1 pop'), P('M106 116H212M106 142H164', None, WHITE, 11, a='draw 1 .7'))),
    G(259.2, 251.2, 247.3, 211.4, R(0, 0, 247.3, 211.4, 34, 'm'), T(28, 20.6, 'App', 30, INK), *[G(29.9 + i * 65.8, 103.7, 55.8, 55.8, R(0, 0, 55.8, 55.8, 16, 'l'), T(0, 6.4, c, 36, DEEP, 55.8, 'center'), a=f'pop {1.3 + i * .12:.2f} .5{" pop" if not i else ""}') for i, c in enumerate('+×=')]))


def tangle():
    P0 = []
    for i in range(171):
        t = i / 170
        a, turn, s = 2 * math.pi * 4.55 * t + 2.2, 2.75 * t - .5, 1 - .3 * t
        x, y = 142 * s * math.cos(a), 74 * s * math.sin(a)
        P0.append((150 + x * math.cos(turn) - y * math.sin(turn), 161 + x * math.sin(turn) + y * math.cos(turn)))
    ex, ey = P0[-1]
    return P0, ex, ey


def untie():
    """a knot that lets go: every loop is a little smaller, and the last one leaves as a straight line"""
    pts, k = [], 150
    for i in range(k + 1):
        t = i / k
        a, turn = 1.62 * math.pi + 2 * math.pi * 4 * t, 1.9 * (1 - t) ** 1.2
        big, thin = 150 - 62 * t, 58 + 6 * t
        x, y = big * math.sin(a), -thin * math.cos(a)
        # the loops lean over, one after another
        pts.append((152 + x * math.cos(turn) - y * math.sin(turn), 161 + x * math.sin(turn) + y * math.cos(turn)))
    return pts


pic('Main10', V(0, 0, 500.4, 322.8, P(smooth(untie()[::2] + [(214, 232), (262, 206), (306, 176), (356, 161), (420, 161)]), None, WHITE, 8.5, a='draw .05 1.7 scribble')),
    V(0, 0, 500.4, 322.8, P('M392 161H478', None, ORANGE, 12, a='draw 1.45 .5'), P('M448 126L484 161L448 196', None, ORANGE, 12, a='draw 1.7 .4 ding'), z=50))

pic('Main11',
    *[G(9 + i * 257.2, 0, 237.3, 91.7, R(0, 0, 237.3, 91.7, 45.9, 'm'), T(30, 25.5, f'Year {i + 1}', 34, INK), V(0, 0, 237.3, 91.7, tick(170, 32, 36, WHITE, 9, a=f'draw {.45 + i * .5:.2f} .35 stamp')), z=30 + i * 16) for i in range(2)],
    V(0, 284, 512.4, 58, P(poly([(30, 0), (482, 0), (512, 57), (0, 57)], 13), 'm'), shade='m'),
    G(3, 125.6, 506.4, 175.5, R(0, 0, 506.4, 175.5, 26, 'd'), T(0, 22, 'President', 78, WHITE, 506.4, 'center'), T(0, 119.5, 'Media Technology Association, UUM', 25.4, WHITE, 506.4, 'center', 600)))


def todo(rows, done):
    k, y = [R(0, 0, 584.9, 375.9, 34, 'l')], 22
    for i, r in enumerate(rows):
        yes = i < done
        box = [R(0, 0, 39, 39, 12, 'm', a='pop 1.05 .45 pencil'), V(0, 0, 39, 39, tick(9.5, 11.5, 20, WHITE, 5.5, a='draw 1.15 .3'))] if yes else [V(0, 0, 39, 39, P(rr(2.2, 2.2, 34.6, 34.6, 10), None, INK, 4.4))]
        k.append(G(0, y, 584.9, 65.9, R(34, 0, 516.9, 2, 1, LINE), G(34, 14.5, 520, 39, *box, T(60.3, 1.5, r, 30, INK), a=f'left {.08 + i * .1:.2f} .45 tick')))
        y += 65.9
    return k + [R(34, y, 516.9, 2, 1, LINE)]


pic('Main12', *todo(['Have the idea', 'Communicate it clearly', 'Organise the work', 'Work with different people', 'Adapt when the plan changes'], 1))
pic('Main13', *pieces(211, 'l', 'm'), pill(110.2, 251.8, 204.3, 64.6, 'l', 'Tupai AI', 36, a='pop 1.05 .55 pop', z=40))
SIGN = lambda x, y, d, look, text, i, z: G(x, y, 426.7, 89.8, G(0, 0, 426.7, 89.8, V(0, 0, 426.7, 89.8, P(poly([(0, 0), (366, 0), (426.7, 44.9), (366, 89.8), (0, 89.8)] if d > 0 else [(60.7, 0), (426.7, 0), (426.7, 89.8), (60.7, 89.8), (0, 44.9)], 13), look), shade='m' if look == 'm' else 's'), T(0 if d > 0 else 40, 22, text, 38, WHITE if look == 'd' else INK, 386, 'center'), a=f'hinge {.15 + i * .35:.2f} 1.2 knock', org='182px 50%' if d > 0 else '244px 50%'), z=z)
pic('Main14', R(232.3, 6, 24, 445.6, '12px 12px 4px 4px', 'd'), SIGN(61.8, 22, 1, 'd', 'This way?', 0, 26), SIGN(0, 127, -1, 'm', 'Or this way?', 1, 48), SIGN(61.8, 232, 1, 'd', 'Maybe here?', 2, 14))
pic('Main17', V(0, 0, 967.7, 692, P(bubble(967.7, 626, 84, 'left', 78, 86), 'l'), shade='s'), G(90, 242, 520, 120, T(0, 8, 'I want to', 92, INK, a='type .75 1.1 key'), R(390, 10, 6, 100, 3, ORANGE, a='blink 0 6'), z=30))


def leaf(L, w, bend=0.0):
    """a leaf that grows to the right from (0, 0)"""
    return f'M0 0C{pt(L * .16, -w * .82)} {pt(L * .62, -w * 1.02)} {pt(L, -w * bend)}C{pt(L * .74, w * .62)} {pt(L * .26, w * .74)} 0 0Z', f'M{pt(L * .12, -w * .02)}C{pt(L * .36, -w * .16)} {pt(L * .62, -w * .2)} {pt(L * .86, -w * (.06 + bend * .8))}'


def plant():
    stem = 'M209 446C213 392 201 334 206 276C210 226 219 178 211 74'
    k = [V(0, 0, 418.7, 454.5, P(stem, None, INK, 12, a='draw .1 1.5 grow'))]
    for i, (x, y, L, w, g, look) in enumerate([(207, 356, 150, 56, -28, 'd'), (204, 318, 140, 52, 206, 'd'), (211, 236, 122, 46, -34, 'd'), (213, 192, 106, 41, 212, 'd'), (211, 80, 96, 38, -44, 'm'), (211, 80, 96, 38, 224, 'm')]):
        flip = g > 90
        d, vein = leaf(L, w, .1)
        t = f'translate({n(x)} {n(y)}) rotate({n(g - 180 if flip else g)}) scale({"-1" if flip else "1"} 1)'
        a = f'sprout {.55 + i * .22:.2f} .8 leaf'
        k.append(V(0, 0, 418.7, 454.5, '<g transform="' + t + f'"><g data-in="{a}">' + P(d, look) + P(vein, None, 'rgba(255,255,255,.28)' if look == 'd' else 'rgba(255,255,255,.55)', 2.2) + '</g></g>', shade='m' if look == 'm' else 's', z=[34, 20, 44, 26, 38, 18][i]))
    return k + [R(0, 441, 418.7, 11, 5.5, INK)]


pic('Main18', *plant())


# ---- My internship
def city():
    """a map: blocks of buildings, the streets between them, and the way to Tupai AI"""
    W, H, k = 498.5, 422.7, []
    xs, ys = [-60, 74, 190, 352, 470, 620], [-70, 62, 176, 300, 408, 560]
    turn = lambda x, y: (W / 2 + (x - W / 2) * math.cos(-.13) - (y - H / 2) * math.sin(-.13), H / 2 + (x - W / 2) * math.sin(-.13) + (y - H / 2) * math.cos(-.13))
    for i in range(5):
        for j in range(5):
            g = 7 if (i, j) != (2, 2) else 7
            a, b, c, d = xs[i] + g, ys[j] + g, xs[i + 1] - g, ys[j + 1] - g
            k.append(P(poly([turn(a, b), turn(c, b), turn(c, d), turn(a, d)], 12), '#2f2e30' if (i + j) % 2 else '#282729'))
    way = [turn(74, 470), turn(74, 300), turn(190, 300), turn(190, 236)]
    route = f'M{pt(*way[0])}' + ''.join(f'L{pt(*q)}' for q in way[1:])
    r2 = [turn(190, 470), turn(190, 300)]
    return k, way


def mapped():
    blocks, _ = city()
    c, s = math.cos(-.13), math.sin(-.13)
    t = lambda x, y: (249.25 + (x - 249.25) * c - (y - 211.35) * s, 211.35 + (x - 249.25) * s + (y - 211.35) * c)
    a, b, d, e = t(74, 520), t(74, 300), t(190, 300), t(190, 262)
    r = 20
    way = f'M{pt(*a)}L{pt(*t(74, 300 + r))}Q{pt(*b)} {pt(*t(74 + r, 300))}L{pt(*t(190 - r, 300))}Q{pt(*d)} {pt(*t(190, 300 - r))}L{pt(*e)}'
    px, py = e
    pin = 'M0 0C-14 -40 -73 -74 -73 -133A73 73 0 1 1 73 -133C73 -74 14 -40 0 0Z'
    return [G(0, 0, 498.5, 422.7, R(0, 0, 498.5, 422.7, 44, 'd'), G(0, 0, 498.5, 422.7, V(0, 0, 498.5, 422.7, *blocks, P(way, None, ORANGE, 9, a='draw .15 1 drop')), clip=44)),
            V(px - 73, py - 206, 146, 206, f'<g transform="translate(73 206)">{P(pin, "m")}{P(circle(0, -133, 28), WHITE)}</g>', shade='m', a='drop .75 .8 drop', z=60),
            pill(px + 88, py - 168, 176.8, 61, 'l', 'Tupai AI', 34, a='pop 1.25 .55 pop', z=84)]


pic('Internship2', *mapped())
pic('Internship3', *sheet(['Real projects', 'Real audiences', 'Actual deadlines'], 'l'))
pic('Internship4', frame(513.4, 475.5, 46, V(0, 0, 513.4, 130, P(circle(50, 57, 17), None, ORANGE, 7), P('M63 70L76 83', None, ORANGE, 8)), T(97, 45, 'what does an intern do?', 33, WHITE, weight=700, a='type .15 1.1 key'), R(472, 43, 6, 42, 3, ORANGE, a='blink 0 5'), R(8, 122, 497.4, 2, 0, 'rgba(255, 255, 255, 0.22)')),
    *[T(57.3, 156 + i * 73, t, 34, WHITE, weight=600, a=f'up {1.45 + i * .2:.2f} .45 tick') for i, t in enumerate(('make videos', 'write captions', 'read the numbers'))],
    G(29.4, 379, 454.6, 73.8, G(0, 0, 454.6, 73.8, R(0, 0, 454.6, 73.8, 24, 'm'), T(28, 16.5, 'all of the above', 34, INK), a='pop 2.2 .6 pop'), z=46))
pic('Internship5', *sheet(['Social media', 'Content creation', 'Video production', 'Copywriting', 'Digital marketing', 'Event marketing', 'Analytics and reporting'], 'c'))

S6 = [(202, 0, 105.3, 54), (335.2, 82, 118.9, 54), (365.7, 250, 127, 54), (286, 386, 140.2, 54), (86, 386, 136.2, 54), (7, 250, 146.1, 54), (38.4, 82, 152.4, 54)]
pic('Internship6', ring(254.6, 226, 180, 199, S6, '#cfc9c5', 10, .25, .28), *[pill(*s, 'm' if i == 6 else 'd', w, 26, a=f'pop {.2 + i * .28:.2f} .5 step', z=[18, 40, 26, 34, 22, 44, 56][i]) for i, (s, w) in enumerate(zip(S6, ('Think', 'Create', 'Publish', 'Observe', 'Analyse', 'Question', 'Try again')))])
CROSS = lambda x, y, s, t: V(x, y, s, s, P(f'M0 0L{n(s)} {n(s)}', None, INK, 14, a=f'draw {t:.2f} .2 no'), P(f'M{n(s)} 0L0 {n(s)}', None, INK, 14, a=f'draw {t + .16:.2f} .2'))
pic('Internship7',
    G(0, 123.6, 157.5, 255.3, R(0, 0, 157.5, 255.3, 28, 'l', a='grow .1 .7', org='50% 100%'), CROSS(57.7, 57, 42, .45), T(0, 193.5, 'Try 1', 34, INK, 157.5, 'center')),
    G(174.5, 61.8, 157.5, 317.1, R(0, 0, 157.5, 317.1, 28, 'l', a='grow .5 .7', org='50% 100%'), CROSS(57.7, 57, 42, .95), T(0, 255.3, 'Try 2', 34, INK, 157.5, 'center'), z=16),
    G(348.9, 0, 157.5, 378.9, R(0, 0, 157.5, 378.9, 28, 'm', a='grow .95 .8', org='50% 100%'), V(0, 0, 157.5, 200, tick(50, 56, 57, INK, 14, a='draw 1.55 .4 yes')), T(0, 317.1, 'Try 3', 34, INK, 157.5, 'center'), z=36))


def office():
    return R(8, 0, 80, 187, '14px 14px 4px 4px', 'd'), V(8, 0, 80, 187, *[P(rr(15 + c * 32, 19 + r * 34, 18, 20, 5), ORANGE if (r, c) in ((1, 1), (3, 0)) else WHITE) for r in range(4) for c in range(2)], P('M29 187V166Q29 158 40 158Q51 158 51 166V187Z', WHITE))


def house():
    return (V(0, 72.8, 96, 114.2, P(poly([(48, 0), (98, 44), (98, 53), (86, 53), (86, 114.2), (10, 114.2), (10, 53), (-2, 53), (-2, 44)], [9, 7, 4, 3, 5, 5, 3, 4, 7]), 'm'), P('M37 114.2V83Q37 72 48 72Q59 72 59 83V114.2Z', WHITE), shade='m'),)


pic('Internship8', *[G(i * 102.6, 0, 96, 279, G(0, 0, 96, 187, *(office() if i in (0, 2) else house()), a=f'grow {.12 + i * .17:.2f} .6 tok', org='50% 100%'), R(2, 187, 92, 7, 3.5, INK), T(-6, 206.2, d, 33, INK, 108, 'center'), T(-6, 249.1, 'Office' if i in (0, 2) else 'Home', 25, INK, 108, 'center', 600)) for i, d in enumerate(('Mon', 'Tue', 'Wed', 'Thu', 'Fri'))])
pic('Internship9', T(0, 0, 'The week after', 42, INK),
    *[G(x, y, 248.2, 175.5, R(0, 0, 248.2, 175.5, 26, lk), T(20, 20, t, 30, INK if lk == 'm' else WHITE), a=a, z=z) for x, y, lk, t, a, z in ((0, 93, 'd', 'Filming', 'up .3 .7 slide', 16), (0, 278.5, 'd', 'Planning', 'up .55 .7', 34), (258.2, 93, 'm', 'Writing', 'up .8 .7 slide', 48), (258.2, 278.5, 'd', 'Numbers', 'up 1.05 .7', 26))])


def days():
    k = []
    for r in range(4):
        row = []
        for c in range(8):
            d = r * 8 + c + 1
            x = c * 64.8
            if d <= 19:
                look = 'm' if d == 19 else 'd'
                row.append(G(x, 0, 55.8, 67.5, R(0, 0, 55.8, 67.5, 15, look), T(0, 18, str(d), 26, INK if d == 19 else WHITE, 55.8, 'center'), a=f'pop {.15 + d * .05:.2f} .4 day'))
            else:
                row.append(G(x, 0, 55.8, 67.5, V(0, 0, 55.8, 67.5, P(rr(1.5, 1.5, 52.8, 64.5, 14), None, '#cdc7c3', 3)), T(0, 18, str(d), 26, INK, 55.8, 'center', 600)))
        k.append(G(0, r * 76.45, 509.4, 67.5, *row, z=12 + (r * 14) % 40))
    return k


pic('Internship10', *days())
pic('Internship11', T(3.5, 0, 'Character<br>development', 57.8, WHITE, lh=1.13), G(0, 147.5, 513.4, 98.7, R(0, 0, 513.4, 98.7, 49.4, 'l'), R(8, 8, 497.4, 82.7, 41.4, 'd', flat=True), G(18.4, 18.4, 476.6, 61.9, R(0, 0, 295.4, 61.9, 31, 'm', a='load .2 1.6 load'), clip=31)), T(3.5, 274.8, 'Still loading...', 34, WHITE, weight=600, a='type 1.3 1'))
pic('Internship12',
    G(0, 0, 370.9, 450.6, R(0, 0, 370.9, 450.6, 34, 'd'), V(0, 0, 370.9, 450.6, P(play(189, 88, 46), WHITE), *[P(f'M43 {n(177 + i * 37.9)}H{328 if i < 6 else 208}', None, '#cfcbc8', 13) for i in range(7)])),
    G(171.5, 117.6, 320, 320, V(0, 0, 320, 320, P('M233 233L250 250', None, INK, 22, cap='butt'), P('M254 254L306 306', None, ORANGE, 36), P(circle(137.6, 137.6, 124.6), WHITE), P(circle(137.6, 137.6, 124.6), None, ORANGE, 26), P(circle(137.6, 137.6, 136.9), None, 'rgba(255,255,255,.55)', 1.6), P('M54 112C62 82 82 62 112 54', None, 'rgba(255,255,255,.75)', 5), shade='m'), T(0, 98, 'Why?', 66, INK, 275.2, 'center'), a='slidein .15 1.2 ding', z=54))
pic('Internship13',
    V(0, 0, 420.7, 460, '<defs><linearGradient id="spill" x1="0" x2="0" y1="0" y2="1"><stop stop-color="#ff5a00"/><stop offset="1" stop-color="#ff8a3d" stop-opacity=".1"/></linearGradient></defs>', P('M70.8 419H302.1L420 459H0Z', 'url(#spill)', a='spill .25 1.1')),
    G(50.8, 0, 271.2, 424.7, R(0, 0, 271.2, 424.7, '26px 26px 6px 6px', 'd'), R(20, 21, 231.2, 403.7, '12px 12px 0 0', 'm', flat=True), V(20, 21, 231.2, 403.7, '<defs><radialGradient id="way" cx=".56" cy=".66" r=".62"><stop stop-color="#fff" stop-opacity=".95"/><stop offset=".4" stop-color="#ffd9a8" stop-opacity=".75"/><stop offset="1" stop-color="#ff8a3d" stop-opacity="0"/></radialGradient></defs>', P(rr(0, 0, 231.2, 403.7, 12), 'url(#way)'))),
    G(70.8, 21, 74, 418, V(0, 0, 74, 418, P(poly([(0, 0), (74, 26), (74, 418), (0, 403.7)], [6, 9, 9, 3]), 'l'), P(poly([(16, 44), (58, 57), (58, 190), (16, 183)], 6), None, '#d8cdc7', 3), P(poly([(16, 224), (58, 228), (58, 372), (16, 360)], 6), None, '#d8cdc7', 3), P('M61 205V222', None, ORANGE, 9), shade='s'), a='door .12 1.4 door', org='0 50%', z=8))

# ---- About Tupai AI
pic('AboutTupai2',
    phone(43.9, 0, 195.4, 317, G(23.9, 69.8, 147.6, 73.8, R(0, 0, 147.6, 73.8, 22, 'd'), T(0, 21.5, '2x + 3 = 11', 25, WHITE, 147.6, 'center'), a='pop .25 .55 pop'), says(52, 172, 119, 63, 'm', 'right', 'x = 4', 27, a='pop .6 .55 pop', r=24, tail=20), r=38),
    phone(307.1, 0, 195.4, 317, V(0, 0, 195.4, 317, P('M42 87H153M42 114H100', None, GREY, 13)), *[R(36 + i * 45.8, 262 - t, 32, t, 8, 'm' if i == 2 else 'd', a=f'grow {.95 + i * .13:.2f} .6 bar', org='50% 100%') for i, t in enumerate((46, 74, 104))], r=38),
    T(-6, 330.1, 'The student app', 34, INK, 295, 'center'), T(-6, 375.4, 'Supports students<br>as they learn', 27, INK, 295, 'center', 600, lh=1.12), T(257.3, 330.1, 'Tupai Parent', 34, INK, 295, 'center'), T(257.3, 375.4, 'Keeps parents<br>connected', 27, INK, 295, 'center', 600, lh=1.12))


def roads():
    a = 'M30 30C62 56 74 92 108 90C138 88 152 62 184 78C226 100 224 206 270 218C300 224 312 192 348 208C376 220 390 246 410 258'
    b = 'M30 221C130 236 290 244 410 258'
    c = 'M30 387H128Q142 387 142 373V348Q142 334 156 334H232Q246 334 246 348V373Q246 387 260 387H396Q410 387 410 373V258'
    under = V(0, 0, 477.5, 416.7, *[P(d, None, '#ddd7d3', 11) for d in (a, b, c)])
    over = V(0, 0, 477.5, 416.7, P(a, None, INK, 11, a='draw .2 1.3 path'), P(b, None, ORANGE, 11, a='draw .55 1.1 path'), P(c, None, INK, 11, a='draw .9 1.2 path'), z=14)
    dots = [G(0, y, 60, 60, R(0, 0, 60, 60, 20, lk), T(0, 11, str(i + 1), 32, WHITE if lk == 'd' else INK, 60, 'center'), z=32) for i, (y, lk) in enumerate(((0, 'd'), (191.4, 'm'), (356.9, 'd')))]
    flag = G(378, 24, 100, 268, V(0, 0, 100, 268, P('M32 4V210', None, INK, 9), P('M36 6C54 -3 66 17 96 8V54C66 63 54 43 36 52Z', 'm')), G(0, 202, 64, 64, R(0, 0, 64, 64, 22, 'd'), R(19, 19, 26, 26, 9, ORANGE)), a='pop 1.85 .6 yes', org='32px 100%', z=44)
    return [under, over, *dots, flag]


pic('AboutTupai3', *roads())
pic('AboutTupai4',
    G(0, 0, 468.6, 470.5, R(0, 0, 468.6, 470.5, 32, 'l'), R(82.7, 0, 3.4, 470.5, 0, ORANGE), *[R(-13, 58 + i * 86, 58, 15, 7.5, 'd') for i in range(5)]),
    T(112.7, 54.5, '2x + 5 = 17', 54, INK, z=18),
    G(112.7, 166.7, 200, 60, T(0, 0, 'x = 11', 50, '#8b8683', a='type .25 .5 pencil'), V(-13, 0, 150, 60, P('M4 36C48 30 96 27 142 22', None, ORANGE, 7.5, a='draw .95 .3 strike')), z=28),
    G(112.7, 252.4, 200, 60, T(0, 0, 'x = 7', 50, '#8b8683', a='type 1.4 .45 pencil'), V(-13, 0, 140, 60, P('M4 36C44 30 86 27 130 22', None, ORANGE, 7.5, a='draw 2.05 .3 strike')), z=28),
    G(112.7, 337.7, 200, 66, T(0, 0, 'x =', 54, INK, a='type 2.6 .4'), R(98.6, 1.3, 6, 60, 3, ORANGE, a='blink 0 6'), z=28))
pic('AboutTupai5', says(126, 0, 367.4, 91.7, 'l', 'right', 'How was Maths?', 38, a='pop .2 .55 sent', z=24, at=34), says(3, 133.6, 130.6, 91.7, 'm', 'left', 'fine', 38, a='pop 1.15 .55 got', z=48, at=34), says(258, 267.2, 235.3, 91.7, 'l', 'right', 'Just fine?', 38, a='pop 2.1 .55 sent', z=32, at=34), T(9, 390.2, 'typing...', 29, WHITE, weight=600, a='type 2.9 .8'))
pic('AboutTupai6', says(11, 0, 354.9, 92, 'm', 'left', 'Can you help me?', 36, a='pop .2 .55 got', z=44, at=36), T(154.5, 104, 'Student', 28, WHITE, weight=600), says(110.7, 153.5, 378.8, 92, 'l', 'right', 'Are they doing okay?', 34, a='pop .75 .55 sent', z=26, at=36), T(243.1, 257, 'Parent', 28, WHITE, 94.9, 'right', 600),
    V(0, 340, 500.5, 73.8, P('M6 37H494', None, DIM, 10, a='draw 1.1 .5')), pill(119, 343, 262.7, 67.8, 'm', 'Same journey', 33, a='pop 1.35 .55 snap', z=36))
pic('AboutTupai7', *sheet([('KSSR', 'The Malaysian primary school curriculum'), ('KSSM', 'The Malaysian secondary school curriculum'), ('IGCSE', 'An international secondary qualification')], 'l', small=True))


def desk():
    pen = V(7, 0, 60, 379, P('M0 82L30 4L60 82Z', '#eaddd2'), P('M21.2 27L30 4L38.8 27Q30 32 21.2 27Z', INK), P('M0 80Q10 72 20 80Q30 88 40 80Q50 72 60 80V330H0Z', 'd'), P('M20 82V330M40 82V330', None, 'rgba(255,255,255,.13)', 2), P('M0 330H60V344H0Z', '#cfc9c5'), P('M0 344H60V367Q60 379 48 379H12Q0 379 0 367Z', 'm'), shade='s')
    rule = [R(0, 0, 91.7, 379, 12, 'd'), V(0, 0, 91.7, 379, *[P(f'M0 {n(20 + i * 30.8)}H{36 if i % 2 == 0 else 22}', None, WHITE, 5, cap='butt') for i in range(12)])]
    keys = [R(22 + c * 44, 98 + r * 44, 32, 32, 10, 'm' if (r, c) == (2, 2) else 'l') for r in range(3) for c in range(3)]
    return [G(0, 0, 70, 379, pen, a='grow .1 .55', org='50% 100%'), G(90.7, 0, 91.7, 379, *rule, a='grow .34 .55 tok', org='50% 100%', z=14), G(200.4, 119.6, 163.5, 259.4, R(0, 0, 163.5, 259.4, 26, 'd'), R(20, 21, 123.5, 54, 12, 'l'), T(20, 27.6, '123', 34, INK, 111, 'right'), *keys, a='grow .6 .55 tok', org='50% 100%', z=30),
            G(369.9, 239.4, 139.6, 139.6, R(0, 0, 139.6, 139.6, 34, 'm'), T(0, 30.5, 'AI', 66, INK, 139.6, 'center'), a='drop .95 .7 tok', z=50), R(0, 379, 508.4, 11, 5.5, INK)]


pic('AboutTupai8', *desk())


def book():
    pg = lambda f: f'M{pt(f(0), 42)}C{pt(f(50), 6)} {pt(f(150), 0)} {pt(f(228), 18)}Q{pt(f(236), 20)} {pt(f(236), 29)}V212Q{pt(f(236), 222)} {pt(f(226), 220)}C{pt(f(150), 202)} {pt(f(52), 208)} {pt(f(0), 240)}Z'
    L, Rr = (lambda x: 244.2 - x), (lambda x: 244.2 + x)
    row = lambda f, y, a, b: f'M{pt(f(a), y - 5 - a * .02)}C{pt(f(a + 60), y - 19)} {pt(f(b - 60), y - 21)} {pt(f(b), y - 13)}'
    lines = lambda f: ''.join(row(f, 84 + i * 34, 38, 204 if i < 3 else 150) for i in range(4))
    return [V(0, 208, 488.5, 246, P('M4 40V232Q4 246 18 244C96 230 188 232 236 250H252C300 232 392 230 470 244Q484 246 484 232V40Z', 'm'), shade='m'),
            V(0, 200, 488.5, 240, P(pg(L), 'l'), P(lines(L), None, INK, 9.5, a='draw .7 .7'), a='page .1 .9 page', org='50% 50%', z=8), V(0, 200, 488.5, 240, P(pg(Rr), 'l'), P(lines(Rr), None, INK, 9.5, a='draw .8 .7'), a='page .1 .9', org='50% 50%', z=9),
            G(175.5, 0, 137.6, 222, R(0, 0, 137.6, 222, 30, 'l'), R(9, 9, 119.6, 204, 22, 'd', flat=True), R(51, 20, 35.6, 10, 5, WHITE), V(0, 0, 137.6, 222, P(play(71, 116, 42), ORANGE)), a='rise .85 .9 pop', z=40)]


pic('AboutTupai9', *book())
pic('AboutTupai10', V(0, 0, 498.5, 374.4, P('M243.5 28L110 346', None, '#d3ccc7', 9, a='draw .7 .5 path'), P('M243.5 28L379 346', None, '#d3ccc7', 9, a='draw .4 .5 path'), P('M110 346H379', None, '#d3ccc7', 9, a='draw .1 .5 path')),
    pill(0, 317, 219.9, 57.4, 'd', 'The product', 32, z=20), pill(259.8, 317, 238.8, 57.4, 'd', 'The audience', 32, z=20), pill(153.4, 0, 180.3, 57.4, 'd', 'The story', 32, z=20),
    G(155.8, 160, 175.5, 107.6, R(0, 0, 175.5, 107.6, 53.8, 'l'), R(10, 10, 155.5, 87.6, 43.8, 'm'), T(0, 22.7, 'Me', 52, INK, 175.5, 'center'), a='pop 1.15 .65 snap', z=52))
pic('AboutTupai11',
    V(3.5, 0, 506.4, 379.8, P('M46 54H140C156 54 158 44 162 26C166 8 176 0 194 0H312C330 0 340 8 344 26C348 44 350 54 366 54H460C488 54 506.4 72 506.4 100V334C506.4 362 488 379.8 460 379.8H46C18 379.8 0 362 0 334V100C0 72 18 54 46 54Z', 'l'), shade='s'),
    R(32, 84, 78, 42, 14, 'd', a='flash .4 2.2 shutter'), R(424, 88, 46, 24, 12, 'm'),
    G(125, 88, 263.2, 263.2, V(0, 0, 263.2, 263.2, P(circle(131.6, 131.6, 131.6), 'd'), P(circle(131.6, 131.6, 113), WHITE), P(circle(131.6, 131.6, 100), 'd'), P(circle(131.6, 131.6, 78), 'm', a='lens .4 2'), P('M86 112C93 94 106 84 124 80', None, 'rgba(255,255,255,.85)', 8), shade='s'), z=44))


def horn():
    cone = 'M24 116C12 116 8 122 8 134V190C8 202 12 208 24 208H112C176 208 236 246 292 304Q298 310 298 302V22Q298 14 292 20C236 78 176 116 112 116Z'
    wave = lambda r, h: f'M{pt(352 + r * .62, 162 - h)}C{pt(352 + r * .62 + h * .34, 162 - h * .4)} {pt(352 + r * .62 + h * .34, 162 + h * .4)} {pt(352 + r * .62, 162 + h)}'
    return [G(0, 30, 366, 330, V(0, 0, 366, 330, P(poly([(66, 204), (124, 204), (142, 318), (92, 318)], 14), 'l'), P(cone, 'l'), P('M64 132V192M64 132', None, '#ddd3cd', 5), P(rr(-8, 100, 28, 124, 14), 'm'), P(rr(288, 0, 28, 324, 14), 'm'), shade='s', turn=-11.5, org='160px 162px'), a='shout .15 1.8', org='30% 60%'),
            V(20, 12, 470, 330, *[P(wave(r, h), None, ORANGE, 13, a=f'draw {.2 + i * .42:.2f} .35 call') for i, (r, h) in enumerate(((0, 44), (54, 70), (108, 96)))], turn=-11.5, org='160px 162px', z=40)]


pic('AboutTupai12', *horn())
pic('AboutTupai13', V(146, 0, 400, 440, P(heart(200, 226, 196), 'd'), shade='s'), V(146, 0, 400, 440, P(heart(200, 224, 172), 'm', a='fill .1 1 fill'), P('M66 156C70 116 92 94 122 90', None, 'rgba(255,255,255,.75)', 11, a='fade 1 .3'), shade='m', z=34, a='beat 1.15 1.3 beat'))

# ---- My projects
pic('ProjectApp2',
    G(0, 24.9, 398.8, 448.6, R(0, 0, 398.8, 448.6, 40, 'l'), R(0, 0, 398.8, 92, '40px 40px 0 0', 'l', flat=True), V(0, 0, 398.8, 92, P('M0 92H398.8', None, '#d9cfc9', 2))),
    G(21.9, 138, 355, 313.6, R(0, 0, 355, 313.6, 26, 'm'), G(0, 0, 355, 313.6, T(0, 34, '14', 172, INK, 355, 'center', lh=1.1), T(0, 226, 'days to go', 36, INK, 355, 'center'), a='until .3 1.8 flip').replace('<div', '<div class="only" aria-hidden="true"', 1), T(0, 72, 'Launch<br>day', 88, INK, 355, 'center', lh=.95, a='pop 2.1 .6 yes'), z=22),
    *[R(x, 0, 22, 62, 11, 'd', z=30) for x in (84.7, 292.1)])
pic('ProjectApp3', *sheet([('Filmed, edited and', 'published the vlog episodes'), ('Edited podcast teasers', 'and short interviews'), ('Covered launch day', 'with photos, Stories', 'and a TikTok Live'), 'Cut the recap video'], 'l', 30))
pic('ProjectDashboard2',
    V(130, 380, 254, 33, P('M98 0H156L164 24H90Z', '#d8cfca'), P(rr(18, 20, 218, 13, 6.5), 'l'), shade='s'), frame(514.4, 390.8, 40),
    *[G(34.9 + i * 153.5, 30.9, 137.6, 81.7, G(0, 0, 137.6, 81.7, R(0, 0, 137.6, 81.7, 20, 'm' if not i else 'l'), V(0, 0, 137.6, 81.7, P('M25 30H66M25 54H97', None, INK, 11)), a=f'pop {.2 + i * .15:.2f} .5 tick'), z=[44, 26, 34][i]) for i in range(3)],
    *[R(48.8 + i * 89.7, 358.9 - t, 57.8, t, 12, 'm' if i == 4 else 'l', a=f'grow {.75 + i * .13:.2f} .65 bar', org='50% 100%', z=[10, 20, 14, 26, 46][i]) for i, t in enumerate((70, 112, 92, 146, 187))])
pic('ProjectDashboard3', *sheet([('Compiled and presented the', 'weekly marketing report'), ('Analysed what worked and', 'planned content experiments'), ('Set up an automated', 'dashboard with Claude')], 'l', 30))


def watch():
    c, k = 195.4, []
    for i in range(12):
        g = i * math.pi / 6
        big = i % 3 == 0
        r0, r1 = (128, 148) if big else (138, 148)
        k.append(P(f'M{pt(c + r0 * math.sin(g), c - r0 * math.cos(g))}L{pt(c + r1 * math.sin(g), c - r1 * math.cos(g))}', None, WHITE, 9 if big else 6))
    g = math.radians(45)
    return [G(0, 0, 390.8, 461.6, V(0, 0, 390.8, 461.6, P(rr(181, 44, 29, 44, 4), '#d8cfca'), P(rr(155, 0, 81, 54, 17), 'l'), P(rr(-32, -17, 64, 38, 13), 'l', turn='translate(345 117) rotate(45)'), P('M322 140L333 129', None, '#d8cfca', 18, cap='butt'), shade='s')),
            V(0, 70.8, 390.8, 390.8, P(circle(c, c, c), 'l'), P(circle(c, c, 165.5), 'd'), *k, shade='s'),
            V(78.8, 149.5, 233.3, 233.3, P(circle(116.6, 116.6, 116.6), 'm'), shade='m', a='pie .1 2.1 clock', z=24),
            V(0, 70.8, 390.8, 390.8, P(f'M{pt(c - 20 * math.sin(g), c + 20 * math.cos(g))}L{pt(c + 118 * math.sin(g), c - 118 * math.cos(g))}', None, WHITE, 12), P(circle(c, c, 17), 'l'), a='turn .1 2.1', org='50% 50%', z=40, shade='s')]


pic('ProjectHyrox2', *watch())
pic('ProjectHyrox3', *sheet([('Reworked the series into', '“Keeping up with TupaiRox”'), ('Filmed, edited and published', 'an episode in one day'), ('Made carousels and', 'the race recap video')], 'l', 30))
pic('ProjectSpm2', R(0, 0, 400.8, 472.5, 32, 'l'), T(36.9, 36.6, 'Mathematics', 42, INK, z=14), R(36.9, 101.7, 327, 6, 3, ORANGE, a='wide .1 .6', org='0 50%'),
    *[G(36.9, 134.9 + i * 77.7, 327, 50, T(0, 5.8, f'{i + 1}.', 34, INK), R(48, 19, 176, 12, 6, '#4a4748'), V(262, 0, 60, 50, tick(8, 10, 42, ORANGE, 11, a=f'draw {.4 + i * .32:.2f} .3 pencil')), z=14 + i * 8) for i in range(4)])
pic('ProjectSpm3', *sheet([('Wrote scripts and', 'edited campaign videos'), ('Designed carousels, the webinar', 'poster and its opening slides'), ('Moderated the live webinar', 'and led the app walkthrough')], 'l', 30))
pic('ProjectSpm6', *bars(('5,067', 202.3), ('8,240', 329), ('Week 42', 'Week 43'), True))
pic('ProjectLanding2', frame(506.4, 438.6, 38, R(8, 8, 490.4, 56, '30px 30px 0 0', 'l', flat=True), *[R(26 + i * 30, 27.5, 17, 17, 6, ORANGE if not i else INK) for i in range(3)], R(138.6, 22, 336, 28, 14, 'd', flat=True)),
    R(31.9, 84, 442.6, 91.7, 18, 'm', a='down .3 .8 slide', z=40), *[R(31.9 + i * 151.1, 195.4, 140.4, 131.6, 18, 'l', a=f'up {.6 + i * .14:.2f} .7{" snap" if i == 2 else ""}', z=[16, 28, 22][i]) for i in range(3)], R(31.9, 346.9, 442.6, 52, 18, 'g2', a='up 1.05 .7', z=10))
pic('ProjectLanding3', *sheet([('Cleaned up the design using', 'Claude Code and GitHub'), ('Checked and refined', 'the Malay copy'), ('Checked testimonials and', 'made the images consistent')], 'l', 30))
pic('ProjectLanding6', frame(477.5, 338, 52, T(8, 236, 'Approved', 52, WHITE, 461.5, 'center'), e=9), G(163, 45.4, 151.5, 151.5, G(0, 0, 151.5, 151.5, R(0, 0, 151.5, 151.5, 75.8, 'm'), V(0, 0, 151.5, 151.5, tick(43, 50, 66, INK, 16, a='draw .6 .4 yes')), a='pop .2 .65'), z=56))


def mic():
    head = 'M12 78A66 66 0 1 1 144 78V96A66 66 0 0 1 12 96Z'
    mesh = ''.join(f'M{n(78 - w)} {n(y)}H{n(78 + w)}' for y, w in ((52, 44), (78, 50), (104, 44)))
    return G(-4, 30, 156, 412, V(0, 0, 156, 412, P('M48 176H108L98 388Q97 404 82 404H74Q59 404 58 388Z', 'l'), P(head, 'l'), P(mesh, None, INK, 8), P(rr(26, 154, 104, 30, 13), 'm'), P('M78 226V252', None, ORANGE, 10), shade='s', turn=-11.5, org='78px 206px'), a='swing .1 2', org='50% 60%', z=16)


LS = [(40, 37, 157, 14), (40, 69, 95, 14)]
pic('ProjectSchools2', mic(), says(279.3, 0, 235.3, 119.6, 'm', 'left', a='pop .35 .6 pop', z=46, lines=LS, tail=32, at=40), says(279.3, 231.3, 235.3, 119.6, 'l', 'left', a='pop .95 .6 pop', z=28, lines=LS, tail=32, at=40))
pic('ProjectSchools3', *sheet([('Interviewed teachers', 'and students'), ('Filmed and edited', 'testimonial videos'), ('Hosted an online', 'onboarding session'), ('Designed the poster and form', 'for a student video challenge')], 'l', 30))
pic('ProjectSchools6', R(0, 0, 582.4, 495, 34, 'c'), *[G(34, 22 + i * 149.5, 514.4, 149.5, R(0, 0, 514.4, 2, 1, '#3a3a3a'), T(0, 22, a, 92, ORANGE, a=f'count {.2 + i * .35:.2f} .5 bar'), T(147.5, 57.4, b, 32, WHITE), z=14 + i * 10) for i, (a, b) in enumerate((('6', 'video testimonials'), ('10', 'students trying the app'), ('12', 'schools interviewed')))], R(34, 470.6, 514.4, 2, 1, '#3a3a3a'))


# ---- Reports, and My skills
def post(x, name, rows, z):
    k = [R(0, 0, 250.2, 425.7, 36, 'c'), T(33.4, 34.5, name, 36, WHITE)]
    for i, (t, w, look, at) in enumerate(rows):
        y = 118.5 + i * 139.6
        k += [T(33.4, y, t, 29, WHITE, weight=600), R(33.4, y + 44.5, 183.4, 36, 18, 'rgba(255, 255, 255, 0.13)'), R(33.4, y + 44.5, w, 36, 18, look, a=f'wide {at} .8 bar', org='0 50%')]
    return G(x, 0, 250.2, 425.7, *k, z=z)


pic('Reports2', post(0, 'Post A', (('Views', 183.4, 'm', .25), ('Saves', 38, 'l', .5)), 14), post(263.2, 'Post B', (('Views', 55, 'l', .95), ('Saves', 168.8, 'm', 1.2)), 40))
TAGS = [('Trello', 6.6, 255.2, 143.2, 0, 'l'), ('WordPress', 156, 255.2, 226, 1.1, 'm'), ('Canva', 388, 252, 134, -3.4, 'l'), ('Google Ads', 8, 171.5, 229, -3, 'l'), ('GitHub', 246, 171.5, 152, 2.2, 'l'), ('Brevo', 402, 165, 126, 5, 'm'), ('Claude', 158, 87.7, 154, 3.4, 'l'), ('Miro', 320, 84, 118, -5, 'l'), ('TikTok', 0, 86, 146, -6, 'l'), ('Google Workspace', 88.5, 0, 350, -3.2, 'm')]
pic('Skills2', *[G(x, y, w, 74, G(0, 0, w, 74, R(0, 0, w, 74, 24, lk), T(0, 16, t, 35, INK, w, 'center'), a=f'drop {.2 + i * .15:.2f} .6 tok'), turn=g, z=12 + (i * 17) % 46) for i, (t, x, y, w, g, lk) in enumerate(TAGS)])
pic('Skills3', *sheet(['Canva', 'Short videos', 'Carousels', 'Vlogs', 'Live streams', 'Copywriting'], 'l'))
pic('Skills4', *sheet(['Trello', 'Miro', 'Google Workspace', 'Content calendars', 'Campaigns', 'Events'], 'l'))
pic('Skills5', *sheet(['TikTok Business Center', 'Google Ads', 'WordPress', 'Brevo', 'Newsletters'], 'c'))
pic('Skills6', *sheet(['Claude', 'Claude Code', 'GitHub', 'Weekly reports', 'AI prompting'], 'l'))

# ---- the weekly reports: TikTok views, then Instagram views
WEEKS = {'34': ('Week 32–33', 'Week 34', (17790, 5125), (2492, 3104)), '35': ('Week 34', 'Week 35', (5125, 6204), (3104, 1829)), '36': ('Week 35', 'Week 36', (6204, 12640), (1829, 5936)), '37': ('Week 36', 'Week 37', (12640, 5311), (5936, 9993)), '38': ('Week 37', 'Week 38', (5311, 1943), (9993, 4605)),
         '39to40': ('Week 38', 'Week 39–40', (1943, 6629), (4605, 3121)), '41': ('Week 40', 'Week 41', (2095, 118470), (1246, 1971)), '42': ('Week 41', 'Week 42', (118470, 11500), (1971, 568)), '43': ('Week 42', 'Week 43', (5067, 8240), (568, 1123))}
for wk, (a, b, tt, ig) in WEEKS.items():
    for no, v in ((3, tt), (4, ig)):
        pic(f'Report{wk}{no}', *bars(*[(f'{q:,}', q / max(v) * 329) for q in v], (a, b)))

# the paints every drawing shares: one hidden drawing at the top of the page
PAINTS = ('<svg class="paints" aria-hidden="true" width="0" height="0" style="position: absolute; width: 0; height: 0; overflow: hidden"><defs>'
          '<linearGradient id="vd" x1=".12" y1="0" x2=".7" y2="1"><stop stop-color="#4d4b4c"/><stop offset=".2" stop-color="#262526"/><stop offset=".62" stop-color="#121213"/><stop offset=".86" stop-color="#1a0f0a"/><stop offset="1" stop-color="#4a1c06"/></linearGradient>'
          '<linearGradient id="vm" x1=".12" y1="0" x2=".7" y2="1"><stop stop-color="#ff9a55"/><stop offset=".3" stop-color="#ff6d1a"/><stop offset=".68" stop-color="#ff5a00"/><stop offset="1" stop-color="#ffa03c"/></linearGradient>'
          '<linearGradient id="vl" x1=".12" y1="0" x2=".7" y2="1"><stop stop-color="#ffffff"/><stop offset=".45" stop-color="#fbf9f8"/><stop offset="1" stop-color="#e3dbd6"/></linearGradient>'
          '<linearGradient id="vr" x1=".1" y1="0" x2=".8" y2="1"><stop stop-color="#fff" stop-opacity=".85"/><stop offset=".3" stop-color="#fff" stop-opacity=".16"/><stop offset=".7" stop-color="#fff" stop-opacity=".06"/><stop offset="1" stop-color="#fff" stop-opacity=".45"/></linearGradient>'
          '</defs></svg>')


def swap(html, name):
    """puts a new picture where the old one was"""
    m = re.search(r'<div class="pic" data-m="' + name + r'"[^>]*>', html)
    if not m:
        return html, False
    i, deep = m.end(), 1
    for t in re.finditer(r'<(/?)div\b[^>]*>', html[i:]):
        deep += -1 if t.group(1) else 1
        if not deep:
            return html[:i] + '\n' + PIC[name] + '\n' + html[i + t.start():], True
    raise SystemExit('the picture ' + name + ' never ends')


if __name__ == '__main__':
    root = sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
    done = set()
    for f in sorted(glob.glob(os.path.join(root, '*.html')) + glob.glob(os.path.join(root, 'projects', '*.html')) + glob.glob(os.path.join(root, 'reports', '*.html'))):
        s = old = open(f, encoding='utf8').read()
        for name in re.findall(r'<div class="pic" data-m="(\w+)"', s):
            if name in PIC:
                s, ok = swap(s, name)
                done.add(name)
            else:
                print('there is no drawing for', name, 'in', os.path.basename(f))
        if 'class="pic"' in s:
            s = re.sub(r'<svg class="paints".*?</svg>\n?', '', s, flags=re.S)
            k = s.index('<section class="story"') if '<section class="story"' in s else s.index('<div class="story"') if '<div class="story"' in s else None
            if k is not None:
                s = s[:k] + PAINTS + '\n' + s[k:]
            else:
                print('no story in', f)
        if s != old:
            open(f, 'w', encoding='utf8').write(s)
    print(len(done), 'pictures drawn.', 'Not used:', sorted(set(PIC) - done) or 'none')
