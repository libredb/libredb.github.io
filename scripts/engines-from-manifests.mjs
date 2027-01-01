/**
 * Writes src/data/engines.generated.json and the marks under public/engines/.
 *
 *   bun run engines --plugins ../libredb-studio-plugins --studio ../libredb-studio \
 *     [--studio-ref origin/main]
 *
 * Which engines there are, and each one's name, category, package, version, tried products
 * and logo, is what products.json of the installed @libredb/provider-catalog says, and the
 * site reads that itself. This writes what products.json does not hold: an engine's port, its
 * limits and its document, from its package's libredb-provider.json, package.json and docs/ at
 * the tag of the version products.json names, so the facts are those of the published package.
 * What agent mode and MCP clients may do is not the package's to say: Studio grants it, so it
 * is read from Studio's reviewed grants, distribution/bundled-review.json, at a commit the
 * output names. Both repositories are read with `git show`, never from a working tree.
 *
 * A mark is the catalog's own file, copied under the id the site uses. Run this after every
 * update of @libredb/provider-catalog.
 */
import { execFileSync } from 'node:child_process';
import { copyFileSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { basename } from 'node:path';
import prettier from 'prettier';
import { markFile, readProducts } from '../src/lib/products.mjs';

const OUT = 'src/data/engines.generated.json';
const MARKS = 'public/engines';
const CATALOG = 'node_modules/@libredb/provider-catalog';

const options = { 'studio-ref': 'origin/main' };
for (let i = 2; i < process.argv.length; i += 2) {
  const name = process.argv[i].replace(/^--/, '');
  const value = process.argv[i + 1];
  if (value === undefined) throw new Error(`--${name} needs a value`);
  if (['plugins', 'studio', 'studio-ref'].includes(name)) options[name] = value;
  else throw new Error(`unknown option --${name}`);
}
if (!options.plugins || !options.studio) throw new Error('--plugins and --studio name the two checkouts');

const git = (repo, ...args) => execFileSync('git', ['-C', repo, ...args], { encoding: 'utf8', maxBuffer: 1 << 28 });
const show = (repo, ref, path) => git(repo, 'show', `${ref}:${path}`);
const studio = git(options.studio, 'rev-parse', `${options['studio-ref']}^{commit}`).trim();
const tags = new Set(git(options.plugins, 'tag').split('\n'));
const review = JSON.parse(show(options.studio, studio, 'distribution/bundled-review.json'));

/** A field the site cannot do without: left out of the file, it would change a count or a limit in silence. */
function stated(value, field, label) {
  if (typeof value !== 'string' || value === '') throw new Error(`${label}: its manifest states no ${field}`);
  return value;
}

/** "The Oracle Database provider of LibreDB Studio: SQL and ..." -> "SQL and ..." */
function summary(description, label) {
  const text = /^.*? provider of LibreDB Studio[^:]*: (.+)$/s.exec(description)?.[1] ?? null;
  if (text === null) return null;
  if (/[<>]/.test(text)) throw new Error(`${label}: the description holds markup`);
  return `${text[0].toUpperCase()}${text.slice(1)}`.replace(/([^.])$/, '$1.');
}

/** The ways a package's document says that it was not run against the vendor's own service. */
const NOT_RUN = [
  /This package has not been run against (.+?) yet\./,
  /and not against (AWS) yet/,
  /was not tried against (AWS)\./,
  /has not run against (Google's hosted Firestore)\./,
  /(SAP HANA Cloud) is not measured\./,
  /an account in (Azure) has not been measured/,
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
  graylog: ['Graylog Enterprise', 'Graylog Cloud'],
  greptimedb: ['GreptimeCloud'],
  harper: ["Harper's cloud"],
  hbase: ['the hosted HBase of a cloud'],
  hive: ['hosted services such as EMR, Dataproc and CDP'],
  iceberg: ['AWS Glue', 'Amazon S3 Tables', 'Databricks', 'Snowflake Open Catalog', 'Cloudflare R2'],
  impala: ['hosted services such as CDP'],
  iotdb: ['TimechoDB'],
  ldap: ["Microsoft's Active Directory"],
  loki: ['Grafana Cloud'],
  meilisearch: ['Meilisearch Cloud'],
  nats: ['Synadia Cloud'],
  pulsar: ['hosted services'],
  questdb: ['QuestDB Enterprise', 'QuestDB Cloud'],
  surrealdb: ['SurrealDB Cloud'],
  tdengine: ['the Enterprise edition', 'TDengine Cloud'],
  thethingsstack: ['The Things Stack Cloud', 'The Things Network'],
  timeplus: ['Timeplus Enterprise'],
  typesense: ['Typesense Cloud'],
  victorialogs: ['a hosted VictoriaLogs'],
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

/** What the site says of one engine of products.json beside what that file says. */
function readFacts(row) {
  const id = row.engine;
  const label = `${row.package}: ${id}`;
  const tag = `${row.package}@${row.version}`;
  if (!tags.has(tag)) {
    throw new Error(`${options.plugins} has no tag ${tag}: run git -C ${options.plugins} fetch --tags origin`);
  }
  const read = (path) => show(options.plugins, `refs/tags/${tag}`, path);
  const directory = `providers/${row.package.replace('@libredb/provider-', '')}`;
  const manifest = JSON.parse(read(`${directory}/libredb-provider.json`));
  const engine = manifest.engines.find((e) => e.id === id);
  if (!engine) throw new Error(`${label}: its manifest declares no such engine`);
  const document = `${directory}/docs/${id}.md`;
  const text = read(document);
  const reviewed = review[row.package]?.[id];
  if (!reviewed) {
    throw new Error(
      `${label}: Studio's distribution/bundled-review.json does not hold it, so Studio does not ship it: wait until Studio bundles it, or name the branch that does with --studio-ref`,
    );
  }
  const { grants } = reviewed;
  if (!grants && (engine.agent || engine.mcp.exposable)) {
    throw new Error(`${label}: claims agent mode or MCP, and Studio has no reviewed grant for it`);
  }
  const { console: calls, objects } = manifest.calls;
  const monitoring = engine.facets.monitoring ?? {};
  const notRunAgainst = NOT_RUN.map((said) => said.exec(text)?.[1]).find(Boolean) ?? null;
  return {
    typeId: id,
    document,
    summary:
      manifest.engines.length === 1 ? summary(JSON.parse(read(`${directory}/package.json`)).description, label) : null,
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
    notMeasured: notMeasured(id, text, notRunAgainst, label),
  };
}

const installed = (file) => JSON.parse(readFileSync(`${CATALOG}/${file}`, 'utf8'));
const engines = readProducts(installed('products.json')).filter((row) => row.kind === 'engine');
const marks = new Map(engines.map((row) => [markFile(row), `${CATALOG}/logos/${basename(row.logo)}`]));

const output = {
  note: 'Written by scripts/engines-from-manifests.mjs: edit a provider manifest, never this file.',
  sources: {
    '@libredb/provider-catalog': { version: installed('package.json').version },
    'libredb/libredb-studio': { commit: studio },
  },
  engines: engines.map(readFacts),
};
const config = await prettier.resolveConfig(OUT);
writeFileSync(OUT, await prettier.format(JSON.stringify(output), { ...config, parser: 'json' }));
for (const file of readdirSync(MARKS)) if (!marks.has(file)) rmSync(`${MARKS}/${file}`);
for (const [file, source] of marks) copyFileSync(source, `${MARKS}/${file}`);
console.log(`wrote ${OUT} and ${marks.size} marks: ${new Set(engines.map((row) => row.package)).size} packages`);
