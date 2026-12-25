import type { Area } from '../lib/schemas.ts';

// The leading apostrophe stops a spreadsheet from running a field as a formula.
const field = (value: string | null): string => `"${(value ?? '').replace(/^[=+\-@]/, "'$&").replaceAll('"', '""')}"`;

export function areasCsv(areas: Area[]): string {
  const rows = areas.map((a) => [a.id, a.name, a.type, a.parentId, a.psgc.code, a.psgc.version]);
  return [['id', 'name', 'type', 'parent_id', 'psgc', 'psgc_version'], ...rows]
    .map((row) => `${row.map(field).join(',')}\r\n`)
    .join('');
}
