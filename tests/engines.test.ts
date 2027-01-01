import { describe, expect, it } from 'bun:test';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import catalog from '@libredb/provider-catalog/products.json';
import generated from '../src/data/engines.generated.json';
import {
  agentEngines,
  connectableCount,
  defaultEngineId,
  engineDocument,
  engines,
  externalEngines,
  featuredEngines,
  groups,
  mcpStatementEngines,
  relatives,
} from '../src/data/engines';
import { faq } from '../src/data/faq';
import { featureDetails } from '../src/data/features';
import { databases } from '../src/data/home';
import { supportersPage } from '../src/data/supporters';
import { markFile, readProducts } from '../src/lib/products.mjs';

/**
 * The engine cards make claims a reader can act on: which document to open, how the
 * package connects, and what it cannot do. All of them drifted while they were typed by
 * hand, so all but the transport and a few descriptions now come from products.json and the
 * provider manifests. These hold the hand-written half to the generated one, and every
 * count on the site to the lists.
 */
const facts = new Map(generated.engines.map((e) => [e.document, e]));
const factsOf = (document: string) => facts.get(document)!;

describe('the generated file', () => {
  it('names the catalog and the commit of Studio it was read at', () => {
    expect(generated.sources['@libredb/provider-catalog'].version).toMatch(/^1\.\d+\.0$/);
    expect(generated.sources['libredb/libredb-studio'].commit).toMatch(/^[0-9a-f]{40}$/);
  });

  it('has each type id once, and each has a card', () => {
    const ids = generated.engines.map((e) => e.typeId);
    expect(new Set(ids).size).toBe(ids.length);
    expect(engines.length).toBe(ids.length);
    expect(new Set(engines.map((e) => e.id)).size).toBe(engines.length);
  });
});

describe('engine card data is complete', () => {
  it('gives every engine a transport, a description and a stated limit', () => {
    for (const e of engines) {
      expect(e.tr.length, `${e.id} transport`).toBeGreaterThan(0);
      expect(e.desc.length, `${e.id} description`).toBeGreaterThan(40);
      expect(e.not.length, `${e.id} limit`).toBeGreaterThan(0);
    }
  });

  it('writes no port into a transport by hand, and shows the default port of the manifest', () => {
    for (const e of engines) {
      const { port } = factsOf(e.document);
      if (port === null) expect(e.tr, e.id).not.toContain('\u00b7');
      else expect(e.tr, e.id).toEndWith(` \u00b7 ${port}`);
    }
  });

  it('links the document of the package that declares the engine', () => {
    for (const e of engines) {
      expect(engineDocument(e)).toMatch(
        /^https:\/\/github\.com\/libredb\/libredb-studio-plugins\/blob\/main\/providers\/[a-z0-9]+\/docs\/[a-z0-9]+\.md$/,
      );
    }
  });

  it('serves a mark for every engine and no mark for anything else', () => {
    const marks = readdirSync('public/engines').sort();
    expect(marks).toEqual(engines.map((e) => e.logo.replace('/engines/', '')).sort());
    for (const file of marks) {
      expect(readFileSync(`public/engines/${file}`, 'utf8'), file).not.toMatch(
        /<script|<foreignObject|\son\w+=|href=/i,
      );
    }
  });

  it('serves each mark as the catalog package has it', () => {
    for (const row of readProducts(catalog).filter((r) => r.kind === 'engine')) {
      const source = `node_modules/@libredb/provider-catalog/logos/${row.logo!.split('/').at(-1)}`;
      const same = readFileSync(`public/engines/${markFile(row)}`).equals(readFileSync(source));
      expect(same, `${markFile(row)} is not the file of the catalog: run \`bun run engines\``).toBe(true);
    }
  });
});

describe('the limits a card must not leave out', () => {
  it('says read-only exactly where the package has no code that writes', () => {
    for (const e of engines) {
      const readOnly = factsOf(e.document).writeReach === 'none';
      expect(e.not.includes('Read-only:'), e.id).toBe(readOnly);
    }
  });

  it('says that a package was not run against the vendor’s own service, on the card and in the FAQ', () => {
    const notRun = engines.filter((e) => factsOf(e.document).notRunAgainst !== null).map((e) => e.name);
    // Written out: a document that says it in other words would drop its engine from the card without a word.
    expect(notRun.toSorted()).toEqual([
      'Amazon Athena',
      'Amazon DynamoDB',
      'Amazon Redshift',
      'Azure Storage',
      'Databricks',
      'Firestore',
      'Google Cloud Spanner',
      'Google Cloud Spanner (PostgreSQL)',
      'Google Sheets',
      'S3-compatible object storage',
      'SAP HANA',
      'Salesforce',
    ]);
    expect(
      engines
        .filter((e) => e.not.startsWith('Not run against '))
        .map((e) => e.name)
        .sort(),
    ).toEqual(notRun.sort());
    const answer = faq.find((f) => f.q === 'Which databases are supported?')!.a;
    const sentence = answer.split('. ').find((s) => s.includes('have not been run against'))!;
    for (const name of notRun) expect(sentence).toContain(name);
  });

  it('names the services and editions its document says were not measured', () => {
    const named = engines.filter((e) => factsOf(e.document).notMeasured.length > 0);
    expect(named.map((e) => e.id)).toContain('timeplus');
    for (const e of named) for (const words of factsOf(e.document).notMeasured) expect(e.not, e.id).toContain(words);
  });

  it('claims agent mode and MCP only where Studio grants them', () => {
    expect(agentEngines.length).toBeGreaterThan(0);
    for (const e of externalEngines) {
      const granted = agentEngines.includes(e);
      expect(granted, e.id).toBe(factsOf(e.document).agentMode);
      expect(/No agent mode/.test(e.not), `${e.id}: the card and the grant disagree`).toBe(!granted);
      if (!granted) expect(e.desc, `${e.id} describes an agent it does not have`).not.toMatch(/\bagent\b/i);
    }
    for (const e of mcpStatementEngines) expect(e.not, e.id).not.toContain('MCP');
  });
});

describe('the products that connect through another engine’s package', () => {
  it('says on the card that they can offer less than the engine itself', () => {
    expect(engines.filter((e) => e.relatives.length > 0).length).toBeGreaterThan(0);
    for (const e of engines) expect(e.not.includes('can offer less'), e.id).toBe(e.relatives.length > 0);
  });

  it('claims every capability for the engine named on the card alone', () => {
    for (const e of engines) {
      if (e.not.startsWith('Every capability')) expect(e.not, e.id).toContain(`on ${e.name} itself.`);
    }
  });
});

describe('the pages beside /databases', () => {
  it('do not claim a live server for every engine while a card says that a service was not tried', () => {
    expect(engines.some((e) => e.notRun)).toBe(true);
    expect(JSON.stringify(supportersPage)).not.toMatch(/every supported engine is probed/i);
  });
});

describe('the groups /databases opens with', () => {
  it('are the categories of the catalog, each once', () => {
    expect<string[]>(groups.map((g) => g.cat).sort()).toEqual(
      [...new Set(catalog.products.map((p) => p.category))].sort(),
    );
  });

  it('count every connectable product once, and no embedded store', () => {
    const counted = groups.flatMap((g) => g.engines.map((e) => e.name));
    const also = groups.flatMap((g) => g.also.map((p) => p.product));
    expect(counted.sort()).toEqual(externalEngines.map((e) => e.name).sort());
    expect(also.sort()).toEqual(relatives.map((r) => r.product).sort());
  });

  it('hold a product under its own category, whatever the engine it connects through is', () => {
    const timeSeries = groups.find((g) => g.cat === 'Time-series')!;
    expect(timeSeries.also.find((p) => p.product === 'TimescaleDB')?.engine.cat).toBe('SQL');
  });
});

describe('the counts are computed', () => {
  it('counts the engines agent mode and MCP reach as every other count does, without the embedded store', () => {
    const embedded = engines.filter((e) => e.embedded);
    expect(embedded.map((e) => e.agentMode)).toEqual([true]);
    expect([...agentEngines, ...mcpStatementEngines].filter((e) => e.embedded)).toEqual([]);
    const agent = faq.find((f) => f.q === 'What does the database agent do?')!.a;
    const limits = featureDetails.map((f) => f.limit).filter((limit) => limit?.includes('Agent mode sends statements'));
    expect(limits).toHaveLength(1);
    for (const text of [agent, ...limits]) {
      expect(text).toContain(`on ${agentEngines.length} of the engines`);
      expect(text).toContain('LibreDB itself, the embedded store,');
    }
  });

  it('claims no object tree for every engine while a card says there is none', () => {
    expect(engines.some((e) => e.not.includes('No object tree.'))).toBe(true);
    expect(databases.intro).not.toMatch(/\btree\b/);
  });

  it('flags exactly one entry as the embedded store, and it is LibreDB', () => {
    expect(engines.filter((e) => e.embedded).map((e) => e.id)).toEqual(['libredb']);
    expect(externalEngines.length).toBe(engines.length - 1);
  });

  it('counts a connectable product as an external engine or a relative of one', () => {
    expect(relatives.map((r) => r.product)).toContain('MariaDB');
    const names = new Set(engines.map((e) => e.name));
    for (const r of relatives) expect(names.has(r.product), `${r.product} is an engine too`).toBe(false);
    expect(connectableCount).toBe(externalEngines.length + relatives.length);
  });

  it('writes no count of engines into the copy', () => {
    const COUNT =
      /\b(\d{2,}|(twen|thir|for|fif|six|seven|eigh|nine)ty(-\w+)?|\w+teen) (more |named |database |external )*(engines|databases|drivers)\b/i;
    expect('forty-one engines').toMatch(COUNT);
    expect('thirty-seven more engines').toMatch(COUNT);
    for (const file of readdirSync('src/data').filter((f) => f.endsWith('.ts'))) {
      expect(readFileSync(`src/data/${file}`, 'utf8').match(COUNT)?.[0], file).toBeUndefined();
    }
  });

  it('shows engines on the homepage that exist, the default one among them', () => {
    expect(new Set(featuredEngines).size).toBe(featuredEngines.length);
    expect(featuredEngines.map((e) => e.id)).toContain(defaultEngineId);
    for (const e of featuredEngines) expect(existsSync(`public${e.logo}`)).toBe(true);
  });
});
