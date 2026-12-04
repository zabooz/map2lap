"""Pack a worldwide OSM Overpass tyre-barrier JSON export for offline track builds."""
import argparse
import json
from pathlib import Path


OUTPUT = Path(__file__).resolve().parents[2] / "assets" / "osm-tyre-barriers.jsonl"
QUERY = '''[out:json][timeout:60][maxsize:100000000];
(
  way["barrier"~"^(tyres|tires|tire_barrier|tyre_barrier)$"];
  way["barrier"="wall"]["wall"~"^(tire_barrier|tyre_barrier|tyres|tires)$"];
  way["barrier"="wall"]["material"~"^(tyres|tires)$"];
);
out geom;'''


def pack(source, output):
    """Write stable OSM way IDs, dimensions, colours and complete lon/lat lines from source JSON."""
    data = json.loads(source.read_text(encoding="utf-8"))
    if data.get("remark") or not data.get("elements"):
        raise ValueError("The Overpass export must be complete and contain tyre-barrier ways")
    stamp = data["osm3s"]["timestamp_osm_base"]
    lines = [{"source": "© OpenStreetMap contributors", "attribution": "https://www.openstreetmap.org/copyright",
              "licence": "ODbL-1.0", "snapshot": stamp}]
    for way in sorted(data["elements"], key=lambda row: row["id"]):
        tags = {k: v for k, v in way["tags"].items() if k in ("height", "width", "colour", "color")}
        points = [[p["lon"], p["lat"]] for p in way["geometry"]]
        if len(points) >= 2:
            lines.append([way["id"], tags, points])
    with output.open("w", encoding="utf-8", newline="\n") as f:
        for line in lines:
            f.write(json.dumps(line, ensure_ascii=False, separators=(",", ":")) + "\n")
    return len(lines) - 1


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", nargs="?", type=Path, help="Overpass JSON from the query shown by --query")
    parser.add_argument("--query", action="store_true", help="print the data preparation query")
    args = parser.parse_args()
    if args.query:
        print(QUERY)
    elif args.source is None:
        parser.error("Provide an Overpass export or use --query")
    else:
        print(f"{pack(args.source, OUTPUT)} tyre-barrier ways in {OUTPUT}")


if __name__ == "__main__":
    main()
