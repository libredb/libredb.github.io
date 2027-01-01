import { beforeAll, describe, expect, it } from 'bun:test';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { parseHTML } from 'linkedom';
import site from '../site.config.json' with { type: 'json' };
import { engines } from '../src/data/engines';
import { feedCreator } from '../src/lib/feed';

const page = (path: string) => parseHTML(readFileSync(path, 'utf8')).document;
/** Every per-engine feed that was actually built. */
const engineFeeds = () =>
  existsSync('dist/blog/engine')
    ? readdirSync('dist/blog/engine', { withFileTypes: true })
        .filter((e) => e.isDirectory() && existsSync(`dist/blog/engine/${e.name}/rss.xml`))
        .map((e) => `dist/blog/engine/${e.name}/rss.xml`)
    : [];

/** Every stylesheet the homepage links, concatenated. Astro splits them per
 *  component, so which chunk the hero lands in is not something to assert on. */
const styles = () => {
  const hrefs = [...page('dist/index.html').querySelectorAll('link[rel="stylesheet"]')]
    .map((l) => l.getAttribute('href') ?? '')
    .filter((h) => h.startsWith('/_astro/'));
  if (!hrefs.length) throw new Error('no built stylesheet linked from dist/index.html');
  return hrefs.map((h) => readFileSync(`dist${h}`, 'utf8')).join('\n');
};

let home: Document;
let blog: Document;
let post: Document;

beforeAll(() => {
  home = page('dist/index.html') as unknown as Document;
  blog = page('dist/blog/index.html') as unknown as Document;
  post = page('dist/blog/the-tool-goes-to-the-data/index.html') as unknown as Document;
});

describe('landmarks and document shape', () => {
  it('gives every page one main, one header and one footer', () => {
    for (const [name, doc] of [
      ['home', home],
      ['blog', blog],
      ['post', post],
    ] as const) {
      expect(doc.querySelectorAll('main').length, `${name}: main`).toBe(1);
      expect(doc.querySelectorAll('header.hdr').length, `${name}: header`).toBe(1);
      expect(doc.querySelectorAll('footer').length, `${name}: footer`).toBe(1);
      expect(doc.querySelectorAll('h1').length, `${name}: exactly one h1`).toBe(1);
    }
  });

  it('names the year of the build in the footer', () => {
    // It was typed in by hand, and said 2026 on the first day of 2027.
    expect(home.querySelector('.ftr__legal')?.textContent).toBe(`Copyright © ${new Date().getUTCFullYear()} LibreDB`);
  });

  it('opens with a skip link that targets #main', () => {
    const skip = home.querySelector('a.u-skip-link');
    expect(skip?.getAttribute('href')).toBe('#main');
    expect(home.querySelector('#main')).toBeTruthy();
  });

  it('declares one language, on every page', () => {
    // The site is English only. `lang` is set once, on <html>, and nothing below
    // it overrides — a stray lang="tr" would hand a screen reader a Turkish
    // voice for English copy, and turn text-transform:uppercase "Light" into
    // "LIGHT" with a dotted capital I.
    for (const [name, doc] of [
      ['home', home],
      ['blog', blog],
      ['post', post],
    ] as const) {
      expect(doc.documentElement.getAttribute('lang'), `${name}: html lang`).toBe('en');
      const overrides = [...doc.querySelectorAll('[lang]')]
        .filter((el) => el.tagName.toLowerCase() !== 'html')
        .map((el) => el.getAttribute('lang'));
      expect(overrides, `${name}: nothing below <html> declares its own language`).toEqual([]);
    }
  });
});

describe('the CSS that JS behaviour depends on', () => {
  const css = () =>
    readdirSync('dist/_astro')
      .filter((f) => f.endsWith('.css'))
      .map((f) => readFileSync(`dist/_astro/${f}`, 'utf8'))
      .join('\n');

  it('forces [hidden] to win over component display rules', () => {
    // every panel toggle sets el.hidden; the UA rule loses to any display:flex
    expect(css()).toMatch(/\[hidden\]\s*\{\s*display:\s*none\s*!important/);
  });

  it('ships no empty stylesheet — an unparsable file silently drops a component', () => {
    for (const f of readdirSync('dist/_astro').filter((n) => n.endsWith('.css'))) {
      expect(readFileSync(`dist/_astro/${f}`, 'utf8').trim().length, f).toBeGreaterThan(0);
    }
  });
});

describe('the hero headline survives HTML compression', () => {
  it('keeps the spaces between the animated words', () => {
    const h1 = home.querySelector('.hero__title');
    expect(h1?.textContent?.replace(/\s+/g, ' ').trim()).toBe(
      'You created the database. The editor is already beside it.',
    );
  });

  it('wraps each word so the lbWord stagger has something to animate', () => {
    expect(home.querySelectorAll('.hero__title span').length).toBe(10);
  });
});

describe('assets are self-hosted', () => {
  it('hot-links no third-party CDN for logos, fonts or styles', () => {
    for (const doc of [home, blog, post]) {
      const html = doc.documentElement.outerHTML;
      for (const cdn of ['cdn.jsdelivr.net', 'cdn.simpleicons.org', 'fonts.googleapis.com', 'fonts.gstatic.com']) {
        expect(html, `${cdn} is still referenced`).not.toContain(cdn);
      }
    }
  });

  it('sends no list of engines to the browser, whose logo addresses are a CDN’s', () => {
    for (const file of readdirSync('dist/_astro').filter((f) => f.endsWith('.js'))) {
      expect(readFileSync(`dist/_astro/${file}`, 'utf8').includes('@libredb/provider-'), file).toBe(false);
    }
  });

  it('serves a mark from /engines/ for every engine, and nothing extra', () => {
    const marks = readdirSync('dist/engines');
    // Derived, not pinned: this broke when LibreDB became the seventeenth engine
    // and the literal here still said sixteen.
    expect(marks.sort()).toEqual(engines.map((e) => e.logo.replace('/engines/', '')).sort());
    for (const img of home.querySelectorAll('.hex img')) {
      expect(img.getAttribute('src')).toMatch(/^\/engines\/[a-z0-9]+\.(svg|png|jpg)$/);
    }
  });

  it('self-hosts the webfonts as separate files, not base64 inside the CSS', () => {
    const fonts = readdirSync('dist/_astro').filter((f) => f.endsWith('.woff2'));
    expect(fonts.length).toBeGreaterThan(0);
    for (const f of readdirSync('dist/_astro').filter((n) => n.endsWith('.css'))) {
      expect(readFileSync(`dist/_astro/${f}`, 'utf8'), `${f} inlines a font`).not.toContain('data:font');
    }
  });
});

describe('SEO surface', () => {
  const meta = (doc: Document, sel: string) => doc.querySelector(sel)?.getAttribute('content');

  it('gives every page a canonical, a description and an absolute og:image', () => {
    for (const [name, doc, path] of [
      ['home', home, '/'],
      ['blog', blog, '/blog'],
      ['post', post, '/blog/the-tool-goes-to-the-data'],
    ] as const) {
      // The canonical must be the URL the host actually serves. The build emits
      // directories, so that URL ends in a slash — a canonical without one names
      // a 301 rather than the page it sits on.
      const canonical = doc.querySelector('link[rel=canonical]')?.getAttribute('href');
      expect(canonical, `${name}: canonical`).toBe(`${site.url}${path === '/' ? '/' : `${path}/`}`);
      expect(meta(doc, 'meta[name=description]')?.length ?? 0, `${name}: description`).toBeGreaterThan(50);
      expect(meta(doc, 'meta[property="og:image"]'), `${name}: og:image`).toMatch(/^https:\/\//);
      expect(meta(doc, 'meta[name="twitter:card"]'), `${name}: twitter card`).toBe('summary_large_image');
    }
  });

  it('marks the post as an article with a published time', () => {
    expect(meta(post, 'meta[property="og:type"]')).toBe('article');
    expect(meta(post, 'meta[property="article:published_time"]')).toMatch(/^\d{4}-\d{2}-\d{2}T/);
  });

  it('emits JSON-LD that parses', () => {
    for (const doc of [home, post]) {
      const raw = doc.querySelector('script[type="application/ld+json"]')?.textContent ?? '';
      expect(() => JSON.parse(raw)).not.toThrow();
      expect(JSON.parse(raw)['@graph'].length).toBeGreaterThan(1);
    }
  });

  it('publishes a sitemap and an RSS feed carrying every published post', () => {
    const rss = readFileSync('dist/rss.xml', 'utf8');
    const items = (rss.match(/<item>/g) ?? []).length;
    // `engine` holds the per-engine archives; those are pages, not feed items.
    const postDirs = readdirSync('dist/blog', { withFileTypes: true }).filter(
      (e) => e.isDirectory() && e.name !== 'engine',
    );
    expect(items).toBe(postDirs.length);
    expect(rss).toContain(`${site.url}/blog/the-tool-goes-to-the-data/`);
    expect(rss).toContain('<language>en</language>');
  });

  it('serves feeds that parse as XML at all, with the author in dc:creator', () => {
    // Every feed puts the author's name in <dc:creator> and declares where it
    // lives, because RSS 2.0 defines <author> as an email address and the W3C
    // validator rejects a name there. Both depend on the namespaces declared on
    // <rss>: drop that one line and every feed on the site stops being
    // well-formed XML, which nothing here used to notice.
    const feeds = ['dist/rss.xml', ...engineFeeds()];
    expect(feeds.length, 'no feeds were built').toBeGreaterThanOrEqual(1);

    for (const path of feeds) {
      const xml = readFileSync(path, 'utf8');
      expect(xml, `${path}: dc namespace`).toContain('xmlns:dc="http://purl.org/dc/elements/1.1/"');
      expect(xml, `${path}: atom namespace`).toContain('xmlns:atom="http://www.w3.org/2005/Atom"');
      expect(xml, `${path}: author must not be a bare name`).not.toContain('<author>');
      expect(xml, `${path}: creator`).toContain('<dc:creator>');
      expect(xml, `${path}: self link`).toMatch(/<atom:link href="[^"]+" rel="self" type="application\/rss\+xml"\/>/);
      // Every prefix used in the body must be one of the declared namespaces.
      for (const prefix of new Set([...xml.matchAll(/<([a-z]+):[a-z]+/g)].map((m) => m[1]))) {
        expect(xml, `${path}: ${prefix} prefix used but not declared`).toContain(`xmlns:${prefix}=`);
      }
    }
  });

  it('escapes a creator name that carries XML syntax', () => {
    // The site feed's author name contains an ampersand, the case that breaks a
    // feed silently: a reader stops at the parse error and shows nothing.
    expect(feedCreator('a & b')).toBe('<dc:creator>a &amp; b</dc:creator>');
    expect(feedCreator('<i>x</i>')).toBe('<dc:creator>&lt;i&gt;x&lt;/i&gt;</dc:creator>');
    expect(readFileSync('dist/rss.xml', 'utf8')).toContain(
      '<dc:creator>Cevheri &amp; LibreDB Engineering</dc:creator>',
    );

    const sitemap = readFileSync('dist/sitemap-0.xml', 'utf8');
    expect(sitemap).toContain(`${site.url}/`);
    expect(sitemap, '404 must stay out of the sitemap').not.toContain('/404');
  });

  it('keeps 404 out of the index', () => {
    const notFound = page('dist/404.html');
    expect(notFound.querySelector('meta[name=robots]')?.getAttribute('content')).toContain('noindex');
  });
});

describe('every internal link resolves to a built page', () => {
  it('has no dangling in-site href', () => {
    const built = new Set<string>(['/']);
    const walk = (dir: string, prefix = '') => {
      for (const entry of readdirSync(dir, { withFileTypes: true })) {
        if (entry.isDirectory()) walk(`${dir}/${entry.name}`, `${prefix}/${entry.name}`);
        else if (entry.name === 'index.html') built.add(prefix || '/');
        else if (entry.name.endsWith('.html')) built.add(`${prefix}/${entry.name.replace('.html', '')}`);
        else if (entry.name === 'rss.xml') built.add(`${prefix}/rss.xml`);
      }
    };
    walk('dist');

    const pages = ['dist/index.html', 'dist/blog/index.html', 'dist/faq/index.html', 'dist/404.html'];
    const dangling: string[] = [];
    for (const p of pages) {
      for (const a of page(p).querySelectorAll('a[href]')) {
        const href = a.getAttribute('href') ?? '';
        if (!href.startsWith('/') || href.startsWith('//')) continue;
        const path = href.split('#')[0].replace(/\/$/, '') || '/';
        if (!built.has(path)) dangling.push(`${p}: ${href}`);
      }
    }
    expect(dangling).toEqual([]);
  });

  it('resolves every homepage anchor to a real element id', () => {
    const ids = new Set([...home.querySelectorAll('[id]')].map((e) => e.getAttribute('id')));
    const missing = [...home.querySelectorAll('a[href^="#"], a[href^="/#"]')]
      .map((a) => (a.getAttribute('href') ?? '').split('#')[1])
      .filter((id) => id && !ids.has(id));
    expect(missing).toEqual([]);
  });
});

describe('hero product tour', () => {
  const DESKTOP = '/demo/libredb-studio-demo.html';
  const MOBILE = '/demo/libredb-studio-demo-mobile.html';

  it('ships both bundles', () => {
    // The two are authored at different sizes (1920x1080 and 422x950). Losing
    // the phone one silently falls back to the desktop tour at 17% scale.
    for (const f of [DESKTOP, MOBILE]) {
      expect(existsSync(`dist${f}`), `${f} is missing from the build`).toBe(true);
    }
  });

  it('leaves src off the iframe so only one bundle is fetched', () => {
    const frame = home.querySelector('[data-demo]');
    expect(frame, 'hero tour iframe is missing').not.toBe(null);
    expect(frame?.getAttribute('src'), 'a server-rendered src downloads the wrong bundle').toBe(null);
    expect(frame?.getAttribute('data-demo-desktop')).toBe(DESKTOP);
    expect(frame?.getAttribute('data-demo-mobile')).toBe(MOBILE);
  });

  it('keeps a no-JS fallback', () => {
    // linkedom parses the iframe as a child element, so textContent is only the
    // whitespace around it — assert on the markup instead.
    const fallback = [...home.querySelectorAll('noscript')].map((n) => n.innerHTML).join('');
    expect(fallback).toContain(DESKTOP);
  });

  it("crops to the card with the tour's own geometry", () => {
    // The tour paints a 1920-wide stage holding a 1735x976 card at (92.5, 104).
    // Those four numbers are what the crop is built from, so if a re-export from
    // the design tool moves the card, this is the test that says so.
    const css = styles();
    for (const [name, value] of [
      ['--stage-w', '1920'],
      ['--card-w', '1735'],
      ['--card-x', '92.5'],
      ['--card-y', '104'],
    ]) {
      expect(css, `${name} is not the value the crop was measured against`).toContain(`${name}:${value}`);
    }
  });

  it('offers an accessible way to expand it', () => {
    const button = home.querySelector('[data-demo-expand]');
    expect(button, 'no expand control').not.toBe(null);
    expect(button?.tagName.toLowerCase(), 'must be focusable and operable by keyboard').toBe('button');
    expect(button?.getAttribute('aria-label')).toBeTruthy();
  });
});

/**
 * The diagram wire is drawn by a dashed gradient and scrolled by keyframes, and
 * the two have to agree on an axis. They were stated together in six places —
 * base, mobile, and a green override per section per breakpoint — and one of the
 * six was missed: the working state animated along X while drawn along Y, so the
 * wire looked alive and sat still. The axis is now set once on .diag and
 * inherited; a state that recolours the wire must not restate the gradient.
 */
describe('the diagram wire states its axis once', () => {
  it('defines the dashed gradient in exactly one rule', () => {
    const gradients = styles().match(/repeating-linear-gradient\(var\(--diag-dash-angle\)/g) ?? [];
    expect(gradients.length, 'the wire gradient is defined more than once').toBe(1);
  });

  it('leaves no state override spelling the gradient out again', () => {
    // A literal angle next to a dash colour is the old shape coming back.
    const literals =
      styles().match(/repeating-linear-gradient\((?:90|180)deg,\s*var\(--(?:error|success)-text\)/g) ?? [];
    expect(literals, 'a state restates the gradient instead of setting --diag-dash-color').toEqual([]);
  });
});
