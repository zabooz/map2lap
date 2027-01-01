"""Estimate road widths from short runs of orthophoto cross sections.

Learn the road colour locally, as in PR #10. Return evidence only for the observed
stretch. The track's centre line, lane count and surroundings are never inferred.
"""
import numpy as np

# One sample per typical orthophoto pixel. Allow 5 m of context even for a 20 m road.
STEP = .25
OFFSETS = np.arange(-15 + STEP/2, 15, STEP)
# A painted edge, drain or short shadow can interrupt a road for up to a metre.
GAP = round(1 / STEP)


def _features(rgb):
    """Colour, brightness response, saturation and local texture of the photo rows. Pure."""
    c = rgb.astype(np.float64) / 255
    grey = c.mean(-1)
    padded = np.pad(grey, 1, mode="edge")
    around = np.stack([padded[i:i + len(grey), j:j + grey.shape[1]] for i in range(3) for j in range(3)])
    return np.concatenate([c, c*c, np.ptp(c, axis=-1, keepdims=True), around.std(0)[..., None]], axis=-1)


def _learn(centre, outside, features):
    """Balanced logistic regression on standardised photo features of both classes. Pure."""
    train = np.concatenate((centre, outside))
    mean, std = train.mean(0), train.std(0) + 1e-6
    x = np.c_[(train - mean) / std, np.ones(len(train))]
    label = np.arange(len(train)) < len(centre)
    weight = np.where(label, .5 / len(centre), .5 / len(outside))
    w = np.zeros(x.shape[1])

    def logistic(v):
        return 1 / (1 + np.exp(-np.clip(v, -30, 30)))

    # Small, separable training sets need regularisation, especially on uniformly grey roads.
    for _ in range(150):
        w -= .5 * (x.T @ ((logistic(x @ w) - label) * weight) + .001 * w)
    return logistic(((features - mean) / std) @ w[:-1] + w[-1])


def _classify(rgb, valid, expected):
    """Road probability per sample, or None without a distinguishable road and verge. Pure."""
    features = _features(rgb)
    across = np.abs(OFFSETS)
    seed = valid & (across <= 1)  # near the mapped line, away from most edge markings
    # Stay well clear of a widened bend, even where the existing width is too small.
    far = valid & (across >= np.maximum(10, expected[:, None]/2 + 2))
    centre, outside = features[seed], features[far]
    if not len(centre) or not len(outside):
        return None
    # Reject foliage on an otherwise grey road. On earth or gravel learn its typical colour instead.
    usual = centre[:, 6] < .14
    if usual.mean() < .3:
        delta = np.linalg.norm(centre[:, :3] - np.median(centre[:, :3], axis=0), axis=1)
        usual = delta <= np.percentile(delta, 60)
    p = _learn(centre[usual], outside, features)
    # A classifier which barely separates its own training examples cannot locate an edge.
    if p[seed][usual].mean() - p[far].mean() >= .4:
        return p


def _reading(row, valid):
    """Width and centre offset of the run containing the mapped line. Pure."""
    on = np.flatnonzero(valid & (row >= .5))
    if not len(on) or row[np.abs(OFFSETS) < 1].mean() < .5:
        return np.nan, np.nan
    for run in np.split(on, np.flatnonzero(np.diff(on) > GAP + 1) + 1):
        a, b = run[0], run[-1]
        if OFFSETS[a] > 0 or OFFSETS[b] < 0:
            continue
        width = (b - a + 1) * STEP
        # Both verges must actually be visible. A tile boundary is not a road edge.
        if 3 <= width <= 20 and a >= GAP and b + GAP < len(row) and valid[a-GAP:b+GAP+1].all():
            return width, (OFFSETS[a] + OFFSETS[b])/2
    return np.nan, np.nan


def _mark(peak, distance, reference, width):
    """A repeated line in the outer part of one half, away from centrelines. Pure."""
    zone = (distance > .27*reference) & (distance < .65*width)
    # Allow half a metre of lateral movement between the crossings. Faded paint (6 grey levels)
    # needs at least two clear supporting peaks. Reject lone bright cars, rocks and JPEG ripples.
    strength = np.where(zone, peak, 0)
    nearby = np.lib.stride_tricks.sliding_window_view(np.pad(strength, ((0, 0), (2, 2))), 5, axis=1).max(axis=-1)
    votes = (nearby > 6).sum(axis=0)
    supported = (votes >= 3) & ((nearby > 12).sum(axis=0) >= 2)
    score = np.where(supported & (strength > 6), np.minimum(strength, 40)*votes, 0)
    return np.where(score.any(axis=1), OFFSETS[score.argmax(axis=1)], np.nan)


def _painted(rows, rgb, expected):
    """Prefer a repeated pair of bright edge markings over similarly grey shoulders. Pure."""
    readable = np.isfinite(rows[:, 0])
    if readable.sum() < 4:
        return rows
    width, offset = np.median(rows[readable], axis=0)
    # A parking bay can add a lane's width on one side and pull the apparent middle away from both lines.
    # Search around the mapped line as well when the two estimates disagree.
    reference = min(width, expected)
    light = rgb.mean(-1)
    # Paint stands out against both surfaces within 75 cm. A broad patch of concrete does not.
    peak = light - np.maximum(np.roll(light, 3, 1), np.roll(light, -3, 1))
    peak[:, :3] = peak[:, -3:] = 0
    across = OFFSETS - np.clip(offset, -1, 1)
    left, right = (_mark(peak, side*across, reference, width) for side in (-1, 1))
    # Include the two outer half pixels of paint. A dashed lane divider or lone car must not narrow the road.
    painted = right - left + STEP
    keep = readable & (painted >= 3) & (painted <= 20)
    if keep.sum() < max(4, .6*len(rows)) or np.ptp(np.percentile(painted[keep], [25, 75])) > .2*width:
        return rows
    return np.where(keep[:, None], np.column_stack((painted, (right+left)/2)), np.nan)


def _estimate(rows, expected):
    """A robust width and a review score for one stretch, from independent crossings. Pure."""
    widths, centres = rows[np.isfinite(rows[:, 0])].T
    # At roughly 3 m intervals, two readings can both be the same parked vehicle.
    if len(widths) < max(3, len(rows)/2):
        return None
    width = np.median(widths)
    spread = np.ptp(np.percentile(widths, [25, 75]))
    confidence = len(widths) / max(len(rows), 5) * max(0, 1 - spread/width)
    # A junction, a parallel carriageway or a misplaced centre line may still have sharp edges.
    # Require review if the change exceeds half the current width or the centre is a half lane out.
    if abs(width - expected) > expected/2 or np.median(abs(centres)) > 1.5:
        confidence = min(confidence, .6)
    return {"width": float(width), "confidence": round(float(confidence), 3)}


def _window(rgb, expected, groups):
    """Train on all supplied photo rows, measuring each stretch separately. Pure."""
    valid = rgb.any(axis=-1)
    probability = _classify(rgb, valid, expected)
    if probability is None:
        return [None] * len(groups)
    readings = np.array([_reading(p, v) for p, v in zip(probability, valid)])
    result = []
    start = 0
    for size in groups:
        end = start + size
        current = np.median(expected[start:end])
        rows = _painted(readings[start:end], rgb[start:end], current)
        result.append(_estimate(rows, current))
        start = end
    return result


def measure(rgb, expected, groups):
    """Propose widths from photo rows (black for missing data), current widths and group sizes. Pure."""
    result = _window(rgb, expected, groups)
    if len(groups) <= 2 or all(result):
        return result

    # Shadows and changes of surface can obscure the contrast over a long run.
    # Recheck gaps on a pair of stretches and on the target alone. An odd final
    # stretch needs its preceding neighbour for a genuinely different window.
    starts = np.cumsum([0, *groups])
    complete = rgb.any(axis=-1).all(axis=1)
    for i in range(0, len(groups), 2):
        if all(result[i:i+2]):
            continue
        first = min(i, len(groups)-2)
        lo, mid, hi = starts[first:first+3]
        if not (complete[lo:mid].any() and complete[mid:hi].any()):
            continue
        pair = _window(rgb[lo:hi], expected[lo:hi], groups[first:first+2])
        for j in range(i, first+2):
            check = pair[j-first]
            if result[j] or not check:
                continue
            start, end = starts[j:j+2]
            local, = _window(rgb[start:end], expected[start:end], [groups[j]])
            # One sample of movement at each edge is normal. A larger change
            # can include a shoulder. Even agreement shares pixels, so ask for review.
            if local and abs(local["width"] - check["width"]) <= 2*STEP:
                local["confidence"] = min(.6, local["confidence"], check["confidence"])
                result[j] = local
    return result
