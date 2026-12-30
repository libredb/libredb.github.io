/**
 * products.json of the npm package @libredb/provider-catalog, the one list of what LibreDB
 * Studio connects to: every engine and every product that connects through one, with its name,
 * category, package, tried versions and logo. The plugins repository writes it with each
 * publication. The pages and scripts/engines-from-manifests.mjs both read it through this
 * file, which is plain JavaScript because Node runs the script as it is.
 *
 * @typedef {{
 *   id: string,
 *   name: string,
 *   kind: string,
 *   engine: string,
 *   category: string,
 *   package: string,
 *   version: string,
 *   location: string,
 *   tested: string[],
 *   logo: string | null,
 * }} ProductRow
 */

const SCHEMA = 'libredb.provider-products/1';
const REQUIRED = ['id', 'name', 'kind', 'engine', 'category', 'package', 'version', 'location'];

/**
 * The rows of a parsed products.json, or an error that names the row the site cannot show.
 *
 * @param {{ schema: string, products: ProductRow[] }} document
 * @returns {ProductRow[]}
 */
export function readProducts({ schema, products }) {
  if (schema !== SCHEMA) {
    throw new Error(
      `products.json has the schema ${schema}, and this site reads ${SCHEMA}: change src/lib/products.mjs to the new schema before this update`,
    );
  }
  const engines = new Set(products.filter((row) => row.kind === 'engine').map((row) => row.engine));
  const names = new Map();
  for (const [index, row] of products.entries()) {
    const label = `products.json: ${row.id || `row ${index + 1}`}`;
    for (const field of REQUIRED) if (!row[field]) throw new Error(`${label} has no ${field}`);
    if (!Array.isArray(row.tested)) throw new Error(`${label} has no tested`);
    if (/[<>]/.test(row.name)) throw new Error(`${label}: the name ${row.name} holds markup`);
    if (names.has(row.name)) {
      throw new Error(`products.json: ${names.get(row.name)} and ${row.id} have one name, ${row.name}`);
    }
    names.set(row.name, row.id);
    if (!engines.has(row.engine)) {
      throw new Error(`${label} connects through ${row.engine}, which is no engine of the file`);
    }
  }
  return products;
}

/**
 * Each engine of products.json with its facts of engines.generated.json. One without the other
 * is a catalog that was updated without the facts. They meet at `engine`, the type id: the `id` of a
 * product that was listed before it had an engine of its own is another one.
 *
 * @template {{ typeId: string }} Facts
 * @param {ProductRow[]} rows
 * @param {Facts[]} facts
 * @returns {Map<ProductRow, Facts>}
 */
export function joinFacts(rows, facts) {
  const engines = rows.filter((row) => row.kind === 'engine');
  const byId = new Map(facts.map((fact) => [fact.typeId, fact]));
  const joined = new Map();
  for (const row of engines) {
    const fact = byId.get(row.engine);
    if (!fact) {
      throw new Error(`${row.engine} is in products.json and not in engines.generated.json: run \`bun run engines\``);
    }
    joined.set(row, fact);
    byId.delete(row.engine);
  }
  for (const id of byId.keys()) {
    throw new Error(`${id} is in engines.generated.json and not in products.json: run \`bun run engines\``);
  }
  return joined;
}

/** The two ids the site has always used in its URLs (/blog/engine/postgresql) instead of the type id. */
const SITE_ID = { postgres: 'postgresql', mssql: 'sqlserver' };

/** @param {ProductRow} row @returns {string} */
export const siteId = (row) => SITE_ID[row.engine] ?? row.engine;

/**
 * An engine's file under public/engines/: the site's id with the ending of the catalog's file.
 *
 * @param {ProductRow} row
 * @returns {string}
 */
export function markFile(row) {
  if (!row.logo) throw new Error(`products.json: the engine ${row.id} has no logo`);
  return `${siteId(row)}${row.logo.slice(row.logo.lastIndexOf('.'))}`;
}
