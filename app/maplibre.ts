// Loads MapLibre in the browser and points it at its worker file.
export async function loadMapLibre(): Promise<typeof import('maplibre-gl')> {
  const maplibre = await import('maplibre-gl');
  maplibre.setWorkerUrl(new URL('../node_modules/maplibre-gl/dist/maplibre-gl-worker.mjs', import.meta.url).href);
  return maplibre;
}
