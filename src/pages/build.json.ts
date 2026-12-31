import { execFileSync } from 'node:child_process';
import type { APIRoute } from 'astro';
import { releases } from '../lib/site';

/**
 * The commit and the releases the live pages were built from. The scheduled run of .github/workflows/deploy.yml reads
 * this from libredb.org and builds the same commit again once Studio has a newer release.
 */
export const GET: APIRoute = () => {
  const commit = execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
  return Response.json({ commit, releases });
};
