"""產生 app icon：public/icon.svg、apple-touch-icon.png、icon-192.png、icon-512.png。

Platework：壘球黃的本壘板，中間挖一個槓片孔，石墨黑底（和 global.css 的 --bg、--accent 同色）。
本壘板最遠的角離中心 196/512，落在 Android 自適應圖示的安全圓（半徑 204.8）裡，被裁成圓形也不會切到。

    python scripts/make-icons.py
"""
from pathlib import Path

from PIL import Image, ImageDraw

OUT = Path(__file__).resolve().parent.parent / 'public'

BG = '#0d0e10'
PLATE = '#e6f05a'

S = 512  # 設計尺寸
U = S / 100  # 設計稿用 100 格，乘上這個換成 512
# 本壘板：上緣平、兩側直、下面收成尖角
PLATE_PTS = [(22, 24), (78, 24), (78, 56), (50, 80), (22, 56)]
HOLE_C = (50, 47)
RING_R = 16  # 槓片的溝
RING_W = 3
HOLE_R = 6  # 槓片中間的孔


def render_png(size: int) -> Image.Image:
    k = 4 * size / 100  # 先畫 4 倍再縮小，邊緣才平滑
    W = round(100 * k)
    sc = lambda v: v * k
    img = Image.new('RGB', (W, W), BG)
    d = ImageDraw.Draw(img)
    d.polygon([(sc(x), sc(y)) for x, y in PLATE_PTS], fill=PLATE)
    cx, cy = sc(HOLE_C[0]), sc(HOLE_C[1])
    r_out = sc(RING_R + RING_W / 2)
    d.ellipse([cx - r_out, cy - r_out, cx + r_out, cy + r_out], outline=BG, width=round(sc(RING_W)))
    r = sc(HOLE_R)
    d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=BG)
    return img.resize((size, size), Image.LANCZOS)


def svg() -> str:
    f = lambda v: f'{v * U:.1f}'.rstrip('0').rstrip('.')
    pts = PLATE_PTS
    path = f'M{f(pts[0][0])} {f(pts[0][1])}' + ''.join(f'L{f(x)} {f(y)}' for x, y in pts[1:]) + 'Z'
    cx, cy = f(HOLE_C[0]), f(HOLE_C[1])
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {S} {S}">'
        f'<rect width="{S}" height="{S}" rx="112" fill="{BG}"/>'
        f'<path d="{path}" fill="{PLATE}"/>'
        f'<circle cx="{cx}" cy="{cy}" r="{f(RING_R)}" fill="none" stroke="{BG}" stroke-width="{f(RING_W)}"/>'
        f'<circle cx="{cx}" cy="{cy}" r="{f(HOLE_R)}" fill="{BG}"/></svg>\n'
    )


if __name__ == '__main__':
    OUT.mkdir(exist_ok=True)
    (OUT / 'icon.svg').write_text(svg(), encoding='utf-8')
    render_png(180).save(OUT / 'apple-touch-icon.png', optimize=True)
    render_png(192).save(OUT / 'icon-192.png', optimize=True)
    render_png(512).save(OUT / 'icon-512.png', optimize=True)
    print('wrote', ', '.join(p.name for p in sorted(OUT.glob('*icon*'))))
