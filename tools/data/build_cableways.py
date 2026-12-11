"""Pack mapped four-seat gondolas and their support nodes for offline scenery builds."""
import argparse
import json
import math
from pathlib import Path

OUTPUT = Path(__file__).resolve().parents[2] / "assets/cableways/osm-four-seat.jsonl"
QUERY = '[out:json][timeout:90];way["aerialway"="gondola"]["aerialway:occupancy"="4"];(._;>;);out body qt;'


def height(value):
    """Positive mapped mast height in metres, or None for absent or unsupported units. Pure."""
    try:
        metres = float(str(value).strip().removesuffix("m").strip())
    except ValueError:
        return None
    return metres if math.isfinite(metres) and metres > 0 else None


def pack_rows(elements):
    """Select operating above-ground four-seat ways and preserve complete geometry and tagged supports. Pure."""
    nodes = {e["id"]: e for e in elements if e["type"] == "node"}
    rows = []
    for w in sorted((e for e in elements if e["type"] == "way"), key=lambda e: e["id"]):
        tags = w["tags"]
        if (tags.get("aerialway") != "gondola" or tags.get("aerialway:occupancy") != "4"
                or tags.get("tunnel", "no") != "no" or tags.get("location") == "underground"
                or any(tags.get(k) == "yes" for k in ("abandoned", "disused", "construction", "proposed"))
                or tags.get("disused:aerialway") == "gondola"):
            continue
        coords = []
        for ident in w["nodes"]:
            if ident not in nodes:
                raise ValueError(f"Missing node {ident} of way {w['id']}")
            node = nodes[ident]
            info = node.get("tags", {})
            role = info.get("aerialway")
            coords.append([ident, node["lon"], node["lat"], role if role in ("pylon", "station") else "", height(info.get("height"))])
        if len(coords) >= 2:
            rows.append({"id": w["id"], "name": tags.get("name", ""), "nodes": coords})
    return rows


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", nargs="?", type=Path)
    parser.add_argument("--query", action="store_true")
    args = parser.parse_args()
    if args.query:
        print(QUERY)
        return
    if not args.source:
        parser.error("Provide the worldwide Overpass JSON or use --query")
    data = json.loads(args.source.read_bytes())
    rows = pack_rows(data["elements"])
    if data.get("remark") or not rows:
        raise ValueError("Incomplete or empty Overpass export")
    header = {"source": "© OpenStreetMap contributors", "attribution": "https://www.openstreetmap.org/copyright",
              "licence": "ODbL-1.0", "snapshot": data["osm3s"]["timestamp_osm_base"]}
    OUTPUT.write_text("".join(json.dumps(row, ensure_ascii=False, separators=(",", ":")) + "\n"
                              for row in [header, *rows]), encoding="utf-8", newline="\n")
    print(f"{len(rows)} mapped four-seat gondolas")


if __name__ == "__main__":
    main()
