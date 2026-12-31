import { setTimeout as pause } from 'node:timers/promises';

/**
 * The newest release of each LibreDB product, read from GitHub. The repository holds no copy of these numbers: the ones
 * typed in by hand still said Studio 1.2.0 when 2.9.0 was out. `astro.config.mjs` reads them once for a build and puts
 * them into the pages, and `scripts/deploy-source.mjs` compares them with those on the live pages. It is plain
 * JavaScript because Node runs that script as it is.
 *
 * @typedef {{ studio: string, platform: string, database: string }} Releases
 */

/** The repository of each product and the address of one of its releases, which holds the version. */
const PRODUCTS = {
  studio: { repo: 'libredb-studio', release: /\/releases\/tag\/(\d+\.\d+\.\d+)$/ },
  platform: { repo: 'libredb-platform', release: /\/releases\/tag\/installer-v(\d+\.\d+\.\d+)$/ },
  database: { repo: 'libredb-database', release: /\/releases\/tag\/v(\d+\.\d+\.\d+)$/ },
};

const TRIES = 3;

/**
 * Where `/releases/latest` leads: the release marked latest, which a chart or extension release of libredb-studio never
 * is. The address needs no token.
 *
 * @param {string} address
 */
async function follow(address) {
  for (let attempt = 1; ; attempt++) {
    try {
      const answer = await fetch(address, { method: 'HEAD', signal: AbortSignal.timeout(10_000) });
      if (answer.ok) return answer.url;
      throw new Error(`HTTP ${answer.status}`);
    } catch (error) {
      if (attempt === TRIES) throw new Error(`${address} did not answer`, { cause: error });
      await pause(attempt * 500);
    }
  }
}

/** @param {{ repo: string, release: RegExp }} product */
async function newest({ repo, release }) {
  const address = `https://github.com/libredb/${repo}/releases/latest`;
  const page = await follow(address);
  const version = release.exec(page)?.[1];
  if (!version) throw new Error(`${address} leads to ${page}, which is not a release of the product`);
  return version;
}

/**
 * `required` ends the run when GitHub does not name a release, so that no deploy carries a number nobody read. Without
 * it, which is the default outside CI, the pages say 0.0.0, a version no product has, and work goes on offline.
 *
 * @param {{ required?: boolean }} [options]
 * @returns {Promise<Releases>}
 */
export async function latestReleases({ required = Boolean(process.env.CI) } = {}) {
  try {
    const [studio, platform, database] = await Promise.all([
      newest(PRODUCTS.studio),
      newest(PRODUCTS.platform),
      newest(PRODUCTS.database),
    ]);
    return { studio, platform, database };
  } catch (error) {
    if (required) throw error;
    console.warn(`${error instanceof Error ? error.message : error}. The pages say 0.0.0 for a product's version.`);
    return { studio: '0.0.0', platform: '0.0.0', database: '0.0.0' };
  }
}
