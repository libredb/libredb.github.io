---
title: We deleted every database engine from the core
status: published
author:
  name: LibreDB
  picture: ''
slug: every-database-engine-out-of-the-core
description: LibreDB Studio 2.0 serves every engine from its own provider package, and the core names none of them. How we measured the coupling, what the move broke, and what it still costs.
coverImage: ''
tags:
  - value: engineering
    label: Engineering
  - value: databases
    label: Databases
  - value: architecture
    label: Architecture
publishedAt: 2027-01-01T09:00:00.000Z
---

In September we [described how LibreDB Studio talks to many databases](/blog/building-universal-database-provider-typescript/): one interface, one class per engine, and a factory that picked the class with a `switch` on the connection's type.
By version 1.3.0 in November, that `switch` had 43 cases.
In 2.0.0, released on 11 December, it is gone.
Every engine now lives in a package of its own, and Studio's core contains no code for any of them.

The interface from that post did its job.
Most of the cost of an engine turned out to sit outside it.

## What one more engine cost

We went back through the history and counted.
Between 24 September and 26 October, 25 commits each added a new database to Studio.
Apart from the provider itself, each of them also changed existing files elsewhere under `src/`: at least 20, at most 71, with a median of 27.

Nine files were changed by all 25 commits, among them the icon list, the connection type, the seed file reader and the login page's list of databases.
Twenty-four of them also changed both the migration generator and the code that writes values into SQL.
Thirteen touched the code that decides which connection fields are secrets.

So the commit that added a read-only SNMP browser also edited the migration generator that PostgreSQL users depend on, and its reviewer had to know both.

## A number that may only fall

Before moving anything, we wrote a test that counts what the core knows about engines.
On 25 November it found 43 engine names on 2,131 lines in 104 files, without counting the providers themselves.

The test fails when a count rises.
It also fails when a count falls and the recorded baseline is not updated, so an improvement cannot quietly disappear in a later merge.

Kafka moved first, on 29 November.
By 8 December the counts were at zero, outside a short list of reviewed exceptions.
Most of those are not about connecting to an engine at all: `postgres` is also a place where Studio can store its own data, and Kubernetes is also a platform it runs on.

The check on the design was Firebird, an engine Studio had never supported.
Its package was written against the provider SDK alone, and no file under `src/` names it.

## What a package says, and what it is allowed

A package is a manifest and one bundled module.
The manifest states what the engine is: its connection fields, its TLS modes, its grammar, whether it has transactions, which monitoring panels it can answer.
Studio draws its forms, tree and editor from that.

A manifest can also ask for things, such as letting the AI agent or an MCP client run statements.
Those are requests.
Studio grants the stricter of what the package asks for and what we have reviewed for that engine, and where there is no review it grants nothing.
The reviewed answers for every bundled engine are in one generated file, so a package update that would let an engine do more shows up as a diff.

## What the move broke

A rewrite like this loses small things: a label, an icon, a warning on the connection test.
We kept a ledger of them, one row for each thing a moved engine used to do and no longer did, with the old answer and the test that would prove it restored.
It reached 121 rows.
Of these, 82 were known when the engine moved, and 39 were found later, on engines we had already called done.

All 121 were closed before the release candidate, and that still was not all of it.
Running 1.3.0 and the new code side by side against the same servers turned up more, among them:

- SQL Server's session list failed as a whole when one session reported a negative duration.
- Oracle answered a refused `KILL` as an internal error instead of a missing privilege.
- A single SQLite index on an expression emptied the index panel.

Those were fixed before 2.0.0.
At least one got past us: generating test data for MongoDB stopped working in 2.0.0 and came back in 2.1.0.
The ledger could only hold what somebody had noticed.

## After the cut

On 12 December the packages moved to [their own repository](https://github.com/libredb/libredb-studio-plugins), and [one pull request](https://github.com/libredb/libredb-studio/pull/3471) removed 1,873,354 lines from Studio.
About 1.4 million of those were the packages' tests and recorded server answers, so it is a smaller feat than it sounds.
The useful part is that a fresh install of Studio's own dependencies no longer pulls in database drivers, apart from `pg`, which Studio needs to store its own data in PostgreSQL.

Version 2.0.0 served 44 engines from 42 packages.
Version 2.9.0, released on 30 December, serves 85 from 79.
Six pull requests added those 37 packages, and they changed 12, 2, 4, 2, 1 and 0 files under `src/`.
The one with 12 also changed how large rows are read.
The one with [seventeen new packages](https://github.com/libredb/libredb-studio/pull/4071) changed two.

## What it does not give you

**It is not a sandbox.**
A package runs inside Studio's own process, as the same user.
Studio checks at every start that a package's files match the digest in its lock file, which proves they have not changed and says nothing about whether they are safe.
A package that hangs while it loads holds up the start, and an error nobody catches ends the server, with a log line that names the package.

**Every bundled package is loaded at start.**
In early December that still included five database drivers.
Loading those on the first connection instead took the heap of a bare Node.js process that imports all the packages from 41 MiB to 29 MiB.
The number of packages has almost doubled since, and we have not repeated that measurement for this post.

**The contract is young.**
It is at version 0.1, and a server accepts exactly one version of it.
The SDK went from 0.1.0 on 12 December to 0.22.0 on 31 December.
If you write a package today, pin the exact version and expect to update it.

**Your own package takes more steps than ours.**
The built-in installer accepts only packages released from our repository.
Any other goes into a directory you lock yourself, without native add-ons, and it gets no agent or MCP access until you grant it.

**More engines does not mean equal depth.**
Redshift, Athena, Databricks, Spanner, Salesforce and Google Sheets were built from their documentation, and had not been run against the real services when they were added.
Most of the new engines are closed to MCP, and the agent reads little more than their health.
The [databases page](/databases/) says what each one does not do.

If you want to write a package, the [author's guide](https://github.com/libredb/libredb-studio-plugins/blob/main/sdk/README.md) starts from an empty directory.
