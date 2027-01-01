import { describe, expect, it } from 'bun:test';
import { readFileSync } from 'node:fs';
import { parseHTML } from 'linkedom';
import { externalEngines, groups, relatives } from '../src/data/engines';

const { document } = parseHTML(readFileSync('dist/databases/index.html', 'utf8'));

const rows = [...document.querySelectorAll('.dbk__table tbody tr')].map((row) => ({
  kind: row.querySelector('th a')!.textContent.trim(),
  section: row.querySelector('th a')!.getAttribute('href')!.slice(1),
  numbers: [...row.querySelectorAll('.dbk__number')].map((cell) => Number(cell.textContent)),
}));
const sum = (column: number) => rows.reduce((total, row) => total + row.numbers[column]!, 0);

describe('the table /databases opens with', () => {
  it('has a row for each kind, the one with the most products first', () => {
    expect<string[]>(rows.map((row) => row.kind).sort()).toEqual(groups.map((g) => g.cat).sort());
    const products = rows.map((row) => row.numbers[2]!);
    expect(products).toEqual(products.toSorted((a, b) => b - a));
  });

  it('adds up to the engines and the products the site counts', () => {
    for (const { kind, numbers } of rows) expect(numbers[0]! + numbers[1]!, kind).toBe(numbers[2]!);
    expect([sum(0), sum(1)]).toEqual([externalEngines.length, relatives.length]);
  });

  it('draws one mark a product', () => {
    const marks = [...document.querySelectorAll('.dbk__marks')].map((m) => [
      m.querySelectorAll('.dbk__hex--engine').length,
      m.querySelectorAll('.dbk__hex--also').length,
    ]);
    expect(marks).toEqual(rows.map((row) => row.numbers.slice(0, 2)));
  });

  it('says what the cards say', () => {
    const cards = [...document.querySelectorAll('.dbp__engine')].map((card) => card.textContent);
    const saying = (words: RegExp) => cards.filter((card) => words.test(card)).length;
    const facts = document.querySelector('.dbk__facts')!.textContent;
    expect(facts).toContain(
      `${saying(/Read-only: the package has no code that writes\./)} of the engines are read-only`,
    );
    expect(facts).toContain(
      `${saying(/Not run against |Not measured: /)} of the cards below say what their package was not tried on`,
    );
  });

  it('leads each row to the section of its kind', () => {
    for (const { kind, section } of rows) {
      expect(document.getElementById(section)?.querySelector('h2')?.textContent.trim(), kind).toBe(kind);
    }
  });
});

describe('a product of another kind than the engine it connects through', () => {
  const apart = groups.flatMap((g) => g.also.filter((p) => p.engine.cat !== g.cat).map((p) => ({ ...p, cat: g.cat })));

  it('is named in the section of its own kind, with a way to the card that has it', () => {
    expect(apart.map((p) => p.product)).toContain('TimescaleDB');
    for (const { product, engine, cat } of apart) {
      const { section } = rows.find((row) => row.kind === cat)!;
      const line = document.getElementById(section)!.querySelector('.dbp__elsewhere');
      expect(line?.textContent, product).toContain(product);
      expect(line?.textContent, product).not.toMatch(/\s[;,.]/);
      expect(
        [...line!.querySelectorAll('a')].map((a) => a.getAttribute('href')),
        product,
      ).toContain(`#engine-${engine.id}`);
      expect(document.getElementById(`engine-${engine.id}`)?.textContent, product).toContain(product);
    }
  });
});
