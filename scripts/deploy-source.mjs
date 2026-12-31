/**
 * Prints `commit=<sha>`, the commit .github/workflows/deploy.yml builds for libredb.org, or nothing when there is
 * nothing to deploy.
 *
 * A release of the site and a run started by hand name their commit themselves. The scheduled run takes the commit that
 * is live, as /build.json on the site names it, and only once Studio has a release the live pages do not name. The build
 * then reads the new number, and a merge that is not released yet stays unpublished.
 */
import { execFileSync } from 'node:child_process';
import site from '../site.config.json' with { type: 'json' };
import { latestReleases } from '../src/lib/releases.mjs';

async function liveCommit() {
  const address = `${site.url}/build.json`;
  const answer = await fetch(address, { signal: AbortSignal.timeout(10_000) });
  if (answer.status === 404) {
    console.error(`${address} is not there yet: the next release of the site adds it.`);
    return null;
  }
  if (!answer.ok) throw new Error(`${address} answered ${answer.status}`);
  const live = await answer.json();

  const { studio } = await latestReleases({ required: true });
  if (live.releases.studio === studio) {
    console.error(`The live pages name Studio ${studio}, the newest release.`);
    return null;
  }

  // This run may publish, and the answer came over the network: take nothing from it but a commit main already has.
  if (!/^[0-9a-f]{40}$/.test(live.commit)) throw new Error(`${address} names no commit`);
  execFileSync('git', ['merge-base', '--is-ancestor', live.commit, 'HEAD']);
  console.error(
    `The live pages name Studio ${live.releases.studio} and ${studio} is out: building ${live.commit} again.`,
  );
  return live.commit;
}

const commit = process.env.GITHUB_EVENT_NAME === 'schedule' ? await liveCommit() : process.env.GITHUB_SHA;
if (commit) console.log(`commit=${commit}`);
