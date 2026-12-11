"""OSM sidewalk facts by source way ID, also for cached Overture roads and footways."""
from functools import cache, lru_cache
import os
from pathlib import Path

import numpy as np

import osmtags


@cache
def _archive(pid):
    """Open the index once per process. Forked workers need independent ZIP file offsets."""
    return np.load(Path(__file__).with_name("sidewalk_tags.npz"), allow_pickle=False)


@lru_cache(maxsize=256)
def _bucket(key):
    """Sorted local way IDs and their ten tag bits for one group of 2^20 IDs."""
    data = _archive(os.getpid()).get(str(key), np.empty(0, np.uint32))
    return np.cumsum(data >> 10, dtype=np.uint32), (data & 1023).astype(np.uint16)


def join(feats):
    """Attach the shipped OSM facts to decoded road features by exact source way ID."""
    records = feats.attrs.get("src_record")
    if records is None:
        return
    ids = np.fromiter((osmtags.way_id(str(r)) or 0 for r in records), np.uint64, count=len(records))
    groups = ids >> 20
    bits = np.zeros(len(ids), np.uint16)
    for group in np.unique(groups):
        known, flags = _bucket(int(group))
        if not len(known):
            continue
        rows = np.flatnonzero(groups == group)
        local = (ids[rows] % (1 << 20)).astype(np.uint32)
        at = np.minimum(known.searchsorted(local), len(known) - 1)
        match = known[at] == local
        bits[rows[match]] = flags[at[match]]
    labels = np.array(["", "yes", "no", "separate"])
    # Legacy cached osm_sidewalk values can come from a different same-name street.
    feats.attrs["osm_sidewalk"] = np.array(["", "yes", "no", "separate", "left", "right", "both"])[bits >> 7]
    for shift, key in enumerate(("both", "left", "right")):
        values = (bits >> (2 * shift)) & 3
        if values.any():
            feats.attrs["osm_sidewalk_" + key] = labels[values]
    if (bits & 64).any():
        feats.attrs["osm_footway"] = np.where(bits & 64, "sidewalk", "")
