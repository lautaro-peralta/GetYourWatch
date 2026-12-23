"""Regenera las versiones livianas de fotos y tipografías. Correr solo al cambiar una foto,
una tipografía o al agregar pesos/caracteres; el resultado se commitea (el build no lo necesita).

    pip install pillow fonttools brotli
    npm ci && python3 scripts/optimize-assets.py
"""
from pathlib import Path
from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
IMG, OUT, FONTS, NM = ROOT / 'public/img', ROOT / 'public/img/r', ROOT / 'src/fonts', ROOT / 'node_modules'
OUT.mkdir(exist_ok=True)

# Anchos servidos (tienen que coincidir con src/lib/images.ts)
for f in sorted(IMG.glob('*.webp')):
    if f.stem.endswith('-cut'):
        continue
    hero = f.stem.endswith('-hero')
    im = Image.open(f)
    for w in (256, 512, 751) if hero else (360, 720, 1000):
        r = im if w == im.width else im.resize((w, round(im.height * w / im.width)), Image.LANCZOS)
        r.save(OUT / f'{f.stem}-{w}.avif', quality=62 if hero else 58, speed=2)
logo = Image.open(IMG / 'logo.png')
logo.resize((108, 108), Image.LANCZOS).save(OUT / 'logo-108.webp', quality=88, method=6)
logo.resize((64, 64), Image.LANCZOS).save(OUT / 'favicon.png', optimize=True)

# Español + signos usados. Lo que quede afuera lo cubre la tipografía completa (ver src/fonts.css).
CHARS = ''.join(map(chr, range(0x20, 0x7F))) + '\u00a0¡¿ÁÉÍÓÚÜÑáéíóúüñªº°·©–—‘’“”•…−'
for name, src, axis in (
    ('outfit', '@fontsource-variable/outfit/files/outfit-latin-wght-normal.woff2', (300, 600)),
    ('manrope', '@fontsource-variable/manrope/files/manrope-latin-wght-normal.woff2', (400, 700)),
    ('jetbrains-mono', '@fontsource/jetbrains-mono/files/jetbrains-mono-latin-400-normal.woff2', None),
):
    font = TTFont(NM / src)
    o = subset.Options(hinting=False, layout_features=['kern', 'liga', 'calt', 'mark', 'mkmk', 'ccmp', 'locl', 'tnum'])
    s = subset.Subsetter(o)
    s.populate(text=CHARS)
    s.subset(font)
    if axis:
        font = instancer.instantiateVariableFont(font, {'wght': axis})
    missing = set(map(ord, CHARS)) - set(font.getBestCmap())
    font.flavor = 'woff2'
    font.save(FONTS / f'{name}-es.woff2')
    print(name, 'sin glifo:', ''.join(map(chr, sorted(missing))) or '-')
