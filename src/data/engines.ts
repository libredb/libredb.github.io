/**
 * Every engine shown on /databases and offered to the homepage grid.
 *
 * What an engine is called, its category, the products that connect through it and the
 * versions they were tried at come from `products.json` of the npm package
 * `@libredb/provider-catalog`, the one list the plugins repository publishes. Its port, what
 * it writes and what its package does not offer come from `engines.generated.json`, which
 * `scripts/engines-from-manifests.mjs` writes from the published provider packages and, for
 * agent mode and MCP, from Studio's reviewed grants. Two things are written here by hand:
 * the transport as the package's own document names it, and a description where a package
 * serves two engines or describes itself too briefly for a card.
 *
 * The words, the same in libredb-studio:
 *   - an engine is a type id a provider package declares;
 *   - a relative is a product a package was tried with that is not the engine's own name:
 *     it connects through that engine's package (MariaDB through MySQL's);
 *   - a connectable product is an engine a user points Studio at, or a relative. LibreDB,
 *     the embedded store the product carries, is an engine and not a connectable product.
 *
 * Count with `externalEngines`, `relatives` and `connectableCount`, never in prose.
 */
import catalog from '@libredb/provider-catalog/products.json';
import { joinFacts, markFile, readProducts, siteId, type ProductRow } from '../lib/products.mjs';
import generated from './engines.generated.json';

/** The categories of products.json /databases has a place for, in the order it shows them. */
export const CATEGORIES = [
  'SQL',
  'Analytics',
  'Federated',
  'Document',
  'Key-value',
  'Directory',
  'Wide-column',
  'Graph',
  'Vector',
  'Search',
  'Time-series',
  'Logs',
  'Streaming',
  'Industrial',
  'Network',
  'Platform',
  'Object store',
  'Office and CRM',
  'Healthcare',
] as const;

export type EngineCategory = (typeof CATEGORIES)[number];

export function categoryOf(row: ProductRow): EngineCategory {
  const category = CATEGORIES.find((name) => name === row.category);
  if (!category) {
    throw new Error(
      `${row.id} has the category ${row.category}, which /databases has no place for: add it to CATEGORIES`,
    );
  }
  return category;
}

export interface Product {
  product: string;
  /** its own category, which can differ from the category of the engine it connects through */
  cat: EngineCategory;
  versions: string[];
}

export interface Engine {
  /** the site's id: the type id, except for the two in src/lib/products.mjs */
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
  /** its statements are SQL, or a language close enough to it that Studio reads them as SQL */
  readsSql: boolean;
  /** the package has no code that writes */
  readOnly: boolean;
  /** what an MCP client may do: run statements, read the schema only, or nothing */
  mcp: 'statements' | 'schema' | 'none';
  /** the provider document's path in libredb-studio-plugins */
  document: string;
}

type Facts = Omit<(typeof generated.engines)[number], 'mcp'> & { mcp: Engine['mcp'] };
const products = readProducts(catalog);

interface Card {
  /** as the package's own document names it, without the port */
  transport: string;
  desc?: string;
  /** what its document says it never does, where the facts of its manifest do not say it */
  never?: string;
}

const CARDS: Record<string, Card> = {
  activemq: {
    transport: 'Jolokia over HTTP',
    desc: 'The queues, topics, durable subscriptions and connections of an Apache ActiveMQ Classic broker, and the messages of a queue looked at by the broker’s own browse, with a selector and a limit. At such a look the broker takes expired messages out of the queue.',
  },
  artemis: {
    transport: 'Jolokia over HTTP',
    desc: 'The addresses, queues, consumers and connections of an Apache Artemis broker, and the messages of a queue looked at by the broker’s own browse, with a filter and a limit.',
  },
  athena: { transport: 'Athena API over HTTPS' },
  azurestorage: { transport: 'Blob, Table and Queue REST APIs' },
  bigquery: { transport: 'BigQuery REST API v2' },
  cassandra: { transport: 'CQL native protocol' },
  chirpstack: { transport: 'gRPC API' },
  chromadb: { transport: 'HTTP API v2' },
  clickhouse: { transport: 'HTTP interface' },
  consul: { transport: 'HTTP API' },
  couchbase: { transport: 'Query service and REST API' },
  couchdb: { transport: 'HTTP API' },
  cubrid: { transport: 'CUBRID broker protocol' },
  d1: {
    transport: 'Cloudflare D1 REST API',
    desc: 'SQL over Cloudflare’s D1 REST API with an API token, several statements in one batch. The API rounds an integer past 2^53, and the answer then carries a warning.',
  },
  databend: { transport: 'HTTP query API' },
  databricks: { transport: 'SQL Statement Execution API' },
  db2: { transport: 'db2-node driver' },
  dgraph: { transport: 'HTTP API' },
  dicomweb: {
    transport: 'DICOMweb over HTTP',
    desc: 'What an archive of medical images says about its studies, series and instances: a search in the standard’s own form, with the filters the measured archives read alike and every row checked against them, and the metadata of one study, series or instance. No image is fetched. DICOM® is the registered trademark of the National Electrical Manufacturers Association for its Standards publications relating to digital communications of medical information.',
  },
  dremio: { transport: 'REST API' },
  druid: { transport: 'SQL over HTTP' },
  duckdb: { transport: 'File on the Studio server' },
  dynamodb: { transport: 'DynamoDB API over HTTPS' },
  elasticsearch: {
    transport: 'SQL over HTTP',
    desc: 'Elasticsearch SQL over the cluster’s SQL endpoint, not the JSON query DSL or ES|QL: indices, aliases, data streams, ingest pipelines and index templates in the tree, and the agent’s reads under the endpoint’s own refusal of every write.',
  },
  opensearch: {
    transport: 'SQL over HTTP',
    desc: 'OpenSearch SQL over the SQL plugin’s endpoint, not the JSON query DSL or PPL: indices, aliases, data streams, ingest pipelines and index templates in the tree, and the agent’s reads under the endpoint’s own refusal of every write.',
  },
  etcd: {
    transport: 'gRPC API v3',
    desc: 'A subset of the etcdctl commands over the v3 gRPC API, through a closed list of calls and a write policy that refuses every write while read-only holds: key prefixes, keys, members, leases, users and roles in the tree, a guarded value edit, maintenance, and the agent’s closed table of metadata reads.',
  },
  exasol: { transport: 'WebSocket protocol' },
  fhir: {
    transport: 'FHIR REST API',
    desc: 'The records of a server that speaks HL7® FHIR®: a search of one kind in the standard’s own form, checked by the server’s description before it is sent, and a single record with its history and each version. HL7 and FHIR are registered trademarks of Health Level Seven International, and their use does not constitute endorsement by HL7.',
  },
  firebird: {
    transport: 'Firebird wire protocol',
    desc: 'Firebird SQL over the node-firebird driver: tables, views, procedures, functions, triggers and sequences in the tree, exact numerics read as text, and transactions held across statements.',
  },
  firestore: { transport: 'Firestore REST API v1' },
  gnmi: { transport: 'gNMI over gRPC' },
  googlesheets: { transport: 'Google Sheets API v4' },
  graylog: { transport: 'HTTP API' },
  greptimedb: { transport: 'HTTP interface' },
  harper: { transport: 'Operations API over HTTP' },
  hbase: { transport: 'HBase REST server' },
  hive: {
    transport: 'HiveServer2 Thrift',
    desc: 'Any Hive statement over HiveServer2’s Thrift service, by TCP or HTTP: databases with their tables, views and functions in the tree, SHOW CREATE as their source, and the plan of a query with a plain EXPLAIN. Apache Kyuubi connects the same way.',
  },
  impala: {
    transport: 'HiveServer2 Thrift',
    desc: 'Any Impala statement over its HiveServer2 Thrift service, by TCP or HTTP: databases with their tables, views and functions in the tree, SHOW CREATE as their source, and the plan of a query as the rows Impala answers.',
  },
  iceberg: { transport: 'Iceberg REST catalog protocol', never: 'It reads no rows.' },
  ignite: { transport: 'Thin client protocol' },
  influxdb: {
    transport: 'HTTP query API v1',
    desc: 'InfluxQL over the v1 query API of InfluxDB 1.x, 2.x and 3, one read a statement: databases and their measurements with tag keys and field keys in the tree. Flux is refused.',
  },
  influxdb3: {
    transport: 'HTTP query API v3',
    desc: 'SQL over InfluxDB 3’s query_sql API, one read a statement: the tables of the session’s database with their time, tag and field columns in the tree.',
  },
  iotdb: {
    transport: 'IoTDB native protocol',
    desc: 'The tree model of Apache IoTDB over its native protocol: devices with their series in the tree, rows that come as they are read, running statements and storage as panels, and a stop that ends the statement on the server.',
  },
  iotdbtable: {
    transport: 'IoTDB native protocol',
    desc: 'The table model of Apache IoTDB, which servers of the 2.x line have, over the native protocol: tables with their columns in the tree, running statements and storage as panels, and a stop that ends the statement on the server.',
  },
  iris: { transport: 'Web server API over HTTPS' },
  kafka: { transport: 'Kafka protocol' },
  kubernetes: { transport: 'Kubernetes API over HTTPS' },
  ldap: { transport: 'LDAP version 3' },
  libredb: { transport: 'File on the Studio server' },
  libsql: { transport: 'Hrana over HTTP' },
  loki: { transport: 'HTTP API' },
  manticore: { transport: 'SQL over HTTP' },
  meilisearch: { transport: 'HTTP API' },
  milvus: { transport: 'gRPC API', never: 'Read-only apart from Load and Release.' },
  modbus: { transport: 'Modbus TCP' },
  mongodb: { transport: 'MongoDB driver' },
  mqtt: { transport: 'MQTT 5.0' },
  msaccess: { transport: 'File on the Studio server' },
  mssql: { transport: 'TDS, mssql driver' },
  mtconnect: { transport: 'HTTP GET' },
  mysql: { transport: 'MySQL protocol, mysql2 driver' },
  nats: { transport: 'NATS protocol, JetStream API' },
  neo4j: { transport: 'Bolt' },
  netconf: { transport: 'NETCONF over SSH' },
  opcua: {
    transport: 'OPC UA over opc.tcp',
    desc: 'The address space of one OPC UA server, walked level by level in the Keys panel, over a client of eight read services. A connection signs and encrypts unless it says otherwise.',
  },
  oracle: { transport: 'node-oracledb, Thin mode' },
  oxia: { transport: 'gRPC client API' },
  postgres: { transport: 'PostgreSQL protocol, pg driver' },
  prometheus: { transport: 'Prometheus HTTP API' },
  pulsar: {
    transport: 'Admin REST API',
    never: 'The package publishes nothing, acknowledges nothing and creates no subscription.',
  },
  qdrant: { transport: 'REST API' },
  questdb: { transport: 'HTTP interface' },
  rabbitmq: {
    transport: 'Management HTTP API and AMQP 0-9-1',
    never: 'The package publishes, declares, purges and deletes nothing, and removes no message from a queue.',
  },
  redis: { transport: 'Redis protocol, ioredis driver' },
  redshift: {
    transport: 'Redshift wire protocol',
    desc: 'SQL over the server’s own wire protocol, for provisioned clusters and Redshift Serverless.',
  },
  rqlite: { transport: 'HTTP API' },
  s3: { transport: 'S3 REST API' },
  salesforce: { transport: 'Salesforce REST API' },
  saphana: { transport: 'SAP HANA SQL protocol' },
  snmp: { transport: 'SNMPv2c over UDP' },
  snowflake: { transport: 'Snowflake SQL API v2' },
  solr: { transport: 'HTTP API' },
  spanner: {
    transport: 'Spanner API over gRPC',
    desc: 'GoogleSQL databases over Spanner’s own gRPC API: reads in read-only transactions, writes that are committed once, and the schema with its DDL.',
  },
  spannerpg: {
    transport: 'Spanner API over gRPC',
    desc: 'Spanner databases of the PostgreSQL dialect, over Spanner’s own gRPC API and not the PostgreSQL protocol: reads in read-only transactions, writes that are committed once, and the schema with its DDL.',
  },
  spark: { transport: 'Spark Connect over gRPC' },
  sparkplug: { transport: 'Sparkplug B over MQTT 5.0' },
  sparql: { transport: 'SPARQL 1.1 Protocol over HTTP', never: 'The package sends no update.' },
  sqlite: { transport: 'File on the Studio server' },
  surrealdb: { transport: 'gRPC service' },
  tdengine: { transport: 'WebSocket of taosAdapter' },
  thethingsstack: { transport: 'HTTP API' },
  timeplus: { transport: 'HTTP interface' },
  trino: {
    transport: 'Client REST protocol',
    desc: 'One query across the catalogs a Trino coordinator has: catalogs, schemas, tables and views in the tree, the source of an object, the edit of a function, plans, and the agent’s reads in a read-only transaction.',
  },
  presto: {
    transport: 'Client REST protocol',
    desc: 'One query across the catalogs a Presto coordinator has: catalogs, schemas, tables and views in the tree, the edit of a view where the server prints whose rights it runs with, and the plan of a statement.',
  },
  typesense: { transport: 'HTTP API' },
  victorialogs: { transport: 'HTTP API' },
  weaviate: { transport: 'REST API and GraphQL' },
  zookeeper: { transport: 'ZooKeeper client protocol' },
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

/** The products that connect through an engine's package under a name of their own. */
const relativesOf = (row: ProductRow): Product[] =>
  products
    .filter((p) => p.engine === row.engine && p.kind !== 'engine')
    .map((p) => ({ product: p.name, cat: categoryOf(p), versions: p.tested }));

/** A cancel, a panel or agent mode can be missing on a relative: the notes of its compatibility row say so. */
const lessElsewhere = (others: Product[]) =>
  others.length === 1
    ? `${others[0]!.product}, which connects through this package too, can offer less.`
    : 'The other products that connect through this package can offer less.';

/** What the package does not offer, one sentence a fact, the ones that decide a choice first. */
function limits({ name, engine }: ProductRow, e: Facts, others: Product[]): string {
  const said: string[] = [];
  if (e.notRunAgainst) {
    said.push(`Not run against ${e.notRunAgainst}${e.notRunAgainst === name ? ' itself' : ''} yet.`);
  }
  if (e.notMeasured.length > 0) said.push(`Not measured: ${list(e.notMeasured, 'and')}.`);
  if (e.writeReach === 'none') said.push('Read-only: the package has no code that writes.');
  const { never } = CARDS[engine] ?? {};
  if (never) said.push(never);
  if (!e.browse) said.push('No object tree.');
  if (!e.cancel) said.push('The editor cannot cancel a running statement.');
  if (e.readsSql && !e.plan) said.push('No plan view.');
  if (e.readsSql && e.writeReach !== 'none') {
    if (!e.rowEdit) said.push('No row editing in the grid.');
    if (!e.transaction) said.push('No transaction held open across statements.');
  }
  const missing = PANEL_NAMES.filter(([panel]) => !e.panels.includes(panel)).map(([, title]) => title);
  if (e.panels.length === 0) said.push('No monitoring panels.');
  else if (missing.length === PANEL_NAMES.length) said.push('Monitoring is an overview only.');
  else if (missing.length > 0) said.push(`No monitoring panel for ${list(missing, 'or')}.`);
  if (!e.agentMode && e.mcp === 'none') said.push('No agent mode and no MCP.');
  else if (!e.agentMode) said.push('No agent mode; an MCP client reads the schema only.');
  else if (e.mcp === 'none') said.push('Not offered to MCP clients.');
  else if (e.mcp === 'schema') said.push('An MCP client reads the schema only.');
  if (!e.sshTunnel && e.port !== null) said.push('No SSH tunnel.');
  if (said.length === 0) said.push(`Every capability this page checks for is offered on ${name} itself.`);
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

const cards: Engine[] = [...joinFacts(products, generated.engines as Facts[])].map(([row, e]) => {
  const card = CARDS[row.engine];
  if (!card) throw new Error(`${row.engine} has no card: add its transport to CARDS`);
  const desc = card.desc ?? e.summary;
  if (!desc) throw new Error(`${row.engine} shares its package's description with another engine: write one in CARDS`);
  const others = relativesOf(row);
  return {
    id: siteId(row),
    name: row.name,
    cat: categoryOf(row),
    logo: `/engines/${markFile(row)}`,
    desc,
    tr: e.port === null ? card.transport : `${card.transport} · ${e.port}`,
    not: limits(row, e, others),
    ...(row.location === 'embedded' && { embedded: true as const }),
    relatives: others,
    agentMode: e.agentMode,
    notRun: e.notRunAgainst !== null,
    readsSql: e.readsSql,
    readOnly: e.writeReach === 'none',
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

/** What a user can point Studio at in one category. */
export interface Group {
  cat: EngineCategory;
  /** the external engines of the category */
  engines: Engine[];
  /** the relatives of the category, each with the engine it connects through, whatever the category of that one is */
  also: { product: string; engine: Engine }[];
  /** both together */
  count: number;
}

/** Every category, in the order of the sections of /databases. */
export const groups: Group[] = CATEGORIES.map((cat) => {
  const own = externalEngines.filter((e) => e.cat === cat);
  const also = engines.flatMap((engine) =>
    engine.relatives.filter((r) => r.cat === cat).map(({ product }) => ({ product, engine })),
  );
  return { cat, engines: own, also, count: own.length + also.length };
}).filter((g) => g.count > 0);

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
