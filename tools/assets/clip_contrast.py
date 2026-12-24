"""Thin metal gets lost on a pale wall. Give the safety pin and the paper clip a little more wire and deeper tones.

Usage: python3 clip_contrast.py <render.png or .webp> <out.webp> [brass|steel|coat]
coat: painted wire or a coloured cap, which keeps its own colour.
Run it once on a fresh render from props.py, never on its own output.
"""
import sys
import numpy as np
from PIL import Image, ImageFilter

src, out, kind = sys.argv[1], sys.argv[2], sys.argv[3]
im = Image.open(src).convert('RGBA')
a = np.asarray(im).astype(np.float32) / 255
rgb, alpha = a[..., :3], a[..., 3]
# more contrast, darker middle, highlights kept
lum = rgb.mean(axis=2, keepdims=True)
if kind == 'coat':
    rgb = np.clip((rgb - 0.5) * 1.25 + 0.44, 0, 1)
elif kind == 'brass':
    rgb = np.clip(rgb * (0.20 + 0.95 * lum ** 0.9), 0, 1) * np.array([1.06, 0.92, 0.66])
else:
    rgb = np.clip((lum - 0.42) * 1.75, 0.10, 1) * np.array([0.97, 0.98, 1.02])
# a dark rim under the wire, like the shaded side of a round rod
fat = np.asarray(im.getchannel('A').filter(ImageFilter.MaxFilter(5)).filter(ImageFilter.GaussianBlur(0.8))).astype(np.float32) / 255
rim = np.array([0.26, 0.15, 0.04]) if kind == 'brass' else np.array([0.17, 0.17, 0.19])
if kind == 'coat':  # the shaded side of the same paint
    own = np.asarray(Image.fromarray((rgb * alpha[..., None] * 255).astype(np.uint8)).filter(ImageFilter.BoxBlur(5))).astype(np.float32)
    k = np.asarray(im.getchannel('A').filter(ImageFilter.BoxBlur(5))).astype(np.float32)
    rim = np.clip(own / np.maximum(k, 1)[..., None], 0, 1) * 0.62
o = np.dstack([rgb * alpha[..., None] + rim * (1 - alpha[..., None]), np.maximum(alpha, fat)])
Image.fromarray((np.clip(o, 0, 1) * 255).astype(np.uint8), 'RGBA').save(out, quality=92, method=6)
