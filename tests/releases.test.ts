import { afterEach, describe, expect, it, spyOn } from 'bun:test';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseHTML } from 'linkedom';
import config from '../site.config.json' with { type: 'json' };
import { latestReleases } from '../src/lib/releases.mjs';

/**
 * The site named Studio 1.2.0 while 2.9.0 was out, Platform 1.0.1 while 1.4.0 was and Database 0.2.2 while 0.5.0 was:
 * all three were typed in by hand.
 * They are read from GitHub now, and these tests hold the reading, what the pages do with it, and the daily run that
 * puts a new number on the live pages.
 */
const GITHUB = 'https://github.com/libredb';
const STUDIO = 'libredb-studio/releases/tag/2.9.0';
const PLATFORM = 'libredb-platform/releases/tag/installer-v1.4.0';
const DATABASE = 'libredb-database/releases/tag/v0.5.0';

let fetched: ReturnType<typeof spyOn> | undefined;
afterEach(() => fetched?.mockRestore());

/** Answers each request with the next page in `leadsTo`, as `/releases/latest` does; `null` is no answer at all. */
function github(leadsTo: Record<string, (string | null)[]>) {
  fetched = spyOn(globalThis, 'fetch').mockImplementation((async (address: string) => {
    const repo = /^https:\/\/github\.com\/libredb\/([^/]+)\/releases\/latest$/.exec(address)?.[1] ?? '';
    const page = leadsTo[repo]?.shift() ?? null;
    if (page === null) throw new TypeError('fetch failed');
    return { ok: true, url: `${GITHUB}/${page}` };
  }) as unknown as typeof fetch);
}

describe('the newest release of each product', () => {
  it('is the version its latest release on GitHub names', async () => {
    github({ 'libredb-studio': [STUDIO], 'libredb-platform': [PLATFORM], 'libredb-database': [DATABASE] });
    expect(await latestReleases({ required: true })).toEqual({ studio: '2.9.0', platform: '1.4.0', database: '0.5.0' });
  });

  it.each([
    ['a chart release', 'libredb-studio/releases/tag/libredb-studio-0.1.152'],
    ['an extension release', 'libredb-studio/releases/tag/vscode-extension-0.4.0'],
    ['a prerelease', 'libredb-studio/releases/tag/3.0.0-rc.1'],
    ['a repository with no release', 'libredb-studio/releases'],
  ])('is not taken from %s', async (_what, page) => {
    github({ 'libredb-studio': [page, page, page], 'libredb-platform': [PLATFORM], 'libredb-database': [DATABASE] });
    await expect(latestReleases({ required: true })).rejects.toThrow(`${GITHUB}/${page}`);
  });

  it('is asked for again when GitHub does not answer once', async () => {
    github({ 'libredb-studio': [null, STUDIO], 'libredb-platform': [PLATFORM], 'libredb-database': [DATABASE] });
    expect((await latestReleases({ required: true })).studio).toBe('2.9.0');
  });

  it('ends a build that needs it, and lets a laptop without a network go on with a number no release has', async () => {
    const warned = spyOn(console, 'warn').mockImplementation(() => {});
    github({});
    await expect(latestReleases({ required: true })).rejects.toThrow('libredb-studio');
    expect(await latestReleases({ required: false })).toEqual({
      studio: '0.0.0',
      platform: '0.0.0',
      database: '0.0.0',
    });
    expect(warned).toHaveBeenCalled();
    warned.mockRestore();
  });
});

describe('the pages name the releases the build read', () => {
  const built = JSON.parse(readFileSync('dist/build.json', 'utf8')) as {
    commit: string;
    releases: { studio: string; platform: string; database: string };
  };
  const page = (path: string) => parseHTML(readFileSync(`dist/${path}`, 'utf8')).document;
  /** The `softwareVersion` a page's structured data gives the product called `name`. */
  const stated = (path: string, name: string) =>
    [...page(path).querySelectorAll('script[type="application/ld+json"]')]
      .flatMap((s) => {
        const data = JSON.parse(s.textContent ?? '');
        return data['@graph'] ?? [data].flat();
      })
      .find((node: { name?: string; softwareVersion?: string }) => node.name === name && node.softwareVersion)
      ?.softwareVersion;

  it('records the commit and the releases it was built from', () => {
    expect(built.commit).toMatch(/^[0-9a-f]{40}$/);
    expect(built.releases.studio).toMatch(/^\d+\.\d+\.\d+$/);
    expect(built.releases.platform).toMatch(/^\d+\.\d+\.\d+$/);
    expect(built.releases.database).toMatch(/^\d+\.\d+\.\d+$/);
  });

  it('puts them on every surface that names a version', () => {
    const { studio, platform, database } = built.releases;
    expect(page('index.html').querySelector('.hero__badge')?.textContent).toContain(`v${studio}`);
    for (const path of ['index.html', 'deploy/index.html', '404.html'])
      expect(page(path).querySelector('.ftr__version')?.textContent, path).toBe(`◆ studio ${studio}`);
    expect(stated('index.html', config.name)).toBe(studio);
    expect(stated('platform/index.html', 'LibreDB Platform')).toBe(platform);
    expect(stated('libredb-database/index.html', 'LibreDB')).toBe(database);
    expect(page('libredb-database/index.html').querySelector('.db__status')?.textContent).toEndWith(` · v${database}`);
    expect(readFileSync('dist/llms-full.txt', 'utf8')).toContain(`- Current version: ${studio}\n`);
  });

  it('has no other place to take one from', () => {
    expect(config).not.toHaveProperty('version');
    expect(readFileSync('src/pages/platform.astro', 'utf8')).not.toMatch(/softwareVersion: '/);
    expect(readFileSync('src/data/libredb-database.ts', 'utf8')).not.toMatch(/version: '/);
  });
});

/**
 * scripts/deploy-source.mjs, run as deploy.yml runs it, with the network planted: it must never hand the scheduled run
 * anything but the commit that is live, or a merge would reach libredb.org without a release.
 */
describe('the commit a production deploy builds', () => {
  const SCRIPT = join(import.meta.dir, '../scripts/deploy-source.mjs');
  const HEAD = spawnSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).stdout.trim();

  /** What the script prints for a run started by `event`, when libredb.org answers /build.json with `live`. */
  function choose(event: string, live: { status: number; body?: unknown } = { status: 500 }) {
    const planted = `globalThis.fetch = async (address) => {
      if (address === '${config.url}/build.json') return new Response(${JSON.stringify(JSON.stringify(live.body ?? ''))}, { status: ${live.status} });
      if (address.includes('/libredb-studio/')) return { ok: true, url: '${GITHUB}/${STUDIO}' };
      if (address.includes('/libredb-platform/')) return { ok: true, url: '${GITHUB}/${PLATFORM}' };
      if (address.includes('/libredb-database/')) return { ok: true, url: '${GITHUB}/${DATABASE}' };
      throw new TypeError('fetch failed: ' + address);
    };`;
    const { status, stdout, stderr } = spawnSync(
      'node',
      ['--import', `data:text/javascript,${encodeURIComponent(planted)}`, SCRIPT],
      { encoding: 'utf8', env: { ...process.env, GITHUB_EVENT_NAME: event, GITHUB_SHA: 'f'.repeat(40) } },
    );
    return { status, stdout, stderr };
  }
  const live = (studio: string, commit = HEAD) => ({
    status: 200,
    body: { commit, releases: { studio, platform: '1.4.0' } },
  });

  it.each(['release', 'workflow_dispatch'])('is the one a %s names', (event) => {
    expect(choose(event)).toMatchObject({ status: 0, stdout: `commit=${'f'.repeat(40)}\n` });
  });

  it('is the live one on the schedule, once Studio has a release the live pages do not name', () => {
    expect(choose('schedule', live('2.8.0'))).toMatchObject({ status: 0, stdout: `commit=${HEAD}\n` });
  });

  it('is none on the schedule while the live pages name the newest Studio', () => {
    expect(choose('schedule', live('2.9.0'))).toMatchObject({ status: 0, stdout: '' });
  });

  it('is none on the schedule while the live pages are older than build.json', () => {
    expect(choose('schedule', { status: 404 })).toMatchObject({ status: 0, stdout: '' });
  });

  it.each([
    ['the site does not answer', { status: 500 }],
    ['the live commit is not in the history of main', live('2.8.0', '0'.repeat(40))],
    ['the record names no commit', live('2.8.0', 'main')],
  ])('ends the scheduled run when %s', (_why, answer) => {
    const { status, stdout } = choose('schedule', answer);
    expect(status).not.toBe(0);
    expect(stdout).toBe('');
  });

  it('is the commit deploy.yml checks out', () => {
    const workflow = readFileSync('.github/workflows/deploy.yml', 'utf8');
    const build = workflow.slice(workflow.indexOf('\n  build:'), workflow.indexOf('\n  deploy:'));
    expect(workflow).toContain('run: node scripts/deploy-source.mjs >> "$GITHUB_OUTPUT"');
    expect(build).toContain("if: needs.source.outputs.commit != ''");
    expect(build).toContain('ref: ${{ needs.source.outputs.commit }}');
  });
});
