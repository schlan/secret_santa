"""Build the cartoon map dataset of Orth an der Donau from OpenStreetMap extracts.

Usage: .venv-tools/bin/python tools/build_map.py tools/osm/orth.json tools/osm/rel.json src/config/orthMap.json

- Uniform scale (no distortion): S px per metre, north up.
- OSM is only used as the geographic skeleton; the game draws everything in a cartoon style:
  smoothed shapes, sampled cartoon houses at real building positions, trees scattered inside the
  real forests, and the route between stations follows real roads and paths (Dijkstra).
Map data (c) OpenStreetMap contributors, ODbL.
"""
import heapq
import json
import math
import random
import sys

from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import linemerge, polygonize, unary_union

# ------------------------------------------------------------------ projection
S = 0.40                       # px per metre
W = 540
LAT_TOP, LAT_BOT = 48.1560, 48.1150
LON_C = 16.7068
M_LAT, M_LON = 111132.0, 111320.0 * math.cos(math.radians(48.14))
H = round((LAT_TOP - LAT_BOT) * M_LAT * S)


def proj(lat, lon):
    return (W / 2 + (lon - LON_C) * M_LON * S, (LAT_TOP - lat) * M_LAT * S)


PAD_X = 120  # extra map on both sides so wide phone screens are filled
VIEW = box(-PAD_X, -40, W + PAD_X, H + 40)

# ------------------------------------------------------------------ stations (geo targets, snapped to the path network)
STATIONS = [
    ('einfahrt', 48.1250, 16.7150),     # Ankunft am Donauufer: river bank east of the Uferhaus (Treppelweg)
    ('donaustrand', 48.1243, 16.7130),  # Donaustrand beim Uferhaus: end of Uferstraße
    ('damm', 48.1339, 16.7066),         # Uferstraße crosses the flood dam
    ('schlossinsel', 48.1398, 16.7026), # nature trail to the Schlossinsel
    ('schloss', 48.1446, 16.6998),      # Schloßplatz in front of the castle
    ('kirche', 48.1437, 16.7027),       # Kirchenplatz
    ('hauptplatz', 48.1458, 16.7030),   # Am Markt (Gemeindeamt)
    ('greissler', 48.1472, 16.7095),    # Neusiedlzeile
    ('daham', 48.1487, 16.7134),        # Neusiedlzeile 62
]
# badge offset from the route anchor (px) – keeps badges off the landmarks / each other
BADGE_OFF = {
    'einfahrt': (-110, -88), 'donaustrand': (-74, 12), 'schloss': (-3, -79), 'kirche': (43, 30),
    'hauptplatz': (42, -15), 'greissler': (-32, 14), 'daham': (-46, 32),
}


# ------------------------------------------------------------------ helpers
def rings_from_relation(members):
    key = lambda p: (round(p['lat'], 7), round(p['lon'], 7))
    ways = [list(m['geometry']) for m in members if m.get('geometry') and m.get('role') in ('outer', '')]
    rings = []
    while ways:
        ring = ways.pop(0)
        changed = True
        while key(ring[0]) != key(ring[-1]) and changed:
            changed = False
            for i, w in enumerate(ways):
                if key(w[0]) == key(ring[-1]): ring += w[1:]
                elif key(w[-1]) == key(ring[-1]): ring += w[::-1][1:]
                elif key(w[-1]) == key(ring[0]): ring = w + ring[1:]
                elif key(w[0]) == key(ring[0]): ring = w[::-1] + ring[1:]
                else: continue
                ways.pop(i)
                changed = True
                break
        rings.append(ring)
    return rings


def to_xy(g):
    return [proj(p['lat'], p['lon']) for p in g if p]


def chaikin(pts, closed, it=2):
    for _ in range(it):
        if len(pts) < 3:
            return pts
        out = []
        n = len(pts)
        rng = range(n) if closed else range(n - 1)
        if not closed:
            out.append(pts[0])
        for i in rng:
            (x0, y0), (x1, y1) = pts[i], pts[(i + 1) % n]
            out += [(0.75 * x0 + 0.25 * x1, 0.75 * y0 + 0.25 * y1), (0.25 * x0 + 0.75 * x1, 0.25 * y0 + 0.75 * y1)]
        if not closed:
            out.append(pts[-1])
        pts = out
    return pts


def flat(pts, nd=1):
    out = []
    for x, y in pts:
        out += [round(x, nd), round(y, nd)]
    return out


def poly_out(geom, simplify=1.2, it=2, min_area=30):
    """shapely (Multi)Polygon -> list of smoothed flat rings (exteriors only)."""
    res = []
    geoms = geom.geoms if hasattr(geom, 'geoms') else [geom]
    for g in geoms:
        if g.is_empty or g.area < min_area:
            continue
        g = g.simplify(simplify)
        if g.is_empty or not hasattr(g, 'exterior'):
            continue
        pts = list(g.exterior.coords)[:-1]
        res.append(flat(chaikin(pts, True, it)))
    return res


def line_out(line, simplify=1.0, it=2):
    ls = LineString(line).simplify(simplify)
    return flat(chaikin(list(ls.coords), False, it))


def mk_poly(pts):
    if len(pts) < 4:
        return None
    p = Polygon(pts)
    if not p.is_valid:
        p = p.buffer(0)
    return p if not p.is_empty else None


# ------------------------------------------------------------------ main
def main(srcs, dst):
    els = [e for s in srcs for e in json.load(open(s))['elements']]
    # de-duplicate, preferring the copy that carries geometry / members
    best = {}
    for e in els:
        k = (e['type'], e['id'])
        rich = len(e.get('members') or e.get('geometry') or [])
        if k not in best or rich > best[k][0]:
            best[k] = (rich, e)
    els = [v[1] for v in best.values()]

    woods, fields, meadows, waters, buildings = [], [], [], [], []
    streams, dams, major, minor, labels_src = [], [], [], [], {}
    special = {}
    graph = {}  # node -> list of (node, dist)
    node_xy = {}

    def add_edge(a, b, w):
        graph.setdefault(a, []).append((b, w))
        graph.setdefault(b, []).append((a, w))

    for e in els:
        t = e.get('tags', {})
        if e.get('geometry'):
            rings = [e['geometry']]
        elif e.get('members'):
            if t.get('natural') or t.get('landuse') or t.get('water') or t.get('waterway'):
                # robust multipolygon assembly
                lines = [LineString(to_xy(m['geometry'])) for m in e['members']
                         if m.get('geometry') and m.get('role') in ('outer', '') and len(m['geometry']) > 1]
                inners = [LineString(to_xy(m['geometry'])) for m in e['members']
                          if m.get('geometry') and m.get('role') == 'inner' and len(m['geometry']) > 1]
                outer = unary_union(list(polygonize(linemerge(lines)))) if lines else None
                if outer is None or outer.is_empty:
                    continue
                if inners:
                    holes = unary_union(list(polygonize(linemerge(inners))))
                    if not holes.is_empty:
                        outer = outer.difference(holes)
                if t.get('natural') == 'water' or t.get('water') or t.get('waterway') == 'riverbank':
                    waters.append(outer)
                elif t.get('natural') in ('wood', 'scrub') or t.get('landuse') == 'forest':
                    woods.append(outer)
                elif t.get('landuse') == 'farmland':
                    fields.append(outer)
                elif t.get('landuse') in ('meadow', 'grass') or t.get('natural') == 'wetland':
                    meadows.append(outer)
                continue
            rings = rings_from_relation(e['members'])
        else:
            continue
        for g in rings:
            pts = to_xy(g)
            if len(pts) < 2:
                continue
            closed = len(g) > 3 and g[0] and g[-1] and (g[0]['lat'], g[0]['lon']) == (g[-1]['lat'], g[-1]['lon'])
            hw = t.get('highway')
            if hw:
                # routing graph uses every way
                ids = [(round(p['lat'], 7), round(p['lon'], 7)) for p in g if p]
                for (a, pa), (b, pb) in zip(zip(ids, pts), zip(ids[1:], pts[1:])):
                    node_xy[a], node_xy[b] = pa, pb
                    d = math.dist(pa, pb)
                    fac = 1.0 if hw not in ('service', 'steps') else 1.4
                    add_edge(a, b, d * fac)
                if hw in ('primary', 'secondary', 'tertiary'):
                    major.append(pts)
                elif hw in ('residential', 'living_street', 'unclassified', 'pedestrian'):
                    minor.append(pts)
                if t.get('name'):
                    labels_src.setdefault(t['name'], []).append(pts)
                if t.get('embankment') == 'yes' and t.get('name') == 'Donauradweg':
                    dams.append(pts)
                continue
            if t.get('historic') == 'castle':
                special.setdefault('castle', []).append(pts)
                continue
            if t.get('name') == 'Pfarrkirche Orth':
                special['church'] = [pts]
                continue
            if t.get('name') == 'Humers Uferhaus':
                special['uferhaus'] = [pts]
                continue
            if t.get('addr:street') == 'Neusiedlzeile' and t.get('addr:housenumber') == '62':
                special['home'] = [pts]
                continue
            if 'building' in t:
                p = mk_poly(pts)
                if p is not None:
                    buildings.append(p)
                continue
            if t.get('embankment') or t.get('man_made') == 'dyke' or t.get('name') == 'Marchfelddamm':
                dams.append(pts)
                continue
            if t.get('waterway') == 'river':
                continue  # rivers are drawn from their water areas
            if t.get('waterway') in ('stream', 'canal'):
                streams.append((5, pts))
                continue
            if t.get('waterway') == 'ditch':
                continue
            if closed or e['type'] == 'relation':
                p = mk_poly(pts)
                if p is None:
                    continue
                if t.get('natural') == 'water' or t.get('water') or t.get('waterway') == 'riverbank':
                    waters.append(p)
                elif t.get('natural') in ('wood', 'scrub') or t.get('landuse') == 'forest':
                    woods.append(p)
                elif t.get('landuse') == 'farmland':
                    fields.append(p)
                elif t.get('landuse') in ('meadow', 'grass', 'orchard', 'allotments', 'recreation_ground', 'village_green') or t.get('natural') == 'wetland':
                    meadows.append(p)

    water_u = unary_union(waters).intersection(VIEW)
    wood_u = unary_union(woods).intersection(VIEW).difference(water_u)
    field_list = [f.intersection(VIEW) for f in fields]
    meadow_u = unary_union(meadows).intersection(VIEW).difference(water_u).difference(wood_u)

    # ------------------------------------------------ route between stations (Dijkstra on the path network)
    nodes = list(node_xy.keys())

    def nearest_node(lat, lon):
        x, y = proj(lat, lon)
        return min(nodes, key=lambda n: (node_xy[n][0] - x) ** 2 + (node_xy[n][1] - y) ** 2)

    def dijkstra(a, b):
        dist = {a: 0}
        prev = {}
        pq = [(0, a)]
        while pq:
            d, u = heapq.heappop(pq)
            if u == b:
                break
            if d > dist.get(u, 1e18):
                continue
            for v, w in graph.get(u, []):
                nd = d + w
                if nd < dist.get(v, 1e18):
                    dist[v] = nd
                    prev[v] = u
                    heapq.heappush(pq, (nd, v))
        if b not in prev and a != b:
            return None
        path = [b]
        while path[-1] != a:
            path.append(prev[path[-1]])
        return [node_xy[n] for n in reversed(path)]

    anchors = [nearest_node(lat, lon) for _, lat, lon in STATIONS]
    route, route_idx = [], []
    for i in range(len(anchors)):
        if i == 0:
            route.append(node_xy[anchors[0]])
            route_idx.append(0)
            continue
        leg = dijkstra(anchors[i - 1], anchors[i])
        if leg is None:
            print('WARN no path for leg', STATIONS[i][0])
            leg = [node_xy[anchors[i - 1]], node_xy[anchors[i]]]
        leg = chaikin(list(LineString(leg).simplify(0.8).coords), False, 2)
        route += leg[1:]
        route_idx.append(len(route) - 1)
    # resample route to ~3 px spacing, keeping station indices
    dense, dense_idx = [route[0]], [0]
    for i in range(1, len(route)):
        (x0, y0), (x1, y1) = route[i - 1], route[i]
        seg = math.dist(route[i - 1], route[i])
        n = max(1, int(seg / 3))
        for k in range(1, n + 1):
            dense.append((x0 + (x1 - x0) * k / n, y0 + (y1 - y0) * k / n))
        if i in route_idx:
            dense_idx.append(len(dense) - 1)
    route_line = LineString(dense)

    stations_out = {}
    for (sid, _, _), di in zip(STATIONS, dense_idx):
        ax, ay = dense[di]
        ox, oy = BADGE_OFF.get(sid, (0, 0))
        stations_out[sid] = {'ax': round(ax, 1), 'ay': round(ay, 1), 'x': round(ax + ox), 'y': round(ay + oy)}

    # ------------------------------------------------ landmarks
    def centroid(lists):
        u = unary_union([p for p in (mk_poly(q) for q in lists) if p is not None])
        c = u.centroid
        return [round(c.x), round(c.y)]
    landmarks = {k: centroid(v) for k, v in special.items()}
    st = stations_out
    landmarks['shop'] = [round(st['greissler']['ax'] + 26), round(st['greissler']['ay'] - 8)]
    landmarks['stall'] = [round(st['hauptplatz']['ax'] - 30), round(st['hauptplatz']['ay'] + 2)]
    # ship: nearest point inside the Danube south of the landing
    lx, ly = st['einfahrt']['ax'], st['einfahrt']['ay']
    for dy in range(20, 140, 4):
        if water_u.contains(Point(lx, ly + dy).buffer(14)):
            landmarks['ship'] = [round(lx - 40), round(ly + dy + 10)]
            break

    # ------------------------------------------------ exclusion zones (badges, labels, landmarks)
    excl = []
    for s in stations_out.values():
        excl.append(Point(s['x'], s['y']).buffer(28))
        excl.append(box(s['x'] - 70, s['y'] + 22, s['x'] + 70, s['y'] + 66))  # name label (up to 2 lines)
    for k, (x, y) in landmarks.items():
        rx, ry = {'castle': (34, 30), 'church': (20, 26), 'home': (30, 30), 'uferhaus': (22, 18), 'shop': (20, 18),
                  'stall': (16, 12), 'ship': (26, 14)}.get(k, (20, 20))
        excl.append(box(x - rx, y - ry - 14, x + rx, y + ry))
    excl_u = unary_union(excl)

    road_u = unary_union([LineString(p).buffer(6) for p in major] + [LineString(p).buffer(4.5) for p in minor])
    stream_u = unary_union([LineString(p).buffer(w / 2 + 3) for w, p in streams])
    route_u = route_line.buffer(7)
    # tree crowns reach ~16 px above their base: keep crowns off paths and streams, too
    crown_block = unary_union([road_u, stream_u, route_u, water_u.boundary.buffer(4)])

    # ------------------------------------------------ houses: sampled real buildings
    rnd = random.Random(62)
    town_ok = VIEW.difference(water_u).difference(excl_u).difference(route_u)
    houses = []
    placed = []
    for b in sorted(buildings, key=lambda p: -p.area):
        c = b.centroid
        if not town_ok.contains(c) or road_u.contains(c):
            continue
        size = max(9.0, min(19.0, math.sqrt(b.area) * 1.3))
        if any((c.x - px) ** 2 + (c.y - py) ** 2 < (0.62 * (size + ps)) ** 2 for px, py, ps in placed):
            continue
        placed.append((c.x, c.y, size))
        houses += [round(c.x, 1), round(c.y, 1), round(size, 1), rnd.randrange(5), rnd.randrange(6)]

    # ------------------------------------------------ trees in the forests (jittered grid)
    tree_ok = wood_u.difference(road_u).difference(stream_u).difference(route_u).difference(excl_u)
    if placed:
        tree_ok = tree_ok.difference(unary_union([Point(px, py).buffer(ps * 0.7) for px, py, ps in placed]))
    trees = []
    step = 12
    # low-frequency 'clearing' noise so the forest has groves and glades, not a uniform carpet
    blobs = [(rnd.uniform(0, W), rnd.uniform(0, H), rnd.uniform(25, 60)) for _ in range(70)]
    def in_clearing(x, y):
        return any((x - bx) ** 2 + (y - by) ** 2 < br * br for bx, by, br in blobs)
    for gy in range(0, H, step):
        for gx in range(-PAD_X, W + PAD_X, step):
            x = gx + rnd.uniform(0, step)
            y = gy + rnd.uniform(0, step)
            if in_clearing(x, y) and rnd.random() < 0.85:
                continue
            if not tree_ok.contains(Point(x, y)):
                continue
            sc = rnd.uniform(0.4, 0.62)
            if crown_block.intersects(LineString([(x, y), (x, y - 30 * sc)])):
                continue
            kind = 1 if rnd.random() < 0.2 else 0  # 0 = round Au tree, 1 = pine
            trees += [round(x, 1), round(y, 1), round(sc, 2), kind]
    # a few lone trees on meadows
    for _ in range(140):
        x, y = rnd.uniform(0, W), rnd.uniform(0, H)
        pt = Point(x, y)
        if meadow_u.contains(pt) and not road_u.contains(pt) and not excl_u.contains(pt) and not route_u.contains(pt):
            trees += [round(x, 1), round(y, 1), round(rnd.uniform(0.4, 0.55), 2), 0]

    # ------------------------------------------------ labels
    labels = []
    for name in ['Neusiedlzeile', 'Uferstraße', 'Wiener Straße', 'Bahnstraße']:
        if name not in labels_src:
            continue
        best = max(labels_src[name], key=lambda p: LineString(p).length)
        ls = LineString(best)
        mid = ls.interpolate(0.5, normalized=True)
        a = ls.interpolate(0.45, normalized=True)
        b = ls.interpolate(0.55, normalized=True)
        ang = math.degrees(math.atan2(b.y - a.y, b.x - a.x))
        if ang > 90: ang -= 180
        if ang < -90: ang += 180
        labels.append({'t': name, 'x': round(mid.x), 'y': round(mid.y), 'a': round(ang)})

    out = {
        'W': W, 'H': H, 'S': S,
        'water': poly_out(water_u, 1.5, 2, 20),
        'islands': [flat(chaikin(list(i.simplify(1.5).coords)[:-1], True, 2))
                    for g in (water_u.geoms if hasattr(water_u, 'geoms') else [water_u])
                    for i in g.interiors if Polygon(i).area > 40],
        'woods': poly_out(wood_u, 1.5, 2, 60),
        'fields': [r for f in field_list for r in poly_out(f, 1.5, 2, 200)],
        'meadows': poly_out(meadow_u, 1.5, 2, 150),
        'streams': [{'w': w, 'p': line_out(p, 1.0, 2)} for w, p in streams if VIEW.intersects(LineString(p))],
        'dams': [line_out(p, 1.0, 2) for p in dams if VIEW.intersects(LineString(p))],
        'major': [line_out(p, 0.8, 2) for p in major if VIEW.intersects(LineString(p))],
        'minor': [line_out(p, 0.8, 2) for p in minor if VIEW.intersects(LineString(p))],
        'houses': houses,
        'trees': trees,
        'route': flat(dense),
        'routeIdx': dense_idx,
        'stations': stations_out,
        'landmarks': landmarks,
        'labels': labels,
    }
    json.dump(out, open(dst, 'w'), separators=(',', ':'))
    print('H', H, {k: (len(v) if isinstance(v, list) else '') for k, v in out.items() if k not in ('W', 'H', 'S')})
    print('houses', len(houses) // 5, 'trees', len(trees) // 4)
    for k, v in stations_out.items():
        print(k, v)
    print('landmarks', landmarks)


if __name__ == '__main__':
    main(sys.argv[1:-1], sys.argv[-1])
