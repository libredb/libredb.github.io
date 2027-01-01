import { channels, inventoryTotal } from './deploy-channels';
import { agentEngines, connectableCount, engines, externalEngines, relatives } from './engines';
import { offer } from './platform';

const sentence = (names: string[]) => `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`;
const notRun = engines.filter((e) => e.notRun);

/**
 * Every answer here restates something the homepage already claims — the engine
 * list, the licence, the deploy channels, the honest-capability rule. Nothing is
 * invented for this page.
 */
export const faq = [
  {
    q: 'What does "the tool goes to the data" actually mean?',
    a: 'Studio runs as a container inside the same private network as your database, and you reach it over a URL. Nothing is exposed to the internet, no SSH tunnel is dug, and the data never travels — only the query and its result do.',
  },
  {
    q: 'Which databases are supported?',
    a: `${externalEngines.length} engines: ${sentence(externalEngines.map((e) => e.name))}. ${relatives.length} more products connect through the package of one of those engines, each at a version it was tried with: ${sentence(relatives.map((r) => r.product))}. That makes ${connectableCount} connectable products. ${sentence(notRun.map((e) => e.name))} have not been run against the vendor’s own cloud service yet, and their cards on /databases say so. LibreDB itself, the embedded store the playground runs on, is on /databases but not in these counts: they count what you point Studio at, not the store it carries.`,
  },
  {
    q: 'Is anything held back from the open-source build?',
    a: `No. OIDC single sign-on, ER diagrams, the AI assistant and the MongoDB and Redis drivers are all in the MIT build. Studio has no paid edition and no hosted offering, and no capability is held back from the MIT build to create a reason to pay. LibreDB Platform, which manages who in a team reaches which database, is a separate product. Its licence is free for ${offer.seats} for ${offer.term}, and more seats are paid.`,
  },
  {
    q: 'Why does each engine list what it does not do?',
    a: 'Because a feature list quietly breaks on the fourth engine. Capability flags come from the provider itself, so a control that cannot work is hidden rather than offered and then failed — Cassandra has no joins, search engines have no row editing, ClickHouse has no foreign keys to draw.',
  },
  {
    q: 'How do I install it?',
    a: `One container: docker run -p 3000:3000 libredb/libredb-studio. There is also an npx package, a Helm chart, a certified chart in Rancher Partner Charts, an embeddable npm package and one-click templates for Railway, Dokploy, CapRover and Sealos, a DigitalOcean Marketplace listing and a fly.toml that fly launch reads (${inventoryTotal} channels, ${channels.length} of them live).`,
  },
  {
    q: 'Does it work on a phone?',
    a: 'Yes. There is dedicated mobile navigation and a card view for results, because the query that matters is often the one you run on call, away from a laptop.',
  },
  {
    q: 'What does the database agent do?',
    a: `You state an objective; the agent runs read-only, budgeted queries and writes a report where every claim cites a result. It runs statements on ${agentEngines.length} of the engines, PostgreSQL, MySQL, SQL Server, Oracle and MongoDB among them, and the cards of the others on /databases say that it does not. LibreDB itself, the embedded store, has it too and is not in this count. Suggesting a query, which runs nothing, works on every connection.`,
  },
  {
    q: 'How is it secured for a team?',
    a: 'OIDC single sign-on, role-based access control, an audit log, and risk analysis before a destructive statement runs. The audit log holds sign-ins, maintenance, object edits, schema migrations, and agent and MCP operations. Queries from the editor are not in it: they stay in each person’s own history. LibreDB Platform logs each of them with who ran it. First boot generates its own secrets and prints them once; native channels bind to localhost by default.',
  },
] as const;
