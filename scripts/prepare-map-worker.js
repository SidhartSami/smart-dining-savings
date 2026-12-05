import { copyFile, mkdir } from 'node:fs/promises';

const source = new URL('../node_modules/maplibre-gl/dist/maplibre-gl-worker.mjs', import.meta.url);
const assets = new URL('../public/map-assets/', import.meta.url);

await mkdir(assets, { recursive: true });
await copyFile(source, new URL('maplibre-worker.mjs', assets));
