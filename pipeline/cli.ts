import { resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { ingest } from './run.ts';
import { adapters, allow, scheduled } from './sources.ts';
import { dataDir, readChecks, rollback } from './store.ts';

const dir = resolve(dataDir);
const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: { accept: { type: 'string' }, scheduled: { type: 'boolean' } },
});
const [command] = positionals;

if (command === 'ingest' && positionals.length === 1) {
  const due = values.scheduled ? scheduled(adapters, readChecks(dir), new Date(), values.accept) : adapters;
  const report = await ingest({ dir, adapters: due, registry: adapters, net: { allow }, accept: values.accept });
  console.log(JSON.stringify(report, null, 2));
  if (report.results.some((r) => r.status === 'failed' || r.status === 'quarantined')) process.exitCode = 1;
} else if (command === 'rollback' && positionals.length === 1 && values.accept === undefined && !values.scheduled) {
  console.log(rollback(dir));
} else {
  console.error('usage: node pipeline/cli.ts ingest [--scheduled] [--accept <sha256>] | rollback');
  process.exitCode = 1;
}
