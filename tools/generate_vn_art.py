"""
Generate atmospheric anime VN backgrounds, 4 route unlock CGs, and mobile-optimized
character textures from the existing high-resolution C++ Yeje-chan illustrations.
"""
import math
import os
import random
from PIL import Image, ImageDraw, ImageEnhance, ImageFilter

ASSETS_DIR = r"c:\Users\gram16\Desktop\yeze\godot_project\assets"
YEJE_DIR = os.path.join(ASSETS_DIR, "characters", "yeje")
BG_DIR = os.path.join(ASSETS_DIR, "bg")
CG_DIR = os.path.join(ASSETS_DIR, "cg")

os.makedirs(BG_DIR, exist_ok=True)
os.makedirs(CG_DIR, exist_ok=True)


def make_gradient(size, top_rgb, bottom_rgb):
    w, h = size
    img = Image.new("RGB", (w, h))
    px = img.load()
    for y in range(h):
        t = y / max(1, h - 1)
        r = int(top_rgb[0] * (1 - t) + bottom_rgb[0] * t)
        g = int(top_rgb[1] * (1 - t) + bottom_rgb[1] * t)
        b = int(top_rgb[2] * (1 - t) + bottom_rgb[2] * t)
        for x in range(w):
            px[x, y] = (r, g, b)
    return img


def add_radial_glow(base, center, radius, color, alpha=110):
    w, h = base.size
    overlay = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    draw = ImageDraw.Draw(overlay)
    cx, cy = center
    steps = 18
    for i in range(steps, 0, -1):
        frac = i / steps
        rad = int(radius * frac)
        a = int(alpha * ((1 - frac) ** 1.6))
        draw.ellipse((cx - rad, cy - rad, cx + rad, cy + rad), fill=(*color, a))
    overlay = overlay.filter(ImageFilter.GaussianBlur(radius=max(6, radius // 10)))
    return Image.alpha_composite(base.convert("RGBA"), overlay)


def add_bokeh_and_stars(base, seed, palette, count=45, stars=20):
    rng = random.Random(seed)
    w, h = base.size
    layer = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    draw = ImageDraw.Draw(layer)
    for _ in range(count):
        x = rng.randint(0, w)
        y = rng.randint(0, h)
        r = rng.randint(8, 42)
        col = rng.choice(palette)
        a = rng.randint(18, 65)
        draw.ellipse((x - r, y - r, x + r, y + r), fill=(*col, a))
    layer = layer.filter(ImageFilter.GaussianBlur(radius=4))
    out = Image.alpha_composite(base.convert("RGBA"), layer)

    spark = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    sd = ImageDraw.Draw(spark)
    for _ in range(stars):
        x = rng.randint(30, w - 30)
        y = rng.randint(25, h - 25)
        s = rng.randint(4, 14)
        col = rng.choice(palette)
        a = rng.randint(120, 230)
        sd.line((x - s, y, x + s, y), fill=(*col, a), width=2)
        sd.line((x, y - s, x, y + s), fill=(*col, a), width=2)
        sd.ellipse((x - 2, y - 2, x + 2, y + 2), fill=(255, 255, 255, a))
    return Image.alpha_composite(out, spark)


def add_subtle_grid(base, color=(139, 92, 246), alpha=22, step=48):
    w, h = base.size
    grid = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    draw = ImageDraw.Draw(grid)
    for x in range(0, w, step):
        draw.line((x, 0, x, h), fill=(*color, alpha), width=1)
    for y in range(0, h, step):
        draw.line((0, y, w, y), fill=(*color, alpha), width=1)
    return Image.alpha_composite(base.convert("RGBA"), grid)


def add_vignette(base, strength=130):
    w, h = base.size
    vig = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    draw = ImageDraw.Draw(vig)
    cx, cy = w / 2, h / 2
    max_r = math.hypot(cx, cy)
    for i in range(14):
        frac = 0.62 + (i / 14) * 0.45
        a = int(strength * ((i / 13) ** 1.8))
        rx, ry = int(w * frac * 0.55), int(h * frac * 0.58)
        draw.rectangle((0, 0, w, h), outline=(8, 9, 22, a), width=max(8, int(w * 0.03)))
    vig = vig.filter(ImageFilter.GaussianBlur(radius=38))
    return Image.alpha_composite(base.convert("RGBA"), vig)


def build_backgrounds():
    # 1. Studio Night (from blurred hero studio + glows + subtle code grid)
    hero = Image.open(os.path.join(YEJE_DIR, "hero_yejechan.png")).convert("RGB")
    bg1 = hero.resize((1280, 720), Image.Resampling.LANCZOS).filter(ImageFilter.GaussianBlur(radius=18))
    bg1 = ImageEnhance.Brightness(bg1).enhance(0.42)
    bg1 = ImageEnhance.Color(bg1).enhance(1.15)
    bg1 = bg1.convert("RGBA")
    bg1 = add_radial_glow(bg1, (260, 220), 340, (99, 102, 241), 95)
    bg1 = add_radial_glow(bg1, (1040, 520), 360, (16, 185, 129), 65)
    bg1 = add_subtle_grid(bg1, (167, 139, 250), alpha=18, step=56)
    bg1 = add_bokeh_and_stars(bg1, 101, [(167, 139, 250), (52, 211, 153), (244, 114, 182)], count=36, stars=22)
    bg1 = add_vignette(bg1, 110)
    bg1.convert("RGB").save(os.path.join(BG_DIR, "bg_studio_night.jpg"), quality=86, optimize=True)

    # 2. Campus Sunset (warm lavender-rose-indigo evening light)
    bg2 = make_gradient((1280, 720), (30, 22, 62), (78, 36, 86)).convert("RGBA")
    bg2 = add_radial_glow(bg2, (980, 190), 420, (251, 146, 60), 105)
    bg2 = add_radial_glow(bg2, (320, 540), 380, (139, 92, 246), 85)
    # Soft diagonal sunset window rays
    rays = Image.new("RGBA", (1280, 720), (0, 0, 0, 0))
    rd = ImageDraw.Draw(rays)
    for offset in [80, 320, 560]:
        rd.polygon([(offset + 420, 0), (offset + 560, 0), (offset + 120, 720), (offset - 20, 720)], fill=(254, 215, 170, 22))
    rays = rays.filter(ImageFilter.GaussianBlur(radius=18))
    bg2 = Image.alpha_composite(bg2, rays)
    bg2 = add_subtle_grid(bg2, (244, 114, 182), alpha=14, step=64)
    bg2 = add_bokeh_and_stars(bg2, 202, [(253, 186, 116), (244, 114, 182), (196, 181, 253)], count=40, stars=18)
    bg2 = add_vignette(bg2, 100)
    bg2.convert("RGB").save(os.path.join(BG_DIR, "bg_campus_sunset.jpg"), quality=86, optimize=True)


def make_route_cg(src_name, out_name, top_c, bot_c, glow_a, glow_b, palette, seed, grid_col, mode="right"):
    w, h = 1280, 720
    canvas = make_gradient((w, h), top_c, bot_c).convert("RGBA")
    canvas = add_radial_glow(canvas, (300, 360), 420, glow_a, 115)
    canvas = add_radial_glow(canvas, (960, 300), 440, glow_b, 115)
    canvas = add_subtle_grid(canvas, grid_col, alpha=24, step=48)

    src = Image.open(os.path.join(YEJE_DIR, src_name)).convert("RGB")
    if mode == "full_hero":
        # Crop cleanly to 16:9 keeping Yeje-chan centered-right
        sw, sh = src.size
        target_h = int(sw * 9 / 16)
        y0 = max(0, (sh - target_h) // 3)
        cropped = src.crop((0, y0, sw, min(sh, y0 + target_h))).resize((w, h), Image.Resampling.LANCZOS)
        cropped = ImageEnhance.Color(cropped).enhance(1.12)
        cropped = ImageEnhance.Contrast(cropped).enhance(1.06)
        blended = Image.blend(cropped.convert("RGBA"), canvas, 0.24)
    else:
        # Soft-masked portrait composition on cinematic widescreen canvas
        portrait = src.resize((680, 680), Image.Resampling.LANCZOS).convert("RGBA")
        # Soft elliptical radial alpha mask so portrait blends smoothly into lighting
        mask = Image.new("L", (680, 680), 0)
        md = ImageDraw.Draw(mask)
        md.ellipse((24, 24, 656, 656), fill=255)
        mask = mask.filter(ImageFilter.GaussianBlur(radius=34))
        portrait.putalpha(mask)

        # Backlight halo behind portrait
        px = 540 if mode == "right" else 300
        py = 20
        canvas = add_radial_glow(canvas, (px + 340, py + 340), 380, glow_b, 130)
        canvas.alpha_composite(portrait, (px, py))
        blended = canvas

    blended = add_bokeh_and_stars(blended, seed, palette, count=48, stars=34)
    blended = add_vignette(blended, 95)
    blended.convert("RGB").save(os.path.join(CG_DIR, out_name), quality=88, optimize=True)


def optimize_yeje_sprites():
    # Create mobile-friendly resized copies (<= 768px for portraits, <= 1024px for hero)
    for fname in ["yeje_default.jpg", "yeje_explain.jpg", "yeje_happy.jpg", "yeje_error.jpg"]:
        p = os.path.join(YEJE_DIR, fname)
        img = Image.open(p).convert("RGB")
        if img.width > 768:
            img = img.resize((768, 768), Image.Resampling.LANCZOS)
            img.save(p, quality=85, optimize=True)

    hero_p = os.path.join(YEJE_DIR, "hero_yejechan.png")
    if os.path.exists(hero_p):
        img = Image.open(hero_p).convert("RGB")
        if img.width > 1080:
            nh = int(img.height * 1080 / img.width)
            img = img.resize((1080, nh), Image.Resampling.LANCZOS)
        img.save(os.path.join(YEJE_DIR, "hero_yejechan.jpg"), quality=86, optimize=True)
        os.remove(hero_p)


if __name__ == "__main__":
    build_backgrounds()
    # 4 Route Unlockable Memory CGs
    make_route_cg(
        "hero_yejechan.png", "cg_c_part1.jpg",
        top_c=(38, 24, 68), bot_c=(92, 46, 86),
        glow_a=(251, 146, 60), glow_b=(167, 139, 250),
        palette=[(253, 186, 116), (244, 114, 182), (255, 255, 255)],
        seed=301, grid_col=(253, 186, 116), mode="full_hero"
    )
    make_route_cg(
        "yeje_explain.jpg", "cg_c_part2.jpg",
        top_c=(11, 22, 42), bot_c=(22, 18, 56),
        glow_a=(16, 185, 129), glow_b=(139, 92, 246),
        palette=[(52, 211, 153), (56, 189, 248), (196, 181, 253)],
        seed=302, grid_col=(52, 211, 153), mode="center"
    )
    make_route_cg(
        "yeje_default.jpg", "cg_cpp_part1.jpg",
        top_c=(32, 20, 66), bot_c=(64, 34, 96),
        glow_a=(244, 114, 182), glow_b=(192, 132, 252),
        palette=[(249, 168, 212), (253, 224, 71), (196, 181, 253)],
        seed=303, grid_col=(192, 132, 252), mode="center"
    )
    make_route_cg(
        "yeje_happy.jpg", "cg_cpp_part2.jpg",
        top_c=(16, 14, 46), bot_c=(58, 24, 88),
        glow_a=(236, 72, 153), glow_b=(129, 140, 248),
        palette=[(251, 113, 133), (253, 224, 71), (165, 180, 252), (255, 255, 255)],
        seed=304, grid_col=(244, 114, 182), mode="center"
    )
    optimize_yeje_sprites()
    print("All VN backgrounds, 4 route CGs, and optimized Yeje sprites created!")
