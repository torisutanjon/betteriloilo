export type Position = [number, number];
export type Polygons = Position[][][];

type Segment = [Position, Position];

const same = (a: Position, b: Position): boolean => a[0] === b[0] && a[1] === b[1];

// Signed, positive when counterclockwise; measured from the first point to limit rounding error.
function area(ring: Position[]): number {
  const [ox, oy] = ring[0] ?? [0, 0];
  let twice = 0;
  for (let i = 1; i < ring.length; i++)
    twice += (ring[i - 1][0] - ox) * (ring[i][1] - oy) - (ring[i][0] - ox) * (ring[i - 1][1] - oy);
  return twice / 2;
}

function ringProblems(ring: Position[]): string[] {
  if (ring.some(([x, y]) => !Number.isFinite(x) || !Number.isFinite(y))) return ['non-finite coordinate'];
  const found: string[] = [];
  if (ring.some(([x, y]) => x < 121.5 || x > 123.6 || y < 10.2 || y > 11.9)) found.push('point out of bounds');
  if (ring.length < 4) found.push('fewer than 4 points');
  if (ring.length > 0 && !same(ring[0], ring[ring.length - 1])) found.push('ring is not closed');
  const signed = area(ring);
  if (Math.abs(signed) < 1e-12) found.push('zero area');
  else if (signed < 0) found.push('ring is clockwise');
  return found;
}

const side = (a: Position, b: Position, c: Position): number =>
  Math.sign((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]));

// Proper crossing only: each segment strictly separates the other's ends.
const cross = ([a, b]: Segment, [c, d]: Segment): boolean =>
  side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0;

export function problems(polygons: Polygons): string[] {
  const found = polygons.flatMap((rings, p) => [
    ...(rings.length > 1 ? [`polygon ${p}: holes are not supported`] : []),
    // Only the outer ring is checked, as anything with holes is already refused.
    ...ringProblems(rings[0] ?? []).map((reason) => `polygon ${p}: ${reason}`),
  ]);

  // ponytail: holes are unsupported; collinear overlap and nested parts are not detected.
  const minX = ([a, b]: Segment): number => Math.min(a[0], b[0]);
  const segments = polygons
    .flat()
    .flatMap((ring) => ring.slice(1).map((end, i): Segment => [ring[i], end]))
    .sort((a, b) => minX(a) - minX(b));
  for (let i = 0; i < segments.length; i++) {
    const maxX = Math.max(segments[i][0][0], segments[i][1][0]);
    for (let j = i + 1; j < segments.length && minX(segments[j]) <= maxX; j++)
      if (cross(segments[i], segments[j])) return [...found, `segments cross near ${segments[j][0].join(' ')}`];
  }
  return found;
}

// Merges shapes that share edges exactly, by cancelling every edge walked in both directions.
export function dissolve(shapes: Polygons[]): Polygons {
  const edges = new Map<string, Segment>();
  for (const ring of shapes.flat(2))
    for (let i = 1; i < ring.length; i++) {
      const key = `${ring[i - 1]} ${ring[i]}`;
      if (edges.has(key)) throw new Error(`duplicate edge: ${key}`);
      edges.set(key, [ring[i - 1], ring[i]]);
    }

  const next = new Map<string, Position>();
  for (const [a, b] of edges.values()) {
    if (edges.has(`${b} ${a}`)) continue;
    if (next.has(`${a}`)) throw new Error(`more than one outgoing edge at ${a}`);
    next.set(`${a}`, b);
  }

  const merged: Polygons = [];
  while (next.size > 0) {
    const [first] = next.keys();
    const ring = [first.split(',').map(Number) as Position];
    let at = first;
    do {
      const to = next.get(at);
      if (!to) throw new Error(`broken ring at ${at}`);
      next.delete(at);
      ring.push(to);
      at = `${to}`;
    } while (at !== first);
    if (area(ring) <= 0) throw new Error(`clockwise or empty ring (a hole) at ${first}`);
    merged.push([ring]);
  }
  return merged;
}
