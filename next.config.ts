import type { NextConfig } from 'next';

const base: NextConfig = { trailingSlash: true, agentRules: false };

// In dev only, route.dev.ts files are routes: a build never sees them, so they cannot reach the export.
export default function config(phase: string): NextConfig {
  return phase === 'phase-development-server'
    ? { ...base, pageExtensions: ['dev.ts', 'tsx', 'ts'] }
    : { ...base, output: 'export' };
}
