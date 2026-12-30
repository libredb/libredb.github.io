/**
 * Every engine shown on /databases and offered to the homepage grid.
 *
 * What an engine is called, its port, what it writes, what its package does not offer and
 * the products it was tried with come from `engines.generated.json`, which
 * `scripts/engines-from-manifests.mjs` writes from the provider packages of
 * libredb-studio-plugins and, for agent mode and MCP, from Studio's reviewed grants. The
 * file names the commits it was read at. Three things are written here by hand: the
 * category, the transport as the package's own document names it, and a description where
 * a package serves two engines or describes itself too briefly for a card.
 *
 * The words, the same in libredb-studio and libredb-adoption:
 *   - an engine is a type id a provider package declares;
 *   - a relative is a product a package was tried with that is not the engine's own name:
 *     it connects through that engine's package (MariaDB through MySQL's);
 *   - a connectable product is an engine a user points Studio at, or a relative. LibreDB,
 *     the embedded store the product carries, is an engine and not a connectable product.
 *
 * Count with `externalEngines`, `relatives` and `connectableCount`, never in prose.
 */
import generated from './engines.generated.json';

export type EngineCategory =
  | 'SQL'
  | 'Analytics'
  | 'Federated'
  | 'Document'
  | 'Key-value'
  | 'Wide-column'
  | 'Graph'
  | 'Vector'
  | 'Search'
  | 'Time-series'
  | 'Streaming'
  | 'Industrial'
  | 'Network'
  | 'Platform'
  | 'Object store'
  | 'Office and CRM';

export interface Product {
  product: string;
  versions: string[];
}

export interface Engine {
  /** the site's id: the type id, except for the two in SITE_ID */
  id: string;
  name: string;
  cat: EngineCategory;
  logo: string;
  desc: string;
  /** transport + default port, rendered under TRANSPORT */
  tr: string;
  /** what the package does not offer, rendered under "What this engine does not do" */
  not: string;
  /** true only for the store the product carries; it is shown, but never counted as an engine */
  embedded?: true;
  /** the products that connect through this engine's package, with the versions each was tried at */
  relatives: Product[];
  agentMode: boolean;
  /** the package was not run against the vendor's own service yet, by its own document */
  notRun: boolean;
  /** what an MCP client may do: run statements, read the schema only, or nothing */
  mcp: 'statements' | 'schema' | 'none';
  /** the provider document's path in libredb-studio-plugins */
  document: string;
}

type Facts = Omit<(typeof generated.engines)[number], 'mcp'> & { mcp: Engine['mcp'] };
const facts = generated.engines as Facts[];

/** The two ids the site has always used in its URLs (/blog/engine/postgresql) instead of the type id. */
const SITE_ID: Record<string, string> = { postgres: 'postgresql', mssql: 'sqlserver' };

/** Marks fetched from a vendor-neutral icon set or drawn for Studio; every one is a file of its own. */
const logo = (id: string) => `/engines/${id}.svg`;

interface Card {
  cat: EngineCategory;
  /** as the package's own document names it, without the port */
  transport: string;
  desc?: string;
  /** what its document says it never does, where the package has one call that is not a read and so is not read-only */
  never?: string;
}

const CARDS: Record<string, Card> = {
  athena: { cat: 'Analytics', transport: 'Athena API over HTTPS' },
  bigquery: { cat: 'Analytics', transport: 'BigQuery REST API v2' },
  cassandra: { cat: 'Wide-column', transport: 'CQL native protocol' },
  chirpstack: { cat: 'Network', transport: 'gRPC API' },
  chromadb: { cat: 'Vector', transport: 'HTTP API v2' },
  clickhouse: { cat: 'Analytics', transport: 'HTTP interface' },
  consul: { cat: 'Key-value', transport: 'HTTP API' },
  couchbase: { cat: 'Document', transport: 'Query service and REST API' },
  couchdb: { cat: 'Document', transport: 'HTTP API' },
  cubrid: { cat: 'SQL', transport: 'CUBRID broker protocol' },
  d1: {
    cat: 'SQL',
    transport: 'Cloudflare D1 REST API',
    desc: 'SQL over Cloudflare’s D1 REST API with an API token, several statements in one batch. The API rounds an integer past 2^53, and the answer then carries a warning.',
  },
  databend: { cat: 'Analytics', transport: 'HTTP query API' },
  databricks: { cat: 'Analytics', transport: 'SQL Statement Execution API' },
  db2: { cat: 'SQL', transport: 'db2-node driver' },
  dremio: { cat: 'Federated', transport: 'REST API' },
  druid: { cat: 'Analytics', transport: 'SQL over HTTP' },
  duckdb: { cat: 'Analytics', transport: 'File on the Studio server' },
  dynamodb: { cat: 'Key-value', transport: 'DynamoDB API over HTTPS' },
  elasticsearch: {
    cat: 'Search',
    transport: 'SQL over HTTP',
    desc: 'Elasticsearch SQL over the cluster’s SQL endpoint, not the JSON query DSL or ES|QL: indices, aliases, data streams, ingest pipelines and index templates in the tree, and the agent’s reads under the endpoint’s own refusal of every write.',
  },
  opensearch: {
    cat: 'Search',
    transport: 'SQL over HTTP',
    desc: 'OpenSearch SQL over the SQL plugin’s endpoint, not the JSON query DSL or PPL: indices, aliases, data streams, ingest pipelines and index templates in the tree, and the agent’s reads under the endpoint’s own refusal of every write.',
  },
  etcd: {
    cat: 'Key-value',
    transport: 'gRPC API v3',
    desc: 'A subset of the etcdctl commands over the v3 gRPC API, through a closed list of calls and a write policy that refuses every write while read-only holds: key prefixes, keys, members, leases, users and roles in the tree, a guarded value edit, maintenance, and the agent’s closed table of metadata reads.',
  },
  exasol: { cat: 'Analytics', transport: 'WebSocket protocol' },
  firebird: {
    cat: 'SQL',
    transport: 'Firebird wire protocol',
    desc: 'Firebird SQL over the node-firebird driver: tables, views, procedures, functions, triggers and sequences in the tree, exact numerics read as text, and transactions held across statements.',
  },
  firestore: { cat: 'Document', transport: 'Firestore REST API v1' },
  gnmi: { cat: 'Network', transport: 'gNMI over gRPC' },
  googlesheets: { cat: 'Office and CRM', transport: 'Google Sheets API v4' },
  greptimedb: { cat: 'Time-series', transport: 'HTTP interface' },
  harper: { cat: 'SQL', transport: 'Operations API over HTTP' },
  hbase: { cat: 'Wide-column', transport: 'HBase REST server' },
  hive: {
    cat: 'Analytics',
    transport: 'HiveServer2 Thrift',
    desc: 'Any Hive statement over HiveServer2’s Thrift service, by TCP or HTTP: databases with their tables, views and functions in the tree, SHOW CREATE as their source, and the plan of a query with a plain EXPLAIN. Apache Kyuubi connects the same way.',
  },
  impala: {
    cat: 'Analytics',
    transport: 'HiveServer2 Thrift',
    desc: 'Any Impala statement over its HiveServer2 Thrift service, by TCP or HTTP: databases with their tables, views and functions in the tree, SHOW CREATE as their source, and the plan of a query as the rows Impala answers.',
  },
  ignite: { cat: 'SQL', transport: 'Thin client protocol' },
  influxdb: {
    cat: 'Time-series',
    transport: 'HTTP query API v1',
    desc: 'InfluxQL over the v1 query API of InfluxDB 1.x, 2.x and 3, one read a statement: databases and their measurements with tag keys and field keys in the tree. Flux is refused.',
  },
  influxdb3: {
    cat: 'Time-series',
    transport: 'HTTP query API v3',
    desc: 'SQL over InfluxDB 3’s query_sql API, one read a statement: the tables of the session’s database with their time, tag and field columns in the tree.',
  },
  iotdb: {
    cat: 'Time-series',
    transport: 'IoTDB native protocol',
    desc: 'The tree model of Apache IoTDB over its native protocol: devices with their series in the tree, rows that come as they are read, running statements and storage as panels, and a stop that ends the statement on the server.',
  },
  iotdbtable: {
    cat: 'Time-series',
    transport: 'IoTDB native protocol',
    desc: 'The table model of Apache IoTDB, which servers of the 2.x line have, over the native protocol: tables with their columns in the tree, running statements and storage as panels, and a stop that ends the statement on the server.',
  },
  iris: { cat: 'SQL', transport: 'Web server API over HTTPS' },
  kafka: { cat: 'Streaming', transport: 'Kafka protocol' },
  kubernetes: { cat: 'Platform', transport: 'Kubernetes API over HTTPS' },
  libredb: { cat: 'Key-value', transport: 'File on the Studio server' },
  libsql: { cat: 'SQL', transport: 'Hrana over HTTP' },
  manticore: { cat: 'Search', transport: 'SQL over HTTP' },
  meilisearch: { cat: 'Search', transport: 'HTTP API' },
  milvus: { cat: 'Vector', transport: 'gRPC API', never: 'Read-only apart from Load and Release.' },
  modbus: { cat: 'Industrial', transport: 'Modbus TCP' },
  mongodb: { cat: 'Document', transport: 'MongoDB driver' },
  mqtt: { cat: 'Streaming', transport: 'MQTT 5.0' },
  msaccess: { cat: 'Office and CRM', transport: 'File on the Studio server' },
  mssql: { cat: 'SQL', transport: 'TDS, mssql driver' },
  mtconnect: { cat: 'Industrial', transport: 'HTTP GET' },
  mysql: { cat: 'SQL', transport: 'MySQL protocol, mysql2 driver' },
  nats: { cat: 'Streaming', transport: 'NATS protocol, JetStream API' },
  neo4j: { cat: 'Graph', transport: 'Bolt' },
  netconf: { cat: 'Network', transport: 'NETCONF over SSH' },
  opcua: {
    cat: 'Industrial',
    transport: 'OPC UA over opc.tcp',
    desc: 'The address space of one OPC UA server, walked level by level in the Keys panel, over a client of eight read services. A connection signs and encrypts unless it says otherwise.',
  },
  oracle: { cat: 'SQL', transport: 'node-oracledb, Thin mode' },
  oxia: { cat: 'Key-value', transport: 'gRPC client API' },
  postgres: { cat: 'SQL', transport: 'PostgreSQL protocol, pg driver' },
  prometheus: { cat: 'Time-series', transport: 'Prometheus HTTP API' },
  pulsar: {
    cat: 'Streaming',
    transport: 'Admin REST API',
    never: 'The package publishes nothing, acknowledges nothing and creates no subscription.',
  },
  qdrant: { cat: 'Vector', transport: 'REST API' },
  questdb: { cat: 'Time-series', transport: 'HTTP interface' },
  rabbitmq: {
    cat: 'Streaming',
    transport: 'Management HTTP API and AMQP 0-9-1',
    never: 'The package publishes, declares, purges and deletes nothing, and removes no message from a queue.',
  },
  redis: { cat: 'Key-value', transport: 'Redis protocol, ioredis driver' },
  redshift: {
    cat: 'Analytics',
    transport: 'Redshift wire protocol',
    desc: 'SQL over the server’s own wire protocol, for provisioned clusters and Redshift Serverless.',
  },
  rqlite: { cat: 'SQL', transport: 'HTTP API' },
  s3: { cat: 'Object store', transport: 'S3 REST API' },
  salesforce: { cat: 'Office and CRM', transport: 'Salesforce REST API' },
  saphana: { cat: 'SQL', transport: 'SAP HANA SQL protocol' },
  snmp: { cat: 'Network', transport: 'SNMPv2c over UDP' },
  snowflake: { cat: 'Analytics', transport: 'Snowflake SQL API v2' },
  solr: { cat: 'Search', transport: 'HTTP API' },
  spanner: {
    cat: 'SQL',
    transport: 'Spanner API over gRPC',
    desc: 'GoogleSQL databases over Spanner’s own gRPC API: reads in read-only transactions, writes that are committed once, and the schema with its DDL.',
  },
  spannerpg: {
    cat: 'SQL',
    transport: 'Spanner API over gRPC',
    desc: 'Spanner databases of the PostgreSQL dialect, over Spanner’s own gRPC API and not the PostgreSQL protocol: reads in read-only transactions, writes that are committed once, and the schema with its DDL.',
  },
  spark: { cat: 'Federated', transport: 'Spark Connect over gRPC' },
  sparkplug: { cat: 'Industrial', transport: 'Sparkplug B over MQTT 5.0' },
  sqlite: { cat: 'SQL', transport: 'File on the Studio server' },
  surrealdb: { cat: 'Document', transport: 'gRPC service' },
  tdengine: { cat: 'Time-series', transport: 'WebSocket of taosAdapter' },
  thethingsstack: { cat: 'Network', transport: 'HTTP API' },
  timeplus: { cat: 'Analytics', transport: 'HTTP interface' },
  trino: {
    cat: 'Federated',
    transport: 'Client REST protocol',
    desc: 'One query across the catalogs a Trino coordinator has: catalogs, schemas, tables and views in the tree, the source of an object, the edit of a function, plans, and the agent’s reads in a read-only transaction.',
  },
  presto: {
    cat: 'Federated',
    transport: 'Client REST protocol',
    desc: 'One query across the catalogs a Presto coordinator has: catalogs, schemas, tables and views in the tree, the edit of a view where the server prints whose rights it runs with, and the plan of a statement.',
  },
  weaviate: { cat: 'Vector', transport: 'REST API and GraphQL' },
  zookeeper: { cat: 'Key-value', transport: 'ZooKeeper client protocol' },
};

const PANEL_NAMES: [panel: string, name: string][] = [
  ['slowQueries', 'slow queries'],
  ['activeSessions', 'sessions'],
  ['tables', 'tables'],
  ['indexes', 'indexes'],
  ['storage', 'storage'],
];

const list = (names: string[], last: string) =>
  names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} ${last} ${names.at(-1)}`;

/** The products an engine's package was tried with under another name than the engine's own. */
const relativesOf = (e: Facts) => e.products.filter((p) => p.product !== e.name);

/** A cancel, a panel or agent mode can be missing on a relative: the notes of its compatibility row say so. */
const lessElsewhere = (others: Product[]) =>
  others.length === 1
    ? `${others[0]!.product}, which connects through this package too, can offer less.`
    : 'The other products that connect through this package can offer less.';

/** What the package does not offer, one sentence a fact, the ones that decide a choice first. */
function limits(e: Facts): string {
  const said: string[] = [];
  if (e.notRunAgainst) {
    said.push(`Not run against ${e.notRunAgainst}${e.notRunAgainst === e.name ? ' itself' : ''} yet.`);
  }
  if (e.notMeasured.length > 0) said.push(`Not measured: ${list(e.notMeasured, 'and')}.`);
  if (e.writeReach === 'none') said.push('Read-only: the package has no code that writes.');
  const { never } = CARDS[e.typeId] ?? {};
  if (never) said.push(never);
  if (!e.browse) said.push('No object tree.');
  if (!e.cancel) said.push('The editor cannot cancel a running statement.');
  if (e.readsSql && !e.plan) said.push('No plan view.');
  if (e.readsSql && e.writeReach !== 'none') {
    if (!e.rowEdit) said.push('No row editing in the grid.');
    if (!e.transaction) said.push('No transaction held open across statements.');
  }
  const missing = PANEL_NAMES.filter(([panel]) => !e.panels.includes(panel)).map(([, name]) => name);
  if (e.panels.length === 0) said.push('No monitoring panels.');
  else if (missing.length === PANEL_NAMES.length) said.push('Monitoring is an overview only.');
  else if (missing.length > 0) said.push(`No monitoring panel for ${list(missing, 'or')}.`);
  if (!e.agentMode && e.mcp === 'none') said.push('No agent mode and no MCP.');
  else if (!e.agentMode) said.push('No agent mode; an MCP client reads the schema only.');
  else if (e.mcp === 'none') said.push('Not offered to MCP clients.');
  else if (e.mcp === 'schema') said.push('An MCP client reads the schema only.');
  if (!e.sshTunnel && e.port !== null) said.push('No SSH tunnel.');
  if (said.length === 0) said.push(`Every capability this page checks for is offered on ${e.name} itself.`);
  const others = relativesOf(e);
  if (others.length > 0) said.push(lessElsewhere(others));
  return said.join(' ');
}

/** The homepage grid, most widely used first. Every list starts with these; the rest follow by name. */
const FEATURED = [
  'postgresql',
  'mysql',
  'oracle',
  'sqlserver',
  'sqlite',
  'mongodb',
  'redis',
  'elasticsearch',
  'snowflake',
  'bigquery',
  'cassandra',
  'clickhouse',
  'kafka',
  'spark',
  'duckdb',
  'opensearch',
  'prometheus',
  'etcd',
  'couchbase',
  'neo4j',
  'influxdb',
  'trino',
  'kubernetes',
  's3',
];

/** Its place in FEATURED, or after all of them. */
const rank = (id: string) => (FEATURED.includes(id) ? FEATURED.indexOf(id) : FEATURED.length);

const cards: Engine[] = facts.map((e) => {
  const card = CARDS[e.typeId];
  if (!card) throw new Error(`${e.typeId} has no card: add its category and transport to CARDS`);
  const desc = card.desc ?? e.summary;
  if (!desc) throw new Error(`${e.typeId} shares its package's description with another engine: write one in CARDS`);
  const id = SITE_ID[e.typeId] ?? e.typeId;
  return {
    id,
    name: e.name,
    cat: card.cat,
    logo: logo(id),
    desc,
    tr: e.port === null ? card.transport : `${card.transport} · ${e.port}`,
    not: limits(e),
    ...(e.location === 'embedded' && { embedded: true as const }),
    relatives: relativesOf(e),
    agentMode: e.agentMode,
    notRun: e.notRunAgainst !== null,
    mcp: e.mcp,
    document: e.document,
  };
});

export const engines: Engine[] = cards.sort((a, b) => rank(a.id) - rank(b.id) || a.name.localeCompare(b.name, 'en'));

/** The engines a user points Studio at: every engine but the embedded store. */
export const externalEngines: Engine[] = engines.filter((e) => !e.embedded);

/** Every product that connects through the package of an engine with another name. */
export const relatives: (Product & { via: string })[] = engines.flatMap((e) =>
  e.relatives.map((r) => ({ ...r, via: e.name })),
);

/** The products a user can point Studio at: the external engines and their relatives. */
export const connectableCount = externalEngines.length + relatives.length;

/** The engines Studio lets an agent run send statements to, by its reviewed grants. */
export const agentEngines: Engine[] = externalEngines.filter((e) => e.agentMode);

/** The engines an MCP client can run statements on, by the same grants. */
export const mcpStatementEngines: Engine[] = externalEngines.filter((e) => e.mcp === 'statements');

export const featuredEngines: Engine[] = FEATURED.map((id) => {
  const engine = engines.find((e) => e.id === id);
  if (!engine) throw new Error(`${id} is on the homepage and no package declares it`);
  return engine;
});

export const defaultEngineId = 'postgresql';

/** Where the provider documents live, for the link on each card. */
export const engineDocument = (e: Engine) =>
  `https://github.com/libredb/libredb-studio-plugins/blob/main/${e.document}`;
