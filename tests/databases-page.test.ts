import { describe, expect, it } from 'bun:test';
import { readFileSync } from 'node:fs';
import catalog from '@libredb/provider-catalog/products.json';
import { parseHTML } from 'linkedom';
import generated from '../src/data/engines.generated.json';
import { connectableCount, externalEngines, groups, relatives } from '../src/data/engines';

const { document } = parseHTML(readFileSync('dist/databases/index.html', 'utf8'));

const textOf = (element: Element | null) => element!.textContent.replace(/\s+/g, ' ').trim();
const productsOf = (kind: string) => catalog.products.filter((p) => p.category === kind && p.engine !== 'libredb');
const titlesOf = (row: Element, mark: string) =>
  [...row.querySelectorAll(`.dbk__hex--${mark}`)].map((hex) => hex.getAttribute('title'));
const rows = [...document.querySelectorAll('.dbk__table tbody tr')].map((row) => ({
  kind: textOf(row.querySelector('th a')),
  section: row.querySelector('th a')!.getAttribute('href')!.slice(1),
  numbers: [...row.querySelectorAll('.dbk__number')].map((cell) => Number(cell.textContent)),
  examples: textOf(row.querySelector('.dbk__example')).split(', '),
  marks: { engine: titlesOf(row, 'engine'), also: titlesOf(row, 'also') },
}));
const sum = (column: number) => rows.reduce((total, row) => total + row.numbers[column]!, 0);

describe('the table /databases opens with', () => {
  it('has a row for each kind, the one with the most products first', () => {
    expect<string[]>(rows.map((row) => row.kind).sort()).toEqual(groups.map((g) => g.cat).sort());
    const products = rows.map((row) => row.numbers[2]!);
    expect(products).toEqual(products.toSorted((a, b) => b - a));
    expect(textOf(document.querySelector('.dbk__title'))).toBe(`${rows.length} kinds of system`);
  });

  it('adds up to the engines and the products the site counts, and says so above', () => {
    const counts = [externalEngines.length, relatives.length, connectableCount];
    for (const { kind, numbers } of rows) expect(numbers[0]! + numbers[1]!, kind).toBe(numbers[2]!);
    expect([sum(0), sum(1), sum(2)]).toEqual(counts);
    expect(textOf(document.querySelector('.dbk__intro')).match(/\d+/g)?.map(Number)).toEqual(counts);
  });

  it('draws one mark a product, and names it', () => {
    for (const { kind, numbers, marks } of rows) {
      const own = productsOf(kind).filter((p) => p.kind === 'engine');
      const also = productsOf(kind).filter((p) => p.kind !== 'engine');
      expect(marks.engine.sort(), kind).toEqual(own.map((p) => p.name).sort());
      expect(marks.also.sort(), kind).toEqual(also.map((p) => p.name).sort());
      expect([marks.engine.length, marks.also.length], kind).toEqual(numbers.slice(0, 2));
    }
  });

  it('names examples of the kind of their row, none of them twice', () => {
    for (const { kind, examples } of rows) {
      const names = productsOf(kind).map((p) => p.name);
      expect(
        names.map((name) => name.replace(/ \(.+\)$/, '')),
        kind,
      ).toEqual(expect.arrayContaining(examples));
      expect(new Set(examples).size, kind).toBe(examples.length);
    }
  });

  it('counts under it what the manifests and the cards say', () => {
    const facts = textOf(document.querySelector('.dbk__facts'));
    const sql = generated.engines.filter((e) => e.readsSql && e.typeId !== 'libredb').length;
    expect(facts).toContain(`Studio reads what you type as SQL on ${sql} of the engines.`);

    const cards = [...document.querySelectorAll('.dbp__engine')].map(textOf);
    const saying = (words: RegExp) => cards.filter((card) => words.test(card)).length;
    expect(facts).toContain(
      `${saying(/Read-only: the package has no code that writes\./)} of the engines are read-only`,
    );
    expect(facts).toContain(
      `${saying(/Not run against /)} of the engines were not run against the vendor's own service`,
    );
    expect(facts).toContain(`${saying(/Not measured: /)} more cards name`);
    expect(saying(/Not run against .*Not measured: /)).toBe(0);
  });

  it('leads each row to the section of its kind', () => {
    for (const { kind, section } of rows) {
      expect(textOf(document.getElementById(section)!.querySelector('h2')), kind).toBe(kind);
    }
  });
});

describe('a product of another kind than the engine it connects through', () => {
  it('is named in the section of its own kind, with that engine', () => {
    const engines = new Map(catalog.products.filter((p) => p.kind === 'engine').map((p) => [p.engine, p]));
    const apart = catalog.products
      .map((p) => ({ ...p, through: engines.get(p.engine)! }))
      .filter((p) => p.category !== p.through.category)
      .map((p) => `${p.category}: ${p.name} through ${p.through.name}`);

    const said = [...document.querySelectorAll('.dbp__elsewhere')].flatMap((line) => {
      const kind = textOf(line.closest('.dbp__group')!.querySelector('h2'));
      const products = /^Also of this kind: (.+)\.$/.exec(textOf(line))![1]!;
      return products.split('; ').flatMap((part) => {
        const [names, engine] = part.split(' through ') as [string, string];
        return names.split(/, | and /).map((name) => `${kind}: ${name} through ${engine}`);
      });
    });
    expect(apart).toContain('Time-series: TimescaleDB through PostgreSQL');
    expect(said.sort()).toEqual(apart.sort());
  });

  it('leads to the card of that engine', () => {
    for (const link of document.querySelectorAll('.dbp__elsewhere a')) {
      const card = document.getElementById(link.getAttribute('href')!.slice(1));
      expect(textOf(card!.querySelector('h3'))).toBe(textOf(link));
    }
  });
});
