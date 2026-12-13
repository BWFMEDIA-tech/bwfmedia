"""Generate the native iPhone app icon set and launch image from the Tunevio logo.

Run after replacing ios/branding/tunevio-logo.png:  python3 scripts/ios/branding.py
"""
import json
from pathlib import Path
from PIL import Image

SOURCE = Path('ios/branding/tunevio-logo.png')
ASSETS = Path('ios/App/App/Assets.xcassets')
BACKGROUND = (5, 7, 13)  # the logo's own near-black, shared with the web app icon
# (idiom, point size, scales)
ICONS = [
    ('iphone', 20, (2, 3)), ('iphone', 29, (2, 3)), ('iphone', 40, (2, 3)), ('iphone', 60, (2, 3)),
    ('ipad', 20, (1, 2)), ('ipad', 29, (1, 2)), ('ipad', 40, (1, 2)), ('ipad', 76, (1, 2)),
    ('ipad', 83.5, (2,)), ('ios-marketing', 1024, (1,)),
]


def artwork(canvas: int, coverage: float) -> Image.Image:
    """Opaque square with the logo centred; Apple rejects icons with transparency."""
    logo = Image.open(SOURCE).convert('RGBA')
    logo = logo.crop(logo.getbbox())
    side = round(canvas * coverage)
    scale = side / max(logo.size)
    logo = logo.resize((round(logo.width * scale), round(logo.height * scale)), Image.LANCZOS)
    base = Image.new('RGBA', (canvas, canvas), BACKGROUND + (255,))
    base.alpha_composite(logo, ((canvas - logo.width) // 2, (canvas - logo.height) // 2))
    return base.convert('RGB')


def label(points: float) -> str:
    return f'{points:g}'


def main() -> None:
    icon_dir = ASSETS / 'AppIcon.appiconset'
    for old in icon_dir.glob('*.png'):
        old.unlink()
    master = artwork(1024, 0.9)
    images = []
    for idiom, points, scales in ICONS:
        for scale in scales:
            pixels = round(points * scale)
            name = f'AppIcon-{label(points)}@{scale}x.png' if idiom != 'ios-marketing' else 'AppIcon-1024.png'
            if idiom == 'ipad' and scale == 2 and points in (20, 29, 40):
                name = f'AppIcon-{label(points)}@2x.png'  # same pixels as the iPhone file
            master.resize((pixels, pixels), Image.LANCZOS).save(icon_dir / name, optimize=True)
            images.append({'filename': name, 'idiom': idiom, 'scale': f'{scale}x',
                           'size': f'{label(points)}x{label(points)}'})
    (icon_dir / 'Contents.json').write_text(
        json.dumps({'images': images, 'info': {'author': 'xcode', 'version': 1}}, indent=2) + '\n')

    # The launch image is cropped to the screen (aspect fill), so keep the logo small and centred.
    splash = artwork(2732, 0.2)
    for name in ('splash-2732x2732.png', 'splash-2732x2732-1.png', 'splash-2732x2732-2.png'):
        splash.save(ASSETS / 'Splash.imageset' / name, optimize=True)
    print(f'Wrote {len(images)} icon entries and the launch image.')


if __name__ == '__main__':
    main()
