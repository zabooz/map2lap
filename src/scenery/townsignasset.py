"""The Austrian town-sign model, with the mapped or Editor-supplied name on both faces."""
from functools import lru_cache
import hashlib
import io
from pathlib import Path
import textwrap
import unicodedata

import numpy as np
from PIL import Image, ImageDraw, ImageFont

from app import modeldata, modelimport, modelmesh

KEY = 'at-town-sign'
DEFAULT_NAME = 'Heiligenblut'
MAX_NAME = 255  # OSM string tags allow 255 Unicode characters.
ASSETS = Path(__file__).resolve().parents[2] / 'assets'


def normalize_name(name):
    """The NFC town name, stripped of surrounding whitespace. Pure."""
    if not isinstance(name, str) or any(unicodedata.category(c) in ('Cc', 'Cs') for c in name):
        raise ValueError('Enter a town name without control characters')
    name = unicodedata.normalize('NFC', name.strip())
    if not 1 <= len(name) <= MAX_NAME:
        raise ValueError(f'Enter a town name between 1 and {MAX_NAME} characters')
    return name


@lru_cache(maxsize=1)
def _original():
    return (ASSETS / 'traffic-signs' / (KEY + '.glb')).read_bytes()


@lru_cache(maxsize=1)
def _template():
    """The original printed border, paper colour, and exit stripe mask from the Blender atlas."""
    raw, = modeldata.load(_original()).images
    with Image.open(io.BytesIO(raw)) as atlas:
        image = atlas.convert('RGB')
    w, h = image.width, image.height // 2
    front, back = image.crop((0, 0, w, h)), image.crop((0, h, w, 2 * h))
    paper = front.getpixel((w // 2, h // 4))
    # The source dedicates its central field to the inscription; its 6% margin keeps the blue border intact.
    ImageDraw.Draw(front).rectangle((w * .06, h * .15, w * .94, h * .85), fill=paper)
    rgb = np.asarray(back, dtype=int)
    mask = Image.fromarray((rgb[:, :, 0] > np.maximum(rgb[:, :, 1], rgb[:, :, 2]) + 12).astype('uint8') * 255)
    return front, back, mask


@lru_cache(maxsize=128)
def _font(size):
    return ImageFont.truetype(str(ASSETS / 'fonts/LiberationSans-Bold.ttf'), size)


def _inscription(name, image):
    """Fit the whole name to the face, preserving bilingual names as separate lines."""
    draw = ImageDraw.Draw(image)
    width, height = image.size
    lines = []
    for language in name.replace(' - ', '/').split('/'):
        # Short village names occupy one line. Long compounds wrap even without a word boundary.
        lines.extend(textwrap.wrap(language.strip(), width=max(16, round(len(language) ** .5 * 2.4))))
    if not lines:
        lines = [name]
    text = '\n'.join(lines)
    lo, hi = 1, round(height * .32)
    while lo < hi:
        size = (lo + hi + 1) // 2
        box = draw.multiline_textbbox((0, 0), text, font=_font(size), spacing=size // 8, align='center')
        if box[2] - box[0] <= width * 5 / 6 and box[3] - box[1] <= height * .74:
            lo = size
        else:
            hi = size - 1
    font = _font(lo)
    box = draw.multiline_textbbox((0, 0), text, font=font, spacing=lo // 8, align='center')
    draw.multiline_text(((width - box[0] - box[2]) / 2, (height - box[1] - box[3]) / 2), text, font=font,
                        spacing=lo // 8, align='center', fill=(20, 24, 28))


@lru_cache(maxsize=64)
def _artwork(name):
    if name == DEFAULT_NAME:
        return modeldata.load(_original()).images[0]
    blank, exit_face, stripe = _template()
    entry = blank.copy()
    _inscription(name, entry)
    atlas = Image.new('RGB', (entry.width, entry.height * 2))
    atlas.paste(entry)
    atlas.paste(entry, (0, entry.height))
    atlas.paste(exit_face, (0, entry.height), stripe)
    stream = io.BytesIO()
    atlas.quantize(colors=48, dither=Image.Dither.NONE).save(stream, 'PNG')
    return stream.getvalue()


@lru_cache(maxsize=64)
def _glb(name):
    if name == DEFAULT_NAME:
        return _original()
    document, binary = modeldata._chunks(_original())
    return modelimport._with_images(document, binary, [0], {0: _artwork(name)})


def named_glb(name):
    """Self-contained GLB of the Austrian model with name printed on its entry and exit faces."""
    return _glb(normalize_name(name))


@lru_cache(maxsize=1)
def _pieces():
    """The Blender meshes once in AC coordinates, tagged with their solid and printed material assignments."""
    model = modeldata.load(_original())
    parts, paints = [], {}
    for part in modelmesh.geometry(model, {'anchor': [0, 0, 0], 'metres_per_unit': 1}):
        i = part['material']
        material = model.materials[i]
        pbr = material['pbrMetallicRoughness']
        ink = 'baseColorTexture' in pbr
        key = None if ink else f'{KEY}-{i}'
        if not ink:
            factor = np.array(pbr['baseColorFactor'])
            _, recipe = modelmesh._recipe(model, None, factor, 'OPAQUE', .5)
            paints[key] = modelmesh.image(model, recipe)
        vertices = part['vertices']
        parts.append((key, material['extras']['map2lapCollision'], vertices['pos'], vertices['uv'] * [1, -1] + [0, 1],
                      part['faces'], vertices['normal']))
    return parts, paints


def printed_parts(name):
    """Local AC meshes, OBJ UVs and PNGs for the generator, using the same artwork as named_glb."""
    parts, paints = _pieces()
    name = normalize_name(name)
    key = 'town-' + hashlib.sha256(name.encode('utf-8')).hexdigest()[:24]
    return [(material or key, solid, *geometry) for material, solid, *geometry in parts], {**paints, key: _artwork(name)}
