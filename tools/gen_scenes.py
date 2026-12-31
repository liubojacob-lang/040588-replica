#!/usr/bin/env python3
"""
原创程序化风景插画生成器（导航站图片插槽用）
================================================
纯代码绘制的原创幻想风风景：分层天空、 radial 光晕、星野、
山脊剪影、花田、萤火、云霭、颗粒质感。不含任何角色或版权素材。

输出到 assets/scenes/alt/（可通过 --out 覆盖）：
  meadow-dawn / meadow-dusk / dawn-hills / forest-stream /
  blue-moon（1600×1000）· grimoire-bg（1920×1200）· arch（800×1000）
"""

import argparse
import math
import os

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

DEFAULT_OUT = os.path.abspath(
    os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "assets", "scenes", "alt")
)
OUT = DEFAULT_OUT
rng = np.random.default_rng(20261213)


# ---------------- 基础工具 ----------------

def sky(w, h, stops):
    """多段垂直渐变。stops: [(pos 0~1, (r,g,b)), ...]"""
    ys = np.linspace(0, 1, h)
    img = np.zeros((h, w, 3), dtype=np.float64)
    for i in range(len(stops) - 1):
        p0, c0 = stops[i]
        p1, c1 = stops[i + 1]
        mask = (ys >= p0) & (ys <= p1)
        if not mask.any():
            continue
        t = np.zeros(h)
        span = max(p1 - p0, 1e-6)
        t[mask] = (ys[mask] - p0) / span
        # smoothstep 让过渡更柔
        t[mask] = t[mask] * t[mask] * (3 - 2 * t[mask])
        for c in range(3):
            img[:, :, c][mask] = (c0[c] + (c1[c] - c0[c]) * t[mask])[:, None]
    return img


def radial(w, h, cx, cy, radius, color, power=2.0, strength=1.0):
    """径向光晕层（float 0~1 叠加用）。"""
    yy, xx = np.mgrid[0:h, 0:w]
    d = np.sqrt(((xx - cx) / radius) ** 2 + ((yy - cy) / radius) ** 2)
    g = np.clip(1 - d, 0, 1) ** power * strength
    col = np.array(color, dtype=np.float64) / 255.0
    return g[:, :, None] * col[None, None, :]


def add(base, layer, alpha=1.0):
    return np.clip(base + layer * alpha, 0, 1)


def to_pil(arr):
    return Image.fromarray((np.clip(arr, 0, 1) * 255).astype(np.uint8))


def blur_arr(arr, radius):
    return np.asarray(to_pil(arr).filter(ImageFilter.GaussianBlur(radius)), dtype=np.float64) / 255.0


def ridge_y(w, base, amps, freqs, phases):
    """正弦叠加山脊线。"""
    xs = np.arange(w) / w * 2 * math.pi
    y = np.full(w, float(base))
    for a, f, p in zip(amps, freqs, phases):
        y = y + a * np.sin(xs * f + p)
    return y


def fill_below(img, ys, color, blur_top=0):
    """把 ridge 以下区域填充为颜色（抗锯齿用 2x 超采样边缘近似）。"""
    h, w = img.shape[:2]
    mask = np.zeros((h, w), dtype=np.float64)
    yi = np.clip(np.round(ys).astype(int), 0, h - 1)
    for x in range(w):
        mask[yi[x]:, x] = 1.0
    if blur_top:
        mask = np.asarray(to_pil(mask).filter(ImageFilter.GaussianBlur(blur_top)), dtype=np.float64)
    for c in range(3):
        img[:, :, c] = img[:, :, c] * (1 - mask) + color[c] / 255.0 * mask
    return img


def scatter_stars(img, n, y_max, size=1.6, bright=1.0):
    h, w = img.shape[:2]
    layer = np.zeros((h, w), dtype=np.float64)
    xs = rng.integers(0, w, n)
    ys = rng.integers(0, y_max, n)
    for x, y in zip(xs, ys):
        r = rng.uniform(0.5, size)
        yy0, yy1 = max(0, int(y - r)), min(h, int(y + r) + 1)
        xx0, xx1 = max(0, int(x - r)), min(w, int(x + r) + 1)
        if yy0 >= yy1 or xx0 >= xx1:
            continue
        gy, gx = np.mgrid[yy0:yy1, xx0:xx1]
        d = np.sqrt((gx - x) ** 2 + (gy - y) ** 2)
        layer[yy0:yy1, xx0:xx1] = np.maximum(
            layer[yy0:yy1, xx0:xx1], np.clip(1 - d / max(r, 0.8), 0, 1))
    layer = blur_arr(layer, 0.4) * bright
    img = add(img, np.dstack([layer] * 3), 0.9)
    return img


def flower(draw, x, y, s, petal=(127, 168, 217), center=(243, 242, 237)):
    """五瓣小花。s 为花径。"""
    for k in range(5):
        a = k / 5 * 2 * math.pi - math.pi / 2
        px, py = x + math.cos(a) * s * 0.62, y + math.sin(a) * s * 0.62
        draw.ellipse([px - s * 0.42, py - s * 0.42, px + s * 0.42, py + s * 0.42],
                     fill=petal)
    draw.ellipse([x - s * 0.3, y - s * 0.3, x + s * 0.3, y + s * 0.3], fill=center)


def flower_field(img, band_y0, band_y1, n, seed_shift=0):
    """前景花田（近大远小）。"""
    pil = to_pil(img)
    draw = ImageDraw.Draw(pil, "RGBA")
    h, w = img.shape[:2]
    for _ in range(n):
        t = rng.uniform(0, 1) ** 1.6  # 越靠近底部越密越大
        y = band_y0 + t * (band_y1 - band_y0)
        x = rng.uniform(-20, w + 20)
        s = (2.2 + t * 5.2) * (w / 1600.0)
        shade = rng.uniform(0.82, 1.0)
        petal = (int(127 * shade), int(168 * shade), int(217 * shade), 235)
        flower(draw, x, y, s, petal=petal)
    return np.asarray(pil, dtype=np.float64) / 255.0


def firefly_glow(img, n, y0, y1):
    h, w = img.shape[:2]
    layer = np.zeros((h, w, 3), dtype=np.float64)
    for _ in range(n):
        x, y = rng.uniform(0, w), rng.uniform(y0, y1)
        r = rng.uniform(2.5, 5.5) * (w / 1600.0)
        yy, xx = np.mgrid[0:h, 0:w]
        g = np.clip(1 - np.sqrt((xx - x) ** 2 + (yy - y) ** 2) / (r * 3), 0, 1) ** 2
        layer[:, :, 0] += g * 1.0
        layer[:, :, 1] += g * 0.86
        layer[:, :, 2] += g * 0.55
    layer = np.clip(layer, 0, 1) * 0.75
    return add(img, layer, 1.0)


def soft_clouds(img, n, y0, y1, color=(255, 255, 255), alpha=0.34):
    h, w = img.shape[:2]
    layer = Image.new("L", (w, h), 0)
    draw = ImageDraw.Draw(layer)
    for _ in range(n):
        cx, cy = rng.uniform(0, w), rng.uniform(y0, y1)
        rw, rh = rng.uniform(w * 0.08, w * 0.22), rng.uniform(h * 0.012, h * 0.03)
        draw.ellipse([cx - rw, cy - rh, cx + rw, cy + rh], fill=int(255 * alpha))
    layer = layer.filter(ImageFilter.GaussianBlur(w * 0.02))
    m = np.asarray(layer, dtype=np.float64) / 255.0
    col = np.array(color) / 255.0
    out = img.copy()
    for c in range(3):
        out[:, :, c] = out[:, :, c] * (1 - m) + col[c] * m
    return out


def grain(img, amount=0.012):
    h, w = img.shape[:2]
    noise = rng.normal(0, amount, (h, w, 1))
    return np.clip(img + noise, 0, 1)


def vignette(img, strength=0.16):
    h, w = img.shape[:2]
    yy, xx = np.mgrid[0:h, 0:w]
    d = np.sqrt(((xx - w / 2) / (w * 0.72)) ** 2 + ((yy - h / 2) / (h * 0.72)) ** 2)
    v = 1 - np.clip(d - 0.55, 0, 1) * strength
    return np.clip(img * v[:, :, None], 0, 1)


def moon(img, cx, cy, r, halo=(207, 224, 245)):
    h, w = img.shape[:2]
    # 大光晕
    img = add(img, radial(w, h, cx, cy, r * 4.2, halo, power=2.6, strength=0.5))
    # 月盘
    layer = np.zeros((h, w), dtype=np.float64)
    yy, xx = np.mgrid[0:h, 0:w]
    disc = np.clip(1 - (np.sqrt((xx - cx) ** 2 + (yy - cy) ** 2) - r) / 2.0, 0, 1)
    layer = np.dstack([disc] * 3) * np.array([0.97, 0.94, 0.87])
    img = add(img, layer, 0.98)
    # 环形山
    pil = to_pil(img)
    draw = ImageDraw.Draw(pil, "RGBA")
    for _ in range(3):
        mx = cx + rng.uniform(-r * 0.5, r * 0.5)
        my = cy + rng.uniform(-r * 0.5, r * 0.5)
        mr = rng.uniform(r * 0.08, r * 0.18)
        draw.ellipse([mx - mr, my - mr, mx + mr, my + mr], fill=(191, 211, 236, 90))
    return np.asarray(pil, dtype=np.float64) / 255.0


def save(name, arr, quality=90):
    path = os.path.join(OUT, name + ".jpg")
    to_pil(arr).save(path, "JPEG", quality=quality, optimize=True)
    kb = os.path.getsize(path) / 1024
    print(f"  ✓ {name}.jpg  {arr.shape[1]}×{arr.shape[0]}  {kb:.0f}KB")


# ---------------- 场景 1：meadow-dawn 苍月草晨雾 ----------------
def scene_meadow_dawn(w=1600, h=1000):
    img = sky(w, h, [(0, (143, 180, 217)), (0.5, (201, 220, 232)),
                     (0.78, (233, 227, 210)), (1, (220, 228, 201))])
    img = add(img, radial(w, h, w * 0.5, h * 0.95, w * 0.5, (255, 240, 214), power=2.4, strength=0.30))
    img = soft_clouds(img, 5, h * 0.10, h * 0.30, alpha=0.4)
    # 三层草坡
    img = fill_below(img, ridge_y(w, h * 0.66, [26, 14], [2.1, 4.7], [0.4, 2.2]), (157, 185, 138))
    img = fill_below(img, ridge_y(w, h * 0.76, [22, 12], [2.6, 5.4], [1.7, 0.6]), (127, 163, 114))
    img = fill_below(img, ridge_y(w, h * 0.88, [18, 10], [3.1, 6.2], [3.0, 1.9]), (100, 138, 92))
    img = flower_field(img, h * 0.72, h * 0.98, 90)
    img = grain(vignette(img))
    save("meadow-dawn", img)


# ---------------- 场景 2：meadow-dusk 暮色草原 ----------------
def scene_meadow_dusk(w=1600, h=1000):
    img = sky(w, h, [(0, (62, 74, 120)), (0.42, (122, 106, 150)),
                     (0.7, (192, 138, 142)), (1, (232, 178, 124))])
    img = add(img, radial(w, h, w * 0.5, h * 0.98, w * 0.55, (255, 217, 160), power=2.2, strength=0.5))
    img = scatter_stars(img, 90, int(h * 0.5))
    img = fill_below(img, ridge_y(w, h * 0.68, [24, 13], [2.3, 5.0], [1.1, 2.8]), (92, 84, 120))
    img = fill_below(img, ridge_y(w, h * 0.78, [20, 11], [2.9, 5.8], [0.2, 1.4]), (72, 65, 95))
    img = fill_below(img, ridge_y(w, h * 0.9, [16, 9], [3.4, 6.6], [2.4, 0.8]), (55, 50, 75))
    img = flower_field(img, h * 0.76, h * 0.98, 70)
    img = firefly_glow(img, 14, h * 0.7, h * 0.95)
    img = grain(vignette(img, 0.2))
    save("meadow-dusk", img)


# ---------------- 场景 3：dawn-hills 晨曦丘陵 ----------------
def scene_dawn_hills(w=1600, h=1000):
    img = sky(w, h, [(0, (135, 165, 196)), (0.46, (229, 185, 165)),
                     (0.76, (242, 211, 163)), (1, (247, 231, 198))])
    # 太阳
    img = add(img, radial(w, h, w * 0.5, h * 0.62, w * 0.3, (255, 243, 214), power=2.0, strength=0.85))
    sun = np.zeros((h, w), dtype=np.float64)
    yy, xx = np.mgrid[0:h, 0:w]
    disc = np.clip(1 - (np.sqrt((xx - w * 0.5) ** 2 + (yy - h * 0.62) ** 2) - h * 0.085) / 2.0, 0, 1)
    img = add(img, np.dstack([disc] * 3) * np.array([1.0, 0.93, 0.77]), 0.97)
    img = soft_clouds(img, 4, h * 0.12, h * 0.26, alpha=0.36)
    img = fill_below(img, ridge_y(w, h * 0.68, [26, 14], [2.2, 4.9], [0.9, 2.0]), (154, 127, 160), blur_top=0.6)
    img = fill_below(img, ridge_y(w, h * 0.79, [22, 12], [2.8, 5.6], [2.1, 0.5]), (119, 97, 140), blur_top=0.6)
    img = fill_below(img, ridge_y(w, h * 0.9, [17, 9], [3.3, 6.4], [1.2, 2.9]), (92, 74, 114))
    img = flower_field(img, h * 0.8, h * 0.98, 55)
    img = grain(vignette(img))
    save("dawn-hills", img)


# ---------------- 场景 4：forest-stream 森林溪流 ----------------
def scene_forest_stream(w=1600, h=1000):
    img = sky(w, h, [(0, (168, 200, 184)), (0.45, (127, 174, 150)), (1, (94, 143, 120))])
    img = add(img, radial(w, h, w * 0.3, h * 0.1, w * 0.45, (255, 251, 232), power=2.4, strength=0.35))
    # 溪流（前景中央的亮带）
    stream = np.zeros((h, w), dtype=np.float64)
    ys = np.linspace(0, 1, h)
    center = w * (0.5 + 0.16 * np.sin((ys - 0.62) * 5.2))
    width = w * (0.02 + 0.13 * np.clip(ys - 0.55, 0, 1) ** 1.4)
    yy, xx = np.mgrid[0:h, 0:w]
    band = np.clip(1 - np.abs(xx - center[:, None]) / np.maximum(width[:, None], 1), 0, 1)
    band *= np.clip((ys - 0.52) * 6, 0, 1)[:, None]
    stream_col = np.dstack([band] * 3) * np.array([0.78, 0.87, 0.94])
    img = add(img, stream_col, 0.85)
    # 水面高光纹
    pil = to_pil(img)
    draw = ImageDraw.Draw(pil, "RGBA")
    for _ in range(26):
        t = rng.uniform(0.6, 0.98)
        y = h * t
        cx = w * (0.5 + 0.16 * math.sin((t - 0.62) * 5.2))
        half = w * (0.02 + 0.13 * max(t - 0.55, 0) ** 1.4) * rng.uniform(0.2, 0.8)
        x0 = cx - half
        draw.line([x0, y, x0 + half * 2 * rng.uniform(0.3, 1), y],
                  fill=(234, 244, 250, int(rng.uniform(50, 110))), width=2)
    img = np.asarray(pil, dtype=np.float64) / 255.0
    # 两侧针叶树（远→近三层）
    def conifers(count, base_y, size, color, alpha=1.0):
        nonlocal img
        layer = Image.new("RGBA", (w, h), (0, 0, 0, 0))
        d = ImageDraw.Draw(layer)
        for _ in range(count):
            x = rng.uniform(-40, w + 40)
            y = base_y + rng.uniform(-h * 0.04, h * 0.05)
            s = size * rng.uniform(0.75, 1.3)
            for k in range(3):  # 三层塔形
                ty = y - s * (1.05 - k * 0.34)
                tw = s * (0.42 + k * 0.2)
                d.polygon([(x, ty - s * 0.5), (x - tw, ty + s * 0.22), (x + tw, ty + s * 0.22)],
                          fill=color + (int(255 * alpha),))
            d.rectangle([x - s * 0.045, y - s * 0.1, x + s * 0.045, y + s * 0.16],
                        fill=(int(color[0] * 0.7), int(color[1] * 0.7), int(color[2] * 0.7), int(255 * alpha)))
        layer = layer.filter(ImageFilter.GaussianBlur(0.4))
        base = to_pil(img)
        base.paste(layer, (0, 0), layer)
        img = np.asarray(base, dtype=np.float64) / 255.0
    conifers(9, h * 0.62, h * 0.13, (78, 125, 102), 0.7)
    conifers(7, h * 0.74, h * 0.19, (61, 107, 85), 0.88)
    conifers(5, h * 0.9, h * 0.27, (46, 87, 68))
    img = flower_field(img, h * 0.88, h * 0.99, 30)
    img = firefly_glow(img, 8, h * 0.6, h * 0.9)
    img = grain(vignette(img, 0.18))
    save("forest-stream", img)


# ---------------- 场景 5：blue-moon 蓝月夜空 ----------------
def scene_blue_moon(w=1600, h=1000):
    img = sky(w, h, [(0, (16, 28, 54)), (0.55, (29, 47, 82)), (1, (46, 70, 112))])
    img = moon(img, w * 0.72, h * 0.24, h * 0.085)
    img = scatter_stars(img, 170, int(h * 0.72), size=1.8)
    img = fill_below(img, ridge_y(w, h * 0.68, [26, 14], [2.2, 4.8], [1.6, 0.3]), (24, 42, 72))
    img = fill_below(img, ridge_y(w, h * 0.79, [21, 11], [2.8, 5.6], [0.7, 2.2]), (18, 32, 58))
    img = fill_below(img, ridge_y(w, h * 0.91, [16, 9], [3.3, 6.4], [2.8, 1.1]), (12, 23, 41))
    # 水面月光带
    img = add(img, radial(w, h, w * 0.72, h * 0.95, w * 0.3, (200, 220, 245), power=2.6, strength=0.16))
    img = flower_field(img, h * 0.8, h * 0.98, 60)
    img = firefly_glow(img, 12, h * 0.72, h * 0.95)
    img = grain(vignette(img, 0.22))
    save("blue-moon", img)


# ---------------- 场景 6：grimoire-bg 月夜丘陵（磨砂背景） ----------------
def scene_grimoire_bg(w=1920, h=1200):
    img = sky(w, h, [(0, (22, 36, 64)), (0.5, (40, 60, 96)), (0.82, (96, 118, 150)), (1, (150, 160, 170))])
    img = moon(img, w * 0.3, h * 0.3, h * 0.07, halo=(220, 232, 248))
    img = scatter_stars(img, 200, int(h * 0.66), size=1.7)
    img = fill_below(img, ridge_y(w, h * 0.66, [30, 16], [2.0, 4.4], [0.8, 2.6]), (48, 66, 96), blur_top=0.8)
    img = fill_below(img, ridge_y(w, h * 0.8, [24, 13], [2.6, 5.2], [2.2, 0.9]), (36, 52, 78), blur_top=0.8)
    img = fill_below(img, ridge_y(w, h * 0.93, [18, 10], [3.2, 6.2], [1.4, 2.0]), (27, 40, 62))
    img = add(img, radial(w, h, w * 0.5, h * 1.05, w * 0.6, (214, 226, 240), power=2.4, strength=0.2))
    img = grain(vignette(img, 0.14))
    save("grimoire-bg", img)


# ---------------- 场景 7：arch 拱门画框（竖构图黄昏花径） ----------------
def scene_arch(w=800, h=1000):
    img = sky(w, h, [(0, (90, 110, 158)), (0.45, (142, 156, 196)),
                     (0.72, (201, 184, 206)), (1, (232, 211, 194))])
    img = add(img, radial(w, h, w * 0.5, h * 0.88, w * 0.6, (255, 233, 201), power=2.2, strength=0.5))
    img = scatter_stars(img, 60, int(h * 0.4))
    moon(img, w * 0.74, h * 0.16, h * 0.05)
    # 远山 → 花径
    img = fill_below(img, ridge_y(w, h * 0.6, [18, 9], [2.4, 5.0], [0.6, 2.4]), (110, 122, 150), blur_top=0.6)
    img = fill_below(img, ridge_y(w, h * 0.72, [15, 8], [3.0, 5.8], [1.8, 0.4]), (94, 122, 100))
    img = fill_below(img, ridge_y(w, h * 0.86, [12, 7], [3.4, 6.4], [2.6, 1.2]), (74, 101, 80))
    # 中央小径（亮色锥形）
    path = np.zeros((h, w), dtype=np.float64)
    ys = np.linspace(0, 1, h)
    center = w * (0.5 + 0.05 * np.sin(ys * 7))
    width = w * (0.012 + 0.16 * np.clip(ys - 0.55, 0, 1) ** 1.5)
    yy, xx = np.mgrid[0:h, 0:w]
    band = np.clip(1 - np.abs(xx - center[:, None]) / np.maximum(width[:, None], 1), 0, 1)
    band *= np.clip((ys - 0.5) * 7, 0, 1)[:, None]
    img = add(img, np.dstack([band] * 3) * np.array([0.93, 0.88, 0.76]), 0.75)
    img = flower_field(img, h * 0.62, h * 0.98, 70)
    img = firefly_glow(img, 12, h * 0.55, h * 0.95)
    img = grain(vignette(img, 0.18))
    save("arch", img)


def main():
    global OUT
    ap = argparse.ArgumentParser(description="生成原创程序化风景插画")
    ap.add_argument("--out", default=DEFAULT_OUT, help=f"输出目录（默认：{DEFAULT_OUT}）")
    args = ap.parse_args()
    OUT = os.path.abspath(args.out)
    os.makedirs(OUT, exist_ok=True)
    print("生成原创风景插画 →", OUT)
    scene_meadow_dawn()
    scene_meadow_dusk()
    scene_dawn_hills()
    scene_forest_stream()
    scene_blue_moon()
    scene_grimoire_bg()
    scene_arch()
    print("全部完成")


if __name__ == "__main__":
    main()
