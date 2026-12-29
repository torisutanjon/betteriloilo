import { readPublic } from '../../../../pipeline/export.ts';
import { dataDir } from '../../../../pipeline/store.ts';

export async function GET(_: Request, { params }: { params: Promise<{ path: string[] }> }): Promise<Response> {
  const file = readPublic(dataDir, ['public', ...(await params).path].join('/'));
  if (!file) return new Response(null, { status: 404 });
  return new Response(new Uint8Array(file.body), { headers: { 'content-type': file.mime, 'cache-control': 'no-store' } });
}
