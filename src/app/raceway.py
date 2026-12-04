"""Route pins on the OSM raceway ways used by the track builder."""

import heapq
import logging
import math
import re
from collections import defaultdict
from functools import lru_cache
from itertools import pairwise

import duckdb

import geodesy
import mapcells
import netfetch
import osmtags
from app import circuitlap
from roads import STYLE

log = logging.getLogger(__name__)
CELL_ZOOM = 13  # Local queries also find the neighboring sections of a mapped circuit.


@lru_cache(maxsize=1)
def _source(raw_dir):
    return osmtags.OsmTags(raw_dir, netfetch.Fetcher())


@lru_cache(maxsize=64)
def _cell(source, version, key):
    """Raceway ways touching a map cell, keyed by the OSM dataset version."""
    return source.cell(key.bounds())[1]


def _xy(point, origin):
    """Small east/north displacements in metres about a pin (lat, lon). Pure."""
    lat, lon = point
    lat0, lon0 = origin
    dlon = _delta_lon(lon, lon0)
    return dlon * 111_320 * math.cos(math.radians(lat0)), (lat - lat0) * 111_320


def _point(coord):
    """A Layercake (lon, lat) vertex as (lat, lon), with a single antimeridian. Pure."""
    lon, lat = map(float, coord)
    return lat, -180.0 if lon == 180.0 else lon


def _closest(ways, pin, road_distance):
    """(way id, segment index, fraction) of the nearest raceway under a pin. Pure."""
    best = None
    nearest = road_distance
    for way in ways.values():
        mapped = re.match(r"^\s*([0-9]+(?:\.[0-9]+)?)", str(way.get("width", "")))
        half = (float(mapped[1]) if mapped else STYLE["raceway"][0]) / 2
        for i, (a, b) in enumerate(pairwise(_xy(p, pin) for p in way["points"])):
            dx, dy = b[0] - a[0], b[1] - a[1]
            norm = dx * dx + dy * dy
            if not norm:
                continue
            t = max(0.0, min(1.0, -(a[0] * dx + a[1] * dy) / norm))
            distance = math.hypot(a[0] + t * dx, a[1] + t * dy)
            if distance < nearest and distance <= half:
                nearest, best = distance, (way["id"], i, t)
    return best


def _pin_cells(pin, distance):
    """Cells that could hold a nearer raceway, including nearby cell boundaries. Pure."""
    lat, lon = pin
    pad_lat = distance / 111_320
    pad_lon = pad_lat / max(.05, math.cos(math.radians(lat)))
    west, east = ((v + 180) % 360 - 180 for v in (lon - pad_lon, lon + pad_lon))
    return mapcells.cells_for_bbox(lat - pad_lat, west, lat + pad_lat, east, z=CELL_ZOOM)


def _connected(ways, start):
    """Ways sharing mapped vertices with the first pin's way, used to find more map cells. Pure."""
    at = defaultdict(list)
    for way_id, way in ways.items():
        for point in way["points"]:
            at[point].append(way_id)
    seen, pending = {start}, [start]
    while pending:
        for point in ways[pending.pop()]["points"]:
            linked = set(at.pop(point, ())) - seen
            seen.update(linked)
            pending.extend(linked)
    return seen


def find(points, waypoints, raw_dir):
    """A raceway Course when all (lat, lon) pins are closer to it than the OSRM snap."""
    distances = [pin.get("distance", 0) for pin in waypoints]
    # Only look elsewhere when OSRM moves a pin more than the width of a typical car.
    # At exact road/raceway overlaps, the nearest comparison keeps the OSRM snap.
    if len(points) != len(distances) or not distances or min(distances) <= 0 or max(distances) <= 2:
        return None
    source = _source(raw_dir)
    try:
        return _find(source, source.version()[0], points, distances)
    except (OSError, RuntimeError, duckdb.Error) as error:
        log.warning("Raceway data unavailable: %s", error)
        return None


def _find(source, version, points, distances):
    ways, read = {}, set()

    def load(keys):
        for key in sorted(keys - read):
            for way in _cell(source, version, key):
                way_id = way["id"]
                if way_id not in ways:
                    ways[way_id] = {**way, "points": [_point(p) for p in way["coords"]]}
            read.add(key)

    for pin, distance in zip(points, distances, strict=True):
        # Fifty metres includes the edge of even a wide raceway. A faraway OSRM snap need not enlarge this search.
        load(set(_pin_cells(pin, min(distance, 50))))
        if _closest(ways, pin, distance) is None:
            return None
    start = _closest(ways, points[0], distances[0])[0]
    while True:
        component = _connected(ways, start)
        keys = {mapcells.cell_of(*point, z=CELL_ZOOM) for way_id in component for point in ways[way_id]["points"]
                if abs(point[0]) <= mapcells.MAX_LAT}
        if keys <= read:
            break
        load(keys)
    matches = [_closest(ways, p, d) for p, d in zip(points, distances, strict=True)]
    return Course(ways, matches)


def _level(way):
    """Layer and structure of a raceway way. Pure."""
    return (str(way.get("layer") or "0"), *(way.get(k) not in (None, "", "no", "0", "false")
                                           for k in ("bridge", "tunnel")))


def _delta_lon(lon, origin):
    """Signed longitude difference in degrees along the shorter arc. Pure."""
    dlon = lon - origin
    return dlon if -180 <= dlon < 180 else (dlon + 180) % 360 - 180


def _interpolate(a, b, t):
    """A geodetic segment fraction, retaining exact endpoint coordinates. Pure."""
    if t == 0 or t == 1:
        return a if t == 0 else b
    lon = a[1] + _delta_lon(b[1], a[1]) * t
    if not -180 <= lon < 180:
        lon = (lon + 180) % 360 - 180
    return a[0] + (b[0] - a[0]) * t, lon


class Course:
    """A directed raceway graph with a node at each snapped pin."""

    def __init__(self, ways, matches):
        self.coords, self.edges, self.incoming = [], defaultdict(dict), defaultdict(dict)
        self.pins = [None] * len(matches)
        nodes, endpoints, splits = {}, defaultdict(set), defaultdict(dict)
        for i, (way_id, segment, fraction) in enumerate(matches):
            splits[way_id, segment].setdefault(fraction, []).append(i)
        for way in ways.values():
            level = _level(way)
            for point in (way["points"][0], way["points"][-1]):
                endpoints[point].add(level)

        def node(point, level, endpoint):
            # At the shared endpoint of a structure and its approach, the road changes layer.
            # Interior vertices and crossings stay on their own layer.
            levels = endpoints[point] if endpoint else ()
            ground = [item for item in levels if not any(item[1:])]
            if len(levels) == 2 and len(ground) == 1:
                level = ground[0]
            key = point, level
            if key not in nodes:
                nodes[key] = len(self.coords)
                self.coords.append(point)
            return nodes[key]

        for way_id, way in ways.items():
            coords, level = way["points"], _level(way)
            direction = str(way.get("oneway", "")).lower()
            for i, (a, b) in enumerate(pairwise(coords)):
                cuts = splits.get((way_id, i), {})
                chain = []
                for t in sorted({0., 1., *cuts}):
                    endpoint = (i == 0 and t == 0) or (i == len(coords) - 2 and t == 1)
                    n = node(_interpolate(a, b, t), level, endpoint)
                    chain.append(n)
                    for j in cuts.get(t, ()):
                        self.pins[j] = n
                for u, v in pairwise(chain):
                    length = geodesy.haversine_m(*self.coords[u], *self.coords[v])
                    if not length:
                        continue
                    if direction != "-1":
                        self.edges[u][v] = self.incoming[v][u] = length
                    if direction not in ("yes", "1", "true"):
                        self.edges[v][u] = self.incoming[u][v] = length

    def _leg(self, start, end, previous, arrive_from_other_than):
        """Shortest directed leg, keeping the driving direction at the pins. Pure."""
        origin = previous, start
        queue, distances, parents = [(0., origin)], {origin: 0.}, {}
        while queue:
            length, state = heapq.heappop(queue)
            back, here = state
            if length != distances[state]:
                continue
            if here == end and (arrive_from_other_than is None or back != arrive_from_other_than):
                path = [here]
                while state != origin:
                    state = parents[state]
                    path.append(state[1])
                return path[::-1]
            for there, metres in self.edges[here].items():
                dest = here, there
                if there != back and length + metres < distances.get(dest, math.inf):
                    distances[dest] = length + metres
                    parents[dest] = state
                    heapq.heappush(queue, (length + metres, dest))
        return None

    def path(self, closed=False):
        """The open path through the pins, with a compatible return leg for Circuit. Pure."""
        nodes, legs = self.pins[:1], []
        close = closed and self.pins[-1] != self.pins[0]
        targets = self.pins[1:] + (self.pins[:1] if close else [])
        for i, end in enumerate(targets):
            previous = nodes[-2] if len(nodes) > 1 else -1
            seam = nodes[1] if close and i == len(self.pins) - 1 and len(nodes) > 1 else None
            leg = self._leg(nodes[-1], end, previous, seam)
            if leg is None:
                pin = 1 if i == len(self.pins) - 1 else i + 2
                raise circuitlap.NoLap(f"No raceway connection to pin {pin} in driving direction")
            nodes.extend(leg[1:])
            legs.append(leg)
        if len(nodes) < 2:
            raise circuitlap.NoLap("Set pins at different points on the raceway")
        return nodes, legs

    def route(self, path):
        """Coordinates and metres for a sequence of nodes. Pure."""
        return [self.coords[n] for n in path], sum(self.edges[a][b] for a, b in pairwise(path))

    def lap(self):
        """Use the same directed-edge validation and timing as an OSRM Circuit. Pure."""
        nodes, legs = self.path(closed=True)
        coords, length = self.route(nodes)
        annotations = []
        for leg in legs:
            metres = [self.edges[a][b] for a, b in pairwise(leg)]
            annotations.append({"distance": sum(metres), "annotation": {"nodes": leg, "distance": metres}})
        pins = self.pins if self.pins[-1] == self.pins[0] else [*self.pins, self.pins[0]]
        return circuitlap.lap({
            "waypoints": [{"location": self.coords[n][::-1]} for n in pins],
            "routes": [{"distance": length, "legs": annotations,
                        "geometry": {"coordinates": [p[::-1] for p in coords]}}],
        })

    def extend(self, path, metres, *, incoming=False):
        """Follow the unambiguous continuation beyond a Route pin. Pure."""
        previous, here = path[1::-1] if incoming else path[-2:]
        graph = self.incoming if incoming else self.edges
        result, visited = [], set(path)
        while metres > 0:
            options = [n for n in graph[here] if n != previous]
            if len(options) != 1 or options[0] in visited:
                break
            there = options[0]
            length = graph[here][there]
            result.append(_interpolate(self.coords[here], self.coords[there], min(1., metres / length)))
            visited.add(there)
            previous, here = here, there
            metres -= length
        return result

    def approach(self, path, short_m, long_m):
        """Short gate approach and extra grid room before it, both ordered from the start pin out. Pure."""
        short = self.extend(path, short_m, incoming=True)
        if not short:
            return [], []
        long = self.extend(path, long_m, incoming=True)
        cut = len(short)
        # Keep the short approach's last sample if it splits the longer approach's segment.
        return short, long[cut if long[cut - 1] == short[-1] else cut - 1:]
