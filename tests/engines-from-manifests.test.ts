import { afterAll, describe, expect, it } from 'bun:test';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

/**
 * scripts/engines-from-manifests.mjs over planted packages. The script is run as it is by hand, in
 * a directory of its own, since what it must do with a wrong manifest is end before it writes.
 */
const SCRIPT = join(import.meta.dir, '../scripts/engines-from-manifests.mjs');
const OUT = 'src/data/engines.generated.json';
const made: string[] = [];
afterAll(() => {
  for (const directory of made) rmSync(directory, { recursive: true, force: true });
});

/** A git hook sets GIT_DIR and its like, which would turn the planted repository into this one. */
const env = Object.fromEntries(Object.entries(process.env).filter(([name]) => !name.startsWith('GIT_')));

interface Planted {
  engine?: object;
  products?: string[];
}

function run(packages: Record<string, Planted>) {
  const root = mkdtempSync(join(tmpdir(), 'engines-'));
  made.push(root);
  const write = (path: string, text: string) => {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), text);
  };
  write('distribution/bundled-review.json', '{}');
  mkdirSync(join(root, 'src/data'), { recursive: true });
  mkdirSync(join(root, 'public/engines'), { recursive: true });
  for (const [id, { engine, products = [] }] of Object.entries(packages)) {
    const name = `@libredb/provider-${id}`;
    write(`providers/${id}/docs/${id}.md`, `# ${id}\n`);
    write(`providers/${id}/package.json`, JSON.stringify({ name, description: 'No summary.' }));
    write(
      `providers/${id}/libredb-provider.json`,
      JSON.stringify({
        engines: [
          {
            id,
            displayName: `The ${id}`,
            location: 'external',
            connection: { sshTunnel: { offered: true } },
            sqlText: { readsSqlText: true },
            policy: { writeReach: 'open' },
            facets: {},
            editor: {},
            mcp: {},
            presentation: { icon: { shapes: [{ path: { d: 'M0 0' } }] } },
            ...engine,
          },
        ],
        calls: { console: {} },
        compatibility: products.map((product) => ({ engine: id, product, versions: { kind: 'list', list: ['1.0'] } })),
      }),
    );
  }
  const git = (...args: string[]) => execFileSync('git', ['-C', root, ...args], { env, stdio: 'pipe' });
  git('init', '-q');
  git('add', '.');
  git('-c', 'user.name=test', '-c', 'user.email=test@example.com', 'commit', '-qm', 'planted', '--no-verify');
  const { status, stderr } = spawnSync(
    'node',
    [SCRIPT, '--plugins', root, '--studio', root, '--ref', 'HEAD', '--studio-ref', 'HEAD'],
    { cwd: root, env, encoding: 'utf8' },
  );
  const written = () => JSON.parse(readFileSync(join(root, OUT), 'utf8')) as { engines: { name: string }[] };
  return { status, stderr, written };
}

describe('the script that writes the engines', () => {
  it('writes the engines of sound packages', () => {
    const { status, stderr, written } = run({ numbat: {}, quokka: { products: ['The quokka', 'Wombat'] } });
    expect(stderr).toBe('');
    expect(status).toBe(0);
    expect(written().engines.map((e) => e.name)).toEqual(['The numbat', 'The quokka']);
  });

  const stops: [what: string, packages: Record<string, Planted>, sentence: string][] = [
    [
      'an engine without a name',
      { quokka: { engine: { displayName: undefined } } },
      '@libredb/provider-quokka: quokka: its manifest states no displayName',
    ],
    [
      'an engine without a location',
      { quokka: { engine: { location: undefined } } },
      '@libredb/provider-quokka: quokka: its manifest states no location',
    ],
    [
      'an engine without a write reach',
      { quokka: { engine: { policy: {} } } },
      '@libredb/provider-quokka: quokka: its manifest states no writeReach',
    ],
    [
      'markup in the name of an engine',
      { quokka: { engine: { displayName: 'Quokka <b>' } } },
      '@libredb/provider-quokka: quokka: the name Quokka <b> holds markup',
    ],
    [
      'markup in the name of a product',
      { quokka: { products: ['<script>'] } },
      '@libredb/provider-quokka: quokka: the name <script> holds markup',
    ],
    [
      'a product stated by two packages',
      { numbat: { products: ['Wombat'] }, quokka: { products: ['Wombat'] } },
      'Wombat is stated by @libredb/provider-numbat and by @libredb/provider-quokka',
    ],
    [
      'a product that is the engine of another package',
      { numbat: { products: ['The quokka'] }, quokka: {} },
      'The quokka is stated by @libredb/provider-numbat and by @libredb/provider-quokka',
    ],
  ];
  it.each(stops)('ends on %s, naming the package, and writes nothing', (_what, packages, sentence) => {
    const { status, stderr, written } = run(packages);
    expect(stderr).toContain(sentence);
    expect(status).not.toBe(0);
    expect(written).toThrow();
  });
});
