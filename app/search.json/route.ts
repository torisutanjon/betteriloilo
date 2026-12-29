import { readPlaces } from '../../lib/places.ts';
import { dataDir } from '../../pipeline/store.ts';

export const dynamic = 'force-static';

export function GET(): Response {
  return Response.json((readPlaces(dataDir)?.areas ?? []).map((a) => [a.psgc.code, a.name, a.type]));
}
