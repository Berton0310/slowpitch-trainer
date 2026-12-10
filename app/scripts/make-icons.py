"""產生 app icon：public/icon.svg、apple-touch-icon.png、icon-192.png、icon-512.png。

壘球黃的球、紅色縫線，石墨黑底（和 global.css 的 --bg、--accent 同色）。
球半徑 176/512，落在 Android 自適應圖示的安全圓（半徑 204.8）裡，被裁成圓形也不會切到球。

    python scripts/make-icons.py
"""
import math
from pathlib import Path

from PIL import Image, ImageChops, ImageDraw

OUT = Path(__file__).resolve().parent.parent / 'public'

BG = '#0d0e10'
BALL = '#e6f05a'
SHADE = '#c9d43a'
SEAM = '#c4302b'

S = 512  # 設計尺寸
C = (256, 256)
R = 176
# 縫線：兩個在球外的大圓，各露出一段弧（往球心彎）
SEAM_OFFSET = 1.48 * R
SEAM_R = 1.13 * R
SEAM_W = 9
TICK_W = 7
TICK_LEN = 22
TICK_STEP = math.radians(8.5)


def seam_circles():
    return [(-1, (C[0] - SEAM_OFFSET, C[1])), (1, (C[0] + SEAM_OFFSET, C[1]))]


def visible_span():
    """縫線圓和球的交點角度（以縫線圓心看，朝球心方向為 0）。"""
    d = SEAM_OFFSET
    x = (d * d + SEAM_R * SEAM_R - R * R) / (2 * d)
    return math.acos(x / SEAM_R)


def ticks():
    """每個縫線針腳：(縫線上的點, 兩個 V 形端點)。"""
    span = visible_span()
    out = []
    for side, (lx, ly) in seam_circles():
        base = 0.0 if side < 0 else math.pi
        n = int(span / TICK_STEP)
        for i in range(-n, n + 1):
            a = base + i * TICK_STEP
            p = (lx + SEAM_R * math.cos(a), ly + SEAM_R * math.sin(a))
            nx, ny = math.cos(a), math.sin(a)
            tx, ty = -ny, nx
            k = TICK_LEN * 0.55
            ends = [
                (p[0] + nx * TICK_LEN * 0.5 + tx * k, p[1] + ny * TICK_LEN * 0.5 + ty * k),
                (p[0] - nx * TICK_LEN * 0.5 + tx * k, p[1] - ny * TICK_LEN * 0.5 + ty * k),
            ]
            out.append((p, ends))
    return out


def render_png(size: int) -> Image.Image:
    k = 4 * size / S  # 先畫 4 倍再縮小，邊緣才平滑
    W = round(S * k)
    sc = lambda v: v * k
    pt = lambda p: (sc(p[0]), sc(p[1]))

    img = Image.new('RGB', (W, W), BG)

    ball_mask = Image.new('L', (W, W), 0)
    ImageDraw.Draw(ball_mask).ellipse([sc(C[0] - R), sc(C[1] - R), sc(C[0] + R), sc(C[1] + R)], fill=255)

    ball = Image.new('RGB', (W, W), BALL)
    d = ImageDraw.Draw(ball)
    # 右下陰影：球減掉往左上偏移的圓
    shade = Image.new('L', (W, W), 255)
    off = R * 0.16
    ImageDraw.Draw(shade).ellipse(
        [sc(C[0] - R - off), sc(C[1] - R - off), sc(C[0] + R - off * 0.6), sc(C[1] + R - off * 0.6)], fill=0
    )
    ball.paste(SHADE, (0, 0, W, W), shade)

    d = ImageDraw.Draw(ball)
    for _, (lx, ly) in seam_circles():
        d.ellipse([sc(lx - SEAM_R), sc(ly - SEAM_R), sc(lx + SEAM_R), sc(ly + SEAM_R)], outline=SEAM, width=round(sc(SEAM_W)))
    for p, ends in ticks():
        for e in ends:
            d.line([pt(p), pt(e)], fill=SEAM, width=round(sc(TICK_W)))
        for q in [p, *ends]:  # 圓頭
            rr = sc(TICK_W) / 2
            d.ellipse([sc(q[0]) - rr, sc(q[1]) - rr, sc(q[0]) + rr, sc(q[1]) + rr], fill=SEAM)

    img.paste(ball, (0, 0), ball_mask)
    return img.resize((size, size), Image.LANCZOS)


def svg() -> str:
    f = lambda v: f'{v:.1f}'.rstrip('0').rstrip('.')
    seams = ''.join(
        f'<circle cx="{f(lx)}" cy="{f(ly)}" r="{f(SEAM_R)}"/>' for _, (lx, ly) in seam_circles()
    )
    tick_d = ''.join(
        f'M{f(e1[0])} {f(e1[1])}L{f(p[0])} {f(p[1])}L{f(e2[0])} {f(e2[1])}' for p, (e1, e2) in ticks()
    )
    off = R * 0.16
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {S} {S}">'
        f'<defs><clipPath id="b"><circle cx="{C[0]}" cy="{C[1]}" r="{R}"/></clipPath>'
        f'<mask id="s"><rect width="{S}" height="{S}" fill="#fff"/>'
        f'<ellipse cx="{f(C[0] - off * 0.8)}" cy="{f(C[1] - off * 0.8)}" rx="{f(R + off * 0.2)}" ry="{f(R + off * 0.2)}" fill="#000"/></mask></defs>'
        f'<rect width="{S}" height="{S}" rx="112" fill="{BG}"/>'
        f'<g clip-path="url(#b)">'
        f'<circle cx="{C[0]}" cy="{C[1]}" r="{R}" fill="{BALL}"/>'
        f'<rect width="{S}" height="{S}" fill="{SHADE}" mask="url(#s)"/>'
        f'<g fill="none" stroke="{SEAM}" stroke-linecap="round" stroke-linejoin="round">'
        f'<g stroke-width="{SEAM_W}">{seams}</g>'
        f'<path stroke-width="{TICK_W}" d="{tick_d}"/></g></g></svg>\n'
    )


if __name__ == '__main__':
    OUT.mkdir(exist_ok=True)
    (OUT / 'icon.svg').write_text(svg(), encoding='utf-8')
    render_png(180).save(OUT / 'apple-touch-icon.png', optimize=True)
    render_png(192).save(OUT / 'icon-192.png', optimize=True)
    render_png(512).save(OUT / 'icon-512.png', optimize=True)
    print('wrote', ', '.join(p.name for p in sorted(OUT.glob('*icon*'))))
