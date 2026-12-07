#!/usr/bin/env python3
"""Import new card art: python3 scripts/import-art.py
Every ref/art-new/<gear-id>.png (white or transparent background) is trimmed, fitted into the card art area
(442x358, white) and written to src/assets/cards/<gear-id>.webp. GearCard picks art up by file name, so
adding a card's art = drop <gear-id>.png in ref/art-new/ and run this script, then rebuild."""
import glob, os
import numpy as np
from PIL import Image
here = os.path.dirname(os.path.abspath(__file__))
src = os.path.join(here, '..', '..', 'ref', 'art-new'); dst = os.path.join(here, '..', 'src', 'assets', 'cards')
W, H, PAD = 442, 358, 8
for f in sorted(glob.glob(os.path.join(src, '*.png'))):
    slug = os.path.splitext(os.path.basename(f))[0]
    im = Image.open(f).convert('RGBA')
    bg = Image.new('RGBA', im.size, (255, 255, 255, 255)); bg.alpha_composite(im); im = bg.convert('RGB')
    a = np.asarray(im).astype(int); mask = (a.min(axis=2) < 240)           # anything not near-white
    ys, xs = np.where(mask)
    im = im.crop((xs.min(), ys.min(), xs.max() + 1, ys.max() + 1))
    s = min((W - 2 * PAD) / im.width, (H - 2 * PAD) / im.height)
    im = im.resize((max(1, round(im.width * s)), max(1, round(im.height * s))), Image.LANCZOS)
    out = Image.new('RGB', (W, H), 'white'); out.paste(im, ((W - im.width) // 2, (H - im.height) // 2))
    out.save(os.path.join(dst, slug + '.webp'), 'WEBP', quality=88, method=6)
    print('imported', slug, im.size)
