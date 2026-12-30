import { afterAll, describe, expect, it } from 'bun:test';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import type generated from '../src/data/engines.generated.json';

/**
 * scripts/engines-from-manifests.mjs over planted packages and a planted catalog. The script is run as it is by hand, in
 * a directory of its own, since what it must do with a wrong package is end before it writes.
 */
const SCRIPT = join(import.meta.dir, '../scripts/engines-from-manifests.mjs');
const OUT = 'src/data/engines.generated.json';
const CATALOG = 'node_modules/@libredb/provider-catalog';
const made: string[] = [];
afterAll(() => {
  for (const directory of made) rmSync(directory, { recursive: true, force: true });
});

/** A git hook sets GIT_DIR and its like, which would turn the planted repository into this one. */
const env = Object.fromEntries(Object.entries(process.env).filter(([name]) => !name.startsWith('GIT_')));

interface Planted {
  /** the id of its row in products.json, where that is not its engine id */
  row?: string;
  engine?: object;
  /** the version products.json names, where no tag was made for it */
  version?: string;
  /** false where Studio's reviewed grants do not hold the engine */
  reviewed?: boolean;
}

function run(packages: Record<string, Planted>) {
  const root = mkdtempSync(join(tmpdir(), 'engines-'));
  made.push(root);
  const write = (path: string, text: string) => {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), text);
  };
  const git = (...args: string[]) => execFileSync('git', ['-C', root, ...args], { env, stdio: 'pipe' });
  const commit = (message: string) => {
    git('add', 'providers', 'distribution');
    git('-c', 'user.name=test', '-c', 'user.email=test@example.com', 'commit', '-qm', message, '--no-verify');
  };
  const ids = Object.keys(packages);
  const manifest = (id: string, port: number) =>
    write(
      `providers/${id}/libredb-provider.json`,
      JSON.stringify({
        engines: [
          {
            id,
            connection: { sshTunnel: { offered: true }, defaults: { port } },
            sqlText: { readsSqlText: true },
            policy: { writeReach: 'open' },
            facets: {},
            editor: {},
            mcp: {},
            ...packages[id]!.engine,
          },
        ],
        calls: { console: {} },
      }),
    );

  mkdirSync(join(root, 'src/data'), { recursive: true });
  write('public/engines/gone.svg', '<svg/>');
  write(
    'distribution/bundled-review.json',
    JSON.stringify(
      Object.fromEntries(
        ids.map((id) => [`@libredb/provider-${id}`, packages[id]!.reviewed === false ? {} : { [id]: { grants: {} } }]),
      ),
    ),
  );
  for (const id of ids) {
    write(`providers/${id}/docs/${id}.md`, `# ${id}\n`);
    write(
      `providers/${id}/package.json`,
      JSON.stringify({ name: `@libredb/provider-${id}`, description: 'No summary.' }),
    );
    manifest(id, 1);
    write(`${CATALOG}/logos/${packages[id]!.row ?? id}.svg`, `<svg><title>${id}</title></svg>`);
  }
  write(`${CATALOG}/package.json`, JSON.stringify({ version: '1.2.0' }));
  write(
    `${CATALOG}/products.json`,
    JSON.stringify({
      schema: 'libredb.provider-products/1',
      products: ids.map((id) => ({
        id: packages[id]!.row ?? id,
        name: `The ${id}`,
        kind: 'engine',
        engine: id,
        category: 'SQL',
        package: `@libredb/provider-${id}`,
        version: packages[id]!.version ?? '0.1.0',
        location: 'external',
        tested: ['1.0'],
        logo: `https://example.com/logos/${packages[id]!.row ?? id}.svg`,
      })),
    }),
  );
  git('init', '-q');
  commit('published');
  for (const id of ids) git('tag', `@libredb/provider-${id}@0.1.0`);
  for (const id of ids) manifest(id, 2);
  commit('not published yet');

  const { status, stderr } = spawnSync('node', [SCRIPT, '--plugins', root, '--studio', root, '--studio-ref', 'HEAD'], {
    cwd: root,
    env,
    encoding: 'utf8',
  });
  const written = () => JSON.parse(readFileSync(join(root, OUT), 'utf8')) as typeof generated;
  const marks = () => readdirSync(join(root, 'public/engines')).sort();
  const mark = (file: string) => readFileSync(join(root, 'public/engines', file), 'utf8');
  return { root, status, stderr, written, marks, mark };
}

describe('the script that writes the engines', () => {
  it('writes the facts of the version products.json names, not those of a later commit', () => {
    const { status, stderr, written } = run({ numbat: {}, quokka: {} });
    expect(stderr).toBe('');
    expect(status).toBe(0);
    expect(written().engines.map((e) => [e.typeId, e.port])).toEqual([
      ['numbat', 1],
      ['quokka', 1],
    ]);
    expect(written().sources['@libredb/provider-catalog'].version).toBe('1.2.0');
  });

  it('repeats nothing that products.json holds', () => {
    const [facts] = run({ quokka: {} }).written().engines;
    for (const field of ['name', 'category', 'package', 'version', 'location', 'products', 'tested', 'logo']) {
      expect(facts).not.toHaveProperty(field);
    }
  });

  it('copies the mark of each engine under the id of the site, and removes the mark of an engine that is gone', () => {
    const { marks, mark } = run({ postgres: {}, quokka: {} });
    expect(marks()).toEqual(['postgresql.svg', 'quokka.svg']);
    expect(mark('postgresql.svg')).toBe('<svg><title>postgres</title></svg>');
  });

  it('takes the engine from the engine of a row and not from its id', () => {
    const { stderr, written, marks, mark } = run({ quokka: { row: 'the-quokka' } });
    expect(stderr).toBe('');
    expect(written().engines.map((e) => [e.typeId, e.document])).toEqual([
      ['quokka', 'providers/quokka/docs/quokka.md'],
    ]);
    expect(marks()).toEqual(['quokka.svg']);
    expect(mark('quokka.svg')).toContain('quokka');
  });

  const stops: [what: string, packages: Record<string, Planted>, sentence: string][] = [
    [
      'an engine without a write reach',
      { quokka: { engine: { policy: {} } } },
      '@libredb/provider-quokka: quokka: its manifest states no writeReach',
    ],
    [
      'an engine its manifest does not declare',
      { quokka: { engine: { id: 'wombat' } } },
      '@libredb/provider-quokka: quokka: its manifest declares no such engine',
    ],
    [
      'an engine Studio does not ship',
      { numbat: {}, quokka: { reviewed: false } },
      "@libredb/provider-quokka: quokka: Studio's distribution/bundled-review.json does not hold it, so Studio does not ship it: wait until Studio bundles it, or name the branch that does with --studio-ref",
    ],
    [
      'a version without a tag',
      { quokka: { version: '0.2.0' } },
      'has no tag @libredb/provider-quokka@0.2.0: run git -C',
    ],
  ];
  it.each(stops)('ends on %s, naming it, and writes nothing', (_what, packages, sentence) => {
    const { status, stderr, written, marks } = run(packages);
    expect(stderr).toContain(sentence);
    expect(status).not.toBe(0);
    expect(written).toThrow();
    expect(marks()).toEqual(['gone.svg']);
  });

  it('says how to fetch the tags', () => {
    const { root, stderr } = run({ quokka: { version: '0.2.0' } });
    expect(stderr).toContain(`run git -C ${root} fetch --tags origin`);
  });
});
