/**
 * Writes src/data/engines.generated.json, and the mark of every engine that has no
 * file under public/engines/ yet, from the provider packages of libredb-studio-plugins.
 *
 *   node scripts/engines-from-manifests.mjs --plugins ../libredb-studio-plugins \
 *     --studio ../libredb-studio [--ref origin/main] [--studio-ref origin/main] \
 *     [--also <package directory>=<ref>]...
 *
 * What an engine is called, its port, its limits and the products it was tried with are
 * what its package's libredb-provider.json declares. What agent mode and MCP clients may
 * do is not the package's to say: Studio grants it, so it is read from Studio's reviewed
 * grants, distribution/bundled-review.json. Both repositories are read with `git show`
 * at a commit the output names, never from a working tree.
 *
 * `--also` reads one package from another ref, for a package that is not on main yet.
 *
 * A mark is the icon the manifest carries, the one Studio shows for the engine, drawn in
 * the same slate as the generic marks beside it. An existing file is never overwritten.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, writeFileSync } from 'node:fs';
import prettier from 'prettier';

const OUT = 'src/data/engines.generated.json';
const MARKS = 'public/engines';
const STROKE = '#334155';

const options = { ref: 'origin/main', 'studio-ref': 'origin/main', also: new Map() };
for (let i = 2; i < process.argv.length; i += 2) {
  const name = process.argv[i].replace(/^--/, '');
  const value = process.argv[i + 1];
  if (value === undefined) throw new Error(`--${name} needs a value`);
  if (name === 'also') options.also.set(...value.split('='));
  else if (['plugins', 'studio', 'ref', 'studio-ref'].includes(name)) options[name] = value;
  else throw new Error(`unknown option --${name}`);
}
if (!options.plugins || !options.studio) throw new Error('--plugins and --studio name the two checkouts');

const git = (repo, ...args) => execFileSync('git', ['-C', repo, ...args], { encoding: 'utf8', maxBuffer: 1 << 28 });
const commit = (repo, ref) => git(repo, 'rev-parse', `${ref}^{commit}`).trim();
const show = (repo, ref, path) => git(repo, 'show', `${ref}:${path}`);
const directories = (ref) =>
  git(options.plugins, 'ls-tree', '--name-only', ref, 'providers/')
    .split('\n')
    .filter(Boolean)
    .map((path) => path.slice('providers/'.length));

const main = commit(options.plugins, options.ref);
const also = new Map([...options.also].map(([name, ref]) => [name, commit(options.plugins, ref)]));
const studio = commit(options.studio, options['studio-ref']);
const review = JSON.parse(show(options.studio, studio, 'distribution/bundled-review.json'));

/** A field the site cannot do without: left out of the file, it would change a count or a limit in silence. */
function stated(value, field, label) {
  if (typeof value !== 'string' || value === '') throw new Error(`${label}: its manifest states no ${field}`);
  return value;
}

function plainName(name, label) {
  if (/[<>]/.test(name)) throw new Error(`${label}: the name ${name} holds markup`);
  return name;
}

/** Ends the run where two engines state one product, which every count would then hold twice. */
function eachProductOnce(engines) {
  const owner = new Map();
  for (const engine of engines) {
    for (const name of new Set([engine.name, ...engine.products.map((p) => p.product)])) {
      if (owner.has(name)) throw new Error(`${name} is stated by ${owner.get(name)} and by ${engine.package}`);
      owner.set(name, engine.package);
    }
  }
  return engines;
}

/** "The Oracle Database provider of LibreDB Studio: SQL and ..." -> "SQL and ..." */
function summary(description, label) {
  const text = /^.*? provider of LibreDB Studio[^:]*: (.+)$/s.exec(description)?.[1] ?? null;
  if (text === null) return null;
  if (/[<>]/.test(text)) throw new Error(`${label}: the description holds markup`);
  return `${text[0].toUpperCase()}${text.slice(1)}`.replace(/([^.])$/, '$1.');
}

function versions(row) {
  const v = row.versions;
  if (v.kind === 'list') return v.list;
  if (v.kind === 'range') return [`${v.from} to ${v.to}`];
  if (v.kind === 'service') return [`hosted service, measured ${v.measured}`];
  throw new Error(`${row.product}: unknown versions kind ${v.kind}`);
}

const attribute = (value) => String(value).replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;');

/** An engine's icon as a file: only the shapes and attributes the manifest schema has. */
function mark(engine) {
  const allowed = {
    path: ['d', 'fill', 'stroke'],
    circle: ['cx', 'cy', 'r', 'fill', 'stroke'],
    ellipse: ['cx', 'cy', 'rx', 'ry'],
    rect: ['x', 'y', 'width', 'height', 'rx'],
    polyline: ['points'],
  };
  const shapes = engine.icon.map((shape) => {
    const [[tag, attributes]] = Object.entries(shape);
    const written = Object.entries(attributes).map(([name, value]) => {
      if (!allowed[tag]?.includes(name)) throw new Error(`${engine.typeId}: unexpected ${tag}.${name} in the icon`);
      return `${name}="${attribute(value === 'currentColor' ? STROKE : value)}"`;
    });
    return `<${tag} ${written.join(' ')}/>`;
  });
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="${STROKE}" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><title>${attribute(engine.name)} (generic mark)</title>${shapes.join('')}</svg>\n`;
}

/** The ways a package's document says that it was not run against the vendor's own service. */
const NOT_RUN = [
  /This package has not been run against (.+?) yet\./,
  /and not against (AWS) yet/,
  /was not tried against (AWS)\./,
  /has not run against (Google's hosted Firestore)\./,
  /(SAP HANA Cloud) is not measured\./,
];

/**
 * The hosted services and paid editions a document names as not measured, beside the server its
 * package was run on. Each is written as the document writes it, and a document that no longer
 * does ends the run: the card then has a sentence to lose, or another to gain.
 */
const NOT_MEASURED = {
  chromadb: ['Chroma Cloud'],
  consul: ['Consul Enterprise', 'a hosted Consul'],
  couchdb: ['IBM Cloudant'],
  dremio: ['Dremio Enterprise'],
  greptimedb: ['GreptimeCloud'],
  harper: ["Harper's cloud"],
  hbase: ['the hosted HBase of a cloud'],
  hive: ['hosted services such as EMR, Dataproc and CDP'],
  impala: ['hosted services such as CDP'],
  iotdb: ['TimechoDB'],
  meilisearch: ['Meilisearch Cloud'],
  nats: ['Synadia Cloud'],
  pulsar: ['hosted services'],
  questdb: ['QuestDB Enterprise', 'QuestDB Cloud'],
  surrealdb: ['SurrealDB Cloud'],
  tdengine: ['the Enterprise edition', 'TDengine Cloud'],
  thethingsstack: ['The Things Stack Cloud', 'The Things Network'],
  timeplus: ['Timeplus Enterprise'],
};

/** A line that says what was not measured and names a service or an edition. */
const NAMES_A_SERVICE =
  /^Not (?:measured|run): .*\b(?:Cloud|GreptimeCloud|cloud|Enterprise|[Hh]osted|Cloudant|TimechoDB)\b/m;

function notMeasured(engine, text, notRunAgainst, label) {
  const named = NOT_MEASURED[engine] ?? [];
  const said = text.split('\n').filter((line) => /\bnot (?:measured|run|tried)\b/i.test(line));
  for (const words of named) {
    if (!said.some((line) => line.includes(words)))
      throw new Error(`${label}: its document no longer names ${words} as not measured`);
  }
  if (named.length === 0 && notRunAgainst === null && NAMES_A_SERVICE.test(text)) {
    throw new Error(`${label}: its document names a service that was not measured; add it to NOT_MEASURED`);
  }
  return named;
}

const PANELS = ['overview', 'performance', 'slowQueries', 'activeSessions', 'tables', 'indexes', 'storage'];
/** The site's file name where it differs from the type id, as in engines.ts. */
const MARK_NAME = { postgres: 'postgresql', mssql: 'sqlserver' };

/**
 * Every engine of every package as one plain list: the engine's id and name, its package,
 * where it runs, its port, the products with the versions they were tried at, what it can
 * do and its icon. This is the only function that knows where the facts are kept;
 * everything below works from the list it answers.
 */
function readEngines() {
  const names = [...new Set([...directories(main), ...also.keys()])].sort();
  return eachProductOnce(names.flatMap(readPackage));
}

function readPackage(name) {
  const at = also.get(name) ?? main;
  const directory = `providers/${name}`;
  const manifest = JSON.parse(show(options.plugins, at, `${directory}/libredb-provider.json`));
  const pkg = JSON.parse(show(options.plugins, at, `${directory}/package.json`));
  return manifest.engines.map((engine) => {
    const label = `${pkg.name}: ${engine.id}`;
    const document = `${directory}/docs/${engine.id}.md`;
    const text = show(options.plugins, at, document);
    const grants = review[pkg.name]?.[engine.id]?.grants;
    if (!grants && (engine.agent || engine.mcp.exposable)) {
      throw new Error(`${label}: claims agent mode or MCP, and Studio has no reviewed grant for it`);
    }
    const { console: calls, objects } = manifest.calls;
    const monitoring = engine.facets.monitoring ?? {};
    const rows = manifest.compatibility.filter((row) => row.engine === engine.id);
    const products = new Map();
    for (const row of rows) {
      const product = plainName(stated(row.product, 'product', label), label);
      products.set(product, [...(products.get(product) ?? []), ...versions(row)]);
    }
    const notRunAgainst = NOT_RUN.map((said) => said.exec(text)?.[1]).find(Boolean) ?? null;
    return {
      typeId: engine.id,
      name: plainName(stated(engine.displayName, 'displayName', label), label),
      package: pkg.name,
      document,
      summary: manifest.engines.length === 1 ? summary(pkg.description, label) : null,
      location: stated(engine.location, 'location', label),
      port: engine.connection.defaults?.port ?? null,
      readsSql: engine.sqlText.readsSqlText,
      writeReach: stated(engine.policy.writeReach, 'writeReach', label),
      cancel: calls.cancel === 'offered',
      transaction: calls.transaction === 'offered',
      browse: objects?.tree === 'offered' || objects?.keyScan === 'offered',
      plan: Boolean(engine.editor.explainFormat),
      rowEdit: engine.sqlWriting?.forms?.inlineRowEdit === 'offered',
      panels:
        manifest.calls.monitoring?.panel === 'offered' ? PANELS.filter((panel) => monitoring[panel] === 'offered') : [],
      sshTunnel: engine.connection.sshTunnel.offered,
      agentMode: grants?.agentExecution === true,
      mcp: grants?.exposable === true ? (grants.statementRead === true ? 'statements' : 'schema') : 'none',
      notRunAgainst,
      notMeasured: notMeasured(engine.id, text, notRunAgainst, label),
      products: [...products].map(([product, tried]) => ({ product, versions: tried })),
      icon: engine.presentation.icon.shapes,
    };
  });
}

const list = readEngines();
for (const engine of list) {
  const file = `${MARKS}/${MARK_NAME[engine.typeId] ?? engine.typeId}.svg`;
  if (!existsSync(file)) {
    writeFileSync(file, mark(engine));
    console.log(`wrote ${file}`);
  }
}

const output = {
  note: 'Written by scripts/engines-from-manifests.mjs: edit a provider manifest, never this file.',
  sources: {
    'libredb/libredb-studio-plugins': { commit: main, ...(also.size > 0 && { also: Object.fromEntries(also) }) },
    'libredb/libredb-studio': { commit: studio },
  },
  engines: list.map(({ icon: _icon, ...facts }) => facts),
};
const config = await prettier.resolveConfig(OUT);
writeFileSync(OUT, await prettier.format(JSON.stringify(output), { ...config, parser: 'json' }));
console.log(`wrote ${OUT}: ${list.length} engines of ${new Set(list.map((e) => e.package)).size} packages`);
