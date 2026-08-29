# Essenzia TikTok content pack

Five ready-to-post vertical videos for **Essenzia Amino Complex**, plus captions and hashtags.

## Generate videos

```bash
bash tiktok/scripts/generate_tiktoks_fast.sh
```

Output: `/opt/cursor/artifacts/tiktok/*.mp4` (1080×1920, 30fps)

Requires product PNGs at `/tmp/essenzia-tub.png` and `/tmp/essenzia-side.png` (download from Shopify CDN if missing).

## Videos

| File | Hook | Length |
|------|------|--------|
| `01-one-formula-zero-noise.mp4` | One tub. One flavor. Zero noise. | 18s |
| `02-stopped-stacking.mp4` | I stopped stacking 3 amino powders. | 18s |
| `03-whats-inside.mp4` | What's actually in your EAA tub? | 18s |
| `04-orange-only.mp4` | Orange only. | 15s |
| `05-gym-bag-essential.mp4` | The only powder in my gym bag. | 16s |

## Posting

1. Open TikTok → **+** → upload each `.mp4`
2. Copy caption + hashtags from `captions.json` (field `caption` + `hashtags`)
3. Add trending gym/supplement audio in the app (videos are silent by design)
4. Set profile link to `https://youressenzia.myshopify.com`
5. Post times in `captions.json` → `best_time` (optional)

## Tips

- Post 1–2 per week; rotate hooks (minimalist, science, gym bag)
- Reply to comments with the FAQ blog: `/blogs/science/essential-amino-acids-vs-bcaas`
- Pin video **03-whats-inside** — transparency angle converts well
