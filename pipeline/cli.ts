import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { ingest } from './run.ts';
import { adapters, allow } from './sources.ts';
import { rollback } from './store.ts';

const dir = fileURLToPath(new URL('../data', import.meta.url));
const { values, positionals } = parseArgs({ allowPositionals: true, options: { accept: { type: 'string' } } });
const [command] = positionals;

if (command === 'ingest' && positionals.length === 1) {
  const report = await ingest({ dir, adapters, net: { allow }, accept: values.accept });
  console.log(JSON.stringify(report, null, 2));
  if (report.results.some((r) => r.status === 'failed' || r.status === 'quarantined')) process.exitCode = 1;
} else if (command === 'rollback' && positionals.length === 1 && values.accept === undefined) {
  console.log(rollback(dir));
} else {
  console.error('usage: node pipeline/cli.ts ingest [--accept <sha256>] | rollback');
  process.exitCode = 1;
}
