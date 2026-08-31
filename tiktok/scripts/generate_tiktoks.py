#!/usr/bin/env python3
"""Generate Essenzia TikTok videos (1080x1920, 30fps)."""
from __future__ import annotations

import math
import subprocess
from dataclasses import dataclass
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont, ImageFilter

ROOT = Path(__file__).resolve().parents[2]
OUT = Path('/opt/cursor/artifacts/tiktok')
TUB = Path('/tmp/essenzia-tub.png')
SIDE = Path('/tmp/essenzia-side.png')

W, H = 1080, 1920
FPS = 24
BG = (5, 5, 7)
TEXT = (244, 246, 251)
MUTED = (154, 163, 181)
NEON = (61, 242, 255)

FONT_BOLD = '/usr/share/fonts/truetype/macos/Inter-Bold.ttf'
FONT_REG = '/usr/share/fonts/truetype/macos/Inter-Medium.ttf'


def load_font(path: str, size: int) -> ImageFont.FreeTypeFont:
    return ImageFont.truetype(path, size)


def ease_out(t: float) -> float:
    return 1 - (1 - t) ** 3


def lerp(a: float, b: float, t: float) -> float:
    return a + (b - a) * t


def wrap_text(draw: ImageDraw.ImageDraw, text: str, font, max_width: int) -> list[str]:
    words = text.split()
    lines: list[str] = []
    current = ''
    for word in words:
        trial = f'{current} {word}'.strip()
        if draw.textlength(trial, font=font) <= max_width:
            current = trial
        else:
            if current:
                lines.append(current)
            current = word
    if current:
        lines.append(current)
    return lines


def draw_centered_lines(
    draw: ImageDraw.ImageDraw,
    lines: list[str],
    y: int,
    font,
    fill,
    spacing: int = 12,
    opacity: float = 1.0,
) -> int:
    if opacity <= 0:
        return y
    rgba = (*fill[:3], int(255 * opacity)) if len(fill) == 3 else fill
    heights = [font.size + spacing for _ in lines]
    total = sum(heights) - spacing
    cy = y
    for line in lines:
        tw = draw.textlength(line, font=font)
        draw.text(((W - tw) / 2, cy), line, font=font, fill=rgba)
        cy += font.size + spacing
    return y + total


def add_glow(img: Image.Image, color=NEON, radius=80, alpha=0.18) -> Image.Image:
    glow = Image.new('RGBA', img.size, (0, 0, 0, 0))
    d = ImageDraw.Draw(glow)
    d.ellipse((W * 0.15, H * 0.28, W * 0.85, H * 0.72), fill=(*color, int(255 * alpha)))
    glow = glow.filter(ImageFilter.GaussianBlur(radius))
    base = img.convert('RGBA')
    return Image.alpha_composite(base, glow)


def paste_product(base: Image.Image, product: Image.Image, scale: float, y_offset: float, opacity: float = 1.0) -> None:
    size = int(min(W, H) * scale)
    prod = product.convert('RGBA').resize((size, size), Image.Resampling.LANCZOS)
    if opacity < 1:
        alpha = prod.split()[3].point(lambda p: int(p * opacity))
        prod.putalpha(alpha)
    x = (W - size) // 2
    y = int(H * y_offset - size / 2)
    base.alpha_composite(prod, (x, y))


def render_frames(frames: list[Image.Image], out_dir: Path) -> None:
    out_dir.mkdir(parents=True, exist_ok=True)
    for i, frame in enumerate(frames):
        frame.convert('RGB').save(out_dir / f'frame_{i:04d}.jpg', quality=92, optimize=True)


def encode_video(frames_dir: Path, output: Path, duration_s: float) -> None:
    output.parent.mkdir(parents=True, exist_ok=True)
    cmd = [
        'ffmpeg', '-y',
        '-framerate', str(FPS),
        '-i', str(frames_dir / 'frame_%04d.jpg'),
        '-c:v', 'libx264',
        '-preset', 'veryfast',
        '-crf', '23',
        '-pix_fmt', 'yuv420p',
        '-t', str(duration_s),
        '-movflags', '+faststart',
        str(output),
    ]
    subprocess.run(cmd, check=True, capture_output=True)


def cleanup_frames(frames_dir: Path) -> None:
    if frames_dir.exists():
        for p in frames_dir.glob('frame_*'):
            p.unlink()
        frames_dir.rmdir()


@dataclass
class Scene:
    start: float
    end: float
    hook: str
    lines: list[str]
    sub: str = ''
    stats: list[tuple[str, str]] | None = None
    product_scale: float = 0.52
    product_y: float = 0.58
    use_side: bool = False


def build_video(scenes: list[Scene], total_s: float, name: str) -> Path:
    tub = Image.open(TUB)
    side = Image.open(SIDE)
    frames: list[Image.Image] = []
    total_frames = int(total_s * FPS)
    title_font = load_font(FONT_BOLD, 78)
    line_font = load_font(FONT_REG, 44)
    sub_font = load_font(FONT_REG, 36)
    stat_num = load_font(FONT_BOLD, 92)
    stat_label = load_font(FONT_REG, 30)
    brand_font = load_font(FONT_BOLD, 34)

    for f in range(total_frames):
        t = f / FPS
        img = Image.new('RGBA', (W, H), BG)
        img = add_glow(img)

        active = scenes[0]
        for scene in scenes:
            if scene.start <= t < scene.end:
                active = scene
                break

        local_t = (t - active.start) / max(active.end - active.start, 0.001)
        fade_in = min(1.0, local_t * 4)
        fade_out = min(1.0, (active.end - t) * 4) if t < active.end else 1.0
        opacity = min(fade_in, fade_out)

        # subtle product breathing
        breathe = 1 + 0.025 * math.sin(t * 2.2)
        scale = active.product_scale * breathe
        prod_img = side if active.use_side else tub
        paste_product(img, prod_img, scale, active.product_y, opacity=min(1.0, opacity + 0.2))

        draw = ImageDraw.Draw(img)
        draw.text((60, 70), 'ESSENZIA', font=brand_font, fill=(*NEON, int(255 * opacity)))

        hook_lines = wrap_text(draw, active.hook, title_font, W - 120)
        y = 220
        draw_centered_lines(draw, hook_lines, y, title_font, NEON, spacing=8, opacity=opacity)

        if active.sub:
            sub_lines = wrap_text(draw, active.sub, sub_font, W - 140)
            draw_centered_lines(draw, sub_lines, y + 220, sub_font, MUTED, opacity=opacity)

        if active.lines:
            body_y = 1320 if not active.stats else 1180
            body_lines: list[str] = []
            for line in active.lines:
                body_lines.extend(wrap_text(draw, line, line_font, W - 140))
            draw_centered_lines(draw, body_lines, body_y, line_font, TEXT, spacing=10, opacity=opacity)

        if active.stats:
            slot_w = W // len(active.stats)
            for i, (num, label) in enumerate(active.stats):
                cx = slot_w * i + slot_w // 2
                nw = draw.textlength(num, font=stat_num)
                draw.text((cx - nw / 2, 1280), num, font=stat_num, fill=(*NEON, int(255 * opacity)))
                lw = draw.textlength(label, font=stat_label)
                draw.text((cx - lw / 2, 1385), label, font=stat_label, fill=(*MUTED, int(255 * opacity)))

        # CTA last 3s
        if t > total_s - 3.2:
            cta_op = min(1.0, (t - (total_s - 3.2)) * 3)
            cta = 'youressenzia.myshopify.com'
            tw = draw.textlength(cta, font=sub_font)
            draw.rounded_rectangle(
                ((W - tw) / 2 - 28, H - 150, (W + tw) / 2 + 28, H - 82),
                radius=999,
                fill=(*NEON, int(255 * cta_op)),
            )
            draw.text(((W - tw) / 2, H - 138), cta, font=sub_font, fill=(5, 5, 7, int(255 * cta_op)))

        frames.append(img)

    frames_dir = OUT / f'_frames_{name}'
    render_frames(frames, frames_dir)
    output = OUT / f'{name}.mp4'
    encode_video(frames_dir, output, total_s)
    cleanup_frames(frames_dir)
    return output


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)

    videos = [
        (
            '01-one-formula-zero-noise',
            18,
            [
                Scene(0, 6, 'One tub.\nOne flavor.\nZero noise.', [], sub='Essenzia Amino Complex · Orange'),
                Scene(6, 14, 'Built for recovery,\nnot label chaos.', [
                    'Complete EAA profile',
                    'Transparent milligrams',
                    '50 servings · 500 g',
                ]),
                Scene(14, 18, 'Shop the formula.', [], sub='Free shipping over €50'),
            ],
        ),
        (
            '02-stopped-stacking',
            20,
            [
                Scene(0, 5, 'I stopped stacking\n3 amino powders.', [], sub='POV: your counter was a chemistry lab'),
                Scene(5, 13, 'Now it\'s one scoop.\n10 g. Done.', [
                    'All 9 essential amino acids',
                    'Orange flavor only',
                    'No proprietary blends',
                ], product_scale=0.56, product_y=0.56),
                Scene(13, 20, 'Essenzia Amino Complex', [], sub='€29.99 · link in bio'),
            ],
        ),
        (
            '03-whats-inside',
            22,
            [
                Scene(0, 5, 'What\'s actually\nin your EAA tub?', [], sub='If you can\'t read the label, don\'t drink it'),
                Scene(5, 16, 'The formula\non the tub.', [], stats=[
                    ('9', 'essential aminos'),
                    ('10g', 'per serving'),
                    ('0', 'proprietary blends'),
                ], use_side=True, product_scale=0.48, product_y=0.52),
                Scene(16, 22, 'Every milligram\npublished.', [
                    'L-Leucine · L-Valine · L-Lysine',
                    'Third-party tested',
                ]),
            ],
        ),
        (
            '04-orange-only',
            15,
            [
                Scene(0, 4, 'Orange only.', [], sub='Decision fatigue is not a supplement category'),
                Scene(4, 10, 'Mix. Train. Repeat.', [
                    '300–400 ml cold water',
                    'Mixes clear · tastes clean',
                ], product_scale=0.58, product_y=0.55),
                Scene(10, 15, '50 servings.\nOne ritual.', [], sub='Essenzia · Belgium · EU shipping'),
            ],
        ),
        (
            '05-gym-bag-essential',
            16,
            [
                Scene(0, 5, 'The only powder\nin my gym bag.', [], sub='Single-product laboratory'),
                Scene(5, 11, 'EAAs > BCAAs\nwhen you want the\nfull profile.', [
                    'Muscle protein synthesis support',
                    'Daily training · travel days',
                ]),
                Scene(11, 16, 'Essenzia Amino\nComplex', [], sub='Orange · 500 g · €29.99'),
            ],
        ),
    ]

    outputs = []
    for name, duration, scenes in videos:
        output = OUT / f'{name}.mp4'
        if output.exists() and output.stat().st_size > 100_000:
            print(f'Skip existing {output}')
            outputs.append(output)
            continue
        path = build_video(scenes, duration, name)
        outputs.append(path)
        print(f'Created {path}')

    print(f'\n{len(outputs)} TikToks ready in {OUT}')


if __name__ == '__main__':
    main()
