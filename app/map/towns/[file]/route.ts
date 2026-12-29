import { isTown, townFile } from '../../../../lib/barangays.ts';
import { readBudget } from '../../../../lib/budget.ts';
import { readPlaces } from '../../../../lib/places.ts';
import type { Places } from '../../../../lib/places.ts';
import type { BudgetLine } from '../../../../lib/schemas.ts';
import { dataDir } from '../../../../pipeline/store.ts';

export const dynamic = 'force-static';
export const dynamicParams = false;

type Source = { places: Places; lines: BudgetLine[]; credit: string };

function read(): Source | null {
  const places = readPlaces(dataDir);
  const budget = places && readBudget(dataDir);
  const dataset = budget?.datasets.find((d) => d.id === 'budget-gaa');
  if (!places || !budget || !dataset) return null;
  return { places, lines: budget.lines, credit: `${dataset.rights.attribution}, ${dataset.rights.licence}` };
}

// A static export refuses an empty list, so a build without a release gets one placeholder file.
export function generateStaticParams(): { file: string }[] {
  const towns = read()?.places.areas.filter(isTown) ?? [];
  return towns.length > 0 ? towns.map((a) => ({ file: `${a.psgc.code}.json` })) : [{ file: 'none.json' }];
}

export async function GET(_: Request, ctx: { params: Promise<{ file: string }> }): Promise<Response> {
  const { file } = await ctx.params;
  if (file === 'none.json') return Response.json(null);
  const source = read();
  const town = source?.places.areas.find((a) => isTown(a) && `${a.psgc.code}.json` === file);
  if (!source || !town) return new Response(null, { status: 404 });
  return Response.json(townFile(source.lines, town, source.places.areas, source.credit));
}
