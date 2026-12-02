// Lot 0 du plan docs/plans/2026-12-01-vignettes-versatiles.md (§2) :
// 1. aucune requête hors 2xx en mer, sur la côte, en sur-zoom ; 2. tracé tireté ; 3. mémoire sur N rendus.
import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { PNGMapRenderer } from '@versatiles/png-renderer';
const out = process.argv[2], N = +(process.argv[3] ?? 200);
const dir = resolve(import.meta.dirname, '../../data/tileserver/styles');
const seen = new Map();
const fetchLog = async (url, ...a) => {
	const r = await fetch(url, ...a);
	const k = r.status; seen.set(k, (seen.get(k) ?? 0) + 1);
	if (!r.ok) console.log('  NON-2xx', r.status, String(url));
	return r;
};
for (const tone of ['cycling-road', 'cycling-road-dark']) {
	const style = JSON.parse(await readFile(`${dir}/${tone}.json`, 'utf8'));
	// 1. Mer pleine, côte, sur-zoom au-delà du maxzoom 14 des tuiles
	const m = new PNGMapRenderer({ style, labels: 'glyphs', fetch: fetchLog });
	for (const [name, v] of Object.entries({ atlantique: { lon: -12, lat: 46, zoom: 8 }, brest: { lon: -4.6, lat: 48.35, zoom: 11 }, surzoom: { lon: -1.553, lat: 47.218, zoom: 16.5 }, monde: { lon: 0, lat: 0, zoom: 0 } })) {
		const png = await m.renderPNG({ width: 512, height: 512, ...v });
		await writeFile(`${out}/lot0-${tone}-${name}.png`, png);
	}
	// 2. Tracé tireté : 9 traces parallèles, les 2 dernières en tireté (stroke.trackMuted.dash = [2, 1.5])
	const st = structuredClone(style);
	const feats = Array.from({ length: 9 }, (_, k) => ({ type: 'Feature', properties: { k, dashed: k >= 7 }, geometry: { type: 'LineString', coordinates: [[-1.70, 47.30 - k * 0.012], [-1.45, 47.25 - k * 0.012], [-1.40, 47.20 - k * 0.012]] } }));
	st.sources.track = { type: 'geojson', data: { type: 'FeatureCollection', features: feats } };
	const lay = { 'line-cap': 'round', 'line-join': 'round' };
	st.layers.push(
		{ id: 'casing', type: 'line', source: 'track', layout: lay, paint: { 'line-color': '#ffffff', 'line-width': 10 } },
		{ id: 'solid', type: 'line', source: 'track', filter: ['!', ['get', 'dashed']], layout: lay, paint: { 'line-color': '#3b5bdb', 'line-width': 6 } },
		{ id: 'dashed', type: 'line', source: 'track', filter: ['get', 'dashed'], layout: { 'line-cap': 'butt', 'line-join': 'round' }, paint: { 'line-color': '#c92a2a', 'line-width': 6, 'line-dasharray': [2, 1.5] } },
	);
	const warns = [];
	const d = new PNGMapRenderer({ style: st, labels: 'glyphs', onWarning: (w) => warns.push(String(w)) });
	await writeFile(`${out}/lot0-${tone}-dash.png`, await d.renderPNG({ width: 512, height: 512, lon: -1.55, lat: 47.2, zoom: 10.3 }));
	console.log(tone, 'dash warnings:', warns);
}
console.log('statuts:', Object.fromEntries(seen));
// 3. Mémoire : N rendus d'affilée sur un renderer partagé, centres dispersés en France
const style = JSON.parse(await readFile(`${dir}/cycling-road.json`, 'utf8'));
const m = new PNGMapRenderer({ style, labels: 'glyphs' });
let seed = 7; const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2 ** 31) / 2 ** 31);
const rss = [];
const t0 = performance.now();
for (let i = 1; i <= N; i++) {
	await m.renderPNG({ width: 512, height: 512, lon: -1.5 + rnd() * 7.5, lat: 43.5 + rnd() * 5.5, zoom: 9 + rnd() * 3 });
	if (i % 25 === 0) { globalThis.gc?.(); rss.push([i, Math.round(process.memoryUsage().rss / 2 ** 20), Math.round(process.memoryUsage().heapUsed / 2 ** 20)]); console.log('rendu', i, 'rss', rss.at(-1)[1], 'Mo, heap', rss.at(-1)[2], 'Mo'); }
}
console.log('moyenne', Math.round((performance.now() - t0) / N), 'ms/rendu');
