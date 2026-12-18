"""Cross-checks of the bench (usage: check.py DB): same counts by two queries written differently, and what survives a tile."""
import sys
import bench as b

pub = "tm.visibility <> 'TEAM'"
vis = b.VIS.format(pub=pub) + " and te.team_id in (1)"
for z, x, y in ((8, 126, 89), (11, 1015, 718)):
    q = [s.format(z=z, x=x, y=y, vis=vis) for s in (b.counted("edges_m", b.ENV), b.PAIRS)]
    print(f"z{z}: edges, total, rows that differ:", b.psql(f"with p as ({q[0]}), q as ({q[1]}) select (select count(*) from p), (select sum(n) from p), (select count(*) from p full join q using (edge_id) where p.n is distinct from q.n)"))
for z, x, y in ((5, 15, 11), (6, 31, 22), (7, 63, 44), (8, 126, 89), (10, 507, 359)):
    q = b.counted("edges_m", b.ENV).format(z=z, x=x, y=y, vis=vis)
    geom = f"st_asmvtgeom(st_simplify(e.geom, {b.PIXEL}, true), {b.ENV}, 4096, 64, true)".format(z=z, x=x, y=y)
    print(f"z{z}: edges counted, edges drawn:", b.psql(f"select count(*), count({geom}) from ({q}) c join edges_m e on e.id = c.edge_id"))
