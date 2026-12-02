// Débit et mémoire d'un renderer partagé (ce que ferait un service de vignettes) : le tracé
// d'exemple translaté en N endroits de France, rendu au cadrage vcyclist, tracé dessiné sur le
// canvas via project() pour garder un seul style et donc le cache de tuiles.
//
// Usage : node --expose-gc throughput.mjs <gpx> <n> <concurrency> [scale]
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { PNGMapRenderer } from '@versatiles/png-renderer';

const [gpx, n = '20', conc = '1', scale = '1'] = process.argv.slice(2);
const style = JSON.parse(await readFile(resolve(import.meta.dirname, '../../data/tileserver/styles/cycling-road.json'), 'utf8'));
const xml = await readFile(gpx, 'utf8');
const base = [...xml.matchAll(/lat="([-\d.]+)"\s+lon="([-\d.]+)"/g)].map((m) => [+m[2], +m[1]]);
const c0 = base.reduce((a, p) => [a[0] + p[0] / base.length, a[1] + p[1] / base.length], [0, 0]);

let tileFetches = 0;
const countingFetch = (...a) => (tileFetches++, fetch(...a));
const map = new PNGMapRenderer({ style, labels: 'glyphs', fetch: countingFetch });

// Centres pseudo-aléatoires dans l'Hexagone, reproductibles.
let seed = 42;
const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2 ** 31) / 2 ** 31);
const jobs = Array.from({ length: +n }, () => {
	const dx = -1.5 + rnd() * 7.5 - c0[0], dy = 43.5 + rnd() * 5.5 - c0[1];
	return base.map(([lon, lat]) => [lon + dx, lat + dy]);
});

async function one(track) {
	const lons = track.map((p) => p[0]), lats = track.map((p) => p[1]);
	const view = { width: 512, height: 512, lon: (Math.min(...lons) + Math.max(...lons)) / 2, lat: (Math.min(...lats) + Math.max(...lats)) / 2, zoom: 10.1, scale: +scale };
	const canvas = await map.renderCanvas(view);
	const ctx = canvas.getContext('2d');
	ctx.scale(+scale, +scale);
	ctx.lineCap = ctx.lineJoin = 'round';
	for (const [w, c] of [[10, '#ffffff'], [6, '#c2255c']]) {
		ctx.lineWidth = w; ctx.strokeStyle = c; ctx.beginPath();
		track.forEach((p, i) => { const [x, y] = map.project(view, p); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); });
		ctx.stroke();
	}
	return canvas.encode('png');
}

const t0 = performance.now();
const lat = [];
let next = 0;
await Promise.all(Array.from({ length: +conc }, async () => {
	while (next < jobs.length) {
		const t = performance.now();
		await one(jobs[next++]);
		lat.push(performance.now() - t);
	}
}));
const total = performance.now() - t0;
lat.sort((a, b) => a - b);
globalThis.gc?.();
console.log(JSON.stringify({ n: +n, conc: +conc, scale: +scale, totalS: +(total / 1000).toFixed(1), perThumbMs: Math.round(total / +n), p50: Math.round(lat[lat.length >> 1]), p95: Math.round(lat[Math.floor(lat.length * 0.95)]), tileFetches, rssMB: Math.round(process.memoryUsage().rss / 2 ** 20) }));
