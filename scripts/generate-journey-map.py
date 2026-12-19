"""Encode Natural Earth 1:10m country and lake polygons for Whereabouts."""
import base64
import json
import math
import struct
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def delta(value):
    # Reserve -128 for a little-endian signed 16-bit step.
    if -127 <= value <= 127:
        return struct.pack("b", value)
    return struct.pack("<bh", -128, value)


def quantize(ring):
    if not ring or ring[0] != ring[-1]:
        raise ValueError("Open ring")
    points = []
    for lon, lat in ring:
        if not (-180 <= lon <= 180 and -90 <= lat <= 90):
            raise ValueError("Invalid coordinates")
        point = math.floor(lon * 1000 + 0.5), math.floor(lat * 1000 + 0.5)
        if not points or points[-1] != point:
            points.append(point)
    # Small islands and holes can collapse to lines at this precision.
    if not sum(x*b - y*a for (x, y), (a, b) in zip(points, points[1:])):
        return []
    return points


def encode_ring(points):
    x, y = points[0]
    data = bytearray(struct.pack("<HhHhH", 0, x >> 16, x & 65535, y >> 16, y & 65535))
    count = 1
    for a, b in points[1:]:
        dx, dy = a - x, b - y
        steps = math.ceil(max(abs(dx), abs(dy)) / 32767)
        for i in range(1, steps + 1):
            # Interpolate from the original endpoints to avoid cumulative drift.
            u = a - round(dx * (steps - i) / steps)
            v = b - round(dy * (steps - i) / steps)
            data.extend(delta(u - x))
            data.extend(delta(v - y))
            x, y = u, v
        count += steps
    struct.pack_into("<H", data, 0, count)
    return data


def encode_polygon(name, rings):
    outer = quantize(rings[0])
    if not outer:
        return None
    xs, ys = zip(*outer)
    bounds = min(xs), min(ys), max(xs), max(ys)
    data = encode_ring(outer)
    for ring in rings[1:]:
        hole = quantize(ring)
        if hole:
            if any(not (bounds[0] <= x <= bounds[2] and bounds[1] <= y <= bounds[3])
                   for x, y in hole):
                raise ValueError(f"Hole outside bounds for {name}")
            data.extend(encode_ring(hole))
    return [name, *(v / 1000 for v in bounds), base64.b64encode(data).decode("ascii")]


def generate(countries, lakes):
    chunks = []
    for path, water in [(countries, False), (lakes, True)]:
        for feature in json.loads(Path(path).read_bytes())["features"]:
            name = "water" if water else feature["properties"]["ADMIN"]
            geometry = feature["geometry"]
            shapes = geometry["coordinates"]
            if geometry["type"] == "Polygon":
                shapes = [shapes]
            elif geometry["type"] != "MultiPolygon":
                raise ValueError(geometry["type"])
            for shape in shapes:
                chunk = encode_polygon(name, shape)
                if chunk:
                    chunks.append(chunk)
    atlas = json.loads((ROOT / "src/data/country-atlas.json").read_bytes())
    missing = set(atlas["shapes"]).union({"water"}) - {c[0] for c in chunks}
    if missing:
        raise ValueError(f"Missing polygons for {sorted(missing)}")
    target = ROOT / "public/whereabouts/geometry.json"
    target.parent.mkdir(exist_ok=True)
    target.write_bytes(json.dumps(chunks, separators=(",", ":")).encode("ascii"))


if __name__ == "__main__":
    generate(*sys.argv[1:])
