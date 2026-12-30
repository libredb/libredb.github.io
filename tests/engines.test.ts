import { describe, expect, it } from 'bun:test';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import generated from '../src/data/engines.generated.json';
import {
  agentEngines,
  connectableCount,
  defaultEngineId,
  engineDocument,
  engines,
  externalEngines,
  featuredEngines,
  mcpStatementEngines,
  relatives,
} from '../src/data/engines';
import { faq } from '../src/data/faq';

/**
 * The engine cards make claims a reader can act on: which document to open, how the
 * package connects, and what it cannot do. All of them drifted while they were typed by
 * hand, so all but the category, the transport and a few descriptions now come from the
 * provider manifests. These hold the hand-written half to the generated one, and every
 * count on the site to the lists.
 */
const facts = new Map(generated.engines.map((e) => [e.document, e]));
const factsOf = (document: string) => facts.get(document)!;

describe('the generated file', () => {
  it('names the commit of each repository it was read at', () => {
    for (const source of Object.values(generated.sources)) expect(source.commit).toMatch(/^[0-9a-f]{40}$/);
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
});

describe('the limits a card must not leave out', () => {
  it('says read-only exactly where the package has no code that writes', () => {
    for (const e of engines) {
      const readOnly = factsOf(e.document).writeReach === 'none';
      expect(e.not.includes('Read-only:'), e.id).toBe(readOnly);
    }
  });

  it('says that a package was not run against the vendor’s own service, on the card and in the FAQ', () => {
    const notRun = generated.engines.filter((e) => e.notRunAgainst !== null).map((e) => e.name);
    expect(notRun).toContain('Amazon Athena');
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

  it('claims agent mode and MCP only where Studio grants them', () => {
    expect(agentEngines.length).toBeGreaterThan(0);
    for (const e of engines) {
      const granted = agentEngines.includes(e);
      expect(granted, e.id).toBe(factsOf(e.document).agentMode);
      expect(/No agent mode/.test(e.not), `${e.id}: the card and the grant disagree`).toBe(!granted);
      if (!granted) expect(e.desc, `${e.id} describes an agent it does not have`).not.toMatch(/\bagent\b/i);
    }
    for (const e of mcpStatementEngines) expect(e.not, e.id).not.toContain('MCP');
  });
});

describe('the counts are computed', () => {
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
