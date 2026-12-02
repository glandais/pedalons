import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { PNGMapRenderer } from '@versatiles/png-renderer';
const [N, cache, recycle] = process.argv.slice(2).map(Number);
const style = JSON.parse(await readFile(resolve(import.meta.dirname, '../../data/tileserver/styles/cycling-road.json'), 'utf8'));
const make = () => new PNGMapRenderer({ style, labels: 'glyphs', ...(cache ? { tileCacheSize: cache } : {}) });
let m = make();
let seed = 7; const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2 ** 31) / 2 ** 31);
const row = [];
for (let i = 1; i <= N; i++) {
	if (recycle && i % recycle === 0) m = make();
	await m.renderPNG({ width: 512, height: 512, lon: -1.5 + rnd() * 7.5, lat: 43.5 + rnd() * 5.5, zoom: 9 + rnd() * 3 });
	if (i % 250 === 0) { globalThis.gc?.(); const u = process.memoryUsage(); row.push(`${i}:${Math.round(u.rss / 2 ** 20)}/${Math.round(u.heapUsed / 2 ** 20)}/${Math.round(u.external / 2 ** 20)}`); }
}
console.log(`cache=${cache || 'défaut'} recycle=${recycle || 'non'} rendu:rss/heap/external Mo`, row.join(' '));
