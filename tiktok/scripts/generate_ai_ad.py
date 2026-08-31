#!/usr/bin/env python3
"""Generate one AI-assisted Essenzia TikTok ad (1080x1920, voiceover, motion)."""
from __future__ import annotations

import asyncio
import math
import subprocess
from dataclasses import dataclass
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter, ImageFont

W, H = 1080, 1920
FPS = 30
OUT = Path('/opt/cursor/artifacts/tiktok')
ASSETS = Path('/opt/cursor/artifacts/assets')
TUB = Path('/tmp/essenzia-tub.png')

BG = (5, 5, 7)
TEXT = (244, 246, 251)
MUTED = (154, 163, 181)
NEON = (61, 242, 255)

FONT_BOLD = '/usr/share/fonts/truetype/macos/Inter-Bold.ttf'
FONT_REG = '/usr/share/fonts/truetype/macos/Inter-Medium.ttf'

VOICE_LINES = [
    ('Stop stacking three different amino powders.', 0.0, 3.2),
    ('Essenzia Amino Complex. All nine essential amino acids. One scoop.', 3.2, 8.5),
    ('Orange flavor. Transparent label. Fifty servings.', 8.5, 12.5),
    ('Shop Essenzia. Link in bio.', 12.5, 15.5),
]


@dataclass
class Scene:
    start: float
    end: float
    bg: Path
    hook: str
    sub: str = ''
    kenburn: float = 1.06


def load_font(path: str, size: int):
    return ImageFont.truetype(path, size)


def wrap_text(draw, text: str, font, max_width: int) -> list[str]:
    lines: list[str] = []
    for paragraph in text.split('\n'):
        words = paragraph.split()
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


def draw_centered(draw, lines, y, font, fill, opacity=1.0, spacing=10):
    cy = y
    for line in lines:
        tw = draw.textlength(line, font=font)
        rgba = (*fill[:3], int(255 * opacity))
        draw.text(((W - tw) / 2, cy), line, font=font, fill=rgba)
        cy += font.size + spacing
    return cy


def ken_burns(img: Image.Image, t: float, zoom: float) -> Image.Image:
    progress = min(1.0, max(0.0, t))
    scale = 1.0 + (zoom - 1.0) * progress
    nw, nh = int(W * scale), int(H * scale)
    resized = img.resize((nw, nh), Image.Resampling.LANCZOS)
    x = (nw - W) // 2
    y = int((nh - H) * 0.35)
    return resized.crop((x, y, x + W, y + H))


def composite_frame(scene: Scene, t: float, tub: Image.Image) -> Image.Image:
    local = (t - scene.start) / max(scene.end - scene.start, 0.001)
    fade = min(1.0, local * 3, (scene.end - t) * 3)

    bg = Image.open(scene.bg).convert('RGB')
    frame = ken_burns(bg, local, scene.kenburn)

    overlay = Image.new('RGBA', (W, H), (5, 5, 7, int(140 * (1 - fade * 0.3))))
    frame = Image.alpha_composite(frame.convert('RGBA'), overlay).convert('RGB')

    rgba = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    size = int(min(W, H) * (0.46 + 0.02 * math.sin(t * 2.5)))
    prod = tub.convert('RGBA').resize((size, size), Image.Resampling.LANCZOS)
    prod.putalpha(prod.split()[3].point(lambda p: int(p * min(1.0, fade + 0.15))))
    rgba.alpha_composite(prod, ((W - size) // 2, int(H * 0.52 - size / 2)))

    glow = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    g = ImageDraw.Draw(glow)
    g.ellipse((W * 0.2, H * 0.42, W * 0.8, H * 0.72), fill=(*NEON, 40))
    glow = glow.filter(ImageFilter.GaussianBlur(60))
    rgba = Image.alpha_composite(glow, rgba)

    base = frame.convert('RGBA')
    base = Image.alpha_composite(base, rgba)
    draw = ImageDraw.Draw(base)

    brand = load_font(FONT_BOLD, 38)
    draw.text((56, 64), 'ESSENZIA', font=brand, fill=(*NEON, int(255 * fade)))

    hook_font = load_font(FONT_BOLD, 68)
    sub_font = load_font(FONT_REG, 34)
    hook_lines = wrap_text(draw, scene.hook, hook_font, W - 100)
    draw_centered(draw, hook_lines, 180, hook_font, NEON, opacity=fade, spacing=8)

    if scene.sub:
        sub_lines = wrap_text(draw, scene.sub, sub_font, W - 120)
        draw_centered(draw, sub_lines, 360, sub_font, MUTED, opacity=fade)

    if t > 12.8:
        cta_op = min(1.0, (t - 12.8) * 2.5)
        cta = 'youressenzia.myshopify.com'
        tw = draw.textlength(cta, font=sub_font)
        draw.rounded_rectangle(
            ((W - tw) / 2 - 24, H - 138, (W + tw) / 2 + 24, H - 78),
            radius=999,
            fill=(*NEON, int(255 * cta_op)),
        )
        draw.text(((W - tw) / 2, H - 126), cta, font=sub_font, fill=(5, 5, 7, int(255 * cta_op)))

    return base.convert('RGB')


async def make_voiceover(path: Path) -> None:
    import edge_tts

    voice = 'en-US-GuyNeural'
    ssml_parts = []
    for text, _, _ in VOICE_LINES:
        ssml_parts.append(text)
    full_text = ' '.join(ssml_parts)
    communicate = edge_tts.Communicate(full_text, voice, rate='+8%')
    await communicate.save(str(path))


def render_video(scenes: list[Scene], duration: float, tub: Image.Image, frames_dir: Path) -> None:
    frames_dir.mkdir(parents=True, exist_ok=True)
    total = int(duration * FPS)
    for i in range(total):
        t = i / FPS
        active = scenes[0]
        for scene in scenes:
            if scene.start <= t < scene.end:
                active = scene
                break
        frame = composite_frame(active, t, tub)
        frame.save(frames_dir / f'frame_{i:04d}.jpg', quality=90)


def mux(output: Path, frames_dir: Path, voice: Path, duration: float) -> None:
    silent = OUT / '_silent.mp4'
    subprocess.run([
        'ffmpeg', '-y', '-framerate', str(FPS), '-i', str(frames_dir / 'frame_%04d.jpg'),
        '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '20', '-pix_fmt', 'yuv420p',
        '-t', str(duration), '-movflags', '+faststart', str(silent),
    ], check=True, capture_output=True)

    subprocess.run([
        'ffmpeg', '-y', '-i', str(silent), '-i', str(voice),
        '-filter_complex', '[1:a]volume=1.2[a];[a]apad=whole_dur=' + str(duration),
        '-map', '0:v:0', '-map', '[a]',
        '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-shortest',
        '-movflags', '+faststart', str(output),
    ], check=True, capture_output=True)
    silent.unlink(missing_ok=True)


def cleanup(frames_dir: Path) -> None:
    for p in frames_dir.glob('frame_*.jpg'):
        p.unlink()
    frames_dir.rmdir()


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    tub = Image.open(TUB)

    scenes = [
        Scene(0, 4.5, ASSETS / 'essenzia-ai-scene-gym.png', 'Stop stacking\namino powders.', 'One tub. One formula.'),
        Scene(4.5, 10.5, ASSETS / 'essenzia-ai-scene-orange.png', 'All 9 EAAs.\nOne scoop.', '10g per serving · transparent label'),
        Scene(10.5, 16, ASSETS / 'essenzia-ai-scene-gym.png', 'Orange only.\n50 servings.', 'Essenzia Amino Complex · €29.99', kenburn=1.04),
    ]

    duration = 16.0
    voice = OUT / '_voiceover.mp3'
    asyncio.run(make_voiceover(voice))

    frames_dir = OUT / '_frames_ai-ad'
    render_video(scenes, duration, tub, frames_dir)

    output = OUT / 'ai-ad-essenzia-amino-complex.mp4'
    mux(output, frames_dir, voice, duration)
    cleanup(frames_dir)
    voice.unlink(missing_ok=True)

    probe = subprocess.run([
        'ffprobe', '-v', 'error', '-select_streams', 'v:0',
        '-show_entries', 'stream=width,height', '-of', 'csv=p=0', str(output),
    ], capture_output=True, text=True, check=True)
    print(f'Created {output} ({probe.stdout.strip()})')


if __name__ == '__main__':
    main()
