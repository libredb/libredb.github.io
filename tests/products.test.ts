import { describe, expect, it } from 'bun:test';
import catalog from '@libredb/provider-catalog/products.json';
import { categoryOf } from '../src/data/engines';
import { joinFacts, markFile, readProducts, type ProductRow } from '../src/lib/products.mjs';

/**
 * src/lib/products.mjs is the one reader of products.json: the pages and the script that
 * writes the facts both go through it, so what it lets pass is what the site shows.
 */
const quokka = {
  id: 'quokka',
  name: 'Quokka',
  kind: 'engine',
  engine: 'quokka',
  category: 'SQL',
  package: '@libredb/provider-quokka',
  version: '0.1.0',
  location: 'external',
  tested: ['1.0'],
  logo: 'https://example.com/logos/quokka.svg',
};
const wombat = { ...quokka, id: 'wombat', name: 'Wombat', kind: 'compatible', logo: null };
const document = (...products: Partial<ProductRow>[]) => ({
  schema: 'libredb.provider-products/1',
  products: products as ProductRow[],
});

describe('the reader of products.json', () => {
  it('reads the installed file, and a planted one with its rows as they are', () => {
    expect(readProducts(catalog)).toHaveLength(catalog.products.length);
    expect(readProducts(document(quokka, wombat))).toEqual([quokka, wombat]);
  });

  it('refuses another schema', () => {
    expect(() => readProducts({ ...document(quokka), schema: 'libredb.provider-products/2' })).toThrow(
      'products.json has the schema libredb.provider-products/2, and this site reads libredb.provider-products/1',
    );
  });

  it.each(['id', 'name', 'kind', 'engine', 'category', 'package', 'version', 'location'])(
    'refuses a row without its %s, naming the row',
    (field) => {
      const row = field === 'id' ? 'row 2' : 'wombat';
      for (const value of [undefined, '']) {
        expect(() => readProducts(document(quokka, { ...wombat, [field]: value }))).toThrow(
          `products.json: ${row} has no ${field}`,
        );
      }
    },
  );

  it('refuses markup in a name', () => {
    expect(() => readProducts(document({ ...quokka, name: 'Quokka <b>' }))).toThrow(
      'products.json: quokka: the name Quokka <b> holds markup',
    );
  });

  it('refuses a name stated twice, which every count would hold twice', () => {
    expect(() => readProducts(document(quokka, { ...wombat, name: 'Quokka' }))).toThrow(
      'products.json: quokka and wombat have one name, Quokka',
    );
  });

  it('refuses a product whose engine the file does not hold, which no page would show', () => {
    expect(() => readProducts(document(quokka, { ...wombat, engine: 'numbat' }))).toThrow(
      'products.json: wombat connects through numbat, which is no engine of the file',
    );
  });
});

describe('the facts beside products.json', () => {
  const rows = readProducts(document(quokka, wombat));

  it('gives each engine its facts', () => {
    const facts = { typeId: 'quokka', port: 1 };
    expect([...joinFacts(rows, [facts])]).toEqual([[quokka, facts]]);
  });

  it('refuses an engine without facts, and facts without an engine, and says what to run', () => {
    expect(() => joinFacts(rows, [])).toThrow(
      'quokka is in products.json and not in engines.generated.json: run `bun run engines`',
    );
    expect(() => joinFacts(rows, [{ typeId: 'quokka' }, { typeId: 'numbat' }])).toThrow(
      'numbat is in engines.generated.json and not in products.json: run `bun run engines`',
    );
  });
});

describe('what the site makes of a row', () => {
  it('names the mark by the id the site uses, with the ending of the file', () => {
    expect(markFile(readProducts(document(quokka))[0]!)).toBe('quokka.svg');
    const postgres = { ...quokka, id: 'postgres', engine: 'postgres', logo: 'https://example.com/logos/postgres.png' };
    expect(markFile(readProducts(document(postgres))[0]!)).toBe('postgresql.png');
    expect(() => markFile({ ...quokka, logo: null })).toThrow('products.json: the engine quokka has no logo');
  });

  it('refuses a category /databases has no place for', () => {
    expect(categoryOf(quokka)).toBe('SQL');
    expect(() => categoryOf({ ...quokka, category: 'Marsupial' })).toThrow(
      'quokka has the category Marsupial, which /databases has no place for: add it to CATEGORIES',
    );
  });
});
