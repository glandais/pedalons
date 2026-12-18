"""Synthetic street network and team loops for the edge-frequency bench (ledger API-209).

usage: generate.py OUT_DIR {hi|lo}

Every place is a jittered grid of roads, some missing, some much preferred (the axes). A route is a
loop from a shared start through waypoints, along the cheapest path. Each road is then cut into
street edges: evenly for "hi" (many distinct edges), finer on the busy roads for "lo" (fewer
distinct edges for the same number of observations). Calibrated on the production bench of
2026-11-14 (docs/plans/archive/2026-11-13-generateur-boucles-equipe-lot2.md §13).
"""
import json, math, os, sys
import numpy as np
from scipy.sparse import csr_matrix
from scipy.sparse.csgraph import dijkstra

OUT, MODE = sys.argv[1], sys.argv[2]
rng = np.random.default_rng(42)
STEP = float(os.environ.get("STEP", 450))
OBS_PER_TRACK = 722
KM_LAT = 111195.0

# place -> lon, lat, radius in km
HOME = (-1.55, 47.2, 34)
MIDDLE = (5.72, 45.18, 22)
AWAY = [(lon, lat, 22) for lon, lat in
        [(-3.4, 48.2), (6.4, 45.9), (0.3, 42.95), (5.2, 44.1), (2.6, 44.6), (7.1, 48.0), (-0.6, 44.8), (3.0, 45.6)]]
OTHERS = [(lon, lat, 24) for lon, lat in [(2.35, 48.75), (4.85, 45.75), (1.44, 43.6), (3.06, 50.5), (-1.68, 48.1), (7.6, 48.5)]]
PLACES = [HOME, MIDDLE] + AWAY + OTHERS
# team -> (tracks, [(place index, share)])
HOME_SHARE = float(os.environ.get("HOME_SHARE", 0.9))
TEAMS = {1: (2726, [(0, HOME_SHARE)] + [(2 + i, (1 - HOME_SHARE) / 8) for i in range(8)]), 2: (446, [(1, 1.0)])}
for t in range(8):  # the rest of production: 2,906 tracks, two of these teams around HOME
    TEAMS[3 + t] = (364 if t < 2 else 363, [(0 if t < 2 else 10 + t - 2, 1.0)])


class Place:
    def __init__(self, lon, lat, radius):
        self.lon, self.lat, self.kx = lon, lat, KM_LAT * math.cos(math.radians(lat))
        n = int(2 * radius * 1000 / STEP)
        self.n = n
        gx, gy = np.meshgrid(np.arange(n), np.arange(n), indexing="ij")
        xy = (np.stack([gx.ravel(), gy.ravel()], 1) - n / 2) * STEP
        self.xy = xy + rng.normal(0, STEP * 0.18, xy.shape)
        idx = np.arange(n * n).reshape(n, n)
        a = np.concatenate([idx[:-1].ravel(), idx[:, :-1].ravel()])
        b = np.concatenate([idx[1:].ravel(), idx[:, 1:].ravel()])
        keep = rng.random(len(a)) > 0.18
        self.a, self.b = a[keep], b[keep]
        self.len = np.hypot(*(self.xy[self.a] - self.xy[self.b]).T) * 1.08
        cost = self.len * np.exp(rng.normal(0, 0.45, len(self.len)))
        self.graph = csr_matrix((np.r_[cost, cost], (np.r_[self.a, self.b], np.r_[self.b, self.a])), shape=(n * n, n * n))
        self.edge_of = {}
        for e, (u, v) in enumerate(zip(self.a.tolist(), self.b.tolist())):
            self.edge_of[(u, v)] = (e, 1)
            self.edge_of[(v, u)] = (e, -1)
        self.starts = [self.near(*rng.normal(0, 2500, 2)) for _ in range(6)]
        self.pois = rng.uniform(-radius * 850, radius * 850, (150, 2))
        self.trees = {}

    def near(self, x, y):
        return int(np.argmin(np.hypot(self.xy[:, 0] - x, self.xy[:, 1] - y)))

    def leg(self, u, v):
        if u not in self.trees:
            tree = dijkstra(self.graph, indices=u, return_predecessors=True)[1]
            if len(self.trees) > 400:
                self.trees.clear()
            self.trees[u] = tree.astype(np.int32)
        tree, path = self.trees[u], []
        while v != u:
            p = int(tree[v])
            if p < 0:
                return None
            path.append(self.edge_of[(p, v)])
            v = p
        return path[::-1]

    def loop(self):
        start = self.starts[int(rng.integers(6) * rng.random())]
        target = float(np.clip(rng.lognormal(math.log(55000), 0.45), 12000, 180000))
        r, bearing = target / 8.6, rng.uniform(0, 2 * math.pi)
        centre = self.xy[start] + r * np.array([math.cos(bearing), math.sin(bearing)])
        nodes = [start]
        turn = rng.choice([-1, 1])
        for k in (1, 2, 3):
            ang = bearing + math.pi + turn * k * math.pi / 2
            p = centre + r * np.array([math.cos(ang), math.sin(ang)]) + rng.normal(0, r * 0.15, 2)
            if rng.random() < 0.6:
                p = self.pois[np.argmin(np.hypot(*(self.pois - p).T))]
            nodes.append(self.near(*p))
        nodes.append(start)
        path = []
        for u, v in zip(nodes, nodes[1:]):
            if u != v:
                leg = self.leg(u, v)
                if leg is None:
                    return None
                path += leg
        return path or None


places = [Place(*p) for p in PLACES]
tracks = []  # team, place, path
for team, (count, shares) in TEAMS.items():
    got = 0
    while got < count:
        p = int(rng.choice([s[0] for s in shares], p=[s[1] for s in shares]))
        path = places[p].loop()
        if path:
            tracks.append((team, p, path))
            got += 1

pop = [np.zeros(len(p.len)) for p in places]  # passages of every team
length = np.array([sum(places[p].len[e] for e, _ in path) for _, p, path in tracks])
for _, p, path in tracks:
    for e, _ in path:
        pop[p][e] += 1


def cuts(a, b, pp, ll):
    size = np.clip(a * np.maximum(pp, 1.0) ** -b, 18, 2000)
    return np.maximum(1, np.round(ll / size)).astype(int)


b = 0.0 if MODE == "hi" else float(os.environ.get("SKEW", 0.6))
per_place = np.bincount([p for _, p, _ in tracks], minlength=len(places))
ncut = []
for i, p in enumerate(places):  # each place holds the production's observations per track
    lo, hi = 10.0, 50000.0
    for _ in range(60):
        mid = math.sqrt(lo * hi)
        if (pop[i] * cuts(mid, b, pop[i], p.len)).sum() > OBS_PER_TRACK * per_place[i]:
            lo = mid
        else:
            hi = mid
    ncut.append(cuts(lo, b, pop[i], p.len))

os.makedirs(OUT, exist_ok=True)
fe, ft, fo, fd = (open(f"{OUT}/{f}", "w") for f in ("edges.csv", "tracks.csv", "observations.csv", "documents.csv"))
first, shapes = [], []
next_id = 1
for i, p in enumerate(places):
    base = np.zeros(len(p.len), dtype=np.int64)
    shape = {}
    for e in np.nonzero(pop[i])[0].tolist():
        n = int(ncut[i][e])
        base[e] = next_id
        next_id += n
        m = 2 * n  # one inner vertex per street edge
        s = np.linspace(0, 1, m + 1)
        u, v = p.xy[p.a[e]], p.xy[p.b[e]]
        d = v - u
        off = 0.09 * np.sin(math.pi * s) * np.sin(s * 7 + e) + np.r_[0, rng.normal(0, 0.006, m - 1), 0]
        q = u + s[:, None] * d + off[:, None] * np.array([-d[1], d[0]])
        shape[e] = np.round(np.stack([p.lon + q[:, 0] / p.kx, p.lat + q[:, 1] / KM_LAT], 1), 6)
        for k in range(n):
            w = ",".join(f"{x:.6f} {y:.6f}" for x, y in shape[e][2 * k:2 * k + 3])
            fe.write(f"{base[e] + k};SRID=4326;LINESTRING({w})\n".replace(";SRID", "|SRID"))
    first.append(base)
    shapes.append(shape)


def polyline(pts):
    out, last = [], (0, 0)
    for lon, lat in pts:
        cur = (round(lat * 1e6), round(lon * 1e6))
        for c, l in zip(cur, last):
            d = c - l
            d = ~(d << 1) if d < 0 else d << 1
            while d >= 0x20:
                out.append(chr((0x20 | (d & 0x1F)) + 63))
                d >>= 5
            out.append(chr(d + 63))
        last = cur
    return "".join(out)


stats = {}
for tid, (team, p, path) in enumerate(tracks, 1):
    pts, obs = [], []
    for e, way in path:
        n, g = int(ncut[p][e]), shapes[p][e]
        ids = [int(first[p][e]) + k for k in range(n)]
        obs += [(x, way, 2 * k, e) for k, x in enumerate(ids)][::way]
        pts.append(g[::way][:-1])
    pts = np.concatenate(pts + [shapes[p][path[-1][0]][::path[-1][1]][-1:]])
    distinct = sorted({o[0] for o in obs})
    for x in distinct:
        fo.write(f"{tid}|{x}\n")
    keep = np.unique(np.linspace(0, len(pts) - 1, min(len(pts), max(2, int(684 * length[tid - 1] / 61000)))).astype(int))
    line = pts[keep] + rng.normal(0, 0.00002, (len(keep), 2))
    w = ",".join(f"{x:.6f} {y:.6f}" for x, y in line)
    ft.write(f"{tid}|{team}|{length[tid - 1]:.0f}|SRID=4326;LINESTRING({w})\n")
    if tid % 40 == 0:  # a document in the stored shape, to time the indexing
        nodes, index, edges = [], {}, []

        def node(q):
            key = f"z14:{round(q[0] * 2e5)}:{round(q[1] * 2e5)}"
            if key not in index:
                index[key] = len(nodes)
                nodes.append([key, q[1], q[0], 3])
            return index[key]

        at = 0.0
        for x, way, k, e in obs:
            q = shapes[p][e][k:k + 3][::way]
            ln = round(float(places[p].len[e] / ncut[p][e]), 2)
            edges.append({"fm": round(at, 2), "tm": round(at + ln, 2), "fn": node(q[0]), "tn": node(q[-1]), "p": False, "len": ln,
                          "trv": ln, "fo": 0, "to": ln, "ow": "both", "g": polyline(q.tolist()), "fg": 0, "tg": 0, "fl": 0, "tl": 0,
                          "st": "tertiary", "sc": "paved", "sd": "asphalt", "ss": "osm"})
            at += ln
        doc = {"v": 1, "rev": tid, "at": "2026-12-17T00:00:00Z", "status": "ok", "len": at, "nodes": nodes, "edges": edges, "unmatched": {}, "covered": at}
        fd.write(f"{tid}\t{json.dumps(doc, separators=(',', ':')).replace(chr(92), chr(92) * 2)}\n")
    s = stats.setdefault(team, [0, 0, 0.0, set(), {}])
    s[0] += 1
    s[1] += len(obs)
    s[2] += length[tid - 1] / 1000
    s[3].update(distinct)
    s[4].update({(p, e): places[p].len[e] for e, _ in path})
print(f"mode {MODE}, b={b}, distinct edges overall {next_id - 1}")
for t in (1, 2):
    n, o, km, d, roads = stats[t]
    print(f"team {t}: {n} tracks, {o} observations ({o / n:.0f}/track), {km / n:.1f} km/track, {len(d)} distinct edges, network {sum(roads.values()) / 1000:.0f} km")
print(f"all: {len(tracks)} tracks, {sum(s[1] for s in stats.values())} observations")
