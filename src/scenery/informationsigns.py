"""Models and printable faces for mapped visitor information and trail signs."""
import hashlib
import io
import math

import numpy as np
from PIL import Image, ImageDraw

TITLES = {"sign-guidepost": "Trail Guidepost", "sign-site-map": "Site Map — Metal",
          "sign-visitor-info": "Visitor Information", "park-sign-directions": "Wayfinding Stele",
          "park-sign-map": "Site Map — Timber", "park-sign-nature": "Nature Information Board"}
STYLES = {
    "board": ("information board", "sign-visitor-info"),
    "map": ("map board", "park-sign-map"),
    "sign": ("information sign", "sign-visitor-info"),
    "stele": ("information stele", "park-sign-directions"),
    "guidepost": ("trail guidepost", "park-sign-directions"),
}
BEARINGS = dict(zip(("north", "northeast", "east", "southeast", "south", "southwest", "west", "northwest"),
                    range(0, 360, 45)))
FACE_SLOT = {"sign-guidepost": 3, "sign-site-map": 2, "sign-visitor-info": 1,
             "park-sign-directions": 1, "park-sign-map": 1, "park-sign-nature": 1}


def source_path(key):
    """Project-relative asset path. Pure."""
    folder = "park-signs" if key.startswith("park-") else "information-signs"
    return f"assets/{folder}/{key}.glb"


def _items(value):
    return tuple(s.strip() for s in value.split(";") if s.strip())


def arms(tags):
    """Mapped compass bearings and the destinations printed on each arrow. Pure."""
    return [(float(angle), labels) for direction, angle in BEARINGS.items()
            if (labels := _items(tags.get("direction_" + direction, "")))]


def site(ident, x, y, tags):
    """A model choice for a mapped sign. Pure."""
    from scenery import seating
    kind = tags.get("information")
    if kind not in STYLES:
        return None
    sort, key = STYLES[kind]
    bearing = seating._bearing(tags.get("direction"))
    if kind == "board" and set(_items(tags.get("board_type", ""))) & {"nature", "history", "geology"}:
        key = "park-sign-nature"
    if kind == "guidepost" and arms(tags):
        key = "sign-guidepost"
        bearing = 180.  # arrow meshes already point in their mapped ENU directions
    return seating.Site(ident, x, y, sort, (key,), bearing, tags)


def _texture(image):
    """Name and PNG bytes of a printable face, shared when the artwork matches. Pure.
    The name hashes the pixels, not the PNG: zlib-ng deflates one image to other bytes on AVX-512 than on AVX2, and the
    name reaches a kn5 node's name, which a lobby's checksum compares between host and joiner."""
    data = io.BytesIO()
    image.save(data, format="PNG")
    pixels = f"{image.mode} {image.width}x{image.height}\0".encode() + image.tobytes()
    return "info-" + hashlib.sha256(pixels).hexdigest()[:24], data.getvalue()


def _fit(draw, box, rows, ink, max_size):
    """Fit lines to a printable face at its largest legible size."""
    from scenery.propsmesh import _font
    x, y, width, height = box
    if not rows:
        return
    for size in range(max_size, 9, -1):
        font = _font(size)
        lines = []
        for row in rows:
            line = ""
            for word in row.split():
                proposed = f"{line} {word}" if line else word
                if line and draw.textlength(proposed, font=font) > width:
                    lines.append(line)
                    line = word
                else:
                    line = proposed
            lines.append(line)
        spacing = math.ceil(size * 1.24)
        if len(lines) * spacing <= height and all(draw.textlength(line, font=font) <= width for line in lines):
            break
    limit = height // spacing
    for i, line in enumerate(lines[:limit]):
        if draw.textlength(line, font=font) > width or (i == limit - 1 and len(lines) > limit):
            while line and draw.textlength(line + "…", font=font) > width:
                line = line[:-1]
            line = line.rstrip() + "…"
        draw.text((x, y + i * spacing), line, font=font, fill=ink, anchor="lt")


def _guidepost(site, parts, country):
    """Replace the sample arrows with copies of the right-hand arm aimed by compass bearing."""
    from scenery import seating
    key = site.variants[0]
    edge = f"{key}-2"
    face = f"{key}-{FACE_SLOT[key]}"
    new = [part for part in parts if part[0] not in (edge, face)]
    textures = {}
    local = country in {"AT", "DE"}
    background, ink = ("#efbd12", "#20241e") if local else ("#315a58", "#ffffff")
    edge_texture, raw = _texture(Image.new("RGB", (4, 4), background))
    textures[edge_texture] = raw
    for j, (bearing, labels) in enumerate(arms(site.tags)):
        image = Image.new("RGB", (768, 384), background)
        _fit(ImageDraw.Draw(image), (120, 10, 518, 166), labels, ink, 68)
        texture, raw = _texture(image)
        textures[texture] = raw
        turn = seating._rotation(math.radians(90. - bearing))
        for name, points, uv, faces, normals in parts:
            if name not in (edge, face):
                continue
            right = faces[(points[faces, 0] > 0).all(axis=1)]
            used, indices = np.unique(right, return_inverse=True)
            p, n = points[used], normals[used]
            # Each independent arrow has the source arm's height and points along its own bearing.
            p = np.column_stack((p[:, :2] @ turn.T, p[:, 2] - j * .18))
            n = np.column_stack((n[:, :2] @ turn.T, n[:, 2]))
            new.append((texture if name == face else edge_texture, p, uv[used], indices.reshape(-1, 3), n))
    return new, textures


def _map(draw, box, site, roads, legend):
    """A schematic of the mapped roads around the board, with north up and the board at the centre."""
    x0, y0, x1, y1 = box
    centre = np.array([(x0 + x1) / 2., (y0 + y1) / 2.])
    # A local 200 m-wide inset makes the road layout readable on the model.
    px_m = (x1 - x0) / 200.
    draw.rectangle(box, fill="#d2dfc8")
    for segments, widths in roads:
        delta = segments - [site.x, site.y]
        near = ((delta.min(axis=1) < 160) & (delta.max(axis=1) > -160)).all(axis=1)
        for points, half in zip(segments[near], widths[near]):
            coords = centre + (points - [site.x, site.y]) * [px_m, -px_m]
            draw.line([tuple(p) for p in coords], fill="#829587", width=max(2, round(2 * half * px_m)))
    cx, cy = centre
    draw.ellipse((cx-8, cy-8, cx+8, cy+8), fill="#a94136", outline="white", width=2)
    _fit(draw, (x0 + 10, y0 + 8, 24, 28), ("N",), "#25382f", 22)
    _fit(draw, (x0 + 12, y1 - 32, x1 - x0 - 24, 28), (legend,), "#25382f", 20)


def _board(site, key, roads, country):
    tags = site.tags
    local = country in {"AT", "DE"}
    lang = "de" if local else "en"
    label = {"map board": "Übersichtskarte", "trail guidepost": "Wanderwegweiser"}.get(site.sort, "Information") if local else {
        "map board": "Local map", "trail guidepost": "Trail directions"}.get(site.sort, "Information")
    title = tags.get("board:title") or tags.get("name:" + lang) or tags.get("name") or label
    body = tags.get("inscription:" + lang) or tags.get("inscription") or tags.get("description:" + lang) or tags.get("description")
    size = (336, 920) if key == "park-sign-directions" else (768, 480)
    width, height = size
    image = Image.new("RGB", size, "#eee8d7")
    draw = ImageDraw.Draw(image)
    draw.rectangle((0, 0, width, 105), fill="#29463f")
    _fit(draw, (24, 14, width - 48, 82), (title,), "#ffffff", 52)
    if site.sort == "map board" and roads:
        # Draw on its own image so road segments reaching the edges do not draw on the title.
        inset = Image.new("RGB", (width - 48, height - 177), "#d2dfc8")
        _map(ImageDraw.Draw(inset), (0, 0, inset.width - 1, inset.height - 1), site, roads,
             "Hier stehen Sie" if local else "You are here")
        image.paste(inset, (24, 118))
    else:
        text = ((body,) if body else ()) + _items(tags.get("destination", ""))
        if not text:
            theme = tags.get("board_type", "")
            text = ({"nature": "Natur", "history": "Geschichte", "geology": "Geologie"}.get(theme, ""),) if local else (
                {"nature": "Nature", "history": "History", "geology": "Geology"}.get(theme, ""),)
        _fit(draw, (24, 129, width - 48, height - 182), text, "#283a34", 33)
    _fit(draw, (24, height - 40, width - 48, 26), ("© OpenStreetMap contributors",), "#52635a", 16)
    return _texture(image)


def prepare(site, roads, country):
    """Material meshes in local ENU and the new PNG textures that they reference. Pure."""
    from scenery import seating
    key = site.variants[0]
    parts, _ = seating._mesh(key)
    if key == "sign-guidepost":
        return _guidepost(site, parts, country)
    material, raw = _board(site, key, roads, country)
    face = f"{key}-{FACE_SLOT[key]}"
    return [(material if name == face else name, *mesh) for name, *mesh in parts], {material: raw}
