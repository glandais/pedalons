"""Draws one tile's counts (usage: draw.py DB OUT.png): street edges, coarse ones between cell centres, then the same
coarse ones between the mean of the crossroads of each cell."""
import sys
import bench as b
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib.collections import LineCollection

vis = b.VIS.format(pub="tm.visibility <> 'TEAM'") + " and te.team_id in (1)"
TILES = ((8, 126, 89), (9, 253, 179), (10, 507, 359))
fig, axes = plt.subplots(3, 3, figsize=(15.4, 16), dpi=100)
for col, (z, x, y) in enumerate(TILES):
    size = 40075016.6855785 / 2**z
    x0, y1 = x * size - 20037508.34, 20037508.34 - y * size
    fine = b.counted("edges_m", b.ENV)
    coarse = (f"select re.edge_id, count(*) n {b.FROM} join ab_route_edges re on re.route_id = te.id and re.z = {z} join ab_edges e on e.id = re.edge_id"
              f" where {{vis}} and st_intersects(e.geom, {b.ENV}) group by 1")
    cell = size / 512 * 6  # variant-ab.sql, up to zoom 10
    key = "floor(st_x(p) / {c})::int cx, floor(st_y(p) / {c})::int cy".format(c=cell)
    b.psql(f"""drop table if exists draw_edges; create table draw_edges as
      with ends as (select id, st_startpoint(geom) a, st_endpoint(geom) b from edges_m),
        cross_cell as (select * from ends where (floor(st_x(a) / {cell}), floor(st_y(a) / {cell})) <> (floor(st_x(b) / {cell}), floor(st_y(b) / {cell}))),
        mean as (select cx, cy, st_centroid(st_collect(p)) m from (select p, {key} from (select a p from cross_cell union all select b from cross_cell) q) k group by 1, 2),
        coarse as (select id, {key.replace('(p)', '(st_startpoint(geom))').replace('cx', 'ax').replace('cy', 'ay')}, {key.replace('(p)', '(st_endpoint(geom))').replace('cx', 'bx').replace('cy', 'by')} from ab_edges where z = {z})
      select id, st_makeline(u.m, v.m) geom from coarse join mean u on (u.cx, u.cy) = (ax, ay) join mean v on (v.cx, v.cy) = (bx, by)""")
    for row, (q, table) in enumerate(((fine, "edges_m"), (coarse, "ab_edges"), (coarse, "draw_edges"))):
        out = b.psql(f"select n, st_astext(geom, 0) from ({q.format(z=z, x=x, y=y, vis=vis)}) c join {table} e on e.id = c.edge_id order by n")
        n, lines = [], []
        for line in out.splitlines():
            k, w = line.split("|")
            n.append(int(k))
            lines.append([tuple((float(c) - o) * s / size * 512 for c, o, s in zip(p.split(), (x0, y1), (1, -1))) for p in w[w.index("(") + 1:-1].split(",")])
        ax = axes[row][col]
        # the same ramp on both rows: steps 1, 2, 5, 10, 20, 50
        c = LineCollection(lines, array=n, cmap="viridis_r", norm=matplotlib.colors.BoundaryNorm([1, 2, 5, 10, 20, 50, 1000], 256), linewidths=1.6)
        ax.add_collection(c)
        ax.set(xlim=(0, 512), ylim=(512, 0), aspect="equal", xticks=[], yticks=[], title=f"z{z} {('street edges', 'coarse, cell centres', 'coarse, mean crossroads')[row]}: {len(n)} lines")
b.psql("drop table draw_edges")
fig.tight_layout()
fig.savefig(sys.argv[2])
