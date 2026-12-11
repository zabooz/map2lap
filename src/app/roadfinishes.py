"""Appearance groups for the driving surface and the narrow asphalt strip at its ground-facing end."""
from functools import lru_cache
import os

import numpy as np

from app import roadsurfaces, sidewalkcuts, tracksurfaces
from scenery.approachmesh import STRIP_M
from track import kn5
import roadmesh


def _pieces(file, mesh):
    """Connected triangle numbers and XYZ corners, welding coincident KN5 vertices. Pure apart from reading file."""
    vertices, faces = kn5.mesh_arrays(file, mesh)
    pos = vertices["pos"].astype(float)
    for ids in roadsurfaces._components(pos, faces):
        rows = np.flatnonzero(np.isin(faces[:, 0], ids))
        if len(rows):
            yield rows, pos[faces[rows]]


def _rim(triangles):
    points, corners = np.unique(triangles.reshape(-1, 3).round(3), axis=0, return_inverse=True)
    # Some collision meshes also store each triangle with its winding reversed.
    corners = np.unique(np.sort(corners.reshape(-1, 3), axis=1), axis=0)
    edges = np.sort(np.concatenate([corners[:, [0, 1]], corners[:, [1, 2]], corners[:, [2, 0]]]), axis=1)
    pairs, counts = np.unique(edges, axis=0, return_counts=True)
    return points[pairs[counts == 1]]


def _distance(centres, rim):
    """Distance from each strip triangle to a carriageway boundary at its own elevation. Pure."""
    a, b = rim[:, 0], rim[:, 1]
    d = b - a
    delta = centres[:, None, :] - a
    t = np.clip((delta[:, :, 0]*d[:, 0] + delta[:, :, 2]*d[:, 2]) /
                np.maximum(d[:, 0]**2 + d[:, 2]**2, 1e-12), 0, 1)
    gap = delta - t[:, :, None]*d
    dist = np.hypot(gap[:, :, 0], gap[:, :, 2])
    # The generator partitions only terrain within TRIM_DZ_SAME of the banked end row.
    dist[np.abs(gap[:, :, 1]) > roadmesh.TRIM_DZ_SAME] = np.inf
    return dist.min(axis=1)


def _groups(path, scan):
    decks, strips = [], []
    with open(path, "rb") as file:
        for m in scan["meshes"]:
            name = m["name"]
            if m.get("copy"):
                continue
            if tracksurfaces.is_strip(scan, m):
                for faces, tri in _pieces(file, m):
                    strips.append((name, faces, tri.mean(axis=1)))
            elif name.startswith(("1ROAD_deck_", "nocol_road_asphalt_")):
                for faces, tri in _pieces(file, m):
                    rim = _rim(tri)
                    if len(rim):
                        decks.append((name, faces, rim, rim.min(axis=(0, 1)), rim.max(axis=(0, 1))))
    parents = list(range(len(decks)))
    def root(i):
        while parents[i] != i:
            parents[i] = parents[parents[i]]
            i = parents[i]
        return i
    matches = []
    # One millimetre accommodates the OBJ and KN5 rounding of the same end row.
    reach = np.array([STRIP_M + .001, roadmesh.TRIM_DZ_SAME, STRIP_M + .001])
    for name, faces, points in strips:
        low, high = points.min(0) - reach, points.max(0) + reach
        # Older builds can have a separate asphalt skin above the collision deck.
        best = {}
        for i, (deck, _, rim, lo, hi) in enumerate(decks):
            if (lo > high).any() or (hi < low).any():
                continue
            nearby = rim[(rim.min(axis=1) <= high).all(axis=1) & (rim.max(axis=1) >= low).all(axis=1)]
            if not len(nearby):
                continue
            distances = _distance(points, nearby)
            group = deck.startswith("1ROAD_")
            ids, nearest = best.setdefault(group, (np.full(len(points), -1), np.full(len(points), np.inf)))
            closer = (distances <= reach[0]) & (distances < nearest)
            ids[closer], nearest[closer] = i, distances[closer]
        for face, hits in zip(faces, zip(*(pair[0] for pair in best.values()))):
            linked = [i for i in hits if i >= 0]
            if linked:
                for i in linked[1:]:
                    parents[root(i)] = root(linked[0])
                matches.append((linked[0], name, face))
    result = {}
    for i, name, face in matches:
        result.setdefault(root(i), {}).setdefault(name, []).append(face)
    for i, (name, faces, *_rest) in enumerate(decks):
        if root(i) in result:
            result[root(i)].setdefault(name, []).extend(faces)
    return [[{"mesh": name, "faces": sidewalkcuts._ranges(np.unique(faces))} for name, faces in group.items()]
            for group in result.values()]


@lru_cache(maxsize=4)
def _file_groups(path, stamp):
    from app import trackview
    return _groups(path, trackview._scan(path, stamp))


def groups(path, scan):
    """Read immutable joint groups once per source revision, including older tracks without end-row metadata."""
    if not any(tracksurfaces.is_strip(scan, m) for m in scan["meshes"]):
        return []
    if any("data" in m and not m.get("copy") and tracksurfaces.is_strip(scan, m) for m in scan["meshes"]):
        return _groups(path, scan)
    from app import trackview
    return _file_groups(path, trackview._revision(os.stat(path)))


def expand(cuts, groups):
    """Append the other members of any touched joint before resolving last-wins material edits. Pure."""
    result = []
    for cut in cuts:
        result.append(cut)
        for group in groups:
            part = next((p for p in group if p["mesh"] == cut["mesh"]), None)
            if part and any(a < b + m and b < a + n for a, n in cut["faces"] for b, m in part["faces"]):
                result.extend({**cut, **member} for member in group if member["mesh"] != cut["mesh"] or member["faces"] != cut["faces"])
    return result
