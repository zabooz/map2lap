"""Pack worldwide sidewalk tags from QLever OSM Planet TSV exports into the offline way-ID index.

At https://qlever.dev/osm-planet export TSV using this prefix and five SELECT queries:
    PREFIX osmkey: <https://www.openstreetmap.org/wiki/Key:>
    SELECT ?way ?value WHERE { ?way osmkey:sidewalk:left ?value }   (left.tsv)
    SELECT ?way ?value WHERE { ?way osmkey:sidewalk:right ?value }  (right.tsv)
    SELECT ?way ?value WHERE { ?way osmkey:sidewalk:both ?value }   (both.tsv)
    SELECT ?way WHERE { ?way osmkey:footway "sidewalk" }            (footway.tsv)
    SELECT ?way ?value WHERE { ?way osmkey:sidewalk ?value }        (general.tsv)
Use the planet date from the endpoint's cmd=stats name-index. Source: © OpenStreetMap contributors, ODbL 1.0.
"""
import argparse
from pathlib import Path

import duckdb
import numpy as np


KEYS = ("both", "left", "right", "footway", "general")
OUTPUT = Path(__file__).resolve().parents[2] / "engine" / "sidewalk_tags.npz"


def pack(folder, output, snapshot):
    """Pack TSV exports from the same OSM planet, keeping only way IDs and sidewalk facts."""
    con = duckdb.connect()
    con.execute("CREATE TABLE tags (id UBIGINT, flags USMALLINT)")
    for i, key in enumerate(KEYS):
        path = folder / f"{key}.tsv"
        value = ("64" if key == "footway" else
                 f"""(CASE "?value" WHEN '"yes"' THEN 1 WHEN '"no"' THEN 2
                      WHEN '"separate"' THEN 3 ELSE 0 END) << {2 * i}""")
        if key == "general":
            value = """(CASE "?value" WHEN '"yes"' THEN 1 WHEN '"no"' THEN 2 WHEN '"none"' THEN 2
                        WHEN '"separate"' THEN 3 WHEN '"left"' THEN 4 WHEN '"right"' THEN 5
                        WHEN '"both"' THEN 6 ELSE 0 END) << 7"""
        con.execute(f"""INSERT INTO tags SELECT regexp_extract("?way", '/way/([0-9]+)>$', 1)::UBIGINT, {value}
                     FROM read_csv(?, delim='\t', header=true, quote='', all_varchar=true)
                     WHERE regexp_matches("?way", '/way/[0-9]+>$')""", [str(path)])
    ids, flags = con.execute("SELECT id, bit_or(flags) FROM tags WHERE flags > 0 GROUP BY id ORDER BY id").fetchnumpy().values()
    # Each bucket packs a 20-bit local ID gap and ten tag bits per way.
    result = {"snapshot": np.array(snapshot)}
    buckets = ids >> 20
    for start in np.r_[0, np.flatnonzero(np.diff(buckets)) + 1]:
        bucket = int(buckets[start])
        end = buckets.searchsorted(bucket + 1)
        low = (ids[start:end] % (1 << 20)).astype(np.uint32)
        result[str(bucket)] = (np.diff(low, prepend=np.uint32(0)) << 10) | flags[start:end]
    np.savez_compressed(output, **result)
    print(f"{len(ids):,} OSM ways")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("folder", type=Path, help="left.tsv, right.tsv, both.tsv and footway.tsv")
    parser.add_argument("snapshot", help="OSM planet date (YYYY-MM-DD)")
    args = parser.parse_args()
    pack(args.folder, OUTPUT, args.snapshot)
