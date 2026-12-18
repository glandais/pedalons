"""Times the edge-frequency tile against the ordinary one, zoom by zoom (ledger API-209).

usage: bench.py DB OUT.json [query ...]      (PG* environment set; see README.md)

Visibility transcribed by hand from TeamEntityRepository.getPedalonsQuery for a member (user 1).
"""
import gzip, json, statistics, subprocess, sys

DB, OUT, ONLY = sys.argv[1], sys.argv[2], sys.argv[3:]
TOP = 10000
FROM = """from gpx_tracks gt join team_entities te on te.id = gt.route_id join teams tm on tm.id = te.team_id
  left join user_teams ut on ut.team_id = te.team_id and ut.user_id = 1"""
VIS = """((te.visibility = 'PUBLIC' and te.status in ('PUBLISHED','CANCELLED') and {pub})
    or (ut.id is not null and te.status in ('PUBLISHED','CANCELLED'))
    or (ut.id is not null and te.entity_type = 7 and te.created_by_id = 1)
    or (ut.role = 'ORGANIZER' and te.entity_type <> 4 and te.entity_type <> 7)
    or (ut.role = 'ADMIN' and te.entity_type <> 7))
  and te.entity_type = 2 and (te.moderation_hidden_at is null or ut.role in ('ORGANIZER','ADMIN'))
  and te.id not in (select c.target_id from content_reports c where c.reporter_id = 1)
  and ((te.entity_type <> 3 and te.entity_type <> 7) or te.created_by_id not in (select b.blocked_id from user_blocks b where b.blocker_id = 1))
  and te.deleted = false and tm.domain_id = 1 and tm.deleted = false
  and (te.entity_type <> 5 or (tm.enable_trips and tm.enable_routes)) and (te.entity_type <> 7 or tm.enable_ads)
  and (te.entity_type <> 3 or tm.enable_posts) and (te.entity_type <> 1 or (tm.enable_rides and tm.enable_routes))"""
PIXEL = "40075016.6855785 / (power(2, {z}) * 4096)"
ENV, ENV4326 = "st_tileenvelope({z},{x},{y})", "st_transform(st_tileenvelope({z},{x},{y}),4326)"


def mvt(geom, rest, kind, layer):
    return f"st_asmvt(cast(row(st_asmvtgeom(st_simplify({geom}, {PIXEL}, true), {ENV}, 4096, 64, true), {rest}) as {kind}), '{layer}')"


TRACKS = f"st_intersects(gt.geometry, {ENV4326}) = true"
FREQ = "route_frequency_mvt_row"
ORDINARY = "select " + mvt("st_transform(gt.geometry, 3857)", "te.slug, te.name, tm.slug, te.distance, te.elevation_gain", "route_mvt_row", "routes") \
    + f" {FROM} where {{vis}} and {TRACKS}"


def direct(counted, edges="edges", env=ENV4326, geom="st_transform(e.geom, 3857)", tail=""):
    return "select " + mvt(geom, "c.n::int", FREQ, "frequency") + f" from ({counted}{tail}) c join {edges} e on e.id = c.edge_id"


def counted(edges="edges", env=ENV4326):  # the ledger's own query: count(distinct route) per edge
    return f"select re.edge_id, count(distinct te.id) n {FROM} join route_edges re on re.track_id = gt.id join {edges} e on e.id = re.edge_id where {{vis}} and {TRACKS} and st_intersects(e.geom, {env}) group by re.edge_id"


# the same count, written another way: distinct (edge, route) pairs first. Also the cross-check.
PAIRS = f"select edge_id, count(*) n from (select distinct re.edge_id, te.id {FROM} join route_edges re on re.track_id = gt.id join edges_m e on e.id = re.edge_id where {{vis}} and {TRACKS} and st_intersects(e.geom, {ENV})) d group by edge_id"
M = dict(edges="edges_m", geom="e.geom")
QUERIES = {
    "ordinary": ORDINARY,
    "direct": direct(counted()),
    "direct_3857": direct(counted("edges_m", ENV), **M),
    "pairs_3857": direct(PAIRS, **M),
    "top_3857": direct(counted("edges_m", ENV), **M, tail=f" order by n desc, re.edge_id limit {TOP}"),
    # the edge filter alone: the ordinary tile's test on the whole track costs some 100 ms by itself
    "edge_filter": direct(counted("edges_m", ENV).replace(f" and {TRACKS}", ""), **M),
    # the variants, tables of variants.sql
    "B_per_route": direct(f"select re.edge_id, count(*) n {FROM.replace('gpx_tracks gt join team_entities te on te.id = gt.route_id', 'team_entities te')}"
                          f" join b_route_edges re on re.route_id = te.id join edges_m e on e.id = re.edge_id where {{vis}} and st_intersects(e.geom, {ENV}) group by 1", **M),
    "C_array": direct(f"select u.edge_id, count(distinct u.route) n from (select te.id route, unnest(ce.ids) edge_id {FROM} join c_track_edges ce on ce.track_id = gt.id"
                      f" where {{vis}} and {TRACKS}) u join c_edges e on e.id = u.edge_id where st_intersects(e.geom, {ENV}) group by 1", edges="c_edges", geom="e.geom"),
    "A_coarse": direct(f"select re.edge_id, count(distinct te.id) n {FROM} join a_route_edges re on re.track_id = gt.id and re.z = greatest({{z}}, 6)"
                       f" join a_edges e on e.id = re.edge_id where {{vis}} and st_intersects(e.geom, {ENV}) group by 1", edges="a_edges", geom="e.geom"),
    "AB_coarse_per_route": direct(f"select re.edge_id, count(*) n {FROM.replace('gpx_tracks gt join team_entities te on te.id = gt.route_id', 'team_entities te')}"
                                  f" join ab_route_edges re on re.route_id = te.id and re.z = greatest({{z}}, 6) join ab_edges e on e.id = re.edge_id"
                                  f" where {{vis}} and st_intersects(e.geom, {ENV}) group by 1", edges="ab_edges", geom="e.geom"),
}
MAX_ZOOM = {"A_coarse": 11, "AB_coarse_per_route": 12}


def psql(sql, raw=False):
    out = subprocess.run(["psql", "-d", DB, "-XAtq", "-v", "ON_ERROR_STOP=1"], input=sql, capture_output=True, text=True)
    if out.returncode:
        sys.exit(out.stderr)
    return out.stdout.strip()


def main():
    psql("do $$ begin create type route_frequency_mvt_row as (geom geometry, count integer); exception when duplicate_object then null; end $$")
    scopes = {"team1": ("te.team_id in (1)", "tm.visibility <> 'TEAM'"), "team2": ("te.team_id in (2)", "tm.visibility <> 'TEAM'"),
              "all": ("true", "tm.visibility = 'PUBLIC'")}
    results = []
    for scope, (team, pub) in scopes.items():
        vis = VIS.format(pub=pub) + " and " + team
        # the busiest tile of each zoom, by visible observations, from the first point of each edge
        rows = psql(f"""create temp table w as select st_x(st_startpoint(e.geom)) px, st_y(st_startpoint(e.geom)) py, c.n
              from (select re.edge_id, count(*) n {FROM} join route_edges re on re.track_id = gt.id where {vis} group by 1) c join edges_m e on e.id = c.edge_id;
            select z, x, y, n, edges from generate_series(5,14) z cross join lateral (
              select floor((px + 20037508.34) / 40075016.68 * 2^z)::int x, floor((20037508.34 - py) / 40075016.68 * 2^z)::int y, sum(n) n, count(*) edges
              from w group by 1, 2 order by 3 desc limit 1) b order by z""")
        for row in rows.splitlines():
            z, x, y, obs, edges = map(int, row.split("|"))
            for name, q in QUERIES.items():
                if ONLY and name not in ONLY:
                    continue
                if z > MAX_ZOOM.get(name, 14):
                    continue
                sql = q.format(z=z, x=x, y=y, vis=vis)
                plans = psql(("explain (analyze, timing off, summary, format json) " + sql + ";\n") * 6)
                dec, at, t = json.JSONDecoder(), 0, []
                while at < len(plans):
                    doc, at = dec.raw_decode(plans, at)
                    t.append(doc[0]["Execution Time"])
                    while at < len(plans) and plans[at].isspace():
                        at += 1
                blob = bytes.fromhex(psql(f"select encode(({sql}), 'hex')"))
                r = dict(scope=scope, z=z, x=x, y=y, observations=obs, edges=edges, query=name, ms=round(statistics.median(t[1:]), 1),
                         raw_kb=round(len(blob) / 1000, 1), gzip_kb=round(len(gzip.compress(blob, 6)) / 1000, 1))
                results.append(r)
                print(" ".join(f"{k}={v}" for k, v in r.items()), flush=True)
                json.dump(results, open(OUT, "w"), indent=0)


if __name__ == "__main__":
    main()
