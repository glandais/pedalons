// Évaluation de @versatiles/png-renderer pour les vignettes de carte (ce que fait aujourd'hui
// MapThumbnailRenderer : tileserver-gl en raster 256 px + vcyclist TileMapProducer).
//
// Pour chaque GPX et chaque style (clair, sombre) :
//   - « avant » : tuiles raster du tileserver-gl, cadrage et tracé à l'identique de vcyclist
//     (MapImage.ofSize, marge 0,1, zoom entier, trait 5 px alpha 0,6) ;
//   - « après » : le même style rendu par versatiles, même centre et même zoom, le tracé ajouté
//     au style comme source GeoJSON (liseré + trait, palette BRAND-12) ;
//   - fond seul des deux côtés, pour un diff pixel à pixel (pixelmatch).
//
// Usage : node --expose-gc bench.mjs <tileserver-url> <out-dir> <gpx>...

import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { basename, resolve } from 'node:path';
import { PNGMapRenderer } from '@versatiles/png-renderer';
import { createCanvas, loadImage } from '@napi-rs/canvas';
import { PNG } from 'pngjs';
import pixelmatch from 'pixelmatch';

const [tileserver, outDir, ...gpxFiles] = process.argv.slice(2);
const SIZE = 512;
const MARGIN = 0.1;
const STYLES_DIR = resolve(import.meta.dirname, '../../data/tileserver/styles');
const STYLES = {
	light: { file: 'cycling-road.json', id: 'cycling-road-v1', track: '#c2255c', casing: '#ffffff' },
	dark: { file: 'cycling-road-dark.json', id: 'cycling-road-dark-v1', track: '#f783ac', casing: '#1a1b1e' },
};

// ---------- GPX ----------
async function readGpx(file) {
	const xml = await readFile(file, 'utf8');
	const tracks = [];
	for (const trk of xml.split(/<trk>/).slice(1)) {
		const pts = [...trk.matchAll(/<trkpt[^>]*?lat="([-\d.]+)"[^>]*?lon="([-\d.]+)"|<trkpt[^>]*?lon="([-\d.]+)"[^>]*?lat="([-\d.]+)"/g)].map(
			(m) => (m[1] ? [+m[2], +m[1]] : [+m[3], +m[4]]),
		);
		if (pts.length) tracks.push(pts);
	}
	return tracks;
}

// ---------- Projection web-mercator, tuiles de 256 px (vcyclist MapSpace.TILE_256) ----------
const lonToX = (lon, z) => ((lon + 180) / 360) * 256 * 2 ** z;
const latToY = (lat, z) => {
	const r = (lat * Math.PI) / 180;
	return ((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * 256 * 2 ** z;
};
const xToLon = (x, z) => (x / (256 * 2 ** z)) * 360 - 180;
const yToLat = (y, z) => {
	const n = Math.PI - (2 * Math.PI * y) / (256 * 2 ** z);
	return (180 / Math.PI) * Math.atan(0.5 * (Math.exp(n) - Math.exp(-n)));
};

// Copie de MapImage.ofSize (vcyclist) : marge en pixels au zoom de référence, puis zoom entier
// le plus profond où le cadre fixe contient les bornes.
function frame(tracks) {
	const all = tracks.flat();
	const lons = all.map((p) => p[0]);
	const lats = all.map((p) => p[1]);
	const Z = 20;
	let xMin = lonToX(Math.min(...lons), Z), xMax = lonToX(Math.max(...lons), Z);
	let yMin = latToY(Math.max(...lats), Z), yMax = latToY(Math.min(...lats), Z);
	const d = Math.max(((xMax - xMin) * MARGIN) / 2, ((yMax - yMin) * MARGIN) / 2);
	xMin -= d; xMax += d; yMin -= d; yMax += d;
	const lonMin = xToLon(xMin, Z), lonMax = xToLon(xMax, Z);
	const latMin = yToLat(yMax, Z), latMax = yToLat(yMin, Z);
	const lonC = (lonMin + lonMax) / 2, latC = (latMin + latMax) / 2;
	let zoom = 18;
	for (; zoom > 0; zoom--) {
		const sx = lonToX(lonC, zoom) - SIZE / 2, sy = latToY(latC, zoom) - SIZE / 2;
		if (lonMin >= xToLon(sx, zoom) && lonMax <= xToLon(sx + SIZE, zoom) && latMin >= yToLat(sy + SIZE, zoom) && latMax <= yToLat(sy, zoom)) break;
	}
	const startX = lonToX(lonC, zoom) - SIZE / 2, startY = latToY(latC, zoom) - SIZE / 2;
	// Zoom fractionnaire équivalent (convention MapLibre, monde de 512 px) qui ajusterait exactement
	// le cadre : ce que versatiles permet et que les tuiles raster ne permettent pas.
	const spanX = lonToX(lonMax, 0) - lonToX(lonMin, 0), spanY = latToY(latMin, 0) - latToY(latMax, 0);
	const fitZoom = Math.log2(SIZE / Math.max(spanX, spanY)) - 1;
	return { zoom, startX, startY, lonC, latC, fitZoom };
}

// ---------- « avant » : tileserver-gl + tracé vcyclist ----------
async function renderBefore(f, tracks, styleId, withTrack) {
	const canvas = createCanvas(SIZE, SIZE);
	const ctx = canvas.getContext('2d');
	ctx.fillStyle = '#808080';
	ctx.fillRect(0, 0, SIZE, SIZE);
	const iMin = Math.floor(f.startX / 256), iMax = Math.ceil((f.startX + SIZE) / 256);
	const jMin = Math.floor(f.startY / 256), jMax = Math.ceil((f.startY + SIZE) / 256);
	for (let i = iMin; i < iMax; i++)
		for (let j = jMin; j < jMax; j++) {
			// Séquentiel, comme vcyclist ; tileserver-gl renvoie parfois 503 après 30 s (« renderer
			// is hung ») : on compte ces échecs et on réessaie.
			for (let attempt = 0; ; attempt++) {
				const r = await fetch(`${tileserver}/styles/${styleId}/256/${f.zoom}/${i}/${j}.png`);
				if (r.ok) {
					const img = await loadImage(Buffer.from(await r.arrayBuffer()));
					ctx.drawImage(img, Math.trunc(i * 256 - f.startX), Math.trunc(j * 256 - f.startY));
					break;
				}
				tileserverFailures++;
				if (attempt >= 5) throw new Error(`tile ${f.zoom}/${i}/${j}: ${r.status}`);
			}
		}
	if (withTrack) {
		const colors = ['#566B13', '#1d32a8', '#732C7B', '#bdbd22', '#c90808'];
		ctx.lineWidth = 5; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.globalAlpha = 0.6;
		tracks.forEach((t, k) => {
			ctx.strokeStyle = tracks.length > 1 ? colors[k % colors.length] : '#ff0000';
			ctx.beginPath();
			t.forEach(([lon, lat], n) => {
				const x = Math.trunc(lonToX(lon, f.zoom) - f.startX), y = Math.trunc(latToY(lat, f.zoom) - f.startY);
				n ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
			});
			ctx.stroke();
		});
	}
	return canvas.encode('png');
}

// ---------- « après » : versatiles, tracé dans le style ----------
function styleWithTrack(style, tracks, s) {
	const st = structuredClone(style);
	st.sources.track = {
		type: 'geojson',
		data: { type: 'FeatureCollection', features: tracks.map((c, k) => ({ type: 'Feature', properties: { k }, geometry: { type: 'LineString', coordinates: c } })) },
	};
	const lay = { layout: { 'line-cap': 'round', 'line-join': 'round' } };
	st.layers.push(
		{ id: 'track-casing', type: 'line', source: 'track', ...lay, paint: { 'line-color': s.casing, 'line-width': 6 + 2 * 2 } },
		{ id: 'track', type: 'line', source: 'track', ...lay, paint: { 'line-color': s.track, 'line-width': 6 } },
	);
	return st;
}

function diff(aBuf, bBuf, out) {
	const a = PNG.sync.read(aBuf), b = PNG.sync.read(bBuf);
	const d = new PNG({ width: SIZE, height: SIZE });
	const n = pixelmatch(a.data, b.data, d.data, SIZE, SIZE, { threshold: 0.1 });
	return { pct: (100 * n) / (SIZE * SIZE), png: PNG.sync.write(d), out };
}

let tileserverFailures = 0;
const ms = (t) => Math.round(performance.now() - t);
await mkdir(outDir, { recursive: true });
const results = [];
const renderers = {};
const warnings = new Set();
for (const [tone, s] of Object.entries(STYLES)) {
	const style = JSON.parse(await readFile(`${STYLES_DIR}/${s.file}`, 'utf8'));
	renderers[tone] = { style, base: new PNGMapRenderer({ style, labels: 'glyphs', onWarning: (w) => warnings.add(String(w?.message ?? w)) }) };
}

for (const gpx of gpxFiles) {
	const name = basename(gpx, '.gpx');
	const tracks = await readGpx(gpx);
	const f = frame(tracks);
	for (const [tone, s] of Object.entries(STYLES)) {
		const r = { name, tone, zoom256: f.zoom, fitZoom: +f.fitZoom.toFixed(2), points: tracks.flat().length };
		const view = { width: SIZE, height: SIZE, lon: f.lonC, lat: f.latC, zoom: f.zoom - 1 };
		let t = performance.now();
		const beforeBase = await renderBefore(f, tracks, s.id, false);
		r.tileserverMs = ms(t);
		t = performance.now();
		await renderBefore(f, tracks, s.id, false);
		r.tileserverWarmMs = ms(t);
		const before = await renderBefore(f, tracks, s.id, true);

		const { style, base } = renderers[tone];
		t = performance.now();
		const afterBase = await base.renderPNG(view);
		r.versatilesFirstMs = ms(t);
		t = performance.now();
		await base.renderPNG(view);
		r.versatilesWarmMs = ms(t);
		// Un renderer par vignette, comme on le ferait avec le tracé dans le style : le cache de
		// tuiles est perdu, sauf à passer un fetch avec cache disque (cf. bench --shared-cache).
		const withTrack = new PNGMapRenderer({ style: styleWithTrack(style, tracks, s), labels: 'glyphs' });
		t = performance.now();
		const after = await withTrack.renderPNG(view);
		r.versatilesTrackColdMs = ms(t);
		const fit = await withTrack.renderPNG({ ...view, zoom: f.fitZoom });
		t = performance.now();
		const svg = await withTrack.renderSVG(view);
		r.svgMs = ms(t);
		r.svgKb = Math.round(svg.length / 1024);
		r.pngKbBefore = Math.round(before.length / 1024);
		r.pngKbAfter = Math.round(after.length / 1024);

		const d = diff(beforeBase, afterBase);
		r.basemapDiffPct = +d.pct.toFixed(1);
		const p = `${outDir}/${name}-${tone}`;
		await Promise.all([
			writeFile(`${p}-1-before.png`, before),
			writeFile(`${p}-2-after.png`, after),
			writeFile(`${p}-3-after-fitzoom.png`, fit),
			writeFile(`${p}-4-base-before.png`, beforeBase),
			writeFile(`${p}-5-base-after.png`, afterBase),
			writeFile(`${p}-6-base-diff.png`, d.png),
			writeFile(`${p}-after.svg`, svg),
		]);
		results.push(r);
		console.log(JSON.stringify(r));
	}
}
globalThis.gc?.();
console.log('tileserverFailures', tileserverFailures);
console.log('rssMB', Math.round(process.memoryUsage().rss / 2 ** 20));
console.log('warnings', [...warnings].slice(0, 30));
await writeFile(`${outDir}/results.json`, JSON.stringify(results, null, 1));
